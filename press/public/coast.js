
const $=s=>document.querySelector(s),reduce=matchMedia('(prefers-reduced-motion: reduce)');
const {sin,cos,PI,abs,exp,sqrt,min,max,pow,floor}=Math;
const land=$('#land')||document.createElement('canvas'),air=$('#air')||document.createElement('canvas'),g=land.getContext('2d'),a=air.getContext('2d');
const keys=['dawn','day','dusk','night'];
// Paper, ink, muted, horizon, sun, far, middle, near, reflection, link, water, ripple, pine.
const quiet=[
 ['fff4ec','3a2823','775749','ffc89b','ef8056','ada3bb','c77c63','496a67','d37b52','9b4026','8ebdbc','407979','2f4642'],
 ['fdf9ef','33251f','715b50','ffe5b1','eb982f','9caeb5','c89352','34655d','cf762b','984121','78b8ba','306e76','253f3c'],
 ['fcf6e9','33251f','756156','ffc580','d95030','a28ba4','d47443','395854','cf522c','994221','91afb0','396d71','263c39'],
 ['141b31','f7ebda','d6bca9','b5654c','ffe3ad','85627c','63434e','263e46','f1b578','ffba8d','436376','8fa9b3','14282d']
].map(row=>row.map(hex=>hex.match(/../g).map(c=>parseInt(c,16))));
// Keep the paper and type stable. These inks affect only the landscape and accents.
const inks={
 cobalt:[
  'ffd3a1 ff6956 e5afad 9297be 515c88 e45c33 abd3d8 406f9d 34345f',
  'ffe9b6 ffa31b 9abac6 2196aa 12558a ec8526 50bad3 0f68aa 10375d',
  'ffac33 f13b17 f78b55 426ec0 172e78 f24b18 5489cf 173ca4 142654',
  '6963a5 ffefc4 675391 304481 101f49 ffcb80 254689 88b4ef 0b1430'
 ],
 jade:[
  'ffd2b3 ff6971 e8a9a4 7eaba7 2c6768 ce5032 93d5cb 13716d 163d42',
  'ffdf99 ff7527 eb9951 14a898 04625e e44127 5ec9ad 00655d 04483f',
  'ff9a75 f52448 ff906c 009486 005755 f83239 4bc4b1 007774 033f40',
  '487492 ffe8b1 af3d56 007975 064144 ffad8b 067977 7acfb6 002e34'
 ],
 plum:[
  'ffbfb9 ff8b4c e6a7b4 ad8abd 74548c f45c12 c999ce 783699 452063',
  'ffe394 ff9114 f67851 9363ac 513292 f46b16 a29cd9 4a409a 462676',
  'ffb446 ff6e00 f54a4f 8046aa 43247a f94812 a87dcc 67389b 411858',
  '765385 ffd581 be3554 693197 392465 ffaa41 6c51a2 bca5e9 211542'
 ]
};
const palettes={quiet};
for(const [name,rows] of Object.entries(inks)){
 palettes[name]=quiet.map((base,i)=>{
  const row=base.slice();
  rows[i].split(' ').forEach((hex,j)=>{
   const k=[3,4,5,6,7,8,10,11,12][j];
   row[k]=hex.match(/../g).map(c=>parseInt(c,16))
  });
  return row
 })
}
const query=new URLSearchParams(location.search);
const askedPhase=query.get('phase');
if(keys.includes(askedPhase))keep('mode',askedPhase);
if(query.get('rain')==='1'||query.get('rain')==='0')keep('rain',query.get('rain'));
const requested=query.get('palette')||recall('palette');
let palette=Object.hasOwn(palettes,requested)?requested:'cobalt',pal=palettes[palette];
const clamp=x=>max(0,min(1,x)),smooth=x=>clamp(x)**2*(3-2*clamp(x));
const rgb=(c,alpha=1)=>'rgba('+c.map(Math.round).join(',')+','+alpha+')';
const mix=(c,b,u)=>c.map((v,i)=>v+(b[i]-v)*u);
let w,h,d,y,x,r,seed,t=Number(recall("boat"))||0,swells,stars,cache=[],weights,colors,mode=keys.includes(askedPhase)?askedPhase:recall('mode')||'auto';
let playing=!reduce.matches&&recall('paused')!=='1',reading=!!$('#reader'),visible=true,graphOn=!reduce.matches,graphTime=0;
let contour,discGrain,orbY,orbR,blend,frame,prev=0;
function rnd(){return (seed=seed*16807%2147483647)/2147483647}
function atTime(hour){
 const stops=[[0,3],[4.6,3],[6,0],[7.5,0],[9.7,1],[15,1],[17.3,2],[18.6,2],[20.5,3],[24,3]];
 for(let j=1;j<stops.length;j++){
  const [b,id]=stops[j],[lo,from]=stops[j-1];
  if(hour<=b){const out=[0,0,0,0],v=smooth((hour-lo)/(b-lo));out[from]+=1-v;out[id]+=v;return out}
 }
}
function target(){
 const date=new Date();
 return mode==='auto'?atTime(date.getHours()+date.getMinutes()/60):keys.map(id=>+(id===mode));
}
function makePaper(){
 const tile=document.createElement('canvas'),n=672;
 tile.width=tile.height=n;
 const ctx=tile.getContext('2d'),pixels=ctx.createImageData(n,n);
 seed=61929;
 for(let i=0;i<pixels.data.length;i+=4){
  const v=rnd()+rnd()-1,light=v>0;
  pixels.data[i]=light?255:85;pixels.data[i+1]=light?243:51;
  pixels.data[i+2]=light?213:23;pixels.data[i+3]=abs(v)*155;
 }
 ctx.putImageData(pixels,0,0);
 for(let k=0;k<1950;k++){
  const ox=rnd()*n,oy=rnd()*n,angle=PI*rnd(),len=2+22*rnd()**3;
  const dx=cos(angle)*len,dy=sin(angle)*len;
  ctx.lineWidth=.35+1.55*rnd();ctx.strokeStyle=rnd()<.58?'#4922088a':'#fff7e5ad';
  ctx.beginPath();ctx.moveTo(ox,oy);ctx.quadraticCurveTo(ox+dx*.48+1.5,oy+dy*.51-1,ox+dx,oy+dy);ctx.stroke();
 }
 tile.toBlob(blob=>{if(blob)document.body.style.setProperty('--fibres','url('+URL.createObjectURL(blob)+')')})
}
// A fixed cut of the coast with ridges, scored slopes and small wind-shaped trees.
function coast(ctx,inkSet){
 const [paper,ink,,haze,,far,mid,near]=inkSet,night=inkSet===pal[3];
 const month=new Date().getMonth(),season=floor(((month+1)%12)/3);
 const sparse=style==='B', level=sparse?.55:style==='C'?1.12:1;
 const tint=[[153,149,151],[153,164,98],[200,146,49],[177,71,28]][season];
 const falloff=w<620?.82:1;
 seed=7923;
 function tree(X,Y,H,s){
  ctx.save();ctx.translate(X,Y);ctx.scale(s*H,H);
  ctx.fillStyle=rgb(mix(near,inkSet[12],.85));ctx.strokeStyle=ctx.fillStyle;
  ctx.beginPath();ctx.moveTo(-.046,0);ctx.bezierCurveTo(-.05,-.45,.24,-.61,.15,-.93);ctx.bezierCurveTo(.29,-.59,.04,-.41,.041,0);ctx.fill();
  for(let j=0;j<8;j++){
   const cy=-.94+j*.078,dir=j%2?-1:1,dx=(j*.046+.09)*dir*(.6+rnd()),cx=.17+dx;
   ctx.lineWidth=.017;ctx.beginPath();ctx.moveTo(.14,cy+.15);ctx.lineTo(cx,cy);ctx.stroke();
   for(let k=0;k<21;k++){
    const u=rnd()-.5;
    ctx.beginPath();ctx.ellipse(cx+u*.37,cy+abs(u)*.12-rnd()*.055,.034+.06*rnd(),.018+.036*rnd(),-.14*dir,0,PI*2);ctx.fill()
   }
  }
  ctx.restore()
 }
 function ridge(side,extent,shape,tone,depth){
  const dir=side?-1:1,xx=u=>side?w-w*u*extent:w*u*extent;
  const H=min(h,w*.91)*level*falloff;
  const body=new Path2D(),points=[];
  const maxJ=Math.ceil(w*extent*d);
  body.moveTo(xx(0),y+.25);
  for(let j=0;j<=maxJ;j++){
   const u=j/maxJ,k=u*(shape.length-1),i=min(floor(k),shape.length-2),v=k-i;
   let height=shape[i]+(shape[i+1]-shape[i])*(v*.66+smooth(v)*.34);
   const phase=depth*3.27+side;
   for(let n=0;n<6;n++)height+=sin(k*4.52*pow(2.21,n)+phase*3.8*n)*(.004+depth*.002)*pow(.59,n)*(1-u);
   const px=xx(u),py=y-max(0,height+(rnd()-.5)*.006*(1-u))*H;
   body.lineTo(px,py);points.push(py);
   const index=Math.round(px*d);contour[index]=min(contour[index],py);
  }
  body.lineTo(xx(1),y+.25);body.closePath();
  const c=mix(tone,tint,(palette==="quiet"?1:.38)*(night?.036:[.125,.12,.05,.1][season]));
  const g=ctx.createLinearGradient(0,y-H*.19,0,y);
  g.addColorStop(0,rgb(c));g.addColorStop(1,rgb(mix(c,night?paper:haze,[.43,.19,.08][depth])));
  ctx.save();ctx.translate(dir*(depth+1)*.69,-1.35);ctx.fillStyle=rgb(mix(c,haze,.4),.69);ctx.fill(body);ctx.restore();
  ctx.save();ctx.fillStyle=g;ctx.fill(body);ctx.clip(body);
  const shadow=night?paper:depth===2||palette!=="quiet"?inkSet[12]:[67,30,22];
  // The veins on each escarpment are laid out in clusters, not uniform strokes.
  for(let group=0;group<shape.length;group++){
   const u=group/(shape.length-1),px=xx(u),py=points[Math.round(maxJ*u)]-H*.04;
   const len=(y-py)*(.4+rnd()*.85)*dir;
   const amount=floor(abs(len)*.8);
   ctx.strokeStyle=rgb(group%3?shadow:(night?mid:paper),.065+depth*.056);
   for(let i=0;i<amount;i++){
    const f=i/amount,ax=px+(f-.49)*len*.65;
    const end=ax+len*(.4+.58*f+.02*sin(i*.48));
    ctx.beginPath();ctx.moveTo(ax,py);
    ctx.bezierCurveTo(ax+len*.05,py+(y-py)*.44,ax+len*.56,py+(y-py)*.53,end,y+7);
    ctx.lineWidth=.45+rnd()*.74;ctx.stroke()
   }
  }
  for(let i=0;i<15;i++){
   ctx.strokeStyle=rgb(night?mid:paper,.054);
   ctx.lineWidth=.6;ctx.save();ctx.translate(dir*i*2,2+i*3.5);ctx.stroke(body);ctx.restore()
  }
  ctx.restore();
  if(depth===2&&!sparse){
   seed=side?776:55;
   for(let k=0;k<88;k++){
    const u=rnd()*.78;
    tree(xx(u),points[Math.round(maxJ*u)]+2,H*(.003+.024*rnd()**3)*(1-u),dir)
   }
   if(side&&style==='A'){
    for(const [u,sz] of [[.07,.087],[.16,.14],[.28,.066],[.47,.044]]){
     tree(xx(u),points[Math.round(maxJ*u)]+3,H*sz,dir)
    }
   }
  }
 }
 ridge(0,.68,[.088,.074,.101,.059,.063,.042,.049,.04,.064,.085,.055,.044,.026,.019,0],mix(far,paper,.22),0);
 ridge(1,.6,[.16,.147,.12,.15,.112,.089,.078,.102,.085,.041,.044,.028,.03,.02,0],far,0);
 ridge(0,.435,[.14,.113,.096,.108,.065,.054,.045,.024,.014,.021,0],mid,1);
 ridge(1,.338,[.267,.216,.206,.138,.142,.099,.093,.055,.037,.017,.019,0],mid,1);
 if(!sparse){
  ridge(0,.238,[.082,.073,.041,.038,.017,.019,.009,0],near,2);
  ridge(1,.159,[.217,.186,.17,.108,.096,.058,.024,.019,0],near,2)
 }
}
function atmosphere(c,time,W,H,waterY,night){
 c.save();
 const wind=sin(time*.31)*.14+.83;
 const span=(time/122+.415)%1;
 const size=min(33,W*.038,H*.059);
 const bx=(span*1.36-.18)*W,by=waterY+H*.033+sin(time*.92)*.82;
 if(style!=='B'&&bx>0&&bx<W){
  c.save();c.translate(bx,by);c.scale(size,size);
  c.globalAlpha=.83*(1-night*.75);c.fillStyle=rgb(colors[1]);
  c.rotate(.028*sin(time*.95));
  c.beginPath();c.moveTo(-.57,-.07);c.quadraticCurveTo(0,.014,.65,-.1);c.lineTo(.42,.068);c.lineTo(-.39,.072);c.fill();
  c.fillRect(-.09,-1.11,.022,1.11);
  c.fillStyle=rgb(mix(colors[palette==="quiet"?6:4],[255,255,245],weights[1]*.82));c.beginPath();c.moveTo(-.03,-1.09);c.quadraticCurveTo(.43*wind,-.63,.435,-.19);c.lineTo(-.03,-.144);c.fill();
  c.fillStyle=rgb(colors[7]);c.beginPath();c.moveTo(-.133,-.83);c.lineTo(-.45,-.14);c.lineTo(-.133,-.145);c.fill();
  c.fillStyle=rgb(colors[1]);
  for(let j=0;j<9;j++){c.globalAlpha=.24*(1-j/9);c.fillRect(-.42+sin(time+j)*.083,.14+j*.053,.8-j*.064,.024)}
  if(night){
   c.fillStyle='#ffbb58';c.globalAlpha=night*.95;
   c.beginPath();c.arc(-.1,-.22,.065,0,2*PI);c.fill();
   for(let j=0;j<7;j++){c.globalAlpha=night*(.66-j*.08);c.fillRect(-.14+.04*sin(time+j),.12+j*.08,.11,.035)}
  }
  c.restore()
 }
 const f=(time+7)%37;
 if(night>.2&&f<1.65){
  const sx=W*(.42+f*.18),sy=H*(.13+f*.13);
  const g=c.createLinearGradient(sx-W*.094,sy-H*.068,sx,sy);g.addColorStop(0,'#fff0cc00');g.addColorStop(1,'#fff2d6');
  c.strokeStyle=g;c.globalAlpha=night*sin(PI*f/1.65);c.beginPath();c.moveTo(sx-W*.094,sy-H*.068);c.lineTo(sx,sy);c.stroke()
 }
 if(raining){
  c.strokeStyle=rgb(colors[1]);c.globalAlpha=.18;c.lineWidth=.72;
  c.beginPath();
  for(let j=0;j<W*.24;j++){
   const u=(time*(.62+(j%7)*.065)+j*.731)%1;
   const sx=(W*(j*.618034%1)+W-62*u*wind)%W,sy=u*waterY;
   c.moveTo(sx,sy);c.lineTo(sx-1,sy+6+(j%7));
   if(u>.76){const yy=waterY+((j*.43)%1)*H*.17;c.moveTo(sx+15*(u-.76),yy);c.ellipse(sx,yy,15*(u-.76),4*(u-.76),0,0,PI*2)}
  }c.stroke()
 }
 c.restore()
}

