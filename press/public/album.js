(()=>{
 const get=id=>document.getElementById(id);
 const modal=get('album'), save=get('saveSky'), reload=get('reloadSky'), copy=get('copySky');
 const notice=get('cloudNote'), prints=get('prints'), caption=get('captionSky');
 const endpoint=(document.querySelector('meta[name=sounio-api]')?.content || 'https://35-212-223-44.sslip.io/api/sounio/v1')+'/album';
 const times={dawn:'清晨',day:'白天',dusk:'黄昏',night:'深夜'};
 const inks={cobalt:'朱红与群青',jade:'胭脂与孔雀绿',plum:'橘黄与紫罗兰',quiet:'柔和原色'};
 const nameOf=v=>[times[v.phase],inks[v.palette],v.raining?'细雨':'晴'].join(' · ');
 const record=v=>'山海 · '+nameOf(v);
 const url=v=>new URL('/?'+new URLSearchParams({phase:v.phase,palette:v.palette,rain:v.raining?'1':'0'}),location.href).href;
 const valid=v=>v && Object.hasOwn(times,v.phase) && Object.hasOwn(inks,v.palette) && typeof v.raining==='boolean';
 let draft, busy=false, saving=false, items=[];
 function render(){
  prints.replaceChildren();
  const seen=new Set();
  for(const v of items){
   if(!valid(v)||seen.has(record(v)))continue;
   seen.add(record(v));
   const link=document.createElement('a'), chip=document.createElement('i'),time=document.createElement('time');
   chip.dataset.palette=v.palette;chip.setAttribute('aria-hidden','true');
   link.href=url(v);
   if(/^\d{4}-\d\d-\d\d \d\d:\d\d/.test(v.created_at))time.textContent=v.created_at.slice(5,16);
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
  const {phase,palette,raining}=draft;
  try{
   const res=await fetch(endpoint,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal,
    ...(write?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({phase,palette,raining})}:{})});
   if(!res.ok)throw Error(String(res.status));
   const data=await res.json();
   if(!Array.isArray(data.items)||write&&!data.items.some(r=>valid(r)&&record(r)===record(draft)))throw Error('unconfirmed');
   items=data.items;render();notice.textContent=write?(data.added?'已存入云端':'画册中已有此景'):'已收录 '+items.length+' / 32 景'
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
  get('detailsSky').textContent=(draft.between?'过渡中的光线按最接近的时段保存。':'')+'仅公开时段、配色和雨景设置。相同的风景只收录一次。';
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
