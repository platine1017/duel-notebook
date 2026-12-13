const fields=['attack','maxHp','defense','speed','critRate','critMultiplier','effectHit','effectResist'],titles=['攻擊','生命','防禦','速度','暴擊 %','暴傷 %','命中 %','抵抗 %'];
const $=id=>document.getElementById(id),say=t=>$('notice').textContent=t;
const name=(list,id)=>list.find(x=>x[0]===id)?.[1];
let db,model={seed:42,hpBasis:'finalPreBattle',spYukiOnnaRevive:false};
function load(next){
 model=next;$('result').hidden=false;
 for(const key of ['red','blue']){
 const root=$(key);root.replaceChildren();
 const h=document.createElement('h2');h.textContent=key==='red'?'紅方':'藍方';root.append(h);
 for(const s of model[key]){
 const row=document.createElement('div');row.className='roster';row.textContent=s.name+'　／　'+s.soul;
 const p=document.createElement('span');p.textContent=fields.map((k,i)=>titles[i].replace(' %','')+' '+(i>=4?+(s.panel[k]*100).toFixed(4)+'%':s.panel[k])).join('　');
 row.append(p);root.append(row);
 }}
 localStorage.setItem('duel.roster',JSON.stringify(next));
}
function init(d){
 if(d?.format!=='duel.offline.v1'||d.heroes?.length!==240||d.souls?.length!==57||!d.pixels?.every(x=>/^data:image\/(png|jpeg);base64,/.test(x[1]))||!d.panelData?.confirmedSouls)throw Error('請選取私人辨識資料.json');
 db=d;$('setup').hidden=true;$('scanOpen').disabled=false;
}
try{const d=localStorage.getItem('duel.reference');if(d)init(JSON.parse(d));const saved=localStorage.getItem('duel.roster');if(saved)load(JSON.parse(saved))}catch(e){say(e.message)}
$('private').onchange=async e=>{try{
 const f=e.target.files[0];if(!f||f.size>3000000)throw Error('檔案不符');
 const text=await f.text();init(JSON.parse(text));localStorage.setItem('duel.reference',text);location.reload();
}catch(e){say(e.message)}};
$('export').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(model)],{type:'application/json'}));a.download='陣容.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
for(const key of ['roster','journal'])$(key).onclick=()=>{
 $('home').hidden=key!=='roster';$('records').hidden=key!=='journal';
 for(const n of ['roster','journal'])$(n).classList.toggle('on',n===key)
};
new MutationObserver(()=>{for(const tr of $('draft').rows)for(const [i,td]of [...tr.cells].entries())td.dataset.field=['席','式神','御魂',...titles][i]}).observe($('draft'),{childList:true,subtree:true});
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>$('connect').textContent='離線檔案就緒　·　可加入主畫面').catch(()=>$('connect').textContent='未完成離線安裝');
else $('connect').textContent='請使用 HTTPS 開啟';
