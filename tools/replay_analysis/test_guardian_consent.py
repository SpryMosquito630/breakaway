"""Synthetic declared-guardian authorization. No provider, hosted DB, or credentials."""
import io
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import urllib.request
import json
import os
import unittest
import urllib.error
import uuid
from unittest.mock import patch
import test_account_quota as account
import coaching
import guardian_consent as consent

GRANT='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
OTHER_GRANT='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
STATUS={'ageBand':'13to17','policyVersion':consent.POLICY_VERSION,'basicAllowed':True,
        'savedTrainingAllowed':False,'guardianStatus':'approved','guardianActor':'declared_parent_guardian','grantId':GRANT}
BODY={'message':'Safe touch practice?', 'context':{}, 'eligibility':{'ageBand':'13to17'},
      'consentPolicyVersion':consent.POLICY_VERSION,'includeSavedTraining':False,'consentGrantId':GRANT}

class ConsentTransportTests(unittest.TestCase):
    def test_http_redirect_is_rejected_without_forwarding_account_bearer(self):
        targets=[]
        class Redirect(BaseHTTPRequestHandler):
            def do_GET(self):
                if self.path=='/target': targets.append(self.headers.get('Authorization'))
                self.send_response(302);self.send_header('Location','/target');self.end_headers()
            def log_message(self,*args):pass
        server=ThreadingHTTPServer(('127.0.0.1',0),Redirect)
        thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        try:
            req=urllib.request.Request(f'http://127.0.0.1:{server.server_port}/start',headers={'Authorization':'Bearer synthetic-only'})
            with self.assertRaises(urllib.error.HTTPError) as error:consent.open_no_redirect(req,2)
            error.exception.close();self.assertEqual(targets,[])
        finally:server.shutdown();server.server_close();thread.join()

    def test_fresh_player_bearer_rpc_uses_publishable_key(self):
        calls=[]
        def transport(request,timeout):
            calls.append(request)
            self.assertEqual(request.get_method(),'POST');self.assertEqual(request.data,b'{}')
            self.assertEqual(request.get_header('Authorization'),'Bearer synthetic-teen')
            self.assertEqual(request.get_header('Apikey'),account.ENV['SUPABASE_PUBLISHABLE_KEY'])
            self.assertEqual(timeout,10)
            return io.BytesIO(json.dumps(STATUS).encode())
        with patch.dict(os.environ,account.ENV,clear=True):
            self.assertEqual(consent.authorize_chat(BODY,{},'synthetic-teen',True,transport),GRANT)
        self.assertTrue(calls[0].full_url.endswith('/rest/v1/rpc/coach_consent_status'))

    def test_missing_unsupported_malformed_outages_and_extra_metadata_cannot_grant(self):
        with patch.dict(os.environ,account.ENV,clear=True):
            for status in [{},[],None,{**STATUS,'basicAllowed':'true'},{**STATUS,'ageBand':'under13'},
                           {**STATUS,'policyVersion':'old'},{**STATUS,'guardianActor':'verified_parent'},
                           {**STATUS,'grantId':OTHER_GRANT},{**STATUS,'guardianStatus':'revoked'}]:
                with self.subTest(status=status),self.assertRaises(coaching.CoachingError):
                    consent.authorize_chat({**BODY,'parentApproved':True,'user_metadata':{'adult':True}}, {}, 'synthetic-teen', True,
                      lambda *a,**kw:io.BytesIO(json.dumps(status).encode()))
            for raw in [b'x',b'x'*8193]:
                with self.assertRaises(coaching.CoachingError) as error:
                    consent.consent_status('synthetic-teen',lambda *a,**kw:io.BytesIO(raw))
                self.assertEqual(error.exception.code,'consent_unavailable')
            def unavailable(*a,**kw):raise urllib.error.URLError('synthetic missing deployment')
            with self.assertRaises(coaching.CoachingError) as error:consent.consent_status('synthetic-teen',unavailable)
            self.assertEqual(error.exception.code,'consent_unavailable')

    def test_saved_payload_scope_and_strict_private_development_age(self):
        for field in consent.SAVED_FIELDS:
            with self.assertRaises(coaching.CoachingError) as error:
                consent.authorize_chat(BODY,{field:[]},'',False)
            self.assertEqual(error.exception.code,'consent_scope')
        for age in ['13to17','under13','unknown',None]:
            with self.assertRaises(coaching.CoachingError):
                consent.authorize_chat({**BODY,'eligibility':{'ageBand':age}}, {},'',False)
        adult={**BODY,'eligibility':{'ageBand':'adult'}}
        self.assertIsNone(consent.authorize_chat(adult,{},'',False))
        with self.assertRaises(coaching.CoachingError):
            consent.authorize_chat({**adult,'includeSavedTraining':'false'}, {},'',False)

