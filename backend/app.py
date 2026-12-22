"""Sounio's public scene archive and petal experiment. Run behind Caddy."""
import csv
import json
import os
import sqlite3
import threading
import time
from contextlib import closing
from datetime import datetime, timedelta, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

PREFIX = '/api/sounio/v1/'
ORIGIN = os.getenv('SITE_ORIGIN', 'https://sounio.github.io')
DATABASE = os.getenv('SCENES_DB', 'scenes.sqlite3')
CST = timezone(timedelta(hours=8))
PHASES = dict(dawn='清晨', day='白天', dusk='黄昏', night='深夜')
INKS = dict(cobalt='朱红与群青', jade='胭脂与孔雀绿', plum='橘黄与紫罗兰', quiet='柔和原色')
K_VALUES = (1, 3, 5, 7, 11, 15)


def initialize():
    with closing(sqlite3.connect(DATABASE)) as db:
        db.execute('PRAGMA journal_mode=WAL')
        db.execute('''CREATE TABLE IF NOT EXISTS scenes(
          phase TEXT NOT NULL, palette TEXT NOT NULL, raining INTEGER NOT NULL,
          created_at TEXT NOT NULL, UNIQUE(phase,palette,raining))''')


def scene(data):
    if (data.keys() != {'phase', 'palette', 'raining'}
            or type(data['raining']) is not bool
            or not isinstance(data['phase'], str) or data['phase'] not in PHASES
            or not isinstance(data['palette'], str) or data['palette'] not in INKS):
        raise ValueError
    return data['phase'], data['palette'], data['raining']


def album(key=None, stamp=None):
    with closing(sqlite3.connect(DATABASE)) as db, db:
        added = False
        if key:
            stamp = stamp or datetime.now(CST).strftime('%Y-%m-%d %H:%M:%S')
            added = db.execute('INSERT INTO scenes VALUES(?,?,?,?) ON CONFLICT DO NOTHING',
                               (*key, stamp)).rowcount == 1
        db.row_factory = sqlite3.Row
        rows = db.execute('SELECT * FROM scenes ORDER BY created_at DESC, rowid DESC')
        return dict(added=added, items=[dict(r, raining=bool(r['raining'])) for r in rows])


# Work in millimeters so distances that tie have identical ranks in JS and Python.
with Path(__file__).with_name('iris.csv').open() as f:
    reader = csv.reader(f)
    next(reader)
    SAMPLES = [(round(float(a)*10), round(float(b)*10), int(c)) for _, _, a, b, c in reader]


def neighbors(x, y, skip=None):
    pairs = sorted(((x-a)**2 + (y-b)**2, i) for i, (a, b, _) in enumerate(SAMPLES)
                   if i != skip)
    return [SAMPLES[i][2] for _, i in pairs[:max(K_VALUES)]]


def predict(labels, k):
    votes = [labels[:k].count(i) for i in range(3)]
    winner = next(i for i in labels[:k] if votes[i] == max(votes))
    return winner, votes


def scores():
    correct = dict.fromkeys(K_VALUES, 0)
    for i, (x, y, label) in enumerate(SAMPLES):
        labels = neighbors(x, y, i)
        for k in K_VALUES:
            correct[k] += int(predict(labels, k)[0] == label)
    return correct


CORRECT = scores()


def iris(data):
    if data.keys() != {'length', 'width', 'k'}:
        raise ValueError
    x, y, k = (data[i] for i in ('length', 'width', 'k'))
    if (type(k) is not int or k not in K_VALUES
            or any(type(v) not in (int, float) for v in (x, y))
            or not (.5 <= x <= 7 and 0 <= y <= 2.6)
            or any(round(v*10) != v*10 for v in (x, y))):
        raise ValueError
    label, votes = predict(neighbors(round(x*10), round(y*10)), k)
    return dict(label=label, votes=votes, k=k, correct=CORRECT[k], total=len(SAMPLES))


class Server(ThreadingHTTPServer):
    slots = threading.BoundedSemaphore(12)

    def process_request(self, request, address):
        self.slots.acquire()
        request.settimeout(6)
        try:
            super().process_request(request, address)
        except Exception:
            self.slots.release()
            raise

    def process_request_thread(self, request, address):
        try:
            super().process_request_thread(request, address)
        finally:
            self.slots.release()


class API(BaseHTTPRequestHandler):
    server_version = 'Sounio'
    sys_version = ''
    lock = threading.Lock()
    writes = []

    def log_message(self, *args):
        pass

    def reply(self, status, data=None):
        body = json.dumps(data, separators=(',', ':')).encode() if data is not None else b''
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Vary', 'Origin')
        self.send_header('Cache-Control', 'no-store')
        if self.headers.get('Origin') == ORIGIN:
            self.send_header('Access-Control-Allow-Origin', ORIGIN)
            self.send_header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type')
            self.send_header('Access-Control-Max-Age', '600')
        self.end_headers()
        self.wfile.write(body)

    def dispatch(self):
        if self.headers.get('Origin', ORIGIN) != ORIGIN:
            return self.reply(403, {'error': 'origin'})
        resource = self.path.removeprefix(PREFIX)
        if not self.path.startswith(PREFIX) or resource not in ('health', 'album', 'iris'):
            return self.reply(404, {'error': 'unknown'})
        if self.command == 'OPTIONS':
            return self.reply(204)
        if self.command == 'GET':
            if resource == 'health':
                return self.reply(200, dict(ok=True, scenes=len(album()['items'])))
            if resource == 'album':
                return self.reply(200, album())
        if self.command != 'POST' or resource == 'health':
            return self.reply(405, {'error': 'method'})
        if self.headers.get_content_type() != 'application/json':
            return self.reply(415, {'error': 'json_only'})
        size = int(self.headers.get('Content-Length', '0'))
        if not 0 < size <= 512 or self.headers.get('Transfer-Encoding'):
            return self.reply(413, {'error': 'size'})
        data = json.loads(self.rfile.read(size))
        if not isinstance(data, dict):
            raise ValueError
        with self.lock:
            now = time.monotonic()
            self.writes[:] = [t for t in self.writes if now-t < 10]
            if len(self.writes) >= 80:
                return self.reply(429, {'error': 'slow_down'})
            self.writes.append(now)
        if resource == 'iris':
            return self.reply(200, iris(data))
        result = album(scene(data))
        self.reply(201 if result['added'] else 200, result)

    def handle_api(self):
        try:
            self.dispatch()
        except (ValueError, RecursionError):
            self.reply(400, {'error': 'invalid'})
        except sqlite3.Error:
            self.reply(503, {'error': 'database'})

    do_OPTIONS = do_GET = do_POST = handle_api


if __name__ == '__main__':
    initialize()
    Server((os.getenv('BIND', '127.0.0.1'), int(os.getenv('PORT', '8080'))), API).serve_forever()
