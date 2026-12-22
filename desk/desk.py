"""Single-author desk. Only explicit published snapshots cross the public boundary."""
from datetime import datetime, timezone, timedelta
from email.utils import format_datetime
from hashlib import sha256
from io import BytesIO
import json
import os
import re
import secrets
import sqlite3
import threading
import time
import xml.etree.ElementTree as xml

from flask import Flask, abort, g, jsonify, make_response, render_template, request
from markdown_it import MarkdownIt
from PIL import Image, ImageOps

BASE = '/studio'
SITE = os.getenv('PUBLIC_SITE', 'https://sounio.github.io')
ORIGIN = os.getenv('DESK_ORIGIN', 'https://35-212-223-44.sslip.io')
DIGEST = os.environ['DESK_DIGEST']
if not re.fullmatch('[0-9a-f]{64}', DIGEST):
    raise RuntimeError('Set DESK_DIGEST to the verifier of a random 256-bit key')
COOKIE = '__Host-sounio' if ORIGIN.startswith('https:') else 'dev-sounio'
DB = os.getenv('DESK_DB', 'desk.sqlite')
CST = timezone(timedelta(hours=8))
app = Flask(__name__, static_url_path=BASE+'/static')
app.config.update(MAX_CONTENT_LENGTH=8*1024*1024)
md = MarkdownIt('commonmark', {'html': False, 'breaks': True})
image_lock = threading.Lock()


def now():
    return datetime.now(CST).isoformat(timespec='seconds')


def digest(value):
    return sha256(value.encode()).hexdigest()


def db():
    if not hasattr(g, 'conn'):
        g.conn = sqlite3.connect(DB, timeout=8)
        g.conn.row_factory = sqlite3.Row
    return g.conn


@app.teardown_appcontext
def close(_):
    if hasattr(g, 'conn'):
        g.conn.close()


with app.app_context():
    db().executescript('''
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS notes(
        id TEXT PRIMARY KEY, draft TEXT NOT NULL, rev INTEGER NOT NULL,
        updated TEXT NOT NULL, live TEXT, posted TEXT, live_rev INTEGER);
    CREATE TABLE IF NOT EXISTS photos(
        id TEXT PRIMARY KEY, owner TEXT NOT NULL, webp BLOB NOT NULL,
        visible INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS sessions(
        hash TEXT PRIMARY KEY, expires INTEGER NOT NULL, verifier TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS attempts(at INTEGER NOT NULL);
    ''')


def authorized():
    value = request.cookies.get(COOKIE)
    return bool(value and db().execute(
        'SELECT 1 FROM sessions WHERE hash=? AND expires>? AND verifier=?',
        (digest(value), time.time(), DIGEST)).fetchone())


@app.before_request
def guard():
    if request.method == 'POST':
        if request.headers.get('Origin') != ORIGIN or request.headers.get('X-Desk') != '1':
            abort(403)
        if request.endpoint != 'login' and not authorized():
            abort(401)
    if request.path.startswith(BASE+'/private/') and request.method != 'POST' and not authorized():
        abort(401)


@app.after_request
def protect(r):
    r.headers.update({
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Frame-Options': 'DENY',
        'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': "default-src 'self'; img-src 'self'; object-src 'none'; "
                                   "base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
    })
    if request.endpoint in ('catalog', 'feed'):
        r.headers['Access-Control-Allow-Origin'] = SITE
    if request.endpoint not in ('article', 'feed'):
        r.headers['X-Robots-Tag'] = 'noindex, nofollow'
    return r


def payload():
    if not request.is_json or not request.content_length or request.content_length > 500000:
        abort(400)
    obj = request.get_json()
    if not isinstance(obj, dict):
        abort(400)
    return obj


@app.get(BASE+'/health')
def health():
    db().execute('SELECT id FROM notes LIMIT 1')
    return jsonify(ok=True)


@app.get(BASE+'/')
def home():
    return render_template('desk.html', site=SITE, signed=authorized())


