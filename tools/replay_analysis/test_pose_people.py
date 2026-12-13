"""Real licensed footage regressions for the unselected Joint View contract."""
from pathlib import Path
import unittest
from coaching import CoachingError
from coaching_worker import joints, pose_available

ROOT=Path(__file__).resolve().parents[2]

@unittest.skipUnless(pose_available(), 'Verified MediaPipe model and dependency required')
class PosePeopleTests(unittest.TestCase):
    def test_two_separated_passers_cannot_produce_an_arbitrary_player_overlay(self):
        with self.assertRaises(CoachingError) as caught:
            joints(ROOT/'assets/drill-clips/partner-two-touch.mp4')
        self.assertEqual(caught.exception.code,'target_ambiguous')
        self.assertIn('one whole person',caught.exception.message)

    def test_closeup_isolated_false_body_leaves_gap_without_rejecting_clip(self):
        result=joints(ROOT/'assets/drill-demos/marker-slalom.mp4')
        self.assertEqual(len(result['frames']),37)
        isolated=next(f for f in result['frames'] if abs(f['timestampSeconds']-1.6667)<.001)
        self.assertTrue(all(p is None for p in isolated['joints']))
        self.assertTrue(any(any(p is not None for p in f['joints']) for f in result['frames']))
        self.assertFalse(result['fullBodyVisible'])
        self.assertIn('identity is not verified',result['limitations'])

if __name__=='__main__': unittest.main()
