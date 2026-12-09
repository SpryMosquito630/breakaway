"""Offline media fixtures and actual ffprobe/ffmpeg evidence. No network or provider calls.

Run: python3 tools/replay_analysis/compatibility_lab.py --output output/compatibility-lab
Results describe this ffmpeg decoder only, not iOS/Android/browser support.
"""
import argparse
import json
import subprocess
from pathlib import Path


def command(args):
    return subprocess.run(args, capture_output=True, text=True)


def inspect(path):
    probe = command(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', str(path)])
    metadata = json.loads(probe.stdout) if probe.returncode == 0 else {}
    streams = [s for s in metadata.get('streams', []) if s.get('codec_type') == 'video']
    decode = command(['ffmpeg', '-v', 'error', '-i', str(path), '-map', '0:v:0', '-f', 'null', '-'])
    duration = float(metadata.get('format', {}).get('duration', 0))
    return {'file': path.name, 'bytes': path.stat().st_size, 'probe_ok': probe.returncode == 0,
            'duration_seconds': duration, 'video_streams': [{k:s.get(k) for k in ['codec_name','width','height','avg_frame_rate','side_data_list']} for s in streams],
            'decode_ok': decode.returncode == 0, 'analysis_duration_allowed': bool(streams) and 0 < duration <= 30.05,
            'error': (decode.stderr or probe.stderr).strip()[:600]}


def generate(output):
    output.mkdir(parents=True, exist_ok=True)
    specs = [('landscape.mp4',192,108,1.4,'libx264'), ('portrait.mp4',108,192,1.4,'libx264'),
             ('short.mp4',192,108,0.2,'libx264'), ('near-limit.mp4',192,108,30,'libx264'),
             ('too-long.mp4',192,108,30.2,'libx264'), ('vp9.webm',192,108,1.4,'libvpx-vp9')]
    for name,width,height,duration,codec in specs:
        result = command(['ffmpeg','-y','-v','error','-f','lavfi','-i',f'testsrc2=size={width}x{height}:rate=30:duration={duration}', '-an','-c:v',codec,'-pix_fmt','yuv420p',str(output/name)])
        if result.returncode: raise RuntimeError(result.stderr)
    result = command(['ffmpeg','-y','-v','error','-display_rotation','90','-i',str(output/'landscape.mp4'),'-c','copy',str(output/'rotated.mp4')])
    if result.returncode: raise RuntimeError(result.stderr)
    result = command(['ffmpeg','-y','-v','error','-f','lavfi','-i','sine=frequency=440:duration=1','-c:a','aac',str(output/'audio-only.mp4')])
    if result.returncode: raise RuntimeError(result.stderr)
    (output/'corrupt.mp4').write_bytes(b'not a video')
    (output/'truncated.mp4').write_bytes((output/'landscape.mp4').read_bytes()[:100])
    rows = [inspect(output/name) for name in [s[0] for s in specs]+['rotated.mp4','audio-only.mp4','corrupt.mp4','truncated.mp4']]
    expected = {'landscape.mp4':True,'portrait.mp4':True,'short.mp4':True,'near-limit.mp4':True,'too-long.mp4':True,'vp9.webm':True,'rotated.mp4':True,'audio-only.mp4':False,'corrupt.mp4':False,'truncated.mp4':False}
    for row in rows:
        if row['decode_ok'] != expected[row['file']]: raise AssertionError(row)
    if next(row for row in rows if row['file']=='too-long.mp4')['analysis_duration_allowed']: raise AssertionError('Long clip accepted')
    report = {'scope':'Actual ffprobe metadata and ffmpeg full decode; no claim of mobile/browser codec support.', 'fixtures':rows}
    (output/'report.json').write_text(json.dumps(report,indent=2)+'\n')
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--output',type=Path,default=Path('output/compatibility-lab'))
    options = parser.parse_args()
    result = generate(options.output)
    print(f"Verified {len(result['fixtures'])} offline media fixtures. Report: {options.output/'report.json'}")