@app.post(BASE+'/login')
def login():
    key = payload().get('key')
    if not isinstance(key, str) or len(key) > 128:
        abort(400)
    ts = int(time.time())
    with db() as conn:
        conn.execute('DELETE FROM attempts WHERE at<?', (ts-120,))
        if conn.execute('SELECT count(*) FROM attempts').fetchone()[0] >= 15:
            return jsonify(error='wait'), 429
        if not secrets.compare_digest(digest(key), DIGEST):
            conn.execute('INSERT INTO attempts VALUES(?)', (ts,))
            return jsonify(error='key'), 401
        value = secrets.token_urlsafe(32)
        conn.execute('DELETE FROM sessions WHERE expires<? OR verifier!=?', (ts,DIGEST))
        conn.execute('INSERT INTO sessions VALUES(?,?,?)', (digest(value), ts+43200, DIGEST))
    response = jsonify(ok=True)
    response.set_cookie(COOKIE, value, secure=COOKIE.startswith('__Host-'), httponly=True,
                        samesite='Strict', path='/', max_age=43200)
    return response


@app.post(BASE+'/logout')
def logout():
    with db() as conn:
        conn.execute('DELETE FROM sessions WHERE hash=?', (digest(request.cookies[COOKIE]),))
    response = jsonify(ok=True)
    response.delete_cookie(COOKIE, secure=COOKIE.startswith('__Host-'), httponly=True, samesite='Strict')
    return response


def note(row, full=True):
    data = json.loads(row['draft'])
    if not full:
        del data['body']
    return dict(data, id=row['id'], rev=row['rev'], updated=row['updated'],
                public=bool(row['live_rev']), changed=row['rev'] != row['live_rev'])


def fetch(uid):
    row = db().execute('SELECT * FROM notes WHERE id=?', (uid,)).fetchone()
    if not row:
        abort(404)
    return row


@app.get(BASE+'/private/notes')
def notes():
    return jsonify([note(r, False) for r in db().execute('SELECT * FROM notes ORDER BY updated DESC,rowid DESC')])


@app.get(BASE+'/private/notes/<uid>')
def load(uid):
    return jsonify(note(fetch(uid)))


def fields(data):
    result = {}
    for key, limit in (('title',100),('intro',300),('kind',2),('tag',24),('body',80000)):
        value = data.get(key)
        if not isinstance(value, str) or len(value)>limit or '\x00' in value:
            abort(400)
        result[key] = value
    if result['kind'] not in ('文章','作品','近况'):
        abort(400)
    return result


@app.post(BASE+'/private/save')
def save():
    data = payload()
    raw = json.dumps(fields(data), ensure_ascii=False)
    uid = data.get('id')
    with db() as conn:
        if uid is None:
            uid = secrets.token_hex(10)
            conn.execute('INSERT INTO notes(id,draft,rev,updated) VALUES(?,?,1,?)',(uid,raw,now()))
        else:
            if not isinstance(uid,str) or type(data.get('rev')) is not int:
                abort(400)
            count = conn.execute('UPDATE notes SET draft=?,rev=rev+1,updated=? WHERE id=? AND rev=?',
                                 (raw,now(),uid,data['rev'])).rowcount
            if count != 1:
                abort(409)
        return jsonify(note(fetch(uid)))


@app.post(BASE+'/private/preview')
def preview():
    data = fields(payload())
    return jsonify(html=md.render(data['body']))


