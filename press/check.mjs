import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
const get=file=>fs.readFileSync('dist/'+file,'utf8')
const home=get('index.html'),index=JSON.parse(get('search.json'))
const feed=get('feed.xml'),sitemap=get('sitemap.xml')
assert.equal(new Set(index.map(p=>p.url)).size,index.length)
for(const p of index){
 const html=get(p.url+'index.html')
 assert(html.includes('rel="canonical" href="https://sounio.github.io'+p.url+'"'))
 assert(sitemap.includes(p.url))
 if(/^\/(writing|projects)\//.test(p.url)){
  assert(home.includes('href="'+p.url+'"'));assert(feed.includes(p.url))
 }
 const img=html.match(/property="og:image" content="https:\/\/sounio.github.io([^"]+)"/)[1]
 assert(fs.statSync('dist'+img).size>8000)
 for(const [,link] of html.matchAll(/(?:href|src)="(\/[^"#]*)/g)){
  if(!fs.existsSync('dist/old'))continue
  assert(fs.existsSync('dist'+link),p.url+' missing '+link)
 }
}
assert.equal(get('writing/canvas-sea/index.html').match(/class="step"/g).length,7)
assert(!home.includes('data-petals='))
console.log('Verified',index.length,'content pages, covers, sitemap, feed and internal links')
