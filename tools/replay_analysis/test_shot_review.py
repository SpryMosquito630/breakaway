"""Shot review contracts: synthetic footage and mocked provider only; no live quota."""
import http.client
import io
import json
import os
from pathlib import Path
import tempfile
import threading
import time
import unittest
import uuid
from unittest.mock import patch
import cv2
import numpy as np
import coaching
import server
import shot_review as shot

ENV = {'GEMINI_API_KEY': 'test-key', 'GEMINI_MODEL': 'gemini-test', 'ALLOW_DEV_AI': '1', 'COACH_DEV_PAIRING': '1'}

def value():
    return {'confidence': 'medium', 'shotStyle': 'header', 'summary': 'Body stays centered in the visible attempt.', 'limitations': 'The camera angle obscures depth.', 'evidence': {key: True for key in shot.EVIDENCE}, 'categories': [{'id': key, 'score': score, 'reason': 'The visible body position remains centered.', 'timestampSeconds': .2} for key, score in zip(shot.CATEGORY_IDS, (2, 3, 4))], 'improvement': {'text': 'Keep the visible recovery balanced.', 'timestampSeconds': .2}}

class ValidationTests(unittest.TestCase):
    def test_two_strength_generation_contract_keeps_truth_and_legacy_compatibility(self):
        strengths_schema=shot.SCHEMA['properties']['strengths']
        self.assertEqual((strengths_schema['minItems'],strengths_schema['maxItems']),(0,2))
        self.assertIn('TWO distinct supported strengths',shot.PROMPT)
        self.assertIn('return only one if just one is supported',shot.PROMPT)
        self.assertIn('empty strengths array if there is no observed positive',shot.PROMPT)
        self.assertIn('manufacture praise to fill a quota',shot.PROMPT)
        self.assertIn('ONE concrete, modest, actionable improvement',shot.PROMPT)
        data=value()
        all_strengths=[{'categoryId':key,'text':'You keep this visible action controlled.','timestampSeconds':.2} for key in shot.CATEGORY_IDS]
        for count in range(4):
            data['strengths']=all_strengths[:count]
            result=shot.validate(data,1,[0,.2])
            self.assertEqual(len(result['strengths']),count)
            self.assertEqual(result['improvement'],data['improvement'])
        data['categories'][1].update(score=None,timestampSeconds=None)
        data['categories'][2].update(score=None,timestampSeconds=None)
        data['confidence']='low'
        data['strengths']=all_strengths[:1]
        result=shot.validate(data,1,[0,.2])
        self.assertEqual(result['score'],50)
        self.assertEqual(result['strengths'],all_strengths[:1])
        self.assertEqual(result['improvement'],data['improvement'])

    def test_shared_actual_wire_shapes_keep_grading_and_abstention_distinct(self):
        fixture=json.loads((Path(__file__).resolve().parents[2]/'tests/fixtures/shot-review-score-contract.json').read_text())
        self.assertEqual(shot.validate(fixture['provider'], fixture['duration'], fixture['timestamps'], source='openai'), fixture['success'])
        self.assertEqual(shot.validate(fixture['abstainedProvider'], fixture['duration'], fixture['timestamps'], source='openai'), fixture['abstained'])
        self.assertEqual(shot.validate(fixture['partialProvider'], fixture['duration'], fixture['timestamps'], source='openai'), fixture['partial'])
        self.assertEqual(fixture['partial']['score'],13)
        self.assertEqual(fixture['success']['score'], 75)
        self.assertIsNone(fixture['abstained']['score'])

    def test_direct_coaching_contract_and_grounded_strengths_preserve_internal_evidence(self):
        data=value()
        data['strengths']=[{'categoryId':'body_control','text':'You keep your body centered.','timestampSeconds':.2}]
        result=shot.validate(data,1,[0,.2])
        self.assertEqual(result['strengths'],data['strengths'])
        self.assertEqual(result['improvement']['timestampSeconds'],.2)
        self.assertIn('strengths',shot.SCHEMA['required'])
        self.assertIn('Address the person directly as "you"',shot.PROMPT)
        self.assertIn('timestampSeconds is internal evidence metadata only',shot.PROMPT)
        self.assertIn('ONE concrete, modest, actionable improvement',shot.PROMPT)
        for mutation in ('time','category','unscored','null','extra'):
            changed=json.loads(json.dumps(data))
            if mutation=='time': changed['strengths'][0]['timestampSeconds']=0
            elif mutation=='category': changed['strengths'][0]['categoryId']='power'
            elif mutation=='unscored': changed['categories'][0]['score']=None
            elif mutation=='null': changed['strengths']=None
            else: changed['strengths'][0]['score']=100
            with self.assertRaises(coaching.CoachingError): shot.validate(changed,1,[0,.2])
        missing=json.loads(json.dumps(data));missing['improvement']=None
        with self.assertRaises(coaching.CoachingError): shot.validate(missing,1,[0,.2])
        data['evidence']['shotIdentifiable']=False
        self.assertEqual(shot.validate(data,1,[0,.2])['strengths'],[])

    def test_derived_score_and_all_styles(self):
        for style in shot.STYLES:
            data = value(); data['shotStyle'] = style
            result = shot.validate(data, 1, [0, .2, .4])
            self.assertEqual(result['score'], 75)
            self.assertTrue(result['subjective'])
            self.assertEqual(result['categories'][0]['score'], 50)

    def test_low_confidence_or_missing_phase_retains_visible_estimates(self):
        data=value(); data['confidence']='low'
        self.assertEqual(shot.validate(data,1,[0,.2])['score'],75)
        for flag in shot.EVIDENCE:
            data=value(); data['evidence'][flag]=False
            result=shot.validate(data,1,[0,.2])
            self.assertEqual(result['score'], None if flag=='shotIdentifiable' else 75)
        data=value(); data['categories'][0]['score']=None; data['categories'][0]['timestampSeconds']=None
        result=shot.validate(data,1,[0,.2])
        self.assertEqual(result['score'],88)
        self.assertIn('2 of 3',result['limitations'])

    def test_partial_category_mean_half_up_and_visible_zero(self):
        data=value(); data['confidence']='low'; data['shotStyle']='unknown'
        for row,score in zip(data['categories'],(0,1,None)):
            row['score']=score
            if score is None: row['timestampSeconds']=None
        result=shot.validate(data,1,[0,.2])
        self.assertEqual(result['score'],13)
        self.assertIn('uncertain',result['limitations'])
        data['limitations']='Visible uncertainty. '*45
        bounded=shot.validate(data,1,[0,.2])
        self.assertEqual(bounded['score'],13)
        self.assertLessEqual(len(bounded['limitations']),1200)
        data['categories'][1].update(score=None,timestampSeconds=None)
        self.assertEqual(shot.validate(data,1,[0,.2])['score'],0)
        data['categories'][0].update(score=None,timestampSeconds=None)
        self.assertIsNone(shot.validate(data,1,[0,.2])['score'])

    def test_strict_invalid_output(self):
        variants = []
        for score in [True, 4.5, -1, 5, float('nan')]:
            data = value(); data['categories'][0]['score'] = score; variants.append(data)
        for stamp in [True, -1, 1.1, .3, float('nan'), None]:
            data = value(); data['categories'][0]['timestampSeconds'] = stamp; variants.append(data)
        data = value(); data['overall'] = 99; variants.append(data)
        data = value(); data['evidence']['strikeVisible'] = 'yes'; variants.append(data)
        data = value(); data['categories'][0]['id'] = 'speed'; variants.append(data)
        data = value(); data['categories'][0]['reason'] = ''; variants.append(data)
        data = value(); data['improvement']['timestampSeconds'] = .3; variants.append(data)
        for data in variants:
            with self.assertRaises(coaching.CoachingError): shot.validate(data, 1, [0, .2])