@app.post(BASE+'/private/notes/<uid>/<action>')
def change(uid,action):
    rev = payload().get('rev')
    with db() as conn:
        conn.execute('BEGIN IMMEDIATE')
        row = fetch(uid)
        if type(rev) is not int or row['rev'] != rev:
            abort(409)
        doc = json.loads(row['draft'])
        if action == 'publish':
            if not doc['title'].strip() or not doc['body'].strip():
                abort(400)
            conn.execute('''UPDATE notes SET live=draft,posted=COALESCE(posted,?),
                         rev=rev+1,live_rev=rev+1,updated=? WHERE id=?''',(now(),now(),uid))
        elif action == 'withdraw':
            conn.execute('UPDATE notes SET live=NULL,live_rev=NULL,posted=NULL,rev=rev+1 WHERE id=?',(uid,))
        elif action == 'discard' and row['live'] is None:
            conn.execute('DELETE FROM photos WHERE owner=?',(uid,))
            conn.execute('DELETE FROM notes WHERE id=?',(uid,))
            return jsonify(ok=True)
        else:
            abort(400)
        conn.execute('UPDATE photos SET visible=0 WHERE owner=?',(uid,))
        if action == 'publish':
            photos = []
            for token in md.parse(doc['body']):
                for child in token.children or []:
                    if child.type == 'image':
                        match = re.fullmatch('/studio/images/([0-9a-f]{32})', child.attrGet('src') or '')
                        if match:
                            photos.append((uid,match[1]))
            conn.executemany('UPDATE photos SET visible=1 WHERE owner=? AND id=?', photos)
        return jsonify(note(fetch(uid)))


@app.post(BASE+'/private/image/<uid>')
def upload(uid):
    fetch(uid)
    file = request.files.get('photo')
    if not file:
        abort(400)
    with image_lock:
        try:
            with Image.open(file.stream,formats=('JPEG','PNG','WEBP')) as im:
                if im.width*im.height>16_000_000:
                    abort(413)
                im.thumbnail((1920,1920))
                pic = ImageOps.exif_transpose(im).convert('RGBA')
                pic.info.clear()
                out = BytesIO()
                pic.save(out,format='WEBP',quality=84)
        except (ValueError,OSError,Image.DecompressionBombError):
            abort(400)
    iid = secrets.token_hex(16)
    with db() as conn:
        conn.execute('BEGIN IMMEDIATE')
        fetch(uid)
        if conn.execute('SELECT count(*) FROM photos WHERE owner=?',(uid,)).fetchone()[0]>=40:
            abort(413)
        conn.execute('INSERT INTO photos(id,owner,webp) VALUES(?,?,?)',(iid,uid,out.getvalue()))
    return jsonify(src=BASE+'/images/'+iid)


@app.get(BASE+'/images/<iid>')
def photo(iid):
    img = db().execute('SELECT webp FROM photos WHERE id=? AND (visible=1 OR ?)',(iid,authorized())).fetchone()
    if not img:
        abort(404)
    response = make_response(img[0])
    response.mimetype = 'image/webp'
    return response


def published():
    for row in db().execute('SELECT id,live,posted FROM notes WHERE live IS NOT NULL ORDER BY posted DESC,rowid DESC'):
        item = json.loads(row['live'])
        body = item.pop('body')
        yield dict(item,id=row['id'],url=ORIGIN+BASE+'/read/'+row['id']+'/',
                   date=row['posted'][:10],posted=row['posted'],text=body[:1200])


@app.get(BASE+'/index.json')
def catalog():
    return jsonify(list(published()))


@app.get(BASE+'/read/<uid>/')
def article(uid):
    row = fetch(uid)
    if row['live'] is None:
        abort(404)
    data = json.loads(row['live'])
    return render_template('read.html',site=SITE,doc=data,date=row['posted'][:10],
                           html=md.render(data['body']))


@app.get(BASE+'/feed.xml')
def feed():
    root = xml.Element('rss',version='2.0')
    channel = xml.SubElement(root,'channel')
    xml.SubElement(channel,'title').text = 'Sounio · 写作台'
    xml.SubElement(channel,'link').text = SITE
    xml.SubElement(channel,'description').text = '文章、作品与近况'
    for item in published():
        node = xml.SubElement(channel,'item')
        for k,v in [('title',item['title']),('link',item['url']),('guid',item['url']),
                    ('description',item['intro']),('pubDate',format_datetime(datetime.fromisoformat(item['posted'])))]:
            xml.SubElement(node,k).text = v
    return app.response_class(xml.tostring(root,encoding='utf-8'),mimetype='application/rss+xml')
