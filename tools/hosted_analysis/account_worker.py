"""Isolated OpenAI account worker; inherited Gemini settings never select a provider."""
import json
import os
from pathlib import Path
import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'replay_analysis'))
from coaching import CoachingError, respond
from dispatch_gate import before_provider


def main():
    os.environ.pop('GEMINI_API_KEY', None)
    mode, source, output = sys.argv[1:4]
    gate = before_provider if '--dispatch-gate' in sys.argv[4:] else None
    try:
        if mode == 'chat':
            payload = json.loads(Path(source).read_text())
            result = respond([{'type': 'input_text', 'text': payload['message']}], payload['context'], history=payload['history'], before_dispatch=gate)
        else:
            from coaching_worker import joints
            selection = None
            if '--target' in sys.argv:
                selection = json.loads(Path(sys.argv[sys.argv.index('--target') + 1]).read_text())
            if mode == 'pose':
                result = joints(source, selection=selection)
            else:
                from shot_review import review
                result = review(source, authorized=True, selection=selection, provider='openai', before_dispatch=gate)
                if '--include-pose' in sys.argv:
                    try:
                        result['pose'] = joints(source, selection=selection)
                    except Exception:
                        result['pose'] = None
        value = {'ok': True, 'result': result}
    except CoachingError as error:
        # Legacy clients treat target_ambiguous as invalidating the entire AI
        # review. An unselected optional overlay cannot identify a subject, but
        # this says nothing about an already validated visual technique review.
        code = 'tracking_ambiguous' if mode == 'pose' and selection is None and error.code == 'target_ambiguous' else error.code
        value = {'ok': False, 'code': code}
    except Exception:
        value = {'ok': False, 'code': 'analysis_failed'}
    Path(output).write_text(json.dumps(value, allow_nan=False))


if __name__ == '__main__':
    main()
