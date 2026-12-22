import concurrent.futures
import http.client
import itertools
import json
from pathlib import Path
import tempfile
import threading
import unittest

import app
from migrate import migrate


class TestAPI(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        app.DATABASE = str(Path(folder.name)/'test.db')
        app.API.writes.clear()
        app.initialize()
        server = app.Server(('127.0.0.1', 0), app.API)
        self.port = server.server_port
        self.addCleanup(server.server_close)
        self.addCleanup(server.shutdown)
        threading.Thread(target=server.serve_forever, args=(0.02,), daemon=True).start()

    def call(self, path='album', data=None, method=None, origin=app.ORIGIN):
        c = http.client.HTTPConnection('127.0.0.1', self.port, timeout=5)
        try:
            body = json.dumps(data) if data is not None else None
            c.request(method or ('POST' if body else 'GET'), app.PREFIX+path, body,
                      {'Origin': origin, 'Content-Type': 'application/json'})
            r = c.getresponse()
            self.assertEqual(r.getheader('Access-Control-Allow-Origin'),
                             app.ORIGIN if origin == app.ORIGIN else None)
            return r.status, json.loads(r.read() or b'{}')
        finally:
            c.close()

    def test_duplicate(self):
        data = dict(phase='day', palette='jade', raining=True)
        with concurrent.futures.ThreadPoolExecutor(6) as pool:
            codes = list(pool.map(lambda _: self.call(data=data)[0], range(12)))
        self.assertEqual(sorted(codes), [200]*11+[201])
        self.assertEqual(self.call('health')[1]['scenes'], 1)

    def test_capacity(self):
        for p, i, r in itertools.product(app.PHASES, app.INKS, [True, False]):
            self.assertEqual(self.call(data=dict(phase=p, palette=i, raining=r))[0], 201)
        app.initialize()
        self.assertEqual(len(self.call()[1]['items']), 32)

    def test_migration(self):
        item = dict(text='山海 · 黄昏 · 朱红与群青 · 晴', created_at='2026-12-22 15:12:39')
        feed = dict(items=[item, dict(item, text='非画册记录'), dict(item, created_at='bad')])
        self.assertEqual(migrate(feed), 1)
        self.assertEqual(migrate(feed), 0)
        self.assertEqual(self.call()[1]['items'], [dict(phase='dusk', palette='cobalt',
                         raining=False, created_at=item['created_at'])])

    def test_invalid(self):
        self.assertEqual(self.call(method='OPTIONS')[0], 204)
        self.assertEqual(self.call(origin='https://example.org', data={})[0], 403)
        self.assertEqual(self.call(data='x'*600)[0], 413)
        data = dict(phase='night', palette='jade', raining=False)
        for bad in [[], dict(data, raining=1), dict(data, palette=[]), dict(data, text='hi')]:
            self.assertEqual(self.call(data=bad)[0], 400)
        self.assertEqual(self.call()[1]['items'], [])

    def test_iris(self):
        data = dict(length=1.4, width=0.2, k=5)
        self.assertEqual(self.call('iris', data), (200, dict(label=0, k=5, votes=[5,0,0],
                                                           correct=144, total=150)))
        for k in app.K_VALUES:
            res = self.call('iris', dict(data, k=k))[1]
            self.assertEqual(sum(res['votes']), k)
            self.assertEqual(res['correct'], 143 if k == 1 else 144)
        for bad in [dict(data,k=True), dict(data,k=4), dict(data,width=float('nan')),
                    dict(data,length=0.49), dict(data,width=8)]:
            self.assertEqual(self.call('iris', bad)[0], 400)

    def test_limit(self):
        app.API.writes[:] = [app.time.monotonic()] * 80
        self.assertEqual(self.call(data={})[0], 429)
        self.assertEqual(self.call()[0], 200)
