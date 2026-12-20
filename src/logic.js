"use strict";
const $=s=>document.querySelector(s), main=$('#main'), modal=$('#modal'), panel=$('#panel');
const paths={
 hanger:'M9 7a3 3 0 1 1 4.6 2.54Q12 10.4 12 12L2 18a1.1 1.1 0 0 0 .6 2h18.8a1.1 1.1 0 0 0 .6-2l-10-6',
 spark:'M10 3c1 7 2 8 8 9-6 1-7 2-8 9-1-7-2-8-8-9 6-1 7-2 8-9ZM19 2v6m-3-3h6m-2 12v4m-2-2h4',
 heart:'M20.7 5.8a5.54 5.54 0 0 0-7.8 0l-.9.96-.9-.96a5.54 5.54 0 0 0-7.8 7.88L12 22l8.7-8.32a5.54 5.54 0 0 0 0-7.88Z',
 plus:'M12 4v16M4 12h16',close:'M5 5l14 14M5 19 19 5',right:'M9 6l6 6-6 6',
 search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
 filter:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM17 17a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z',
 grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 Tops:'M8 3 2 6l2 6 3-1v10h10V11l3 1 2-6-6-3a4 4 0 0 1-8 0Z',
 Bottoms:'M6 3h12l1.5 18h-5.4L12 10 9.9 21H4.5L6 3ZM6 6h12',
 Dresses:'M9 2v3l-2 3 2 3-5 9q8 3 16 0l-5-9 2-3-2-3V2M9 5q3 3 6 0m-6 6h6',
 Outerwear:'M9 3 5 5l-3 14 4 1L8 9 7 21h10L16 9l2 11 4-1-3-14-4-2H9l3 8 3-8m-3 8v10',
 Shoes:'M3 7q4 4 8-1l4 5q1 1 5 2c1.6.4 2 2 2 4v1H2v-6l1-5ZM2 15.5h20M13 9l-2 2m5 1-2 2',
 Accessories:'M4 8h16l1 13H3L4 8ZM8 10V7a4 4 0 0 1 8 0v3',
 upload:'M12 16V3M7 8l5-5 5 5M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4',
 shuffle:'M3 6h2q3 0 6 6t6 6h4m-3-3 3 3-3 3M3 18h2q2 0 4-3M14 8q1-2 4-2h3m-3-3 3 3-3 3',
 edit:'m14 5 5 5M3 21l5-1 13-13-5-5L3 15Z'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const categories=['Tops','Bottoms','Dresses','Outerwear','Shoes','Accessories'];
const colors={White:'#ffffff',Cream:'#f0e7d4',Beige:'#ccae86',Brown:'#79513d',Black:'#232323',Gray:'#96979b',Navy:'#26334f',Blue:'#557da9','Light blue':'#accbe8',Green:'#558360',Yellow:'#e6c244',Orange:'#e6833b',Red:'#c3323a',Burgundy:'#832337',Pink:'#e99eb3',Purple:'#9863b0'};
const styles=['Versatile','Casual','Smart','Dressy'], occasions=['Everyday','Work','Weekend','Evening'];
const labels=['Top','Bottom','Dress','Jacket','Shoes','Accessory'];
const samples=[
 ['Striped Oxford shirt',0,'Light blue',2],['Wide-leg jeans',1,'Blue',1],['Leather shoulder bag',5,'Brown',0],['Retro sneakers',4,'White',1],
 ['Ribbed sweater',0,'Cream',0],['Black midi dress',2,'Black',3],['Classic trench coat',3,'Beige',2],['Red running shoes',4,'Red',1],
 ['Cotton T-shirt',0,'White',1],['Pleated trousers',1,'Gray',2],['Oval sunglasses',5,'Black',1],['Leather bomber',3,'Black',1],
 ['Breton tee',0,'Navy',1],['Satin midi skirt',1,'Cream',3],['Penny loafers',4,'Black',2],['Knit cardigan',0,'Burgundy',0]
];
const defaults=()=>({items:[0,1,15,3,2,11,8,13,10,4,5,6,7,9,12,14].map(i=>{
 const [name,cat,color,style]=samples[i];return {id:'s'+i,name,cat,color,style,sample:i}
}),liked:[],saved:[]});
let state=defaults(),db,view='wardrobe',cat=-1,query='',filter={},tab='items',outfits=[],anchor='',occasion=0,onlyMine=false,version=0,draft,timer,reading=0;
const isUser=i=>i.sample===undefined;
const item=id=>state.items.find(i=>i.id===id);
const photo=i=>isUser(i)?i.src:photos[i.sample];
const img=i=>'<img class="'+(isUser(i)?'own':'')+'" src="'+photo(i)+'" alt="'+esc(i.name)+'">';
const label=n=>n+' item'+(n===1?'':'s');
const heart=(id,liked,look=false)=>'<button class="heart '+(liked?'liked':'')+'" aria-pressed="'+liked+'" aria-label="'+(liked?'Unsave ':'Save ')+(look?'outfit':esc(item(id).name))+'" data-do="'+(look?'saveLook':'like')+'" data-id="'+id+'">'+icon('heart')+'</button>';
function notify(message,action='',caption=''){
 clearTimeout(timer);$('#toast').innerHTML=esc(message)+(action?'<button data-do="'+action+'">'+caption+'</button>':'');
 timer=setTimeout(()=>$('#toast').textContent='',5500);
}
function persistGuest(){
 if(!db)return;
 try{const t=db.transaction('closet','readwrite');t.objectStore('closet').put(state,'current');t.onabort=storageError}catch{storageError()}
}
function storageError(){db=null;$('#storage').hidden=false}
async function init(){
 try{
  db=await new Promise((resolve,reject)=>{let r=indexedDB.open('DrapeWardrobe',1);r.onupgradeneeded=()=>r.result.createObjectStore('closet');r.onsuccess=()=>resolve(r.result);r.onerror=reject});
  const saved=await new Promise((resolve,reject)=>{let r=db.transaction('closet').objectStore('closet').get('current');r.onsuccess=()=>resolve(r.result);r.onerror=reject});
  if(saved)state=saved;
 }catch{storageError()}
 $('#add').innerHTML=icon('plus')+'Add clothes';
 $('#banner').content.querySelector('button').insertAdjacentHTML('afterbegin',icon('spark'));
 await startCloud()
}
function navigate(to){
 modal.close();view=to;$('#toast').textContent='';
 if(view==='wardrobe')resetFilters();
 if(view==='saved')tab=state.saved.length?'outfits':'items';
 if(view==='outfits'){if(!item(anchor))anchor='';generate()}
 render();window.scrollTo(0,0);
}
function resetFilters(){cat=-1;query='';filter={}}
function render(){
 document.querySelector('nav').innerHTML=[['wardrobe','hanger','Wardrobe'],['outfits','spark','Outfits'],['discover','compass','Discover'],['saved','heart','Saved']].map(([key,ic,title])=>'<button data-nav="'+key+'" '+(view===key?'class="on" aria-current="page"':'')+'>'+icon(ic)+title+'</button>').join('');
 main.className='wrap'+(view==='wardrobe'?'':' sub');
 if(view==='wardrobe')wardrobe();
 if(view==='outfits')outfitPage();
 if(view==='saved')savedPage();
 if(view==='discover')discover();
}
function wardrobe(){
 const n=Number(!!filter.color)+Number(!!filter.source)+Number(!!filter.sort);
 main.innerHTML=$('#banner').innerHTML+'<div class="toolbar"><div class="tagline"><h2>My wardrobe</h2><span id="count" class="count" aria-live="polite"></span></div><div class="actions"><label class="control">'+icon('search')+'<input id="search" type="search" placeholder="Search wardrobe" aria-label="Search wardrobe" value="'+esc(query)+'"></label><button class="btn outline" data-do="filters">'+icon('filter')+'Filters'+(n?' ('+n+')':'')+'</button></div></div><div class="tabs" id="cats">'+['All items',...categories].map((name,index)=>'<button data-do="category" data-id="'+(index-1)+'" class="pill">'+icon(index?name:'grid')+name+'</button>').join('')+'</div><div class="grid" id="items"></div><div class="notice"><span id="syncLabel">' + (account?'Synced to '+esc(account):'Guest wardrobe · Saved in this browser only') + '</span><button data-do="samples">Manage sample clothes</button></div>';
 $('#search').oninput=e=>{query=e.target.value;grid()};
 grid()
}
function empty(title,msg,act,caption,ic='hanger'){
 return '<div class="empty">'+icon(ic)+'<h3>'+title+'</h3><p>'+msg+'</p><button class="btn" data-do="'+act+'">'+caption+'</button></div>'
}
function cards(items){
 return items.map(i=>'<article class="item"><button class="body" data-do="detail" data-id="'+i.id+'"><span class="tile">'+img(i)+'</span><span class="name">'+esc(i.name)+'</span><span class="meta"><i class="dot" style="background:'+colors[i.color]+'"></i>'+i.color+' · '+categories[i.cat]+'</span></button>'+heart(i.id,state.liked.includes(i.id))+'</article>').join('')
}
function grid(){
 document.querySelectorAll('#cats button').forEach(el=>{const yes=+el.dataset.id===cat;el.classList.toggle('on',yes);el.setAttribute('aria-pressed',yes)});
 let items=state.items.filter(i=>(cat===-1||cat===i.cat)&&(!filter.source||(filter.source==='My uploads')===isUser(i))&&(!filter.color||i.color===filter.color)&&[i.name,i.color,categories[i.cat],styles[i.style]].join(' ').toLowerCase().includes(query.toLowerCase().trim()));
 if(filter.sort==='Name A–Z')items.sort((a,b)=>a.name.localeCompare(b.name));
 if(filter.sort==='Oldest first')items.reverse();
 $('#count').textContent=label(items.length);
 $('#items').innerHTML=cards(items)||(state.items.length?empty('No matching clothes','Try a different search or clear your filters.','reset','Clear filters','search'):empty('Add your first piece','Start with a photo of one item of clothing.','upload','Add clothes'));
}
function savedPage(){
 const likes=state.liked.map(item).filter(Boolean);
 main.innerHTML='<h2>Saved</h2><div class="tabs">'+[['items','Clothes',likes.length],['outfits','Outfits',state.saved.length]].map(([key,title,n])=>'<button data-do="tab" data-id="'+key+'" class="pill '+(tab===key?'on':'')+'">'+title+' ('+n+')</button>').join('')+'</div>'+(tab==='items'?'<div class="grid">'+(cards(likes)||empty('No saved clothes yet','Tap the heart on a piece to keep it here.','wardrobe','Browse wardrobe','heart'))+'</div>':'<div class="grid looks">'+(lookCards(state.saved)||empty('No saved outfits yet','Find a combination you like and tap its heart.','outfits','Get outfit ideas','heart'))+'</div>');
}
const opt=(values,selected)=>values.map((v,i)=>'<option value="'+i+'" '+(i===selected?'selected':'')+'>'+esc(v)+'</option>').join('');
function select(title,key,values,selected=0){
 return '<label class="field">'+title+'<select id="'+key+'">'+opt(values,selected)+'</select></label>'
}
function openPanel(title,content){
 panel.innerHTML='<div class="line"><h2 id="modalTitle">'+esc(title)+'</h2><button class="icon" aria-label="Close" data-do="close">'+icon('close')+'</button></div>'+content;
 if(!modal.open)modal.showModal();
 modal.scrollTop=0
}
modal.addEventListener('click',e=>{if(e.target===modal)modal.close()});
modal.addEventListener('close',()=>{reading++;draft=null;panel.innerHTML=''});
function filters(){
 const sorts=['Newest first','Oldest first','Name A–Z'],sources=['All clothes','My uploads','Sample clothes'];
 openPanel('Filters',select('Show','source',sources,sources.indexOf(filter.source))+select('Sort by','sort',sorts,sorts.indexOf(filter.sort))+'<div class="field">Color <span id="chosen">'+(filter.color||'All colors')+'</span></div><div class="palette">'+Object.entries(colors).map(([color,hex])=>'<button class="swatch '+(filter.color===color?'on':'')+'" title="'+color+'" aria-label="'+color+'" style="background:'+hex+'" data-color="'+color+'"></button>').join('')+'</div><div class="actions"><button class="btn outline" data-do="reset">Reset all</button><button class="btn" id="apply">Apply filters</button></div>');
 panel.querySelectorAll('.swatch').forEach(b=>b.onclick=()=>{const yes=b.classList.contains('on');panel.querySelector('.on')?.classList.remove('on');if(!yes)b.classList.add('on');$('#chosen').textContent=yes?'All colors':b.dataset.color});
 $('#apply').onclick=()=>{filter={source:+$('#source').value?sources[$('#source').value]:'',sort:+$('#sort').value?sorts[$('#sort').value]:'',color:panel.querySelector('.on')?.dataset.color};modal.close();render()}
}
function detail(i){
 openPanel(i.name,'<div class="tile photo">'+img(i)+heart(i.id,state.liked.includes(i.id))+'</div><div class="meta"><i class="dot" style="background:'+colors[i.color]+'"></i>'+i.color+' · '+categories[i.cat]+' · '+styles[i.style]+'</div><p class="muted" style="text-align:center">'+(isUser(i)?'Your upload':'Sample item')+'</p><div class="actions"><button class="btn outline only" data-do="edit" data-id="'+i.id+'">'+icon('edit')+'Edit</button><button class="btn" data-do="style" data-id="'+i.id+'">'+icon('spark')+'Style this item</button></div><div class="actions"><button class="text danger" data-do="remove" data-id="'+i.id+'">Remove item</button></div>')
}
function removeItems(ids){
 state.items=state.items.filter(i=>!ids.includes(i.id));
 state.liked=state.liked.filter(id=>!ids.includes(id));state.saved=state.saved.filter(l=>!l.ids.some(id=>ids.includes(id)));
 if(ids.includes(anchor))anchor='';
 persist();modal.close();if(view==='outfits')generate();render()
}
function manageSamples(){
 const existing=state.items.filter(i=>!isUser(i)),missing=defaults().items.filter(i=>!item(i.id));
 openPanel('Sample clothes','<p class="muted">Your wardrobe has '+label(existing.length)+' from the sample collection. You can restore missing pieces anytime. Removing samples also removes saved outfits that use them. Your uploads stay in your wardrobe.</p><div class="actions">'+(missing.length?'<button class="btn" id="restore">Restore samples</button>':'')+(existing.length?'<button id="clearSamples" class="btn outline">Remove samples</button>':'')+'</div>');
 if($('#restore'))$('#restore').onclick=()=>{state.items.push(...missing);persist();modal.close();resetFilters();render();notify('Sample clothes restored')};
 if($('#clearSamples'))$('#clearSamples').onclick=()=>{removeItems(existing.map(i=>i.id));notify('Sample clothes removed','samples','Manage')}
}

// Estimate a shade from central pixels, downweighting a plain background.
function estimateColor(canvas){
 const c=document.createElement('canvas');c.width=c.height=48;
 const ctx=c.getContext('2d');ctx.drawImage(canvas,0,0,48,48);
 const px=ctx.getImageData(0,0,48,48).data;
 const at=(x,y)=>Array.from(px.slice((y*48+x)*4,(y*48+x)*4+3));
 const dist=(a,b)=>a.reduce((s,v,k)=>s+(v-b[k])**2,0);
 const corners=[at(1,1),at(46,1),at(1,46),at(46,46)],votes={};
 const palette=Object.entries(colors).map(([name,hex])=>[name,hex.slice(1).match(/../g).map(x=>parseInt(x,16))]);
 for(let y=5;y<43;y++)for(let x=7;x<41;x++){
   const rgb=at(x,y),chroma=Math.max(...rgb)-Math.min(...rgb);
   let best=Infinity,color;
   for(const [name,values] of palette){
     const tone=Math.max(...values)-Math.min(...values);
     const score=dist(rgb,values)+(chroma<17&&tone>25?4200:0)+(chroma>38&&tone<12?5500:0);
     if(score<best){color=name;best=score}
   }
   const [r,g,b]=rgb;
   if(r>=56&&r<138&&r>g*1.8&&r>b*1.55&&b>=g*.85)color='Burgundy';
   if(r>=138&&r>g*1.8&&r>b*1.6&&b>=g*.68)color='Red';
   if(chroma<18&&Math.max(...rgb)<65)color='Black';
   if(chroma<18&&Math.max(...rgb)>=65&&Math.max(...rgb)<204)color='Gray';
   if(b>=g+7&&b>=r+16&&g>=r-4)color=b<88?'Navy':(b>186&&r>112?'Light blue':'Blue');
   if(chroma<10&&Math.max(...rgb)>=215)color='White';
   const wt=corners.filter(a=>dist(rgb,a)<1200).length>=2 ? .14 : 1;
   votes[color]=(votes[color]||0)+wt*(1-Math.min(.85,((x-24)**2+(y-24)**2)/720));
 }
 return Object.keys(votes).sort((a,b)=>votes[b]-votes[a])[0]
}
function upload(){
 openPanel('Add clothes','<p class="muted info">Choose a clear photo of one piece. A plain background helps Drape pick the color.</p><button class="drop" id="drop">'+icon('upload')+'<strong>Choose a photo or drop it here</strong><span class="muted">JPG, PNG or WebP up to 20 MB</span></button><p class="muted" style="margin-top:16px">' + (account?'Photos sync privately with your account.':'Guest photos stay in this browser. Log in to sync across devices.') + '</p><div class="error" id="uploadError" role="alert"></div>');
 const zone=$('#drop');zone.onclick=pick;
 zone.ondragover=e=>{e.preventDefault();zone.classList.add('over')};
 zone.ondragleave=()=>zone.classList.remove('over');
 zone.ondrop=e=>{e.preventDefault();zone.classList.remove('over');readFile(e.dataTransfer.files[0])}
}
function pick(){
 let input=document.createElement('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';
 input.onchange=()=>readFile(input.files[0]);input.click()
}
async function readFile(file){
 if(!file)return;
 const token=++reading;
 let error=$('#uploadError');
 error.textContent='Reading photo…';
 try{
  if(!/^image\/(jpeg|png|webp)$/i.test(file.type)||file.size>20*1024*1024)throw Error();
  let pic=await createImageBitmap(file);
  const c=document.createElement('canvas'),scale=Math.min(1,1080/Math.max(pic.width,pic.height));
  c.width=Math.max(1,Math.round(pic.width*scale));c.height=Math.max(1,Math.round(pic.height*scale));
  const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(pic,0,0,c.width,c.height);pic.close();
  if(token!==reading||!modal.open)return;
  const inferred=[/shirt|sweater|blouse|tee|tank|cardigan/i,/pants|trouser|jean|skirt|shorts|leggings/i,/dress|jumpsuit/i,/coat|jacket|blazer/i,/shoe|sneaker|boot|loafer|heel|trainer|sandal/i,/bag|glass|cap|hat|scarf|belt/i].findIndex(re=>re.test(file.name));
  const color=estimateColor(c);
  const data={id:'u'+crypto.randomUUID(),name:'',cat:Math.max(0,inferred),style:0,color,src:c.toDataURL('image/jpeg',.86)};
  const ai=await autoTag(c,token);
  if(token!==reading||!modal.open)return;
  if(draft)Object.assign(data,formData(),{id:draft.id,color,kind:$('#kind').value});
  if(ai)Object.assign(data,{kind:ai.kind,cat:ai.cat,sig:ai.sig,color:ai.color});
  editor(data);
  $('#pieceForm .preview p').textContent=ai?(ai.uncertain?'AI guess · please check ':'AI suggestion · ')+data.color+' '+ai.kind.toLowerCase():'Manual entry · check the category and color.'
 }catch{error.textContent='Couldn’t open that photo. Choose a JPG, PNG or WebP under 20 MB.'}
}
function formData(){
 return {name:$('#pieceName').value.trim(),cat:+$('#pieceCat').value,style:+$('#pieceStyle').value,color:Object.keys(colors)[$('#pieceColor').value]}
}
function editor(i){
 draft={...i};const editing=!!item(i.id);
 openPanel(editing?'Edit item':'Add to wardrobe','<form id="pieceForm"><div class="preview">'+img(i)+'<div><p class="muted">'+(editing?'Update the details of this piece.':'Check the category and suggested color.')+'</p>'+(isUser(i)?'<button type="button" class="text" id="changePhoto">Change photo</button>':'')+'</div></div><div class="error" id="uploadError" role="alert"></div><label class="field">Item name<input maxlength="64" id="pieceName" value="'+esc(i.name)+'" autocomplete="off"></label><div class="group">'+select('Category','pieceCat',categories,i.cat)+select('Color','pieceColor',Object.keys(colors),Object.keys(colors).indexOf(i.color))+'</div>'+select('Style','pieceStyle',styles,i.style)+'<div class="actions">'+(editing?'<button class="btn">Save changes</button>':'<button class="btn outline" type="submit">Add item</button><button class="btn" type="submit" value="style">'+icon('spark')+'Add &amp; style</button>')+'</div></form>');
 prepareKind(i);
 if($('#changePhoto'))$('#changePhoto').onclick=pick;
 const placeholder=()=>{const {cat,color}=formData();$('#pieceName').placeholder=color+' '+($('#kind').value||labels[cat]).toLowerCase()};
 $('#kind').onchange=placeholder;
 placeholder();$('#pieceCat').onchange=$('#pieceColor').onchange=placeholder;
 $('#pieceForm').onsubmit=e=>{
  e.preventDefault();if(account&&!editing&&state.items.filter(isUser).length>=150){$("#uploadError").textContent="Your account holds up to 150 uploads. Remove a piece first.";return}const data={...draft,...formData()};if(!data.name)data.name=$('#pieceName').placeholder;
  data.kind=$('#kind').value;
  if(editing)Object.assign(item(data.id),data);else state.items.unshift(data);
  persist();modal.close();
  if(e.submitter?.value==='style'){anchor=data.id;navigate('outfits')}
  else if(editing){if(view==='outfits')generate();render();notify('Changes saved')}
  else{anchor=data.id;navigate('wardrobe');notify('Added to your wardrobe','outfits','Style it')}
 }
}

// Rank possible combinations by ownership, occasion and palette, then diversify the set.
function affinity(i){
 const styleScore=[[3,3,2,1],[3,0,5,2],[3,5,1,0],[2,0,3,5]][occasion][i.style];
 return (isUser(i)?12:0)+styleScore+(state.liked.includes(i.id)?1:0);
}
function paletteScore(pieces){
 const neutrals=['Black','White','Gray','Cream','Beige','Navy','Brown'];
 const hues=[...new Set(pieces.map(i=>i.color).filter(c=>!neutrals.includes(c)))];
 const family=hues.every(c=>['Blue','Light blue'].includes(c))||hues.every(c=>['Red','Burgundy','Pink'].includes(c));
 return (hues.length<=1||family?4:hues.length===2?1:-5)+Math.min(2,new Set(pieces.map(i=>i.color)).size)
}
function generate(){
 outfits=[];
 const pool=state.items.filter(i=>!onlyMine||isUser(i));
 const fixed=pool.find(i=>i.id===anchor);
 if(!fixed)anchor='';
 const groups=categories.map((_,c)=>{
  if(fixed?.cat===c)return [fixed];
  return pool.filter(i=>i.cat===c).map(i=>[i,affinity(i)+Math.random()*2]).sort((a,b)=>b[1]-a[1]).slice(0,8).map(pair=>pair[0]);
 });
 const [tops,bottoms,dresses,layers,shoes,extras]=groups;
 const bases=[];
 if(fixed?.cat!==2)for(const top of tops)for(const bottom of bottoms)bases.push([top,bottom]);
 if(fixed?.cat!==0&&fixed?.cat!==1)for(const d of dresses)bases.push([d]);
 const candidates=[];
 for(const base of bases){
  let addOns=fixed?.cat===3?[[fixed]]:fixed?.cat===5?[[fixed]]:[...extras,...layers].map(i=>[i]);
  if(!addOns.length)addOns=[[]];
  for(const add of addOns)for(const shoe of shoes.length?shoes:[null]){
   const pieces=[...base,...add,...(shoe?[shoe]:[])];
   if(pieces.length<2||(fixed&&!pieces.includes(fixed)))continue;
   const ids=pieces.map(i=>i.id),key=ids.slice().sort().join('_');
   const score=pieces.reduce((v,i)=>v+affinity(i),0)/pieces.length*3+paletteScore(pieces)+Math.random()*(version?5:2)+(base.length===2?1:0);
   candidates.push({key,ids,score,occasion,base:base.map(i=>i.id)})
  }
 }
 const used={},seenBases=new Set();
 while(outfits.length<6&&candidates.length){
  let winner=-1,high=-Infinity;
  candidates.forEach((l,index)=>{
    const score=l.score-l.ids.reduce((s,id)=>s+(used[id]||0)*2,0)-(seenBases.has(l.base.join())?6:0);
    if(score>high){winner=index;high=score}
  });
  const l=candidates.splice(winner,1)[0];
  l.ids.forEach(id=>used[id]=(used[id]||0)+1);seenBases.add(l.base.join());outfits.push(l);
 }
}
function lookName(l){
 const pieces=l.ids.map(item),dress=pieces.find(i=>i.cat===2),base=dress||pieces.find(i=>i.cat===0)||pieces[0];
 const accent=pieces.find(i=>[3,5].includes(i.cat))||pieces[1];
 const other=accent?.color===base.color?pieces.find(i=>i.color!==base.color)?.color:accent?.color;
 return other?base.color+' & '+other.toLowerCase():'Tonal '+base.color.toLowerCase()
}
function tip(l){
 const pieces=l.ids.map(item),get=c=>pieces.find(i=>i.cat===c),top=get(0),bottom=get(1),layer=get(3),extra=get(5),shoe=get(4);
 const neutral=['Gray','Black','White','Cream','Brown','Beige','Navy'];
 const accent=pieces.filter(i=>!neutral.includes(i.color));
 if(layer)return 'Wear the '+layer.name.toLowerCase()+' open over '+(top?'the '+top.name.toLowerCase():'the dress')+' to show the layers underneath.';
 if(accent.length===1)return 'Let the '+accent[0].color.toLowerCase()+' stand out against the neutral pieces.';
 if(get(2))return shoe?.style===1?'Pair the dress with casual shoes for a relaxed finish.':'Keep the neckline simple and let the shape of the dress stand out.';
 if(occasion===1&&bottom&&shoe?.style===2)return 'Keep the hem just above the shoes for a clean line at the ankle.';
 if(occasion===2&&shoe?.style===1)return 'Keep the shoes visible with a slight cuff or a cropped hem.';
 if(extra?.sample===2&&top)return 'Carry the bag high on your shoulder to balance the proportions.';
 if(extra?.sample===10)return 'Let the dark frames stand out by keeping other accessories simple.';
 if(top&&bottom)return 'Try a loose front tuck to show the waist of the '+bottom.name.toLowerCase()+'.';
 return extra?'Finish the look with the '+extra.name.toLowerCase()+'.':'Try the pieces together for a '+occasions[l.occasion].toLowerCase()+' look.'
}
function lookCards(list){
 return list.map(l=>{
  const pieces=l.ids.map(item),n=pieces.length,owned=pieces.filter(isUser).length;
  return '<article class="look"><button class="body" data-do="look" data-id="'+l.key+'"><span class="board '+(n===3?'three':n===2?'two':'')+'">'+pieces.map(img).join('')+'</span><span class="name">'+lookName(l)+'</span><span class="meta">'+occasions[l.occasion]+' · '+label(n)+' · '+(!owned?'Sample look':owned===n?'Your clothes':owned+' of yours')+'</span><span class="muted">'+esc(tip(l))+'</span></button>'+heart(l.key,state.saved.some(a=>a.key===l.key),true)+'</article>'
 }).join('')
}
function outfitPage(){
 const pool=state.items.filter(i=>!onlyMine||isUser(i));
 main.innerHTML='<div class="toolbar"><h2>Outfit ideas</h2><button class="btn" data-do="shuffle">'+icon('shuffle')+'Shuffle</button></div><p class="muted">Choose a piece to style or let Drape mix your wardrobe.</p><div class="choices"><label class="field">Style around<select id="anchor"><option value="">Any item</option>'+pool.map(i=>'<option '+(i.id===anchor?'selected':'')+' value="'+i.id+'">'+esc(i.name)+'</option>').join('')+'</select></label>'+select('Occasion','occasion',occasions,occasion)+'<label class="check"><input id="only" type="checkbox" '+(onlyMine?'checked':'')+'>Only my uploads</label></div><div class="looktitle"><h3>'+outfits.length+' '+(outfits.length===1?'look':'looks')+'</h3></div><div class="grid looks">'+(lookCards(outfits)||empty('Add a few more pieces','Try a top and a bottom, or a dress.'+(onlyMine?' You can also turn off “Only my uploads” to include samples.':' You can restore sample clothes from your wardrobe.'),'upload','Add clothes'))+'</div>';
 $('#anchor').onchange=e=>{anchor=e.target.value;refreshLooks()};
 $('#occasion').onchange=e=>{occasion=+e.target.value;refreshLooks()};
 $('#only').onchange=e=>{onlyMine=e.target.checked;refreshLooks()}
}
function refreshLooks(){generate();outfitPage()}
function currentLook(id){return (view==='saved'?state.saved:outfits).find(l=>l.key===id)}
function showLook(l){
 const liked=state.saved.some(a=>a.key===l.key);
 openPanel(lookName(l),'<p class="muted info">'+esc(tip(l))+'</p>'+l.ids.map(item).map(i=>'<button class="pick" data-do="detail" data-id="'+i.id+'">'+img(i)+'<span>'+esc(i.name)+'<small>'+categories[i.cat]+' · '+(isUser(i)?'Your upload':'Sample item')+'</small></span>'+icon('right')+'</button>').join('')+'<div class="actions"><button class="btn" data-do="saveLook" data-id="'+l.key+'">'+icon('heart')+(liked?'Remove from saved':'Save outfit')+'</button></div>')
 if(l.ids.map(item).every(isUser))panel.insertAdjacentHTML('beforeend','<button class="btn outline wide" data-social="shareLook" data-key="'+l.key+'">Post this outfit</button>');
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 const {id,nav,do:action}=b.dataset;
 if(nav){if(nav==='discover')feedMode={mode:'all'};if(nav==='outfits'&&view!=='outfits'){anchor='';onlyMine=false}navigate(nav);return}
 const i=item(id);
 switch(action){
  case 'wardrobe':case 'outfits':navigate(action);break;
  case 'close':modal.close();break;
  case 'category':cat=+id;grid();break;
  case 'tab':tab=id;savedPage();break;
  case 'filters':filters();break;
  case 'reset':modal.close();resetFilters();render();break;
  case 'samples':manageSamples();break;
  case 'upload':upload();break;
  case 'edit':editor(i);break;
  case 'style':anchor=id;onlyMine=false;navigate('outfits');break;
  case 'detail':detail(i);break;
  case 'remove':
    openPanel('Remove item?','<p class="muted">Remove '+esc(i.name)+' and any saved outfits that use it?</p><div class="actions"><button class="btn outline" data-do="close">Cancel</button><button class="btn danger" id="confirm">Remove</button></div>');
    $('#confirm').onclick=()=>{removeItems([id]);notify('Item removed')};break;
  case 'like':{
    const yes=state.liked.includes(id);
    if(yes)state.liked=state.liked.filter(k=>k!==id);else state.liked.unshift(id);
    persist();if(view==='saved')savedPage();else if(view==='wardrobe')grid();
    if(modal.open)detail(i);break
  }
  case 'shuffle':version++;refreshLooks();break;
  case 'look':showLook(currentLook(id));break;
  case 'saveLook':{
    const yes=state.saved.some(l=>l.key===id);
    if(!yes&&account&&state.saved.length>=500){modal.close();notify('Remove a saved look before saving another.');return}if(yes)state.saved=state.saved.filter(l=>l.key!==id);else state.saved.unshift(currentLook(id));
    persist();modal.close();render();notify(yes?'Outfit removed from saved':'Outfit saved');break
  }
 }
});
