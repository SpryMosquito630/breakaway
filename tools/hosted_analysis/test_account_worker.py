"""Account media regressions using mocked vision/provider results; no network."""
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'replay_analysis'))
import account_worker
from coaching import CoachingError


class AccountWorkerTests(unittest.TestCase):
    def run_mode(self, mode, *, selection=None):
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / 'result.json'
            args = ['account_worker.py', mode, str(Path(directory) / 'clip'), str(output)]
            if selection is not None:
                target = Path(directory) / 'target.json'
                target.write_text(json.dumps(selection))
                args += ['--target', str(target)]
            with patch.object(sys, 'argv', args):
                account_worker.main()
            return json.loads(output.read_text())

    def test_unselected_optional_pose_ambiguity_does_not_invalidate_released_ai_review(self):
        with patch('coaching_worker.joints', side_effect=CoachingError('target_ambiguous', 'Two visible bodies.')):
            result = self.run_mode('pose')
        self.assertEqual(result, {'ok': False, 'code': 'tracking_ambiguous'})
        # Released19 only invalidates a review for the selected-target error code.
        self.assertNotEqual(result['code'], 'target_ambiguous')

    def test_explicit_selected_target_and_genuine_ai_ambiguity_stay_fail_closed(self):
        with patch('coaching_worker.joints', side_effect=CoachingError('target_ambiguous', 'Selected point overlaps.')):
            self.assertEqual(self.run_mode('pose', selection={'synthetic': True})['code'], 'target_ambiguous')
        with patch('shot_review.review', side_effect=CoachingError('insufficient_evidence', 'Shooter unclear.')):
            self.assertEqual(self.run_mode('shot-review')['code'], 'insufficient_evidence')

    def test_direct_review_passes_no_tracking_seed_and_keeps_actual_result(self):
        report = {'source': 'openai', 'score': 75, 'summary': 'Synthetic visible technique.'}
        with patch('shot_review.review', return_value=report) as review, patch('coaching_worker.joints') as joints:
            result = self.run_mode('shot-review')
        self.assertEqual(result, {'ok': True, 'result': report})
        self.assertIsNone(review.call_args.kwargs['selection'])
        joints.assert_not_called()


if __name__ == '__main__':
    unittest.main()
