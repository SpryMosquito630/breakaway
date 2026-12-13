"""Fresh account-bound declared guardian permission; never trust client metadata."""
import json
import urllib.error
import urllib.request
import uuid
from coaching import CoachingError, auth_config

POLICY_VERSION = 'openai-coach-saved-training-2026-12-v2'
class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, message, headers, newurl):
        return None


def open_no_redirect(request, timeout):
    # Never forward the account bearer to a redirect target, even on the same host.
    return urllib.request.build_opener(_NoRedirect()).open(request, timeout=timeout)


SAVED_FIELDS = {'currentPlan', 'sessionHistory', 'selfReportedTests'}


def consent_status(token, transport=None):
    config = auth_config()
    if not config:
        raise CoachingError('consent_unavailable', 'Account consent is unavailable.')
    url, key = config
    request = urllib.request.Request(url + '/rest/v1/rpc/coach_consent_status', data=b'{}',
        headers={'Authorization': 'Bearer ' + token, 'apikey': key, 'Content-Type': 'application/json'}, method='POST')
    try:
        with (transport or open_no_redirect)(request, timeout=10) as response:
            raw = response.read(8193)
        if len(raw) > 8192: raise ValueError()
        result = json.loads(raw)
        if not isinstance(result, dict): raise ValueError()
        return result
    except urllib.error.HTTPError as error:
        error.close()
        raise CoachingError('consent_unavailable', 'Coach permission could not be checked. Try again later.') from None
    except (urllib.error.URLError, TimeoutError, OSError, ValueError, TypeError):
        raise CoachingError('consent_unavailable', 'Coach permission could not be checked. Try again later.') from None


def authorize_chat(request, context, token, account_mode, transport=None):
    """Called before cache lookup, directly before dispatch, and before accepting replies."""
    eligibility = request.get('eligibility')
    local_age = eligibility.get('ageBand') if isinstance(eligibility, dict) else None
    if local_age not in ('adult', '13to17'):
        raise CoachingError('age_restricted', 'Online Coach is unavailable for this age band.')
    if request.get('consentPolicyVersion') != POLICY_VERSION:
        raise CoachingError('consent_required', 'Review the current online Coach disclosure before continuing.')
    include_saved = request.get('includeSavedTraining')
    if not isinstance(include_saved, bool):
        raise CoachingError('consent_required', 'Choose whether to share saved training before continuing.')
    if not include_saved and any(key in context for key in SAVED_FIELDS):
        raise CoachingError('consent_scope', 'Saved training was included without permission.')
    if not account_mode:
        if local_age != 'adult':
            raise CoachingError('consent_required', 'Teen online Coach requires an account-bound guardian declaration.')
        return None
    status = consent_status(token, transport)
    age = status.get('ageBand')
    # Both local and stored age must agree. Sticky server age cannot be upgraded in /chat.
    if age not in ('adult', '13to17') or age != local_age:
        raise CoachingError('age_restricted', 'The account age declaration does not permit online Coach.')
    if status.get('policyVersion') != POLICY_VERSION or status.get('basicAllowed') is not True:
        raise CoachingError('consent_required', 'Guardian permission is required before online Coach.')
    if include_saved and status.get('savedTrainingAllowed') is not True:
        raise CoachingError('consent_scope', 'Guardian permission does not include saved training.')
    grant = None
    if age == '13to17':
        grant = status.get('grantId')
        try:
            if not isinstance(grant, str) or str(uuid.UUID(grant)) != grant: raise ValueError()
        except (ValueError, TypeError, AttributeError):
            raise CoachingError('consent_required', 'Guardian permission is unavailable.') from None
        if (status.get('guardianStatus') != 'approved' or
            status.get('guardianActor') != 'declared_parent_guardian' or
            request.get('consentGrantId') != grant):
            raise CoachingError('consent_required', 'Guardian permission changed. Review it again before continuing.')
    return grant