class ProviderTests(unittest.TestCase):
    def test_actual_bounded_frames_and_request(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, ENV, clear=True):
            path = Path(tmp)/'synthetic.mp4'
            writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*'mp4v'), 25, (64, 64))
            for i in range(250): writer.write(np.full((64, 64, 3), i % 255, np.uint8))
            writer.release()
            def transport(request, timeout):
                payload = json.loads(request.data)
                parts = payload['contents'][0]['parts']
                images = [part for part in parts if 'inlineData' in part]
                self.assertEqual(len(images), shot.MAX_FRAMES)
                self.assertTrue(all(part['inlineData']['mimeType'] == 'image/jpeg' for part in images))
                self.assertEqual(payload['generationConfig']['responseJsonSchema'], shot.SCHEMA)
                self.assertNotIn('test-key', request.full_url)
                self.assertIn('Do not invent ball contact', payload['systemInstruction']['parts'][0]['text'])
                self.assertIn('Address the person directly as', payload['systemInstruction']['parts'][0]['text'])
                self.assertIn('strengths',payload['generationConfig']['responseJsonSchema']['required'])
                data = value()
                for row in data['categories']: row['timestampSeconds'] = 0
                data['improvement']['timestampSeconds'] = 0
                return io.BytesIO(json.dumps({'candidates': [{'finishReason': 'STOP', 'content': {'parts': [{'text': json.dumps(data)}]}}]}).encode())
            result = shot.review(path, transport)
            self.assertEqual(result['score'], 75); self.assertEqual(result['sampledFrames'], 40)
            self.assertLessEqual(result['durationSeconds'], 30)

    def test_gemini_abstention_is_not_a_success_and_zero_stays_valid(self):
        sample=([(0,np.zeros((32,32,3),np.uint8)),(.2,np.zeros((32,32,3),np.uint8))],1,(32,32),5)
        data=value()
        def transport(*args,**kwargs):
            return io.BytesIO(json.dumps({'candidates':[{'finishReason':'STOP','content':{'parts':[{'text':json.dumps(data)}]}}]}).encode())
        with patch.dict(os.environ,ENV,clear=True), patch('coaching_worker.sample_video',return_value=sample):
            data['evidence']['shotIdentifiable']=False
            with self.assertRaises(coaching.CoachingError) as caught: shot.review('unused',transport)
            self.assertEqual(caught.exception.code,'insufficient_evidence')
            data['evidence']['shotIdentifiable']=True
            for row in data['categories']: row['score']=0
            self.assertEqual(shot.review('unused',transport)['score'],0)

    def test_invalid_and_overlong_video_never_reaches_provider(self):
        from worker import InvalidVideo
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, ENV, clear=True), patch('urllib.request.urlopen') as provider:
            path = Path(tmp)/'synthetic.mp4'
            path.write_bytes(b'not a video')
            with self.assertRaises(InvalidVideo): shot.review(path)
            writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*'mp4v'), 10, (32, 32))
            for _ in range(310): writer.write(np.zeros((32, 32, 3), np.uint8))
            writer.release()
            with self.assertRaises(InvalidVideo): shot.review(path)
            provider.assert_not_called()

    def test_refusal_truncation_bad_json_and_unconfigured(self):
        frames = ([(0, np.zeros((32, 32, 3), np.uint8)), (.2, np.zeros((32, 32, 3), np.uint8))], 1, (32, 32), 5)
        bad = [b'[]', b'{}', b'bad', b'{"promptFeedback":{"blockReason":"SAFETY"}}', b'{"candidates":[{"finishReason":"MAX_TOKENS"}]}', b'{"candidates":[{"finishReason":"STOP","content":{"parts":[{"text":"{}"}]}}]}']
        with patch.dict(os.environ, ENV, clear=True), patch('coaching_worker.sample_video', return_value=frames):
            for raw in bad:
                with self.assertRaises(coaching.CoachingError): shot.review('unused', lambda *a, **k: io.BytesIO(raw))
        with patch.dict(os.environ, {}, clear=True), patch('urllib.request.urlopen') as provider:
            self.assertFalse(shot.available())
            with self.assertRaises(coaching.CoachingError): shot.review('unused')
            provider.assert_not_called()

