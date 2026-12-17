"""Adversarial geometric fixtures and mocked Gemini; no identity-validation claim."""
import copy
import io
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from coaching import CoachingError
from target_tracking import associate, validate_selection, selection_hash, source_hash, capabilities, validate_acknowledgement
import shot_review as shot
from test_shot_review import value, ENV

SEED={'version':1,'sourceSha256':'a'*64,'timestampSeconds':0,'point':{'x':.2,'y':.4}}
def body(x=.1, confidence=.9):
    return {'box':{'x':x,'y':.1,'width':.2,'height':.7},'confidence':confidence,'joints':[{'x':x+.1,'y':.4,'visibility':confidence}]*33}
def frames(candidates): return [{'timestampSeconds':round(i*.2,4),'candidates':c} for i,c in enumerate(candidates)]

class TargetTests(unittest.TestCase):
    def test_invalid_seeds_source_binding_and_hash(self):
        for key,bad in [('version',True),('version',2),('sourceSha256','A'*64),('timestampSeconds',float('nan')),('timestampSeconds',True),('timestampSeconds',31),('point',{'x':1.1,'y':0})]:
            seed=copy.deepcopy(SEED);seed[key]=bad
            with self.assertRaises(CoachingError): validate_selection(seed)
        with self.assertRaises(CoachingError): validate_selection(SEED,'b'*64)
        with self.assertRaises(CoachingError): validate_selection({**SEED,'timestampSeconds':2},duration=1)
        self.assertNotEqual(selection_hash(SEED),selection_hash({**SEED,'point':{'x':.3,'y':.4}}))
        self.assertFalse(capabilities()['targetSelectionAvailable'])
    def test_motion_and_unordered_candidates(self):
        result=associate(frames([[body(),body(.7)],[body(.7),body(.12)],[body(.14),body(.7)]]),SEED,1)
        self.assertEqual([r['status'] for r in result['frames']],['tracked']*3)
        self.assertEqual(result['frames'][1]['box']['x'],.12)
    def test_crossing_occlusion_reentry_low_confidence_stop_permanently(self):
        for middle,status in [([body(.12),body(.25)],'ambiguous'),([], 'lost'),([body(.12,.5)],'lost'),([body(.7)],'lost')]:
            result=associate(frames([[body()],middle,[body()]]),SEED,1)
            self.assertEqual([r['status'] for r in result['frames']],['tracked',status,'gap'])
            self.assertNotIn('joints',result['frames'][2])
    def test_cut_gap_ambiguous_seed(self):
        rows=frames([[body()],[body()],[body()]]);rows[1]['sceneCut']=True
        self.assertEqual([r['status'] for r in associate(rows,SEED,1)['frames']],['tracked','gap','gap'])
        rows=frames([[body()],[body()]]);rows[1]['timestampSeconds']=.5
        self.assertEqual(associate(rows,SEED,1)['frames'][1]['status'],'gap')
        with self.assertRaises(CoachingError): associate(frames([[body(),body(.15)]]),SEED,1)
    def test_binary_seed_hash_matches_shared_vectors(self):
        fixture=Path(__file__).resolve().parents[2]/'tests/fixtures/shot-target-hash-v1.json'
        for row in json.loads(fixture.read_text()): self.assertEqual(selection_hash(row['selection']),row['selectionHash'])

    def test_actual_licensed_pose_regressions_keep_torso_when_box_collapses(self):
        fixture=json.loads((Path(__file__).with_name('fixtures')/'target-real-pose.json').read_text())
        self.assertEqual(len(fixture['cases']),2)
        for case in fixture['cases']:
            result=associate(case['frames'],case['selection'],case['duration'])
            self.assertEqual([row['status'] for row in result['frames']],['tracked']*3,case['name'])
            heights=[f['candidates'][0]['box']['height'] for f in case['frames']]
            self.assertGreater(max(heights)/min(heights),1.35)

    def test_limb_visibility_box_change_does_not_change_torso_association(self):
        first=body(); first.update(anchor={'x':.2,'y':.35},torsoScale=.16)
        second=copy.deepcopy(first); second['box']['height']=.35
        third=copy.deepcopy(first);third['anchor']['x']=.22
        result=associate(frames([[first],[second],[third]]),SEED,1)
        self.assertEqual([r['status'] for r in result['frames']],['tracked']*3)
        # Sudden torso-scale/position changes still stop and never reacquire.
        second['torsoScale']=.35
        result=associate(frames([[first],[second],[third]]),SEED,1)
        self.assertEqual([r['status'] for r in result['frames']],['tracked','lost','gap'])

    def test_stale_ack_and_bidirectional_seed(self):
        seed={**SEED,'timestampSeconds':.2}
        rows=frames([[body()],[body()],[body()]])
        result=associate(rows,seed,1)
        self.assertEqual([r['status'] for r in result['frames']],['tracked']*3)
        acknowledged={'targetSelection':seed,'targetAssociation':result}
        self.assertIs(validate_acknowledgement(acknowledged,seed),acknowledged)
        for wrong in ({**seed,'point':{'x':.21,'y':.4}},{**seed,'sourceSha256':'b'*64}):
            with self.assertRaises(CoachingError): validate_acknowledgement(acknowledged,wrong)

    def test_provider_target_echo_and_regions(self):
        target={'sourceSha256':'a'*64,'selectionHash':selection_hash(SEED)}
        data=value();data.update(target=target,targetConfirmed=True,bodyRegions=[{'region':r,'observation':'Visible flexed position.','timestampSeconds':.2} for r in ('head','torso','hips','legs','feet')])
        self.assertEqual(len(shot.validate(data,1,[.2],target)['bodyRegions']),5)
        uncertain=copy.deepcopy(data); uncertain['targetConfirmed']=False
        abstained=shot.validate(uncertain,1,[.2],target)
        self.assertIsNone(abstained['score']);self.assertTrue(all(r['observation'] is None for r in abstained['bodyRegions']))
        for mutation in ('target','stamp','region'):
            wrong=copy.deepcopy(data)
            if mutation=='target': wrong['target']['selectionHash']='b'*64
            elif mutation=='stamp': wrong['bodyRegions'][0]['timestampSeconds']=.3
            else: wrong['bodyRegions'][0]['region']='speed'
            with self.assertRaises(CoachingError): shot.validate(wrong,1,[.2],target)
    def test_marked_context_and_no_provider_on_lost(self):
        import numpy as np
        sample=[(0,np.zeros((64,64,3),np.uint8)),(.2,np.zeros((64,64,3),np.uint8))]
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ,ENV,clear=True):
            path=Path(tmp)/'clip';path.write_bytes(b'test');seed={**SEED,'sourceSha256':source_hash(path)}
            association=associate(frames([[body()],[body()]]),seed,1)
            for row in association['frames']: row.pop('joints',None)
            def transport(request,timeout):
                payload=json.loads(request.data);self.assertIn('outlined TARGET',payload['systemInstruction']['parts'][0]['text'])
                self.assertIn('you/your',payload['systemInstruction']['parts'][0]['text'])
                self.assertIn('strengths',payload['generationConfig']['responseJsonSchema']['required'])
                data=value()
                data['targetConfirmed']=True
                data['target']={'sourceSha256':seed['sourceSha256'],'selectionHash':selection_hash(seed)}
                data['bodyRegions']=[{'region':r,'observation':None,'timestampSeconds':None} for r in ('head','torso','hips','legs','feet')]
                return io.BytesIO(json.dumps({'candidates':[{'finishReason':'STOP','content':{'parts':[{'text':json.dumps(data)}]}}]}).encode())
            with patch('coaching_worker.sample_video',return_value=(sample,1,(64,64),5)),patch('coaching_worker.joints',return_value={'targetAssociation':association}):
                self.assertEqual(shot.review(path,transport,selection=seed)['targetSelection'],seed)
                association['frames'][1]['status']='ambiguous'
                with self.assertRaises(CoachingError) as caught: shot.review(path,lambda *_:self.fail('provider called'),selection=seed)
                self.assertEqual(caught.exception.code,'target_lost')

if __name__=='__main__': unittest.main()