const style=document.body.dataset.style;
let raining=query.has('rain')?query.get('rain')==='1':recall('rain')==='1',eddy=null;
if(!reading)$('#skyTouch').onclick=e=>{
 revealLink(e);
 if(!playing||reduce.matches)return;
 const b=air.getBoundingClientRect();eddy={x:e.clientX-b.left,y:max(y+8,e.clientY-b.top),start:t}
};
function scene(id){
 if(cache[id])return cache[id];
 const pic=document.createElement('canvas');pic.width=land.width;pic.height=land.height;
 const ctx=pic.getContext('2d',{willReadFrequently:true});ctx.scale(pic.width/w,pic.height/h);
 const [paper,ink,mute,haze,sun,far,mid,near]=pal[id],night=id===3;
 const gradient=ctx.createLinearGradient(0,0,0,h);
 // Pigment fades into the same paper below the waterline.
 const upper=[[224,193,212],[135,208,234],[255,156,91],[11,17,44]][id];
 const wash=palette==='quiet'?.62:1;
 gradient.addColorStop(0,rgb(mix(paper,upper,[.26,.38,.04,.8][id]*wash)));
 gradient.addColorStop(.36,rgb(mix(paper,upper,[.45,.53,.24,.18][id]*wash)));
 gradient.addColorStop(.717,rgb(mix(paper,haze,[.74,.48,.85,.8][id])));
 gradient.addColorStop(.718,rgb(mix(paper,haze,.43)));
 gradient.addColorStop(.769,rgb(mix(paper,pal[id][10],[.46,.65,.57,.7][id])));
 gradient.addColorStop(1,rgb(paper));
 ctx.fillStyle=gradient;ctx.fillRect(0,0,w+1,h+1);
 seed=20261;
 if(id===1||id===2){
  // Long woodcut strokes in daylight, thin, warm bands at sunset.
  const noon=id===1;
  for(let k=0;k<(noon?6:8);k++){
   const cx=(noon?[.07,.31,.49,.76,.9,1.05][k]:.08+.94*rnd())*w;
   const cy=h*(noon?[.54,.52,.34,.46,.28,.42][k]:.38+.24*rnd());
   const breadth=w*(.08+.10*rnd()),height=h*(noon?.033:.009);
   ctx.fillStyle=noon?'#fffcef':'#ffdf99';
   for(let i=0;i<165;i++){
    const v=rnd()*2-1,peak=1-abs(v);
    const top=peak*(.6+.4*sin(v*9+k)+.15*sin(v*20));
    ctx.globalAlpha=noon?.115:.075;
    ctx.beginPath();ctx.ellipse(cx+v*breadth,cy-height*(top*rnd()*2+.2*rnd()),breadth*(.04+.41*rnd())*peak,.5+rnd()*height*.12,0,0,PI*2);ctx.fill()
   }
  }
  ctx.globalAlpha=1
 }
 coast(ctx,pal[id]);
 const img=ctx.getImageData(0,0,pic.width,pic.height),data=img.data;
 seed=27353;
 for(let j=0;j<data.length;j+=4){
   const pixel=j/4, row=floor(pixel/pic.width)/d;
   const dark=row<y&&row>=contour[pixel%pic.width];
   const noise=(rnd()+rnd()-1)*(dark?(night?18:39):night?10:8)+(dark&&rnd()<.034?58:0);
   data[j]+=noise;data[j+1]+=noise;data[j+2]+=noise;
 }
 ctx.putImageData(img,0,0);cache[id]=pic;return pic;
}
function compose(vals){
 weights=vals;
 colors=pal[0].map((_,k)=>[0,1,2].map(i=>vals.reduce((sum,v,j)=>sum+v*pal[j][k][i],0)));
 const q=vals[3],dark=q>.565;
 const tone=dark?pal[3]:pal[2],css=document.body.style;
 css.setProperty('--pine',rgb(dark?tone[1]:mix(colors[12],[10,14,14],clamp(q*2))));
 css.setProperty('--paper',rgb(colors[0]));css.setProperty('--ink',rgb(dark?[255,251,242]:mix([40,26,21],[16,8,5],q)));
 css.setProperty('--muted',rgb(mix(tone[2],dark?[255,251,242]:[11,5,2],clamp(min(q,1-q)*2.6))));
 css.setProperty('--warm',rgb(dark?tone[8]:tone[4]));css.setProperty('--link',rgb(q>.3&&q<.8?(dark?[255,247,233]:[49,16,7]):tone[9]));
 css.setProperty('--rule',rgb(tone[1],.19));
 document.body.classList.toggle("dark",dark);
 if(reading&&!demo)return;
 let total=0;
 for(let j=0;j<4;j++){
  if(vals[j]<.00001)continue;
  total+=vals[j];g.globalAlpha=vals[j]/total;g.save();g.resetTransform();g.drawImage(scene(j),0,0);g.restore();
 }
 g.globalAlpha=1;
 // A moving horizon reference keeps the reflection directly under the light.
 const travel=offsets=>vals.reduce((v,s,i)=>v+s*offsets[i],0);
 x=w*travel(w<781?[.60,.72,.75,.74]:[.51,.63,.74,.81]);
 orbY=y-travel([r*.42,h*.414,r*.95,h*.382]);
 orbR=r*travel([.76,.66,1.07,.63]);
 g.save();
 if(q>.05){
  const glow=g.createRadialGradient(x,orbY,0,x,orbY,orbR*2.3);
  glow.addColorStop(0,rgb(colors[4],q*.22));glow.addColorStop(1,rgb(colors[4],0));
  g.fillStyle=glow;g.fillRect(x-orbR*2.3,orbY-orbR*2.3,orbR*4.6,orbR*4.6)
 }
 g.beginPath();g.arc(x,orbY,orbR,0,2*PI);g.clip();
 if(q>0){
  // A second disc cuts a crescent out of the moon without covering the sky.
  const dx=orbR*(2.1-1.49*q);
  g.beginPath();g.rect(x-orbR-2,orbY-orbR-2,orbR*2+4,orbR*2+4);
  g.moveTo(x+dx+orbR,orbY-orbR*.33);g.arc(x+dx,orbY-orbR*.33,orbR,0,PI*2);
  g.clip('evenodd')
 }
 g.beginPath();g.moveTo(x-orbR-2,0);
 for(let j=floor((x-orbR-2)*d);j<(x+orbR+2)*d;j++)g.lineTo(j/d,contour[j]);
 g.lineTo(x+orbR+2,0);g.closePath();g.clip();
 g.fillStyle=rgb(colors[4]);g.fillRect(x-orbR,orbY-orbR,orbR*2,orbR*2);
 g.globalAlpha=.84-.35*q;
 g.drawImage(discGrain,x-orbR,orbY-orbR,orbR*2,orbR*2);
 g.restore();
 if(reading){draw();chart()}else{draw();bank()}
}
function size(){
 w=reading?1060:land.clientWidth;h=reading?585:land.clientHeight;if(!w)return;d=min(2,max(1.3,devicePixelRatio),2880/w);
 for(const c of [land,air]){c.width=Math.round(w*d);c.height=Math.round(h*d);c.getContext('2d').scale(d,d)}
 cache=[];contour=new Float32Array(land.width+1).fill(h);y=Math.round(h*.717*d)/d;x=w*(style==="B"?.66:w<781?.724:.712);r=min(h*(w<781?.128:.163),w*.104)*(style==="B"?.66:1);
 seed=3481;
 discGrain=document.createElement('canvas');discGrain.width=discGrain.height=Math.ceil(2*r*d);
 const grain=discGrain.getContext('2d'),texture=grain.createImageData(discGrain.width,discGrain.height);
 for(let j=0;j<texture.data.length;j+=4){
  const v=rnd()+rnd()-1;
  texture.data[j]=texture.data[j+1]=texture.data[j+2]=v>0?255:0;
  texture.data[j+3]=abs(v)*76+(rnd()<.024?63:0)
 }
 grain.putImageData(texture,0,0);
 seed=5648;
 stars=Array.from({length:floor(w*.085)},()=>[rnd()*w,rnd()*y*.84,.28+rnd()**3*1.05,rnd()*PI*2]);
 // Sample the water in rows. Distant crests are closer and finer.
 const depth=h-y;
 const count=Math.round(min(74,depth*.48));
 swells=Array.from({length:count},(_,j)=>{
  const z=(j+.5)/count,q=z**1.56,spacing=(depth/count)*1.56*z**.56;
  const step=8+q*25,segments=[];
  for(let px=-step;px<w+step;px+=step*(.35+rnd()*1.45)){
   const len=step*(.32+1.6*rnd()**2);
   segments.push([px,len,.3+rnd()*.7,rnd()*.98]);
  }
  const spans=[];
  for(let left=-18;left<w+18;){
   const length=(54+q*86)*(1.05+rnd()*1.75);
   spans.push([left,length,rnd(),rnd()*PI*2]);left+=length;
  }
  return {q,spacing,phase:rnd()*PI*2,strength:rnd(),segments,spans}
 });
 compose(weights||target());
}
// The reflected coastline breaks along crests. All strokes in a row
// share its slow swell, with shorter ripples travelling across it.
function water(dawn,day,dusk,night){
 const breeze=1+.18*sin(t*.31);
 const depth=h-y,altitude=(y-orbY)/r;
 const width=orbR*max(.44,.86-.18*(altitude-1)),ink=rgb(colors[8]),rippleInk=rgb(colors[11]);
 const glimmer=rgb(mix(colors[4],[255,237,190],.62));
 const fade=1-.23*dawn+.38*day+.22*dusk;
 a.save();a.beginPath();a.rect(0,y+.6,w,depth);a.clip();
 for(const {q,spacing,phase,strength,segments,spans} of swells){
  const z=q*depth,angle=t*.64+.26*sin(t*.31)-31*sqrt(q)+.49*sin(q*41+t*.38);
  const heave=sin(angle)+.47*sin(angle*1.63-phase+t*.08);
  const crest=y+z+heave*spacing*.57;
  const drift=breeze*(.23+q)*(sin(phase+t*.49)*13+heave*8);
  const stretch=.89+.16*heave+.09*sin(t*.25+phase);
  const src=(y-2-z*stretch)*d;
  const taper=(1-q)**2;
  if(q<.7)for(const [left,length,sheen,delay] of spans){
   const ripple=sin(1.6*angle+delay+.42*t);
   const fleck=crest+spacing*.59*ripple;
   const sx=left-drift-ripple*(1+q*17);
   const srcY=src+(ripple+sheen-.5)*(2+q*11)*d;
   a.globalAlpha=(.19+strength*.21)*taper*(1-night*.25)*(.4+.6*sheen)*clamp((.7-q)*5);
   a.drawImage(land,sx*d,srcY,length*d,max(1,spacing*d*.92),left,fleck,length,max(.6,spacing*(.36+sheen*.61)));
  }
  const axis=x+width*((.08+q*.15)*heave+.12*sin(phase+t*.47));
  const spread=width*(.62+q*.3)*(.72+strength*.48)+4;
  const flash=(.54+.46*sin(phase+angle*.8))*(1-.89*q)*fade;
  for(const [px,len,weight,v] of segments){
   const slope=sin(px*.036+angle*1.15+v*.81);
   const offset=px+drift*.5+len*.28*slope;
   const dist=(offset+.5*len-axis)/spread;
   const light=abs(dist)<2.4?exp(-dist*dist*1.65):0;
   const intensity=(.15+.85*weight)*(.7+.3*slope);
   const alpha=(.22*(1-night*.64)*taper+light*flash*1.45)*intensity;
   if(alpha<.024)continue;
   const yy=crest+spacing*(.46*slope+v*.52);
   const l=len*(.82+.21*slope+.18*heave);
   const thick=(.52+spacing*.49)*(.42+.74*weight)*(.72+light*.56);
   a.fillStyle=light>.12?ink:rippleInk;a.globalAlpha=min(.88,alpha);
   a.beginPath();a.moveTo(offset,yy);
   a.quadraticCurveTo(offset+l*.64,yy-thick,offset+l,yy+thick*.1*slope);
   a.quadraticCurveTo(offset+l*.31,yy+thick*.76,offset,yy);a.fill();
   if(light>.21&&v>.52){
    a.fillStyle=glimmer;a.globalAlpha=min(.92,alpha*(night?1.3:.83));
    a.fillRect(offset+l*.23,yy-thick*.72,l*.56,.55+q*.85)
   }
  }
 }
 a.restore()
}
function draw(){
 a.clearRect(0,0,w,h);
 const [dawn,day,dusk,night]=weights;
 if(night){
  a.save();
  a.fillStyle='#ffe8c5';
  for(const [px,py,sz,p] of stars){
   if((px-x)**2+(py-orbY)**2<(orbR+3)**2)continue;
   a.globalAlpha=night*(.53+.3*cos(p+t*.64));
   a.beginPath();a.arc(px,py,sz,0,2*PI);a.fill();
  }
  a.restore()
 }
 if(dawn){
  for(let j=0;j<8;j++){
   const xx=w*(.5+.5*sin(j*27+t*.049)),yy=y-h*(.02+.049*(j%3));
   a.save();a.translate(xx,yy);a.scale(1,h*.042/(w*.36));
   const mist=a.createRadialGradient(0,0,0,0,0,w*.36);
   mist.addColorStop(0,'#fff5eb');mist.addColorStop(1,'#fff5eb00');
   a.fillStyle=mist;a.globalAlpha=dawn*.66;a.fillRect(-w*.36,-w*.36,w*.72,w*.72);a.restore();
  }
 }
 water(dawn,day,dusk,night);
 if(night){
  a.save();
  for(let j=0;j<26;j++){
   const u=(sin(j*432.47)*.5+.5),px=w*((j%3===0?.085:j%3===1?.21:.856)+.086*u);
   const warm=.5+.24*sin(j*13+t*.75);
   a.fillStyle=j%4?'#ffd07c':'#ff9554';
   a.globalAlpha=night*warm;
   a.fillRect(px,y-2-j%3,1.6,1.6);
   for(let k=0;k<6;k++){
    a.globalAlpha=night*warm*(.58-k*.088);
    a.fillRect(px-1+sin(j+k+t*.77)*1.1,y+1+k*h*.005,1.6+sin(k+j+t),.8)
   }
  }
  a.restore()
 }
 if(day){
  a.save();a.fillStyle='#ffffec';
  for(let i=0;i<95;i++){
   a.globalAlpha=day*.8*max(0,sin(i*18.4+t*1.25))**9;
   a.fillRect(w*((i*.382)%1),y+h*(.01+.135*((i*.421)%1)),1+(i%6)*1.4,1)
  }
  a.restore()
 }
 atmosphere(a,t,w,h,y,night);
 if(eddy&&t-eddy.start<2){
  a.strokeStyle=rgb(colors[8]);a.lineWidth=1;
  for(let k=0;k<3;k++){
   const f=(t-eddy.start-k*.14)/2;if(f<=0)continue;
   a.globalAlpha=(1-f)*.56;a.beginPath();a.ellipse(eddy.x,eddy.y,60*f,11*f,0,0,PI*2);a.stroke()
  }
 }
 a.fillStyle='#4b2c21';
 for(let i=0;i<4;i++){
  const u=(t/69+.17)%1,ox=w*(w<481?.255+.72*u:w<781?.535+.43*u:.464+.5*u)-r*[0,.37,.91,1.24][i];
  const oy=max(h*(w<481?.489:w<781?.467:.285),y-r*(1.8+sin(u*4)*.53+[0,.29,.06,.17][i]+.09*sin(t*.42+i)))+r*.06*i;
  const s=max(r,58)*[.123,.09,.075,.051][i],lift=sin(t*1.68+i*2)*.37-.3;
  a.save();a.globalAlpha=(1-night)*min(1,u*9,(1-u)*9)*min(1,max(0,(ox/w-(w<481?0:w<781?.51:.43))*30))*.92;a.translate(ox,oy);a.scale(s,s);a.rotate(.14*sin(t*.63+i));
  a.beginPath();a.moveTo(-1,lift);a.quadraticCurveTo(-.43,lift-.16,0,-.03);a.quadraticCurveTo(.42,lift-.23,1,lift-.13);
  a.quadraticCurveTo(.44,lift-.08,0,.16);a.quadraticCurveTo(-.41,lift-.02,-1,lift);a.fill();a.restore();
 }
 a.globalAlpha=1;
}

