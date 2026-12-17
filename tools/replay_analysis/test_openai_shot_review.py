"""OpenAI technique contracts: synthetic media and mocked HTTP; no live API calls."""
import base64
import http.client
import io
import json
import os
from pathlib import Path
import tempfile
import threading
import unittest
import urllib.error
from unittest.mock import patch
import cv2
import numpy as np
import coaching
import server
import shot_review as shot
from test_shot_review import value

ENV = {'OPENAI_API_KEY': 'synthetic-secret', 'OPENAI_MODEL': 'gpt-6-luna', 'ALLOW_DEV_AI': '1', 'COACH_DEV_PAIRING': '1'}
SAMPLE = ([(0, np.zeros((32, 32, 3), np.uint8)), (.2, np.zeros((32, 32, 3), np.uint8))], 1, (32, 32), 5)


def response(data=None):
    return {'status': 'completed', 'output': [{'type': 'message', 'status': 'completed', 'role': 'assistant', 'content': [{'type': 'output_text', 'text': json.dumps(value() if data is None else data)}]}]}


class OpenAIReviewTests(unittest.TestCase):
    def run_review(self, raw=None, transport=None, **kwargs):
        with patch.dict(os.environ, ENV, clear=True), patch('coaching_worker.sample_video', return_value=SAMPLE):
            return shot.review('unused', transport or (lambda *_args, **_kwargs: io.BytesIO(json.dumps(response() if raw is None else raw).encode())), **kwargs)

    def test_bounded_jpegs_strict_schema_privacy_and_actual_source(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, ENV, clear=True):
            path = Path(tmp) / 'synthetic.mp4'
            writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*'mp4v'), 25, (1280, 720))
            for _ in range(225): writer.write(np.zeros((720, 1280, 3), np.uint8))
            writer.release()
            calls = []
            def transport(request, timeout):
                calls.append(request)
                self.assertEqual(timeout, 55)
                self.assertEqual(request.full_url, 'https://api.openai.com/v1/responses')
                self.assertEqual(request.get_method(), 'POST')
                self.assertEqual(request.get_header('Authorization'), 'Bearer synthetic-secret')
                payload = json.loads(request.data)
                self.assertEqual(set(payload), {'model', 'store', 'max_output_tokens', 'instructions', 'input', 'text', 'reasoning'})
                self.assertEqual(payload['model'], ENV['OPENAI_MODEL'])
                self.assertFalse(payload['store'])
                self.assertEqual(payload['max_output_tokens'], 3500)
                self.assertEqual(payload['reasoning'], {'effort': 'none'})
                self.assertEqual(payload['text']['format'], {'type': 'json_schema', 'name': 'shot_technique_review', 'strict': True, 'schema': shot.SCHEMA})
                self.assertIn('Do not invent ball contact', payload['instructions'])
                self.assertIn('ignore bystanders', payload['instructions'])
                self.assertIn('competing shooters, crossings or occlusion', payload['instructions'])
                self.assertIn('Address the person directly as', payload['instructions'])
                self.assertIn('strengths',payload['text']['format']['schema']['required'])
                self.assertEqual(len(payload['input']), 1)
                content = payload['input'][0]['content']
                images = [part for part in content if part['type'] == 'input_image']
                self.assertEqual(len(images), shot.MAX_FRAMES)
                self.assertTrue(all(part['type'] in ('input_image', 'input_text') for part in content))
                for image in images:
                    self.assertEqual(image['detail'], 'low')
                    prefix, encoded = image['image_url'].split(',', 1)
                    self.assertEqual(prefix, 'data:image/jpeg;base64')
                    decoded = cv2.imdecode(np.frombuffer(base64.b64decode(encoded), np.uint8), cv2.IMREAD_COLOR)
                    self.assertLessEqual(max(decoded.shape[:2]), 640)
                self.assertNotIn(str(path), request.data.decode())
                self.assertNotIn(ENV['OPENAI_API_KEY'], request.data.decode())
                data = value()
                for row in data['categories']: row['timestampSeconds'] = 0
                data['improvement']['timestampSeconds'] = 0
                return io.BytesIO(json.dumps(response(data)).encode())
            result = shot.review(path, transport)
            self.assertEqual(len(calls), 1)
            self.assertEqual(result['source'], 'openai')
            self.assertEqual(result['score'], 75)
            self.assertEqual(result['sampledFrames'], 40)

    def test_same_abstention_and_strict_business_validation(self):
        data = value(); data['evidence']['shotIdentifiable'] = False
        with self.assertRaises(coaching.CoachingError) as caught:
            self.run_review(response(data))
        self.assertEqual(caught.exception.code, 'insufficient_evidence')
        self.assertIn('whole body', caught.exception.message)
        for mutate in ('timestamp', 'category', 'extra'):
            data = value()
            if mutate == 'timestamp': data['categories'][0]['timestampSeconds'] = .1
            elif mutate == 'category': data['categories'][0]['id'] = 'power'
            else: data['measuredSpeed'] = 70
            with self.assertRaises(coaching.CoachingError) as caught: self.run_review(response(data))
            self.assertEqual(caught.exception.code, 'invalid_provider_output')

    def test_partial_low_confidence_shot_still_gets_best_supported_estimate(self):
        data=value(); data['confidence']='low'; data['evidence']['strikeVisible']=False
        for row,score in zip(data['categories'],(0,1,None)):
            row['score']=score
            if score is None: row['timestampSeconds']=None
        result=self.run_review(response(data))
        self.assertEqual(result['score'],13)
        self.assertEqual(result['confidence'],'low')
        self.assertIn('2 of 3',result['limitations'])
        self.assertIn('uncertain',result['limitations'])

    def test_zero_is_a_real_success_and_missing_score_is_invalid(self):
        data = value()
        for row in data['categories']: row['score'] = 0
        result = self.run_review(response(data))
        self.assertEqual(result['score'], 0)
        self.assertTrue(all(row['score'] == 0 for row in result['categories']))
        del data['categories'][0]['score']
        with self.assertRaises(coaching.CoachingError) as caught: self.run_review(response(data))
        self.assertEqual(caught.exception.code, 'invalid_provider_output')

    def test_invalid_and_overlong_media_never_reach_openai(self):
        from worker import InvalidVideo
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, ENV, clear=True), patch('urllib.request.urlopen') as provider:
            path = Path(tmp) / 'synthetic.mp4'; path.write_bytes(b'not a video')
            with self.assertRaises(InvalidVideo): shot.review(path)
            writer = cv2.VideoWriter(str(path), cv2.VideoWriter_fourcc(*'mp4v'), 10, (32, 32))
            for _ in range(310): writer.write(np.zeros((32, 32, 3), np.uint8))
            writer.release()
            with self.assertRaises(InvalidVideo): shot.review(path)
            provider.assert_not_called()

    def test_completed_output_after_reasoning_is_supported(self):
        data = response(); data['output'].insert(0, {'type': 'reasoning', 'summary': []})
        self.assertEqual(self.run_review(data)['source'], 'openai')

    def test_refusal_incomplete_malformed_and_oversized_outputs(self):
        refused = response(); refused['output'][0]['content'] = [{'type': 'refusal', 'refusal': 'private text'}]
        incomplete_message = response(); incomplete_message['output'][0]['status'] = 'incomplete'
        cases = [(refused, 'provider_refusal'), ({'status': 'incomplete', 'incomplete_details': {'reason': 'max_output_tokens'}}, 'provider_incomplete')]
        cases += [(data, 'invalid_provider_output') for data in ([], None, {'status': 'completed', 'output': None}, {'status': 'completed', 'output': [None]}, {'status': 'completed', 'output': []}, incomplete_message)]
        for data, code in cases:
            raw = json.dumps(data).encode()
            with self.assertRaises(coaching.CoachingError) as caught:
                self.run_review(transport=lambda *_args, **_kwargs: io.BytesIO(raw))
            self.assertEqual(caught.exception.code, code)
        for raw in (b'invalid json', b'x' * (256 * 1024 + 1)):
            with self.assertRaises(coaching.CoachingError) as caught:
                self.run_review(transport=lambda *_args, **_kwargs: io.BytesIO(raw))
            self.assertEqual(caught.exception.code, 'invalid_provider_output')

    def test_network_and_http_failures_never_retry_or_expose_provider_details(self):
        failures = [TimeoutError('synthetic-secret'), urllib.error.URLError('synthetic-secret'), urllib.error.HTTPError('https://api.openai.com/v1/responses', 401, 'synthetic-secret', {}, io.BytesIO(b'private provider response'))]
        for failure in failures:
            with patch('urllib.request.urlopen', side_effect=failure) as transport:
                with self.assertRaises(coaching.CoachingError) as caught: self.run_review(transport=transport)
                self.assertEqual(caught.exception.code, 'provider_unavailable')
                self.assertNotIn('synthetic-secret', caught.exception.message)
                self.assertNotIn('private provider response', caught.exception.message)
                self.assertEqual(transport.call_count, 1)

    def test_no_decoding_or_provider_without_configuration_or_authorization(self):
        for env in ({}, {'OPENAI_API_KEY': 'synthetic'}, {'OPENAI_API_KEY': 'synthetic', 'OPENAI_MODEL': 'vision-model'}):
            with patch.dict(os.environ, env, clear=True), patch('coaching_worker.sample_video') as decode, patch('urllib.request.urlopen') as transport:
                self.assertFalse(shot.available())
                with self.assertRaises(coaching.CoachingError): shot.review('unused')
                decode.assert_not_called(); transport.assert_not_called()
        # The last reserved development slot remains usable inside the isolated worker.
        with patch.object(coaching, 'AI_ATTEMPTS', coaching.MAX_AI_ATTEMPTS):
            self.assertEqual(self.run_review()['source'], 'openai')
        with patch.dict(os.environ, ENV, clear=True), patch('coaching_worker.sample_video') as decode, patch('urllib.request.urlopen') as transport:
            # Hosted Gemini consent cannot silently select OpenAI through this shared adapter.
            with self.assertRaises(coaching.CoachingError): shot.review('unused', authorized=True, provider='gemini')
            decode.assert_not_called(); transport.assert_not_called()

    def test_target_schema_echo_and_regions_are_still_required(self):
        from target_tracking import selection_hash, source_hash
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'synthetic'; path.write_bytes(b'synthetic')
            seed = {'version': 1, 'sourceSha256': source_hash(path), 'timestampSeconds': 0, 'point': {'x': .3, 'y': .5}}
            target = {'sourceSha256': seed['sourceSha256'], 'selectionHash': selection_hash(seed)}
            association = {'frames': [{'timestampSeconds': stamp, 'status': 'tracked', 'box': {'x': .1, 'y': .1, 'width': .5, 'height': .8}} for stamp in (0, .2)]}
            data = value(); data.update(target=target, targetConfirmed=True, bodyRegions=[{'region': region, 'observation': None, 'timestampSeconds': None} for region in ('head', 'torso', 'hips', 'legs', 'feet')])
            def transport(request, timeout):
                payload = json.loads(request.data)
                self.assertIn('outlined TARGET', payload['instructions'])
                self.assertIn('bodyRegions', payload['text']['format']['schema']['required'])
                return io.BytesIO(json.dumps(response(data)).encode())
            with patch.dict(os.environ, ENV, clear=True), patch('coaching_worker.sample_video', return_value=SAMPLE), patch('coaching_worker.joints', return_value={'targetAssociation': association}):
                result = shot.review(path, transport, selection=seed)
                self.assertEqual(result['target'], target); self.assertEqual(result['source'], 'openai')
                data['target']['selectionHash'] = 'b' * 64
                with self.assertRaises(coaching.CoachingError): shot.review(path, transport, selection=seed)
                association['frames'][1]['status'] = 'lost'
                with patch('urllib.request.urlopen') as provider:
                    with self.assertRaises(coaching.CoachingError) as caught: shot.review(path, selection=seed)
                    self.assertEqual(caught.exception.code, 'target_lost'); provider.assert_not_called()


