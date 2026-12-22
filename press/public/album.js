(()=>{
 const get=id=>document.getElementById(id);
 const modal=get('album'), save=get('saveSky'), reload=get('reloadSky'), copy=get('copySky');
 const notice=get('cloudNote'), prints=get('prints'), caption=get('captionSky');
 const endpoint='https://35-212-223-44.sslip.io/api/echo';
 const times={dawn:'清晨',day:'白天',dusk:'黄昏',night:'深夜'};
 const inks={cobalt:'朱红与群青',jade:'胭脂与孔雀绿',plum:'橘黄与紫罗兰',quiet:'柔和原色'};
 const nameOf=v=>[times[v.phase],inks[v.palette],v.raining?'细雨':'晴'].join(' · ');
 const record=v=>'山海 · '+nameOf(v);
 const url=v=>new URL('/?'+new URLSearchParams({phase:v.phase,palette:v.palette,rain:v.raining?'1':'0'}),location.href).href;
 // The shared feed accepts free text. Only render exact, known combinations.
 const known=new Map();
 for(const phase in times)for(const palette in inks)for(const raining of [false,true]){
  const v={phase,palette,raining};known.set(record(v),v)
 }
 let draft, busy=false, saving=false, items=[];
 function render(){
  prints.replaceChildren();
  const seen=new Set();
  for(const row of items){
   const v=known.get(row?.text);
   if(!v||seen.has(row.text))continue;
   seen.add(row.text);
   const link=document.createElement('a'), chip=document.createElement('i'),time=document.createElement('time');
   chip.dataset.palette=v.palette;chip.setAttribute('aria-hidden','true');
   link.href=url(v);
   if(/^\d{4}-\d\d-\d\d \d\d:\d\d/.test(row.created_at))time.textContent=row.created_at.slice(5,16);
   link.append(chip,document.createTextNode(nameOf(v)),time);prints.append(link)
  }
  if(!seen.size)prints.textContent='画册里还没有风景。';
  const exists=seen.has(record(draft));
  save.disabled=exists;
  save.textContent=exists?'画册中已有此景':'存入公共画册'
 }
 async function syncCloud(write=false){
  if(busy)return;
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),15000);
  busy=true;saving=write;save.disabled=reload.disabled=true;
  notice.textContent=write?'正在保存…':'正在读取…';
  const text=record(draft);
  try{
   const res=await fetch(endpoint,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,
    ...(write?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text})}:{})});
   if(!res.ok)throw Error(String(res.status));
   const data=await res.json();
   if(!Array.isArray(data.items)||write&&(data.echo!==text||!data.items.some(r=>r.text===text)))throw Error('unconfirmed');
   items=data.items;render();notice.textContent=write?'已存入云端':'已从云端更新'
  }catch(e){
   const limited=e.message==='429';
   notice.textContent=limited?'请求太频繁，请稍后刷新':write?'未确认是否保存，请刷新查看':'暂时无法连接，请稍后刷新';
   if(!prints.children.length)prints.textContent='仍可复制当前风景的链接。'
  }finally{
   clearTimeout(timer);busy=false;saving=false;reload.disabled=false
  }
 }
 function preview(){
  draft=window.sounioView();
  caption.textContent=nameOf(draft);
  get('detailsSky').textContent=(draft.between?'过渡中的光线按最接近的时段保存。':'')+'仅公开时段、配色和雨景设置。画册与实验台共用最近 20 条记录。';
  const a=get('proof'), b=get('land'), c=a.getContext('2d');
  a.width=Math.min(b.width,1100);a.height=Math.round(a.width*b.height/b.width);
  c.drawImage(b,0,0,a.width,a.height);c.drawImage(get('air'),0,0,a.width,a.height)
 }
 document.querySelectorAll('[data-album]').forEach(el=>el.onclick=()=>{
  if(!saving)preview();
  copy.textContent='复制链接';
  modal.showModal();modal.scrollTop=0;
  if(!busy)syncCloud()
 });
 get('shut').onclick=()=>modal.close();
 modal.onclick=e=>{if(e.target===modal&&e.clientX!==0){
  const b=modal.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)modal.close()
 }};
 save.onclick=()=>syncCloud(true);reload.onclick=()=>syncCloud();
 copy.onclick=async()=>{
  const link=url(draft);
  try{await navigator.clipboard.writeText(link);copy.textContent='链接已复制'}
  catch{window.prompt('复制风景链接',link)}
 };
})();
