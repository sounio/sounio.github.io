import sharp from 'sharp'
import {readFile} from 'node:fs/promises'
import path from 'node:path'
import {entries} from '../../lib/library.js'
export function getStaticPaths(){
 return [{id:'index',title:'文章与作品',plate:'canvas-sea'},...entries].map(({id,title,plate})=>({params:{id},props:{title,plate}}))
}
export async function GET({props:{title,plate}}){
 const src=await readFile('src/Wordmark.astro','utf8')
 const logo=await sharp(Buffer.from(src.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="300" height="81" ').replace('currentColor','#322017'))).png().toBuffer();
 const picture=await sharp('public/plates/'+(plate||'canvas-sea')+'.webp').resize(436).removeAlpha().png().toBuffer()
 const label=await sharp({text:{text:title.replaceAll('&','&amp;').replaceAll('<','&lt;'),font:'Noto Serif SC ExtraLight 42',fontfile:path.resolve('src/lib/cover.ttf'),width:574,wrap:'word-char',rgba:true,spacing:14}}).tint('#47271c').png().toBuffer()
 const img=await sharp({create:{width:1200,height:630,channels:3,background:'#fcf7ed'}}).composite([{input:logo,top:133,left:94},{input:label,top:330,left:94},{input:picture,top:92,left:696,blend:'multiply'}]).jpeg({quality:91}).toBuffer()
 return new Response(img,{headers:{'Content-Type':'image/jpeg'}})
}