class CapabilityTests(unittest.TestCase):
    def test_health_and_provider_pin_preserve_pair_quota_and_body_only_gates(self):
        account = {**ENV, 'SUPABASE_URL': 'https://account.invalid', 'SUPABASE_PUBLISHABLE_KEY': 'sb_publishable_synthetic'}
        for env, expected in (({}, None), ({'OPENAI_API_KEY': 'synthetic', 'OPENAI_MODEL': 'vision-model'}, None), ({**ENV, 'COACH_DEV_PAIRING': '0'}, None), (ENV, 'openai'), (account, 'openai')):
            with self.subTest(expected=expected, opted_in=bool(env.get('ALLOW_DEV_AI'))), tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, env, clear=True), patch.object(coaching, 'AI_ATTEMPTS', 0):
                service = server.Service(('127.0.0.1', 0), 'synthetic-public', Path(tmp) / 'model', tmp)
                thread = threading.Thread(target=service.serve_forever, daemon=True); thread.start()
                def request(path='/health', headers=None):
                    conn = http.client.HTTPConnection('127.0.0.1', service.server_port, timeout=3)
                    conn.request('GET' if path == '/health' else 'POST', path, body=None if path == '/health' else b'synthetic', headers={'Authorization': 'Bearer synthetic-public', 'Content-Type': 'video/mp4', **(headers or {})})
                    res = conn.getresponse(); result = res.status, json.loads(res.read()); conn.close(); return result
                try:
                    health = request()[1]
                    self.assertEqual(health['shotReviewAvailable'], expected is not None)
                    self.assertEqual(health['shotReviewProvider'], expected)
                    self.assertNotIn('synthetic-secret', json.dumps(health))
                    if expected and service.pairing:
                        pair = service.pairing.exchange(service.pairing.code)['pairToken']
                        with patch.object(server.Handler, 'read_body', side_effect=AssertionError('must reject before upload')) as read, patch('server.subprocess.run') as worker:
                            self.assertEqual(request('/shot-review')[0], 401)
                            for pin in (None, '', 'gemini'):
                                headers = {'X-Coach-Pair': pair, **({'X-Shot-Review-Provider': pin} if pin is not None else {})}
                                status, result = request('/shot-review', headers)
                                self.assertEqual(status, 409); self.assertEqual(result['error']['code'], 'provider_changed')
                            self.assertEqual(coaching.AI_ATTEMPTS, 0); read.assert_not_called(); worker.assert_not_called()
                        with patch.object(coaching, 'AI_ATTEMPTS', coaching.MAX_AI_ATTEMPTS):
                            health = request()[1]
                            # Legacy food/session exhaustion must not disable the
                            # independently reserved daily review/chat capability.
                            self.assertTrue(health['shotReviewAvailable']); self.assertEqual(health['shotReviewProvider'], 'openai')
                            self.assertEqual(health['aiLimits']['analysisDaily'], 2)
                            self.assertEqual(health['aiLimits']['coachDaily'], 10)
                            self.assertEqual(health['aiLimits']['scope'], 'preview_service')
                    elif expected:
                        self.assertIsNone(service.pairing)
                        self.assertEqual(health['chatAuthentication'], 'account')
                        self.assertFalse(health['chatDevAllowed']); self.assertFalse(health['chatPairRequired'])
                finally:
                    service.shutdown(); service.server_close(); thread.join()


if __name__ == '__main__': unittest.main()
