"""Real rotated MP4 decode checks. Synthetic media only, no uploads/providers."""
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from coaching_worker import sample_video


@unittest.skipUnless(shutil.which('ffmpeg'), 'ffmpeg is needed to create rotation metadata fixtures')
class RotationMetadataTests(unittest.TestCase):
    def test_display_dimensions_and_short_duration_follow_the_rotated_source(self):
        with tempfile.TemporaryDirectory(prefix='shot-orientation-') as temporary:
            folder = Path(temporary)
            for width, height in [(192, 108), (108, 192)]:
                source = folder / f'{width}-{height}.mp4'
                subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-f', 'lavfi',
                                '-i', f'testsrc2=size={width}x{height}:rate=30:duration=1.4',
                                '-c:v', 'libx264', '-pix_fmt', 'yuv420p', str(source)], check=True)
                for rotation in [0, 90, 270]:
                    video = folder / f'{width}-{height}-{rotation}.mp4'
                    subprocess.run(['ffmpeg', '-hide_banner', '-loglevel', 'error', '-display_rotation', str(rotation),
                                    '-i', str(source), '-c', 'copy', str(video)], check=True)
                    frames, duration, size, sample_fps = sample_video(video)
                    expected = (width, height) if rotation == 0 else (height, width)
                    self.assertEqual(size, expected)
                    self.assertAlmostEqual(duration, 1.4, places=3)
                    self.assertEqual(frames[0][0], 0)
                    self.assertTrue(all(0 <= time < 1.4 for time, _ in frames))
                    self.assertTrue(all((frame.shape[1], frame.shape[0]) == expected for _, frame in frames))
                    self.assertLessEqual(sample_fps, 5)


if __name__ == '__main__':
    unittest.main()