// The water fades first. A single dot picks up its reflection above the index.
const home=$('#home'),notes=$('#notes');
let scrollFrame=0;
function updateScrollScene(){
 scrollFrame=0;
 if(reading)return;
 const available=max(1,document.documentElement.scrollHeight-innerHeight);
 const p=reduce.matches||!playing?0:clamp(scrollY/min(available,h*.48,265));
 const rect=notes.getBoundingClientRect();
 const axis=clamp((x-rect.left)/rect.width);
 home.style.setProperty('--axis',(100*axis).toFixed(2)+'%');
 home.style.setProperty('--turn',(.84*smooth(p)).toFixed(4));
 home.style.setProperty('--lift',(-min(15,h*.022)*smooth(p)).toFixed(2)+'px');
 home.style.setProperty('--ink-scale',smooth((p-.18)/.82).toFixed(4));
 home.style.setProperty('--echo',smooth(p/.56).toFixed(4));
}
function scheduleScroll(){
 if(!scrollFrame&&!reading)scrollFrame=requestAnimationFrame(updateScrollScene)
}
addEventListener('scroll',scheduleScroll,{passive:true});
addEventListener('resize',scheduleScroll);
if(home)new ResizeObserver(scheduleScroll).observe(home);
const tabs=[...document.querySelectorAll('nav>button[aria-pressed]')];
const toggle=$('#toggle'),phase=$('#phase'),periods=$('#periods'),options=[...document.querySelectorAll('#periods [data-id]')];
const symbols=[
 '<circle cx="12" cy="12" r="9"/><path d="M12 6v6l4 2"/>',
 '<path d="M2 17h20M5 20h14M6 17a6 6 0 1 1 12 0M12 8V2m-3 3 3-3 3 3M3 10l2 2m16-2-2 2"/>',
 '<circle cx="12" cy="12" r="5"/><path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2"/>',
 '<path d="M2 17h20M5 20h14M6 17a6 6 0 1 1 12 0M12 2v6M9 5l3 3 3-3M3 10l2 2m16-2-2 2"/>',
 '<path d="M20.8 15A9 9 0 0 1 9 3.2 9 9 0 1 0 20.8 15Z"/>'
];
if(!reading)$('#rain').onclick=()=>{clearSceneQuery();raining=!raining;keep('rain',+raining);$('#rain').setAttribute('aria-pressed',raining);show(false);phase.focus({preventScroll:true});draw()};
function updateChoice(){
 options.forEach((b,i)=>{
  const active=b.dataset.id===mode;b.setAttribute('aria-pressed',active);
  if(active){$('#symbol').innerHTML=symbols[i];phase.title='切换时段 · '+b.textContent;phase.setAttribute('aria-label',phase.title)}
 });
}
function clearSceneQuery(){
 const u=new URL(location.href);
 if(!['phase','palette','rain'].some(k=>u.searchParams.has(k)))return;
 for(const k of ['phase','palette','rain'])u.searchParams.delete(k);
 history.replaceState(history.state,'',u)
}
function choose(id){
 if(id!=='auto'||mode!=='auto')clearSceneQuery();
 mode=id;keep('mode',mode);updateChoice();
 const goal=target();blend=null;
 if(!reduce.matches&&playing&&visible&&!reading&&weights.some((v,i)=>abs(v-goal[i])>.001)){
  goal.forEach((v,i)=>{if(v)scene(i)});
  blend={from:weights.slice(),to:goal,start:performance.now()};
 }else compose(goal);
 sync();
}
function show(open){
 periods.hidden=!open;phase.setAttribute('aria-expanded',open);
 if(open)$('#periods [data-id][aria-pressed=true]').focus({preventScroll:true});
}
if(!reading){
 phase.onclick=()=>show(periods.hidden);
 const swatches=[...periods.querySelectorAll('[data-palette]')];
 function selectInk(name){
  palette=name;pal=palettes[name];keep('palette',name);
  for(const el of swatches)el.setAttribute('aria-pressed',el.dataset.palette===name);
  for(const opt of options.slice(1))opt.style.setProperty('--disc',rgb(pal[keys.indexOf(opt.dataset.id)][4]))
 }
 selectInk(palette);
 swatches.forEach(el=>el.onclick=()=>{
  selectInk(el.dataset.palette);
  clearSceneQuery();
  blend=null;cache=[];compose(target());sync()
 })
}
options.forEach(b=>b.onclick=()=>{show(false);phase.focus({preventScroll:true});choose(b.dataset.id)});
document.addEventListener('pointerdown',e=>{if(!reading&&!e.target.closest('.choice'))show(false)});
document.addEventListener('focusin',e=>{if(!reading&&!e.target.closest('.choice'))show(false)});
document.addEventListener('keydown',e=>{
 if(periods&&!periods.hidden){
  if(e.key==='Escape'){show(false);phase.focus()}
  if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
   const horizontal=e.key==='ArrowLeft'||e.key==='ArrowRight';
   const buttons=[...periods.querySelectorAll(horizontal?'[data-palette]':'button')];
   const advance=e.key==='ArrowDown'||e.key==='ArrowRight';
   e.preventDefault();buttons[(buttons.indexOf(document.activeElement)+(advance?1:buttons.length-1))%buttons.length].focus()
  }
 }else if(e.key==='Escape'&&reading)$('#back').click();
});
const demo=$('#demo'),amount=$('#amount'),freeze=$('#freeze');
const list=[...document.querySelectorAll('#notes li')];
const pages=[...document.querySelectorAll('#reader>section')];
const steps=[...document.querySelectorAll('.step')];
let current=pages[0]?.dataset.page||'',step=0,lastChart=0;
function chart(){
 if(current!=='canvas-sea')return;
 const W=demo.clientWidth,H=demo.clientHeight,D=min(devicePixelRatio,2);
 if(!W||!H)return;
 if(demo.width!==Math.round(W*D)||demo.height!==Math.round(H*D)){
  demo.width=Math.round(W*D);demo.height=Math.round(H*D)
 }
 const c=demo.getContext('2d');
 c.setTransform(D,0,0,D,0,0);c.clearRect(0,0,W,H);
 if(step===6){
  const rw=min(land.width,land.height*W/H),rh=rw*H/W;
  if(graphOn){t+=lastChart;lastChart=0;draw()}
  for(const layer of [land,air])c.drawImage(layer,(land.width-rw)*.71,(land.height-rh)*.84,rw,rh,0,0,W,H);
  return
 }
 c.lineWidth=1.3;c.strokeStyle=rgb(colors[8]);c.fillStyle=rgb(colors[4]);
 const rows=step<3?1:step===3?9:24;
 if(step===5){c.beginPath();c.arc(W*.68,H*.235,H*.114,0,PI*2);c.fill()}
 for(let j=0;j<rows;j++){
  const z=j/max(1,rows-1),pers=step>=4;
  const base=rows===1?H*.5:pers?H*(.4+.5*z*z):H*(.16+.68*z);
  const A=H*(step===0?0:rows===1?.17:pers?.005+.036*z:.028);
  const curve=u=>{
   const k=u*PI*4,ph=j*.51;
   const shape=sin(k-graphTime+ph)+(step>1?amount.value/100*sin(k*2.7+1.4*graphTime-ph):0);
   return base-shape*A;
  };
  c.beginPath();c.moveTo(0,curve(0));
  for(let xx=2;xx<W+2;xx+=2)c.lineTo(xx,curve(xx/W));
  c.globalAlpha=pers?.3+.6*z:realOpacity(j);c.stroke();
  if(rows===1){c.lineTo(W,H);c.lineTo(0,H);c.globalAlpha=.085;c.fill()}
  if(step===5){
   c.fillStyle=rgb(colors[8]);c.globalAlpha=.6;
   const u=.68+.04*sin(j+graphTime);
   c.fillRect(W*u-W*.04,curve(u),W*(.05+.048*sin(j*.81+graphTime)),1+z*2)
  }
 }
 c.globalAlpha=1;
 function realOpacity(j){return rows===1?1:.35+.58*j/rows}
}
function readScroll(){
 if(!reading)return;
 const progress=clamp(scrollY/max(1,document.documentElement.scrollHeight-innerHeight));
 $('#reader').style.setProperty('--read',progress*100+'%');
 const page=$('#reader>section:not([hidden])'),links=page.querySelectorAll('.contents a');
 let index=0;
 const limit=innerWidth<901&&innerHeight>520?innerHeight*.68:innerHeight*.5;
 page.querySelectorAll('h2').forEach((el,i)=>{if(el.getBoundingClientRect().top<limit)index=i});
 if(progress>=.999)index=max(0,links.length-1);
 links.forEach((el,i)=>el.classList.toggle('active',index===i));
 if(current==='canvas-sea'){
  const changed=step!==index;
  step=max(0,min(index,6));
  $('#counter').textContent=(step+1)+' / 7';
  $('#caption').textContent=steps[step].querySelector('h2').textContent;
  $('#experiment .adjust').hidden=step<2||step>5;
  if(changed){chart();sync()}
 }
}
addEventListener('scroll',readScroll,{passive:true});addEventListener('resize',readScroll);
document.querySelectorAll('.contents a').forEach(btn=>btn.onclick=e=>{
 e.preventDefault();
 const heads=btn.closest('section').querySelectorAll('h2');
 const target=heads[+btn.dataset.go];
 const offset=current==='canvas-sea'?(innerWidth<901&&innerHeight>520?$('#experiment').offsetHeight+80:innerHeight*.22):90;
 scrollTo({top:scrollY+target.getBoundingClientRect().top-offset,behavior:reduce.matches?'instant':'smooth'})
});
if(amount)amount.oninput=()=>{$('output').textContent=amount.value+'%';lastChart=0;chart()};
if(freeze)freeze.onclick=()=>{graphOn=!graphOn;sync()};
function tick(now){
 if(!prev)prev=now;
 if(now-prev>=15){
  const dt=min(75,now-prev)*.001;prev=now;
  if(reading){graphTime+=dt;lastChart=dt;if(step>0)chart()}
  else{
   if(playing)t+=dt;
   if(blend){
    const u=smooth((now-blend.start)/1250);
    compose(blend.from.map((v,i)=>v*(1-u)+blend.to[i]*u));if(u===1)blend=null;
   }else draw()
  }
 }
 frame=requestAnimationFrame(tick)
}
function sync(){
 scheduleScroll();cancelAnimationFrame(frame);prev=0;
 if(toggle)toggle.classList.toggle('off',!playing);
 if(toggle)toggle.title=playing?'暂停动画':'播放动画';if(toggle)toggle.setAttribute('aria-label',toggle.title);
 if(freeze)freeze.textContent=graphOn?'暂停':'播放';
 if(!document.hidden&&(reading?graphOn&&current==='canvas-sea'&&step>0:playing&&visible))frame=requestAnimationFrame(tick)
}
if(toggle)toggle.onclick=()=>{
 playing=!playing;keep('paused',+!playing);
 if(!playing&&blend){compose(blend.to);blend=null}
 sync()
};
reduce.onchange=()=>{playing=graphOn=!reduce.matches;if(!playing&&blend){compose(blend.to);blend=null}sync()};
function clock(){
 if(!document.hidden&&mode==='auto'&&!blend&&target().some((v,i)=>v!==weights[i]))choose('auto')
}
setInterval(clock,30000);document.addEventListener('visibilitychange',()=>{clock();sync()});
if(!reading)new IntersectionObserver(([e])=>{visible=e.isIntersecting;sync()}).observe(air);
if(!reading)new ResizeObserver(()=>{if(!reading&&(w!==land.clientWidth||h!==land.clientHeight))size()}).observe(land);
if(demo)new ResizeObserver(chart).observe(demo);

