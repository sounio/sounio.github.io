import {posts,origin} from '../lib/library.js'
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
export function GET(){
 const items=posts.map(p=>'<item><title>'+esc(p.title)+'</title><description>'+esc(p.intro)+'</description><link>'+origin+p.url+'</link><guid>'+origin+p.url+'</guid><pubDate>'+new Date(p.date).toUTCString()+'</pubDate></item>').join('')
 return new Response('<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>Sounio</title><link>'+origin+'/</link><description>软件实验、视觉创作与学习笔记</description>'+items+'</channel></rss>',{headers:{'Content-Type':'application/rss+xml'}})
}
