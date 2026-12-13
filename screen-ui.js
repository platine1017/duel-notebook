(()=>{
const sides=['red','blue'],labels=['紅方','藍方'],dialog=$('capture'),draft=[[],[]];
let side=0,busy=false,chain=Promise.resolve();
const queueScan=file=>chain=chain.then(()=>scan(file)).catch(e=>status(e.message));
const status=s=>$('scanStatus').textContent=s;
const norm=t=>t.normalize('NFKC').replace(/[\s·•]/g,'');
const parseName=(list,s)=>{const found=list.filter(([id,n])=>norm(s)===norm(n)||String(id)===s.trim());return found.length===1?found[0]:null};
function extract(text){
 let s=text.normalize('NFKC').replace(/^\s*[紅藍]方\s*[一二三四五1-5]?\s*/,'').replace(/(\d),(?=\d{3}\b)/g,'$1');
 const take=list=>{
   const candidates=list.filter(([,n])=>norm(s).includes(norm(n)));
   const unique=candidates.filter(([,n])=>!candidates.some(([,m])=>m!==n&&norm(m).includes(norm(n))));
   if(unique.length!==1)return '';
   const n=unique[0][1];s=s.replace(new RegExp([...norm(n)].join('[\\s·•]*')),' ');return n;
 };
 const soul=take(db.souls),hero=take(db.heroes);
 const nums=s.replace(/(\d)\s*[.。]\s*(?=\d)/g,'$1.').match(/-?\d+(?:\.\d+)?/g)||[];
 return [hero,soul,...(nums.length===8?nums:Array(8).fill(''))];
}
function renderDraft(){
 const body=$('draft');body.replaceChildren();
 for(const [i,values]of draft[side].entries()){
  const tr=body.insertRow();tr.insertCell().textContent=i+1;
  values.forEach((value,j)=>{
   const input=document.createElement('input');input.value=value;input.required=true;input.setAttribute('aria-label',labels[side]+(i+1)+(['式神','御魂',...titles][j]));
   if(j<2)input.setAttribute('list',j?'soulOptions':'heroOptions');
   else {input.type='number';input.step='any';input.min=j===7?100:j===3||j===5?0.001:0}
   input.oninput=()=>{values[j]=input.value;input.classList.toggle('gap',!input.validity.valid||j<2&&!parseName(j?db.souls:db.heroes,input.value))};
   input.oninput();tr.insertCell().append(input);
  });
 }
 $('scanSide').value=side;$('raw').value=raw[side];$('preview').hidden=!images[side];$('preview').src=images[side]||'';
 $('scanApply').textContent=draft[1-side].some(r=>r.some(Boolean))?'確認帶入十席':'下一步，核對'+labels[1-side];
 for(let i=0;i<2;i++)$('scanSide').options[i].text=labels[i]+'　'+draft[i].flat().filter(Boolean).length+'/50';
}
const raw=['',''],images=['',''],patterns=[null,null];
$('forget').onclick=()=>{if(confirm('清除此瀏覽器記住的自訂圖樣？')){panelReader.clear();stats();status('已清除自訂圖樣')}};
function stats(){
 const list=panelReader.read(),names=new Set(list.filter(x=>x.type===1).map(x=>x.name));
 const known=new Set([...db.pixels.map(t=>t[0]),...db.panelData.confirmedSouls.map(t=>t.name),...names]);
 const missing=db.souls.filter(t=>!known.has(t[1])).map(t=>t[1]);
 $('patternStatus').textContent='自訂 '+list.length+' 筆 · 御魂有圖樣 '+(db.souls.length-missing.length)+' / '+db.souls.length+' 套。尚缺 '+(missing.join('、')||'無')+'。';
}
$('patterns').ontoggle=()=>{if($('patterns').open)stats()};
$('patternExport').onclick=()=>{
 const a=document.createElement('a');a.download='對弈手帖-自訂圖樣.json';a.href=URL.createObjectURL(new Blob([JSON.stringify({format:'duel.patterns.1',entries:panelReader.read()})],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500);
};
$('patternImport').onchange=async e=>{
 try{const f=e.target.files[0];if(!f)return;if(f.size>6000000)throw Error('備份過大');
 const b=JSON.parse(await f.text());if(b.format!=='duel.patterns.1')throw Error('請使用圖樣備份檔');
 const n=panelReader.merge(b.entries);stats();status('合併完成，共 '+n+' 筆。重新貼圖即會使用。');
 }catch(err){status(err.message)}finally{e.target.value=''}
};
function open(){
 if(!db){say('請先匯入私人辨識資料');return}
 if(dialog.open)return;
 for(const [id,list]of [['heroOptions',db.heroes],['soulOptions',db.souls]])if(!$(id).children.length)for(const [,name] of list)$(id).append(new Option(name,name));
 for(let i=0;i<2;i++)if(!draft[i].length)draft[i]=Array.from({length:5},()=>Array(10).fill(''));
 renderDraft();dialog.showModal();
}
$('scanOpen').onclick=open;
$('scanSide').onchange=()=>{side=+$('scanSide').value;renderDraft()};
function pasteText(text){
 const lines=text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
 if(![5,10].includes(lines.length)){status('需要 5 或 10 行，每席一行。');return}
 if(lines.length===10)side=0;
 for(let i=0;i<lines.length;i+=5){
  const part=lines.slice(i,i+5),index=side+i/5;
  raw[index]=part.join('\n');draft[index]=part.map(extract);images[index]='';patterns[index]=null;
 }
 renderDraft();status('請核對每列，橙色欄位需要補選或修正。');
}
$('scanText').onclick=()=>pasteText($('raw').value);
$('raw').oninput=()=>raw[side]=$('raw').value;
async function scan(file){
 if(busy)return;
 open();if(!db)return;busy=true;const index=side;
 $('scanApply').disabled=$('scanSide').disabled=$('scanText').disabled=true;
 status('正在辨識陣容，請稍候…');
 try{
 const img=await createImageBitmap(file),canvas=document.createElement('canvas');
 const scale=Math.min(1,4000/Math.max(img.width,img.height));
 canvas.width=img.width*scale;canvas.height=img.height*scale;
 canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);img.close();
 const png=await new Promise(resolve=>canvas.toBlob(resolve)),url=canvas.toDataURL();
 const table=await panelReader(canvas);
 if(table){
  side=table.side;patterns[side]=table.patterns;draft[side]=table.values;images[side]=url;raw[side]=table.values.map(r=>r.join(' ')).join('\n');
  renderDraft();
  const nums=table.values.flatMap(r=>r.slice(2)).filter(Boolean).length;
  status('已辨識'+labels[side]+' · 面板 '+nums+'/40 · 待補 '+(50-table.values.flat().filter(Boolean).length)+' 欄。'+(images[1-side]?'兩方已到齊，請核對後匯入。':'可直接貼上另一方。'));
  return;
 }
 status('未辨識到完整陣容詳情，請改用完整截圖或貼上整隊文字。');
 }catch(e){status(e.message)}finally{busy=false;$('scanApply').disabled=$('scanSide').disabled=$('scanText').disabled=false}
}
$('scanFile').onchange=e=>{for(const file of [...e.target.files])queueScan(file);e.target.value=''};
document.addEventListener('paste',e=>{
 if(!dialog.open&&document.querySelector('dialog[open]'))return;
 const f=[...e.clipboardData.files].filter(x=>x.type.startsWith('image/'));
 if(f.length){e.preventDefault();for(const file of f)queueScan(file);return}
 const text=e.clipboardData.getData('text/plain');
 if([5,10].includes(text.trim().split(/\r?\n/).length)){e.preventDefault();open();if(db)pasteText(text)}
});
function readSide(i){
 return draft[i].map(([hero,soul,...values],j)=>{
  const h=parseName(db.heroes,hero),s=parseName(db.souls,soul);
  if(!h||!s||values.some((v,k)=>!v.trim()||!Number.isFinite(+v)||+v<0||k===5&&+v<100||[1,3].includes(k)&&+v<=0))throw Error('請補齊'+labels[i]+(j+1)+'的橙色欄位。');
  return {heroId:h[0],name:h[1],soulId:s[0],soul:s[1],panel:Object.fromEntries(fields.map((k,j)=>[k,+values[j]/(j>=4?100:1)]))};
 });
}
$('scanApply').onclick=()=>{
 try{
  readSide(side);if(!draft[1-side].some(r=>r.some(Boolean))){side=1-side;renderDraft();status('請貼上'+labels[side]+'截圖。');return}
  try{readSide(1-side)}catch(e){side=1-side;renderDraft();throw e}
  const next={...model,red:readSide(0),blue:readSide(1)};load(next,'十席已匯入 · 請確認生命口徑和雙方位置');if($('remember').checked)try{
    const count=panelReader.read().length;
    for(let i=0;i<2;i++)if(patterns[i])panelReader.remember(patterns[i],next[sides[i]].map(s=>[s.name,s.soul]));
    const n=panelReader.read().length;say('已匯入十席 · 自訂圖樣 '+n+' 筆'+(n>count?'（新增 '+(n-count)+' 筆）':''));
  }catch{say('陣容已匯入，瀏覽器未能保存自訂圖樣。')}
  patterns.fill(null);dialog.close();side=0;
  draft[0]=[];draft[1]=[];images.fill('');raw.fill('');status('');
 }catch(e){status(e.message)}
};
$('scanClose').onclick=()=>dialog.close();
})();

