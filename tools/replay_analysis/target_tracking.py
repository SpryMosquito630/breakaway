"""Fail-closed geometric association. This is not a person identity model."""
import hashlib
import json
import math
import re
import struct
from coaching import CoachingError


def invalid(message='Select a point in the upright source frame and retry.'):
    return CoachingError('invalid_target', message)


def validate_selection(value, source_sha=None, duration=None):
    if not isinstance(value, dict) or set(value) != {'version','sourceSha256','timestampSeconds','point'} or type(value['version']) is not int or value['version'] != 1:
        raise invalid()
    if not isinstance(value['sourceSha256'], str) or not re.fullmatch('[0-9a-f]{64}', value['sourceSha256']): raise invalid()
    point=value['point']
    if not isinstance(point,dict) or set(point)!={'x','y'}: raise invalid()
    for v,maximum in [(value['timestampSeconds'],30),(point['x'],1),(point['y'],1)]:
        if isinstance(v,bool) or not isinstance(v,(float,int)) or not math.isfinite(v) or not 0<=v<=maximum: raise invalid()
    if source_sha is not None and value['sourceSha256'] != source_sha: raise invalid('The selected player belongs to another source video.')
    if duration is not None and value['timestampSeconds'] > duration: raise invalid('The selection is outside this video.')
    return value


def selection_hash(value):
    validate_selection(value)
    data=b'shot-target-v1\0'+value['sourceSha256'].encode('ascii')+b'\0'+struct.pack('>ddd',*(0.0 if n==0 else float(n) for n in (value['timestampSeconds'],value['point']['x'],value['point']['y'])))
    return hashlib.sha256(data).hexdigest()


def source_hash(path):
    digest=hashlib.sha256()
    with open(path,'rb') as stream:
        for block in iter(lambda: stream.read(1024*1024),b''): digest.update(block)
    return digest.hexdigest()


def candidate(points):
    good=[p for p in points if p is not None]
    torso=[points[i] for i in (11,12,23,24)]
    if len(good)<12 or any(p is None for p in torso): return None
    xs=[p['x'] for p in good]; ys=[p['y'] for p in good]
    box={'x':min(xs),'y':min(ys),'width':max(xs)-min(xs),'height':max(ys)-min(ys)}
    if min(box['width'],box['height'])<.025: return None
    anchor={'x':sum(p['x'] for p in torso)/4,'y':sum(p['y'] for p in torso)/4}
    shoulders={k:(torso[0][k]+torso[1][k])/2 for k in ('x','y')}
    hips={k:(torso[2][k]+torso[3][k])/2 for k in ('x','y')}
    scale=math.hypot(shoulders['x']-hips['x'],shoulders['y']-hips['y'])
    if scale < .015: return None
    return {'box':box,'anchor':anchor,'torsoScale':scale,'joints':points,'confidence':min(p['visibility'] for p in torso)}


def contains(box, point):
    return box['x'] <= point['x'] <= box['x']+box['width'] and box['y'] <= point['y'] <= box['y']+box['height']


def overlap(a,b):
    intersection=max(0,min(a['x']+a['width'],b['x']+b['width'])-max(a['x'],b['x']))*max(0,min(a['y']+a['height'],b['y']+b['height'])-max(a['y'],b['y']))
    return intersection/max(1e-9,min(a['width']*a['height'],b['width']*b['height']))


