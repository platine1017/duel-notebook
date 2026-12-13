// Reads the two-colour five-column details table. No value, seat or team lookup.
const panelReader=(()=>{
 const decode=s=>Uint8Array.from(atob(s),v=>v.charCodeAt(0));
 const crop=(a,w,x,y,size,count)=>{
  const out=[],step=size/count;
  for(let j=0;j<count;j++)for(let i=0;i<count;i++){
   const u=Math.round(x+(i+.5)*step-.5),v=Math.round(y+(j+.5)*step-.5);
   for(let c=0;c<3;c++){
    const k=(v*w+u)*4+c;out.push((a[k]+a[k-4]+a[k+4]+a[k-4*w]+a[k+4*w])/5);
   }
  }return out;
 };
 const mse=(a,b)=>{let sum=0;for(let i=0;i<a.length;i++)sum+=(a[i]-b[i])**2;return sum/a.length};
 function glyph(g,w,h,digits){
  const ranked=[];
  for(const [n,samples]of Object.entries(digits)){
   let min=Infinity;
   for(const [u,v,s]of samples){
    if(Math.abs(u-w)>3||Math.abs(v-h)>4)continue;
    const t=decode(s);
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
     let err=0;
     for(let y=-1;y<=h;y++)for(let x=-1;x<=w;x++){
      const i=x+dx,j=y+dy;
      const a=x>=0&&y>=0&&x<w&&y<h?g[y*w+x]:210,b=i>=0&&j>=0&&i<u&&j<v?t[j*u+i]:210;
      err+=(a-b)**2;
     }
     min=Math.min(min,err/((w+2)*(h+2)));
    }
   }
   ranked.push([n,min]);
  }
  ranked.sort((a,b)=>a[1]-b[1]);
  return ranked[0][1]<1900&&ranked[0][1]<ranked[1][1]*.86?ranked[0][0]:'';
 }
 function number(gray,x,y,pct,templates){
  const runs=[];
  for(let i=x-56;i<x+56;i++){
   let min=999,max=-1;
   for(let j=y-13;j<y+13;j++)if(gray[j*1280+i]<130){min=Math.min(min,j);max=j}
   if(max<0)continue;
   let g=runs.at(-1);
   if(!g||g.r!==i-1)runs.push(g={l:i,t:min,b:max});
   g.r=i;g.b=Math.max(g.b,max);g.t=Math.min(g.t,min);
  }
  if(pct&&(!runs.length||runs.at(-1).r-runs.at(-1).l<11))return '';
  if(pct)runs.pop();
  if(!runs.length||runs.length>7)return '';
  let txt='';
  for(const r of runs){
   const g=[];
   for(let j=r.t;j<=r.b;j++)for(let i=r.l;i<=r.r;i++)g.push(gray[j*1280+i]);
   const n=glyph(g,r.r-r.l+1,r.b-r.t+1,templates);
   if(!n)return '';txt+=n;
  }
  return txt;
 }
 let library;
 async function load(){
  const data=db.panelData;
  const faces=Object.entries(data.faces).map(([id,s])=>[Number(id),decode(s)]);
  const souls=await Promise.all(db.pixels.map(async([n,src])=>{
   const i=new Image();i.src=src;await i.decode();
   const c=document.createElement('canvas');c.width=i.width;c.height=i.height;
   const ctx=c.getContext('2d');ctx.drawImage(i,0,0);
   return [n,crop(ctx.getImageData(0,0,c.width,c.height).data,c.width,c.width/8,c.height/8,c.width*.75,14)];
  }));
  return {...data,faces,souls};
 }
 function soul(a,x,refs){
  const scores=new Map();
  for(let size=30;size<=48;size++)for(let dy=-6;dy<=6;dy++)for(let dx=-8;dx<=8;dx++){
   const s=crop(a,1280,x+dx-size/2,497+dy-size/2,size,14);
   for(const [n,t]of refs)scores.set(n,Math.min(scores.get(n)??Infinity,mse(t,s)));
  }
  const [best,second]=[...scores].sort((a,b)=>a[1]-b[1]);
  return best[1]<1100&&best[1]<second[1]*.65?best[0]:'';
 }
 const storeKey='duel.user.patterns.1';
 function read(){try{return JSON.parse(localStorage.getItem(storeKey))||[]}catch{return []}}
 function recalled(type,vec){
  const found=new Set(read().filter(x=>x.type===type&&x.vec.length===vec.length&&mse(x.vec,vec)<200).map(x=>x.name));
  if(found.size===1)return [...found][0];
  return '';
 }
 function remember(patterns,rows){
  let list=read();
  for(const [i,r] of rows.entries())for(const type of [0,1]){
   const vec=patterns[i][type],choice=r[type];
   if(!choice||!vec||choice===patterns[i][2+type])continue;
   list=list.filter(x=>x.type!==type||mse(x.vec,vec)>=200);
   list.push({type,vec:vec.map(Math.round),name:choice});
  }
  localStorage.setItem(storeKey,JSON.stringify(list));
 }
 async function recognizePanel(canvas){
  const c=document.createElement('canvas');c.width=1280;c.height=597;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  for(const scale of [...new Set([canvas.height/597,canvas.width/1280])]){
   ctx.clearRect(0,0,1280,597);
   ctx.drawImage(canvas,640-canvas.width/scale/2,298.5-canvas.height/scale/2,canvas.width/scale,canvas.height/scale);
   const a=ctx.getImageData(0,0,1280,597).data;
   let red=0,blue=0;
   for(let y=94;y<130;y++)for(let x=190;x<282;x++){
    const k=(1280*y+x)*4;red+=a[k]-a[k+2]>65;blue+=a[k+2]-a[k]>65;
   }
   if(Math.max(red,blue)<750||Math.min(red,blue)>500)continue;
   const gray=new Uint8ClampedArray(1280*597);
   for(let i=0;i<gray.length;i++)gray[i]=a[4*i]*.299+a[4*i+1]*.587+a[4*i+2]*.114;
   const {digits,faces,souls,confirmedSouls}=await(library??=load());
   const patterns=[];
   const values=Array.from({length:5},(_,i)=>{
    const x=Math.round(378+i*158.4);
    const vec=crop(a,1280,x-18,91,36,9),best=faces.map(([id,t])=>[id,mse(vec,t)]).sort((a,b)=>a[1]-b[1]);
    const hero=best[0][1]<650&&best[0][1]<best[1][1]*.55?name(db.heroes,best[0][0]):'';
    const icon=crop(a,1280,354+158*i,479,36,9);
    const known=confirmedSouls.filter(t=>mse(t.vec,icon)<200);
    const h=recalled(0,vec)||hero||'',n=recalled(1,icon)||(known.length===1?known[0].name:soul(a,372+158*i,souls));
    patterns.push([vec,icon,h,n]);
    return [h,n,...Array.from({length:8},(_,j)=>number(gray,x,Math.round(187+j*37.3),j>=4,digits))];
   });
   if(values.flatMap(v=>v.slice(2)).filter(Boolean).length<15)continue;
   return {side:red>blue?0:1,values,patterns,scale};
  }
 };
 function merge(entries){
  if(!Array.isArray(entries)||entries.length>5000)throw Error('圖庫格式不符');
  const list=read();
  for(const e of entries){
   if(!e||![0,1].includes(e.type)||!(e.type?db.souls:db.heroes).some(x=>x[1]===e.name)||!Array.isArray(e.vec)||e.vec.length!==243||e.vec.some(v=>!Number.isInteger(v)||v<0||v>255))throw Error('圖樣或名稱不符，未變更圖庫');
   const similar=list.filter(t=>t.type===e.type&&mse(t.vec,e.vec)<200);
   if(similar.some(t=>t.name!==e.name))throw Error('本機已有同圖不同名稱，未覆蓋舊圖樣。');
   if(!similar.length)list.push({type:e.type,name:e.name,vec:e.vec});
  }
  localStorage.setItem(storeKey,JSON.stringify(list));return list.length;
 }
 async function iconVector(src){
  const img=new Image();img.src=src;await img.decode();
  if(img.width<20||img.height<20||Math.abs(img.width/img.height-1)>.2||img.width>512)return null;
  const c=document.createElement('canvas');c.width=c.height=52;const ctx=c.getContext('2d');
  ctx.drawImage(img,0,0,52,52);return crop(ctx.getImageData(0,0,52,52).data,52,8,8,36,9);
 }
 return Object.assign(recognizePanel,{remember,read,merge,iconVector,recalled,clear:()=>localStorage.removeItem(storeKey)});
})();