function recall(k){try{return sessionStorage.getItem('sounio.'+k)}catch{return null}}
function keep(k,v){try{sessionStorage.setItem('sounio.'+k,String(v))}catch{}}
let vanish;
function revealLink(e){
 const link=$('#seaLink'),rect=air.getBoundingClientRect();
 if(e.clientY-rect.top<y-14)return;
 link.style.left=min(w-100,max(100,e.clientX))+'px';
 link.classList.add('visible');clearTimeout(vanish);
 vanish=setTimeout(()=>link.classList.remove('visible'),6500)
}
function bank(){
 const c=$('#bank').getContext('2d');
 c.clearRect(0,0,880,180);seed=93;
 c.strokeStyle=rgb(colors[7]);c.fillStyle=rgb(colors[7]);
 for(let i=0;i<135;i++){
  const x=10+855*rnd(),z=1-abs(x-455)/455,Y=134+42*rnd()*z;
  c.globalAlpha=.13+rnd()*.47;c.lineWidth=1.5*rnd()+.5;
  c.beginPath();c.moveTo(x,Y);c.lineTo(x+60*rnd()*z,Y-.35);c.stroke()
 }
 for(let [x,r] of [[295,28],[425,63],[496,42],[568,23],[347,39],[636,14]]){
  c.globalAlpha=.75;c.beginPath();c.moveTo(x-r,139);
  c.bezierCurveTo(x-r*.72,141-r*.92,x+.46*r,136-r*.93,x+r,139);c.fill();
  c.strokeStyle=rgb(colors[0]);c.lineWidth=1;
  for(let j=-r*.56;j<r*.52;j+=4){
   c.beginPath();c.moveTo(x+j,143-r*.56+j*j/r*.68);c.lineTo(x+j-9*rnd(),138);c.stroke()
  }
 }
 c.strokeStyle=rgb(colors[7]);
 for(let i=0;i<46;i++){
  const X=i<28?380:542,r=(i<28?1:-1)*(rnd()-.25)*90,H=(i<28?125:85)*rnd()+14;
  c.globalAlpha=.4+.45*rnd();c.lineWidth=1.5+rnd();
  c.beginPath();c.moveTo(X,136);c.quadraticCurveTo(X+r*.25,135-H*.76,X+r,136-H);c.stroke();
  if(i%4===0){c.beginPath();c.ellipse(X+r,136-H,2.3,10,Math.atan2(r,H)*1.4,0,PI*2);c.fill()}
 }
}
// New posts are published independently. The static library stays usable offline.
async function journal(){
 const root=new URL('/studio/',document.querySelector('meta[name=sounio-api]').content);
 const res=await fetch(new URL('index.json',root),{credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
 if(!res.ok)throw Error('journal offline');
 const entries=await res.json();
 return entries.filter(n=>/^[0-9a-f]{20}$/.test(n.id)&&['文章','作品','近况'].includes(n.kind)).map(n=>({
  ...n,url:new URL('read/'+n.id+'/',root).href,tag:n.tag||n.kind
 }))
}
function catalogue(){
 const art=[...document.querySelectorAll('.plates img')];
 function select(id){art.forEach(el=>el.classList.toggle('show',el.dataset.id===id))}
 list.forEach(li=>{for(const evt of ['pointerenter','focusin'])li.addEventListener(evt,()=>select(li.dataset.id))});
 const filter=(n,scroll)=>{
  tabs.forEach((b,i)=>b.setAttribute('aria-pressed',n===i));
  $('main h2').textContent=n?tabs[n].textContent:'最近更新';
  list.forEach(li=>li.hidden=!!n&&li.dataset.kind!==tabs[n].textContent);
  select(list.find(li=>!li.hidden)?.dataset.id);
  if(scroll&&n&&notes.getBoundingClientRect().bottom>innerHeight)notes.scrollIntoView({behavior:reduce.matches?'instant':'smooth'});
  if(scroll&&!n)window.scrollTo({top:0,behavior:reduce.matches?'instant':'smooth'})
 };
 tabs.forEach((el,n)=>el.onclick=()=>filter(n,true));
 if(location.hash==='#notes'||performance.getEntriesByType('navigation')[0]?.type==='back_forward'){
  filter(Number(recall('tab'))||0,false);
  const id=recall('entry');if(id)select(id)
 }
 addEventListener('pagehide',()=>{
  keep('boat',t);keep('tab',tabs.findIndex(el=>el.getAttribute('aria-pressed')==='true'));
  keep('entry',$('.plates .show')?.dataset.id||'')
 });
 const modal=$('#search'),query=modal.querySelector('input'),out=$('.results');
 let data,updates=[];
 journal().then(rows=>{
  updates=rows;
  const active=tabs.findIndex(el=>el.getAttribute('aria-pressed')==='true');
  for(const row of rows){
   const li=document.createElement('li'), anchor=document.createElement('a');
   li.dataset.kind=row.kind==='作品'?'作品':'文章';
   li.dataset.id='news-'+row.id;
   anchor.className=row.kind==='作品'?'item project':'item';
   anchor.href=row.url;
   const title=document.createElement('strong'),info=document.createElement('span'),time=document.createElement('time');
   title.textContent=row.title;info.className='details';info.textContent=row.kind;
   time.dateTime=row.date;time.textContent=row.date.replaceAll('-','.');
   info.append(time);
   anchor.append(title,info,document.querySelector('#notes .item svg').cloneNode(true));li.append(anchor);
   notes.querySelector('ul').append(li);list.push(li);
   const plate=row.kind==='作品'?'galatea':row.kind==='近况'?'canvas-sea':'iris';
   const img=art.find(img=>img.dataset.id===plate).cloneNode();
   img.dataset.id=li.dataset.id;img.classList.remove('show');art.push(img);$('.plates').append(img);
   for(const evt of ['pointerenter','focusin'])li.addEventListener(evt,()=>select(li.dataset.id))
  }
  if(rows.length){
   list.sort((a,b)=>b.querySelector('time').dateTime.localeCompare(a.querySelector('time').dateTime) ||
    Number(b.dataset.id.startsWith('news-'))-Number(a.dataset.id.startsWith('news-')));
   notes.querySelector('ul').append(...list);
   filter(Math.max(0,active),false);
   if(data)render()
  }
 }).catch(()=>{});
 function render(){
  const q=query.value.trim().toLowerCase();out.replaceChildren();
  if(!data)return;
  for(const p of [...updates,...data]){
   if(![p.title,p.text,p.intro,p.tag].join(' ').toLowerCase().includes(q))continue;
   const a=document.createElement('a'),small=document.createElement('small');
   a.href=p.url;a.textContent=p.title;small.textContent=p.tag;a.append(small);out.append(a)
  }
  if(!out.children.length)out.textContent='未找到匹配的内容。试试「海」或「语音」。'
 }
 $('#find').onclick=async()=>{
  modal.showModal();query.focus();
  if(!data){
   out.textContent='正在读取目录…';
   try{data=await fetch('/search.json').then(r=>r.json())}catch{out.textContent='目录暂时无法加载，请关闭后重试。';return}
  }
  render()
 };
 query.oninput=render;query.onkeydown=e=>{if(e.key==='Enter')out.querySelector('a')?.click()};
 modal.querySelector('button').onclick=()=>modal.close();
 modal.onclick=e=>{if(e.target===modal)modal.close()};
 modal.addEventListener('click',e=>{if(e.target.closest('a'))modal.close()});
 document.addEventListener('keydown',e=>{if(e.key==='/'&&!document.querySelector('dialog[open]')){e.preventDefault();$('#find').click()}});
 $('#rain').setAttribute('aria-pressed',raining);updateChoice();bank()
}
makePaper();
graphOn=playing;
if(!reading||demo)size();else compose(target());
if(reading){
 readScroll();chart();
 if(document.querySelector('[data-page=now]'))journal().then(entries=>{
  const block=document.createElement('div');
  for(const n of entries.filter(n=>n.kind==='近况')){
   const line=document.createElement('p'),a=document.createElement('a');
   a.textContent=n.title;a.href=n.url;line.append(n.date+'　',a);block.append(line)
  }
  $('.story').prepend(block)
 }).catch(()=>{})
}else{
 catalogue();
 window.sounioView=()=>{
  const light=target(),index=light.indexOf(max(...light));
  if(blend){blend=null;compose(light)}
  return {phase:keys[index],palette,raining,between:light[index]<.999}
 };
}
sync();
