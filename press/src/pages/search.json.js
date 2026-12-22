import {entries} from '../lib/library.js'
const raw=import.meta.glob('../content/*.{md,mdx}',{query:'?raw',import:'default',eager:true})
export const GET=()=>Response.json(entries.map(({url,title,tag,id,intro})=>({title,tag,url,intro,text:(raw['../content/'+id+'.md']||raw['../content/'+id+'.mdx']).replace(/^[\s\S]*?\n---\n/,'').replace(/^import .*$/gm,'').replace(/<[^>]*>/g,'')})))
