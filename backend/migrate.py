"""Import only preset scenes from the previous echo response on stdin."""
import json
import sys
from datetime import datetime

from app import INKS, PHASES, album, initialize


def migrate(feed):
    known = {f'山海 · {phase} · {ink} · {weather}': (p, i, rain)
             for p, phase in PHASES.items() for i, ink in INKS.items()
             for rain, weather in [(True, '细雨'), (False, '晴')]}
    rows = []
    for item in feed['items']:
        if not isinstance(item, dict):
            continue
        key = known.get(str(item.get('text')))
        if key:
            try:
                stamp = datetime.strptime(str(item.get('created_at')), '%Y-%m-%d %H:%M:%S')
            except ValueError:
                continue
            rows.append((stamp, key))
    return sum(album(key, str(stamp))['added'] for stamp, key in sorted(rows))


if __name__ == '__main__':
    initialize()
    print('Imported scenes:', migrate(json.load(sys.stdin)))
