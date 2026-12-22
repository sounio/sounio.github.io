import os
import tempfile
import unittest
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from secrets import token_urlsafe
from PIL import Image

folder = tempfile.TemporaryDirectory()
key = token_urlsafe(32)
os.environ.update(DESK_DB=folder.name+'/tmp.sqlite', DESK_DIGEST=sha256(key.encode()).hexdigest())
from desk import app, ORIGIN, SITE

headers={'Origin':ORIGIN,'X-Desk':'1'}


class Desk(unittest.TestCase):
    def setUp(self):
        self.writer=app.test_client()
        self.guest=app.test_client()
        r=self.post('login',dict(key=key))
        self.assertIn('HttpOnly',r.headers['Set-Cookie'])
        self.assertIn('SameSite=Strict',r.headers['Set-Cookie'])
        self.base=dict(title='Test',kind='文章',intro='Intro',tag='tag',body='Private')

    def post(self,path,data,status=200):
        r=self.writer.post('/studio/'+path,json=data,headers=headers)
        self.assertEqual(r.status_code,status)
        return r

    def test_guard(self):
        self.assertEqual(self.guest.get('/studio/private/notes').status_code,401)
        self.assertEqual(self.guest.post('/studio/private/save',json=self.base,headers=headers).status_code,401)
        self.assertEqual(self.writer.post('/studio/private/save',json=self.base,headers={'Origin':SITE,'X-Desk':'1'}).status_code,403)
        self.post('logout',{})
        self.assertEqual(self.writer.get('/studio/private/notes').status_code,401)
        self.post('login',dict(key='bad'),401)

    def test_publication(self):
        n=self.post('private/save',self.base).json
        path='private/notes/'+n['id']+'/'
        url='/studio/read/'+n['id']+'/'
        self.assertEqual(self.guest.get(url).status_code,404)
        self.assertNotIn('Private',self.guest.get('/studio/index.json').text)
        live=self.post(path+'publish',n).json
        self.assertIn('Private',self.guest.get(url).text)
        self.post('private/save',n,409)
        revision=self.post('private/save',dict(live,body='Revision')).json
        self.assertTrue(revision['changed'])
        self.assertNotIn('Revision',self.guest.get(url).text)
        self.assertNotIn('Revision',self.guest.get('/studio/index.json').text)
        self.assertIn(url,self.guest.get('/studio/feed.xml').text)
        self.post(path+'discard',revision,400)
        draft=self.post(path+'withdraw',revision).json
        self.assertEqual(self.guest.get(url).status_code,404)
        self.post(path+'discard',draft)

    def test_markup(self):
        result=self.post('private/preview',dict(self.base,body='## Test\n<script>alert(1)</script>')).json['html']
        self.assertIn('<h2>',result)
        self.assertNotIn('<script>',result)
        self.assertIn("frame-ancestors 'none'",self.writer.get('/studio/').headers['Content-Security-Policy'])

    def test_image(self):
        n=self.post('private/save',self.base).json
        image=BytesIO()
        Image.new('RGB',(48,20)).save(image,'PNG')
        image.seek(0)
        src=self.writer.post('/studio/private/image/'+n['id'],data={'photo':(image,'t.png')},headers=headers).json['src']
        self.assertEqual(self.guest.get(src).status_code,404)
        self.assertEqual(self.writer.get(src).mimetype,'image/webp')
        saved=self.post('private/save',dict(n,body=f'![x]({src})')).json
        path='private/notes/'+n['id']+'/'
        live=self.post(path+'publish',saved).json
        self.assertEqual(self.guest.get(src).status_code,200)
        self.post(path+'withdraw',live)
        self.assertEqual(self.guest.get(src).status_code,404)
