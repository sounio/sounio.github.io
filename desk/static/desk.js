'use strict';
const el=id=>document.getElementById(id);
function notice(text,error=false){
 el('message').textContent=text;
 el('message').toggleAttribute('data-error',error);
}
async function api(path,data){
 const form=data instanceof FormData;
 const res=await fetch('/studio/'+path,{cache:'no-store',method:data?'POST':'GET',
   headers:{'X-Desk':'1',...form?{}:{'Content-Type':'application/json'}},
   body:form?data:JSON.stringify(data)});
 if(!res.ok){
  const msg={401:path==='login'?'密钥不正确。':'登录已过期，请先导出稿件再重新登录。',
   409:'另一处已更新这篇稿件。请导出当前文字，再刷新页面。',
   413:'图片过大或数量超限，请换一张小图。',429:'请稍等两分钟再试。'}[res.status];
  throw Error(msg||'操作未完成，请检查输入或网络。')
 }
 return res.json()
}
if(el('login')){
 el('login').onsubmit=async e=>{
  e.preventDefault();
  try{await api('login',{key:el('password').value.trim()});el('password').value='';location.reload()}
  catch(err){notice(err.message,true)}
 }
}else{
 const fields=['title','kind','intro','tag','body'];
 let current={},notes=[],dirty=false,timer,locked=false,change=0;
 const values=()=>Object.fromEntries(fields.map(k=>[k,el(k).value]));
 const wordCount=()=>el('count').textContent=el('body').value.replace(/\s/g,'').length+' 字';
 const label=n=>n.public?(n.changed?'有未发布的修改':'已发布'):'草稿';
 function render(){
  const list=el('shelf');
  list.replaceChildren();
  const q=el('filter').value.trim().toLowerCase();
  for(const n of notes){
   if(![n.title,n.tag,n.kind,n.intro].join(' ').toLowerCase().includes(q))continue;
   const b=document.createElement('button'),title=document.createElement('strong'),info=document.createElement('small');
   title.textContent=n.title||'无题';
   info.textContent=label(n)+' · '+n.kind+' · '+n.updated.slice(5,10);
   b.append(title,info); b.setAttribute('aria-current',String(n.id===current.id));
   b.onclick=()=>task(async()=>{await flush();load(await api('private/notes/'+n.id))});
   list.append(b)
  }
  if(!list.children.length)list.textContent=q?'没有匹配的稿件。':'保存的稿件会出现在这里。';
  el('withdraw').hidden=el('live').hidden=!current.public;
  el('live').href='/studio/read/'+current.id+'/';
  el('discard').hidden=!current.id||current.public;
  el('publish').textContent=current.public?'更新发布':'发布'
 }
 function setPreview(on){
  el('write').hidden=on; el('proof').hidden=!on;
  el('preview').textContent=on?'继续编辑':'预览'
 }
 function load(data={}){
  current=data; dirty=false; change++;
  for(const k of fields)el(k).value=data[k]||(k==='kind'?'文章':'');
  setPreview(false);render();wordCount();
  notice(data.id?label(data):'新稿件');
  document.querySelector('aside').classList.remove('open')
 }
 function edit(){
  dirty=true;change++;wordCount();notice('尚未保存');schedule()
 }
 function schedule(){
  clearTimeout(timer);
  timer=setTimeout(()=>{if(!locked&&dirty)task(flush,true)},1400)
 }
 function accept(note){
  current=note;notes=[note,...notes.filter(n=>n.id!==note.id)];render()
 }
 async function flush(){
  clearTimeout(timer);
  while(dirty){
   const version=change;
   notice('正在保存…');
   const note=await api('private/save',{id:current.id,rev:current.rev,...values()});
   accept(note);
   dirty=version!==change;
   if(!dirty)notice('已保存 '+note.updated.slice(11,16))
  }
 }
 async function task(fn,editable=false){
  if(locked){notice('正在处理，请稍后再试。');return}
  locked=true;
  if(!editable)fields.forEach(k=>el(k).disabled=true);
  try{await fn()}
  catch(e){notice(e.message||'连接失败，请重试。',true)}
  finally{locked=false;fields.forEach(k=>el(k).disabled=false)}
 }
 fields.forEach(k=>el(k).oninput=edit);
 el('save').onclick=()=>task(async()=>{if(!dirty)return notice('没有待保存的修改');await flush()});
 el('create').onclick=()=>task(async()=>{await flush();load()});
 el('shelfButton').onclick=()=>document.querySelector('aside').classList.toggle('open');
 el('filter').oninput=render;
 el('logout').onclick=()=>task(async()=>{await flush();await api('logout',{});location.reload()});
 el('preview').onclick=()=>task(async()=>{
  if(!el('proof').hidden)return setPreview(false);
  await flush();
  const v=values(),article=el('proof');
  const result=await api('private/preview',v);
  article.querySelector('small').textContent=[v.kind,v.tag].join('　');
  article.querySelector('h1').textContent=v.title||'无题';
  article.querySelector('.intro').textContent=v.intro;
  article.querySelector('.prose').innerHTML=result.html;
  setPreview(true)
 });
 for(const [action,prompt] of Object.entries({publish:'将当前版本公开到主站？',withdraw:'从主站撤回并保留为私人草稿？',discard:'永久删除这份草稿及其插图？'})){
  el(action).onclick=()=>task(async()=>{
   if(action==='publish'&&(!el('title').value.trim()||!el('body').value.trim()))return notice('请先写标题和正文。',true);
   if(!confirm(prompt+'\n'+(el('title').value||'无题')))return;
   await flush();
   const result=await api('private/notes/'+current.id+'/'+action,{rev:current.rev});
   if(action==='discard'){notes=notes.filter(n=>n.id!==current.id);load()}
   else{accept(result);notice(action==='publish'?'已公开发布':'已撤回，保留草稿')}
  })
 }
 const body=el('body');
 function insert(value){
  body.setRangeText(value,body.selectionStart,body.selectionEnd,'end');edit();body.focus()
 }
 const selected=()=>body.value.slice(body.selectionStart,body.selectionEnd);
 document.querySelectorAll('[data-text]').forEach(b=>b.onclick=()=>{
  if(!locked)insert(b.dataset.text.replace(/小标题|重点|引用|链接/,s=>selected()||s))
 });
 el('code').onclick=()=>{if(!locked)insert('\n```\n'+(selected()||'')+'\n```\n')};
 el('image').onclick=()=>{if(!locked)el('photo').click()};
 el('photo').onchange=()=>task(async()=>{
  const file=el('photo').files[0]; if(!file)return;
  el('photo').value='';
  if(!current.id)dirty=true;
  await flush();
  const form=new FormData();form.append('photo',file);notice('正在处理图片…');
  const img=await api('private/image/'+current.id,form);
  insert('\n![插图]('+img.src+')\n');await flush()
 });
 el('export').onclick=()=>{
  const v=values(),link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob(['# '+v.title+'\n\n'+v.intro+'\n\n'+v.body],{type:'text/markdown'}));
  link.download=(v.title||'无题')+'.md';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),2000)
 };
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue=''}});
 window.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key==='s'){e.preventDefault();el('save').click()}});
 task(async()=>{notes=await api('private/notes');load()})
}
