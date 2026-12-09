"""Offline licensed-fixture evaluation; never contacts a provider or enables a gate.

Run with the verified local pose runtime:
  PYTHONPATH=tools/replay_analysis python evaluate_target_tracking.py MANIFEST OUTPUT
The manifest records visually chosen points/checkpoints, not detector predictions.
"""
import argparse
from collections import Counter
import json
from pathlib import Path
import cv2
import numpy as np
from coaching_worker import joints
from target_tracking import source_hash
from coaching import CoachingError


def evaluate(manifest_path,output):
    manifest=json.loads(Path(manifest_path).read_text()); output=Path(output);output.mkdir(parents=True,exist_ok=True)
    summary=[]
    for fixture in manifest['fixtures']:
        path=Path(fixture['path']); digest=source_hash(path)
        if digest!=fixture['sourceSha256']: raise ValueError('Fixture hash changed: '+fixture['id'])
        captured={}
        def observe(detections,frames,duration):captured.update(detections=detections,frames=frames,duration=duration)
        selection={'version':1,'sourceSha256':digest,'timestampSeconds':fixture['seed']['timestampSeconds'],'point':fixture['seed']['point']}
        error=None
        try: result=joints(path,selection=selection,candidate_observer=observe)
        except CoachingError as exc:
            error=exc.code; result=None
        if 'frames' not in captured: raise RuntimeError('Detector produced no observations')
        rows=result['targetAssociation']['frames'] if result else [{'timestampSeconds':t,'status':'gap','confidence':0,'reason':'seed_rejected'} for t,_ in captured['frames']]
        details=[];panels=[]
        for row,raw,(t,frame) in zip(rows,captured['detections'],captured['frames']):
            panel=cv2.resize(frame,(320,round(frame.shape[0]*320/frame.shape[1])))
            h,w=panel.shape[:2]
            for body in raw['candidates']:
                box=body['box'];a=(round(box['x']*w),round(box['y']*h));b=(round((box['x']+box['width'])*w),round((box['y']+box['height'])*h))
                cv2.rectangle(panel,a,b,(120,120,120),1)
            if row.get('box'):
                box=row['box'];a=(round(box['x']*w),round(box['y']*h));b=(round((box['x']+box['width'])*w),round((box['y']+box['height'])*h));cv2.rectangle(panel,a,b,(0,255,255),2)
            cv2.putText(panel,f"{t:.4f}s {row['status']}",(4,17),cv2.FONT_HERSHEY_SIMPLEX,.43,(0,255,255),1)
            panels.append(panel)
            details.append({**row,'candidates':[{k:v for k,v in b.items() if k!='joints'} for b in raw['candidates']],'sceneCut':raw['sceneCut']})
        for offset in range(0,len(panels),12):
            page=panels[offset:offset+12]
            while len(page)<12:page.append(np.zeros_like(page[0]))
            contact=np.concatenate([np.concatenate(page[i:i+3],axis=1) for i in range(0,12,3)],axis=0)
            cv2.imwrite(str(output/f"{fixture['id']}-{offset//12+1}.jpg"),contact)
        report={'fixture':fixture,'selection':selection,'seedError':error,'identityValidated':False,'annotationMethod':manifest['annotationMethod'],'frames':details}
        (output/f"{fixture['id']}.json").write_text(json.dumps(report,indent=2,allow_nan=False))
        tracked=[r['timestampSeconds'] for r in rows if r['status']=='tracked']
        summary.append({'id':fixture['id'],'seedError':error,'counts':dict(Counter(r['status'] for r in rows)),'trackedInterval': [min(tracked),max(tracked)] if tracked else None})
    (output/'summary.json').write_text(json.dumps(summary,indent=2));print(json.dumps(summary,indent=2))

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('manifest');parser.add_argument('output');args=parser.parse_args();evaluate(args.manifest,args.output)
