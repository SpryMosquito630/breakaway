"""Offline media boundaries: reject indirection before any native decode or I/O."""
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import cv2
import numpy as np
from coaching_worker import sample_video
from worker import InvalidVideo, analyze, open_video


class MediaSecurityTests(unittest.TestCase):
    def test_playlists_and_non_containers_never_reach_the_decoder(self):
        sources = (
            b'#EXTM3U\n#EXT-X-TARGETDURATION:1\nhttps://example.invalid/segment.ts\n',
            b"ffconcat version 1.0\nfile '/private/unrelated-file'\n",
            b'<MPD><BaseURL>https://example.invalid/</BaseURL></MPD>',
            b'https://example.invalid/recording.mp4',
            b'not a video',
        )
        with tempfile.TemporaryDirectory() as folder, patch('worker.cv2.VideoCapture') as decoder:
            source = Path(folder) / 'recording.upload'
            for raw in sources:
                source.write_bytes(raw)
                for read in (sample_video, lambda path: analyze(path, 'unused-model')):
                    with self.assertRaises(InvalidVideo):
                        read(source)
            decoder.assert_not_called()

    def test_backend_restricts_formats_protocols_and_external_tracks(self):
        with tempfile.TemporaryDirectory() as folder, patch.dict(os.environ, {'OPENCV_FFMPEG_CAPTURE_OPTIONS': 'protocol_whitelist;ALL'}), patch('worker.cv2.VideoCapture') as decoder:
            source = Path(folder) / 'recording.upload'
            source.write_bytes(b'\x00\x00\x00\x18ftypisom\x00\x00\x00\x00')
            open_video(source)
            decoder.assert_called_once_with(str(source.resolve()), cv2.CAP_FFMPEG)
            options = os.environ['OPENCV_FFMPEG_CAPTURE_OPTIONS']
            self.assertEqual(options, 'protocol_whitelist;file|format_whitelist;mov,matroska,webm|enable_drefs;0|use_absolute_path;0')

    def test_real_self_contained_mp4_still_decodes(self):
        with tempfile.TemporaryDirectory() as folder:
            source = Path(folder) / 'recording.mp4'
            writer = cv2.VideoWriter(str(source), cv2.VideoWriter_fourcc(*'mp4v'), 24, (64, 64))
            self.assertTrue(writer.isOpened())
            for _ in range(24):
                writer.write(np.zeros((64, 64, 3), np.uint8))
            writer.release()
            upload = source.with_suffix('.upload')
            source.rename(upload)
            frames, duration, size, _ = sample_video(upload)
            self.assertEqual(size, (64, 64))
            self.assertTrue(frames)
            self.assertAlmostEqual(duration, 1)


if __name__ == '__main__':
    unittest.main()