class GuardianEndpointTests(unittest.TestCase):
    # Reuse isolated HTTP/quota fixture, not its unrelated tests.
    start=account.AccountQuotaEndpointTests.start
    stop=account.AccountQuotaEndpointTests.stop
    request=account.AccountQuotaEndpointTests.request
    video_worker=account.AccountQuotaEndpointTests.video_worker
    def setUp(self):
        self.status=dict(STATUS);self.status_calls=0;self.revoke_on_call=None
        account.AccountQuotaEndpointTests.setUp(self)
    def auth(self,request,timeout):
        if request.full_url.endswith('/rpc/coach_consent_status'):
            self.status_calls+=1
            if self.status_calls==self.revoke_on_call:self.status={**self.status,'basicAllowed':False,'guardianStatus':'revoked'}
            return io.BytesIO(json.dumps(self.status).encode())
        return account.AccountQuotaEndpointTests.auth(self,request,timeout)
    def reply(self,*args,before_dispatch=None,**kwargs):
        before_dispatch();self.dispatches.append('coach')
        return {'reply':'Synthetic safe teen practice.','drillIds':[],'source':'openai'}
    def teen(self,**kwargs): return self.request(body=BODY,**kwargs)
    def test_health_advertises_exact_guardian_capability_only_for_account_mode(self):
        code,health=self.request('/health')
        self.assertEqual(code,200)
        self.assertEqual(health['chatConsentPolicyVersion'],consent.POLICY_VERSION)
        self.assertEqual(health['chatGuardianConsent'],'declared-parent-account-v1')
        with patch('server.auth_config',return_value=None):
            code,health=self.request('/health')
        self.assertEqual(code,200)
        self.assertIsNone(health['chatConsentPolicyVersion'])
        self.assertIsNone(health['chatGuardianConsent'])
        self.assertEqual(self.status_calls,0)

    def test_teen_approval_and_questions_only_scope(self):
        code,result=self.teen();self.assertEqual(code,200);self.assertEqual(result['consentGrantId'],GRANT)
        self.assertEqual(self.status_calls,3)
        code,result=self.request(body={**BODY,'includeSavedTraining':True,'context':{'currentPlan':[]}})
        self.assertEqual(code,403);self.assertEqual(result['error']['code'],'consent_scope')
        self.assertEqual(self.dispatches,['coach'])
        self.status['savedTrainingAllowed']=True
        self.assertEqual(self.request(body={**BODY,'includeSavedTraining':True,'context':{'currentPlan':[]}})[0],200)
    def test_stale_grant_revocation_reapproval_and_account_swap_reject(self):
        operation=str(uuid.uuid4());self.assertEqual(self.teen(operation=operation)[0],200)
        self.status['basicAllowed']=False;self.status['guardianStatus']='revoked'
        self.assertEqual(self.teen(operation=operation)[0],403)
        self.status={**STATUS,'grantId':OTHER_GRANT}
        self.assertEqual(self.teen(operation=operation)[0],403)
        self.assertEqual(self.request(body={**BODY,'eligibility':{'ageBand':'adult'}})[0],403)
        self.assertEqual(self.dispatches,['coach'])
    def test_revocation_between_lookup_and_dispatch_does_not_debit_or_dispatch(self):
        self.revoke_on_call=2
        self.assertEqual(self.teen()[0],403);self.assertEqual(self.dispatches,[])
        self.assertEqual(self.request('/usage')[1]['usage']['coach']['used'],0)
    def test_revocation_after_provider_discards_reply_and_never_completes_cache(self):
        self.revoke_on_call=3
        operation=str(uuid.uuid4());self.assertEqual(self.teen(operation=operation)[0],403)
        self.assertEqual(self.dispatches,['coach'])
        self.status=dict(STATUS);self.revoke_on_call=None
        # Dispatched but discarded responses remain unknown, not retrievable completed cache.
        self.assertEqual(self.teen(operation=operation)[0],409)
    def test_revocation_during_cached_reply_is_checked_again(self):
        operation=str(uuid.uuid4());self.assertEqual(self.teen(operation=operation)[0],200)
        self.revoke_on_call=self.status_calls+2
        self.assertEqual(self.teen(operation=operation)[0],403);self.assertEqual(self.dispatches,['coach'])
    def test_status_outage_missing_deployment_and_unknown_age_fail_closed(self):
        with patch('guardian_consent.consent_status',side_effect=coaching.CoachingError('consent_unavailable','Synthetic outage')):
            self.assertEqual(self.teen()[0],503)
        for age in ['under13','unknown']:
            self.status={**STATUS,'ageBand':age}
            self.assertEqual(self.teen()[0],403)
        self.assertEqual(self.dispatches,[])
        self.assertEqual(self.request('/usage')[1]['usage']['coach']['used'],0)

if __name__=='__main__':unittest.main()
