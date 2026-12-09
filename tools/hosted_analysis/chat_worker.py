"""One bounded provider call, only dispatched after hosted identity/quota checks."""
import json
from pathlib import Path
import sys


def main():
    from chat_provider import respond
    from core import Rejected
    from chat import payload_value, checked_result
    payload, _digest = payload_value(json.loads(Path(sys.argv[1]).read_text()))
    try:
        result = respond(payload)
        output = {'ok': True, 'result': checked_result(result, payload)}
    except Rejected as error:
        output = {'ok': False, 'code': error.code}
    Path(sys.argv[2]).write_text(json.dumps(output, allow_nan=False))


if __name__ == '__main__':
    main()
