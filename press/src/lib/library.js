const files = import.meta.glob('../content/*.{md,mdx}', { eager: true });
export const entries = Object.entries(files).flatMap(([file, mod])=>{
 const data=mod.frontmatter;
 if(data.draft)return [];
 const id=file.split('/').pop().split('.')[0];
 if(!/^[a-z0-9-]+$/.test(id)||!['作品','文章','关于'].includes(data.kind)||!data.title||!data.intro||!/^\d{4}-\d{2}-\d{2}$/.test(data.date))throw new Error(file);
 const url=(data.kind==='作品'?'/projects/':data.kind==='文章'?'/writing/':'/')+id+'/';
 return [{...data,id,url,Content:mod.Content,heads:mod.getHeadings().filter(h=>h.depth===2),text:mod.rawContent?.()||''}];
}).sort((a,b)=>b.date.localeCompare(a.date));
export const posts=entries.filter(e=>e.kind!=='关于');
export const links=Object.fromEntries(posts.map(p=>[p.id,p.url]));
export const origin='https://sounio.github.io';