def associate(frames,selection,duration):
    """Walk each direction from seed, permanently stop after uncertainty/cut/gap."""
    validate_selection(selection,duration=duration)
    seed=min(range(len(frames)),key=lambda i:abs(frames[i]['timestampSeconds']-selection['timestampSeconds']))
    if abs(frames[seed]['timestampSeconds']-selection['timestampSeconds'])>.125: raise invalid('Choose a sampled frame timestamp for selection.')
    rows=[{'timestampSeconds':f['timestampSeconds'],'status':'gap','confidence':0,'reason':'outside_associated_interval'} for f in frames]
    matches=[c for c in frames[seed]['candidates'] if contains(c['box'],selection['point']) and c['confidence']>=.7]
    if len(matches)!=1: raise CoachingError('target_ambiguous','The selected point does not resolve to one visible body.')
    initial=matches[0]
    if any(c is not initial and c['confidence']>=.7 and overlap(initial['box'],c['box'])>.15 for c in frames[seed]['candidates']):
        raise CoachingError('target_ambiguous','The selected body overlaps another candidate; select a clearer frame.')
    def accept(i,c): rows[i].update(status='tracked',reason='seed' if i==seed else 'continuous_geometry',confidence=round(c['confidence'],4),box=c['box'],joints=c['joints'])
    accept(seed,initial)
    for direction in (-1,1):
        previous=initial; last=seed; stopped=False
        for i in range(seed+direction,len(frames) if direction==1 else -1,direction):
            if stopped: continue
            if abs(frames[i]['timestampSeconds']-frames[last]['timestampSeconds'])>.3 or frames[max(i,last)].get('sceneCut'):
                rows[i]['status']='gap'; rows[i]['reason']='scene_cut' if frames[max(i,last)].get('sceneCut') else 'sampling_gap'; stopped=True; continue
            candidates=[c for c in frames[i]['candidates'] if c['confidence']>=.7]
            ranked=[]
            a=previous['box']
            # Limb confidence can remove feet from the display box mid-step.
            # Association uses torso geometry; the box is only for presentation.
            center=previous.get('anchor',{'x':a['x']+a['width']/2,'y':a['y']+a['height']/2})
            scale=previous.get('torsoScale',a['height']/3)
            for c in candidates:
                b=c['box']; current=c.get('anchor',{'x':b['x']+b['width']/2,'y':b['y']+b['height']/2})
                distance=math.hypot(center['x']-current['x'],center['y']-current['y'])
                candidate_scale=c.get('torsoScale',b['height']/3)
                ratio=max(candidate_scale/scale,scale/candidate_scale)
                # A strict displacement/scale gate cannot bridge a missing
                # detection or identity gap. Multiple matches always abstain.
                if distance<=min(.12,scale*.9) and ratio<=1.35:
                    ranked.append((distance,c))
            ranked.sort(key=lambda r:r[0])
            if not ranked:
                rows[i]['status']='lost'; rows[i]['reason']='no_confident_candidate' if not candidates else 'motion_or_torso_scale_gate'; stopped=True; continue
            chosen=ranked[0][1]
            # Overlap/crossing is uncertainty even when nearest centre looks clear.
            if len(ranked)>1 or any(c is not chosen and overlap(chosen['box'],c['box'])>.15 for c in candidates):
                rows[i]['status']='ambiguous'; rows[i]['reason']='competing_or_overlapping_candidates'; stopped=True; continue
            accept(i,chosen); previous=chosen; last=i
    return {'version':1,'method':'conservative_geometry','selectionHash':selection_hash(selection),'frames':rows,'limitations':'Geometric continuity only, not identity verification. Crossings, cuts, occlusions and sampling gaps stop association permanently; reselection required.'}


def capabilities():
    # No licensed crowded-footage identity evaluation has passed. Never let an
    # environment variable or provider configuration bypass this release gate.
    return {'targetSelectionAvailable':False,'targetSelectionContractVersion':1,'bodyRegionFeedbackAvailable':False}


def validate_acknowledgement(result, selection):
    """Reject stale worker/cache responses even when their video is the same."""
    if selection is None: return result
    association=result.get('targetAssociation') if isinstance(result,dict) else None
    if result.get('targetSelection') != selection or not isinstance(association,dict) or association.get('version') != 1 or association.get('selectionHash') != selection_hash(selection):
        raise CoachingError('invalid_target_result','The result does not match the selected player. Reselect and retry.')
    return result
