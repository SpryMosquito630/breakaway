"""Seeded authenticated idempotency with fake durable ledger and worker."""
import hashlib
import io
import json
import sys
from pathlib import Path
import unittest
import uuid
import test_hosted as fixtures
from app import create_app

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'replay_analysis'))
from target_tracking import selection_hash

class SelectedTargetTests(unittest.TestCase):
    setUp=fixtures.EndpointTests.setUp
    send=fixtures.EndpointTests.send

    def target(self):
        return {'version':1,'sourceSha256':hashlib.sha256(b'synthetic video').hexdigest(),'timestampSeconds':0,'point':{'x':.2,'y':.4}}

    def configure(self,stale=False):
        def worker(mode,path,pose,timeout,selection=None,before_dispatch=None):
            if before_dispatch: before_dispatch()
            self.calls.append(selection)
            return {'targetSelection':selection,'targetAssociation':{'version':1,'selectionHash':'stale' if stale else selection_hash(selection)}}
        self.client=create_app(verify_user=lambda _:self.claims,verify_app=lambda _:None,ledger=self.ledger,worker=worker).test_client()

    def test_selection_binds_cache_and_conflicts_same_operation(self):
        self.configure(); target=self.target();operation=str(uuid.uuid4())
        headers={'X-Shot-Target':json.dumps(target)}
        self.assertEqual(self.send(operation,headers).status_code,200)
        self.assertEqual(self.send(operation,headers).status_code,200)
        self.assertEqual(len(self.calls),1)
        target['point']['x']=.3
        self.assertEqual(self.send(operation,{'X-Shot-Target':json.dumps(target)}).status_code,409)
        self.assertEqual(len(self.calls),1)
        health=self.client.get('/health').json
        self.assertFalse(health['targetSelectionAvailable']);self.assertFalse(health['bodyRegionFeedbackAvailable'])

    def test_invalid_source_and_seed_precede_ledger(self):
        self.configure()
        target=self.target();target['sourceSha256']='a'*64
        self.assertEqual(self.send(headers={'X-Shot-Target':json.dumps(target)}).status_code,400)
        target=self.target();target['point']['x']=False
        self.assertEqual(self.send(headers={'X-Shot-Target':json.dumps(target)}).status_code,400)
        self.assertEqual(self.calls,[]);self.assertEqual(self.store.data,{})

    def test_wrong_worker_ack_never_persists_completed_result(self):
        self.configure(stale=True)
        operation=str(uuid.uuid4());headers={'X-Shot-Target':json.dumps(self.target())}
        self.assertEqual(self.send(operation,headers).status_code,422)
        self.assertEqual(self.send(operation,headers).status_code,422)
        self.assertEqual(len(self.calls),1)

if __name__=='__main__': unittest.main()