class EndpointTests(unittest.TestCase):
    def test_auth_quota_upload_concurrency_timeout_and_cleanup(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, ENV, clear=True), patch.object(coaching, 'AI_ATTEMPTS', 0):
            service = server.Service(('127.0.0.1', 0), 'public-session', Path(tmp)/'model', tmp)
            thread = threading.Thread(target=service.serve_forever, daemon=True); thread.start()
            pair = service.pairing.exchange(service.pairing.code)['pairToken']
            def request(path='/shot-review', headers=None, body=b'video', operation=None):
                conn = http.client.HTTPConnection('127.0.0.1', service.server_port, timeout=5)
                conn.request('GET' if path in ('/health', '/usage') else 'POST', path, body=None if path in ('/health', '/usage') else body, headers={'Authorization': 'Bearer public-session', 'Content-Type': 'video/mp4', 'X-Request-ID': operation or str(uuid.uuid4()), **(headers or {})})
                response = conn.getresponse(); result = response.status, json.loads(response.read()); conn.close()
                deadline = time.monotonic()+1
                while server.GATE.locked() and time.monotonic() < deadline: time.sleep(.005)
                return result
            def worker(command, timeout, reserve):
                self.assertIn('shot-review', command); self.assertIn('--include-pose', command)
                reserve()
                Path(command[4]).write_text(json.dumps({'ok': True, 'analysis': {'score': None, 'pose': None}}))
                return 0
            try:
                self.assertTrue(request('/health')[1]['shotReviewAvailable'])
                with patch('server.run_gated_worker', side_effect=worker) as process:
                    self.assertEqual(request()[0], 401)
                    self.assertEqual(coaching.AI_ATTEMPTS, 0); process.assert_not_called()
                    self.assertEqual(request(headers={'Authorization': ''})[0], 401)
                    headers = {'X-Coach-Pair': pair, 'X-Include-Pose': '1'}
                    self.assertEqual(request(headers={**headers, 'Content-Length': str(server.MAX_BYTES+1)}, body=b'')[0], 413)
                    status, value = request(headers=headers)
                    self.assertEqual(status, 200)
                    self.assertEqual(value['usage']['analysis']['used'], 1)
                    self.assertEqual(coaching.AI_ATTEMPTS, 0)
                    self.assertEqual(list(Path(tmp).glob('request-*')), [])
                operation = str(uuid.uuid4())
                def timeout(command, seconds, reserve):
                    reserve()
                    raise server.subprocess.TimeoutExpired('worker', seconds)
                with patch('server.run_gated_worker', side_effect=timeout) as process:
                    status, value = request(headers=headers, operation=operation)
                    self.assertEqual(status, 504)
                    self.assertEqual(value['usage']['analysis']['used'], 2)
                    self.assertEqual(request(headers=headers, operation=operation)[0], 409)
                    self.assertEqual(process.call_count, 1)
                    self.assertEqual(list(Path(tmp).glob('request-*')), [])
                with patch.object(coaching, 'AI_ATTEMPTS', coaching.MAX_AI_ATTEMPTS), patch('server.run_gated_worker', side_effect=worker):
                    self.assertTrue(request('/health')[1]['shotReviewAvailable'])
                    status, value = request(headers=headers)
                    self.assertEqual(status, 429)
                    self.assertEqual(value['usage']['analysis'], {'limit': 2, 'used': 2, 'remaining': 0})
                    self.assertEqual(list(Path(tmp).glob('request-*')), [])
                server.GATE.acquire()
                try: self.assertEqual(request(headers=headers)[0], 409)
                finally: server.GATE.release()
            finally:
                service.shutdown(); service.server_close(); thread.join()

if __name__ == '__main__': unittest.main()
