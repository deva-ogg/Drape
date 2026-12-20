let detector,jobSeq=0;
const jobs=new Map();
function stopAI(){
 detector?.terminate();detector=null;
 for(const job of jobs.values())job.reject(Error('Image scanning unavailable'));
 jobs.clear()
}
function scanFrame(source,pose=false){
 if(!detector){
  detector=new Worker('/vision-worker.js');
  detector.onerror=stopAI;
  detector.onmessage=({data})=>{
   const job=jobs.get(data.id);if(!job)return;
   jobs.delete(data.id);data.error?job.reject(Error(data.error)):job.resolve(data.result)
  }
 }
 const n=pose?192:224,canvas=document.createElement('canvas');canvas.width=canvas.height=n;
 const ctx=canvas.getContext('2d'),s=n/Math.max(source.width,source.height),w=source.width*s,h=source.height*s;
 ctx.fillStyle=pose?'black':'white';ctx.fillRect(0,0,n,n);
 ctx.drawImage(source,(n-w)/2,(n-h)/2,w,h);
 const pixels=ctx.getImageData(0,0,n,n).data,id=++jobSeq;
 const timeout=setTimeout(stopAI,55000);
 return new Promise((resolve,reject)=>{
  jobs.set(id,{resolve,reject});detector.postMessage({id,pixels,pose},[pixels.buffer])
 }).finally(()=>clearTimeout(timeout))
}
function unpack(sig){
 const a=new Int8Array(Uint8Array.from(atob(sig),ch=>ch.charCodeAt(0)).buffer),len=Math.hypot(...a)||1;
 return Float32Array.from(a,v=>v/len)
}
function pack(a){
 const peak=Math.max(...a.map(Math.abs))||1;
 return btoa(String.fromCharCode(...a.map(v=>Math.round(v*127/peak)&255)))
}
function dot(a,b){let x=0;for(let j=0;j<a.length;j++)x+=a[j]*b[j];return x}
const visualTypes=garmentTypes.flatMap((group,cat)=>group.map(kind=>({kind,cat}))).map((v,i)=>({...v,vector:unpack(visionLabels.text[i])}));
const references=defaults().items.map(i=>({...i,vector:unpack(visionLabels.samples[i.sample])}));
function classify(vector,scope=null){
 const near=references.map(i=>({kind:typeOfPiece(i),sim:dot(i.vector,vector)}));
 const choices=visualTypes.filter(t=>!scope||scope.includes(t.cat)).map(({kind,cat,vector:v})=>{
  const proto=Math.max(0,...near.filter(p=>p.kind===kind).map(p=>p.sim));
  const prior=['T-shirt','Shirt','Jeans','Sneakers','Trousers','Dress','Skirt','Jacket'].includes(kind)?.016:0;
  const score=dot(v,vector)+Math.max(0,proto-.65)*.40+prior+(scope&&kind==='Sneakers'?.021:0);
  return {kind,cat,score}
 }).sort((a,b)=>b.score-a.score);
 return {...choices[0],uncertain:choices[0].score-choices[1].score<.012}
}
function cropCanvas(input,x,y,w,h){
 const c=document.createElement('canvas');
 const left=Math.max(0,Math.floor(x)),top=Math.max(0,Math.floor(y));
 c.width=Math.max(1,Math.min(input.width,Math.ceil(x+w))-left);
 c.height=Math.max(1,Math.min(input.height,Math.ceil(y+h))-top);
 c.getContext('2d').drawImage(input,-left,-top);return c
}
function compressPhoto(source,maxSize,limit){
 for(let size=maxSize;size>80;size=Math.floor(size*.72)){
  const c=document.createElement('canvas'),scale=Math.min(1,size/Math.max(source.width,source.height));
  c.width=Math.max(1,Math.round(scale*source.width));c.height=Math.max(1,Math.round(scale*source.height));
  c.getContext('2d').drawImage(source,0,0,c.width,c.height);
  for(const q of [.85,.73,.6,.48]){
   const src=c.toDataURL('image/jpeg',q);if(src.length<=limit)return src
  }
 }
 throw Error('Image too large')
}
async function outfitRegions(c){
 const points=await scanFrame(c,true),d=Math.max(c.width,c.height);
 const pair=n=>[n,n+1].map(i=>({x:points[i*3+1]*d-(d-c.width)/2,y:points[i*3]*d-(d-c.height)/2,q:points[i*3+2]}));
 function center(n){
  const p=pair(n).filter(v=>v.q>.23);
  if(!p.length)return;
  return {x:p.reduce((s,v)=>s+v.x,0)/p.length,y:p.reduce((s,v)=>s+v.y,0)/p.length,width:Math.abs(p[0].x-p.at(-1).x)}
 }
 const chest=center(5),hips=center(11),knee=center(13),feet=center(15);
 if(!chest||!hips||hips.y-chest.y<d*.11)return [];
 const torso=hips.y-chest.y,span=Math.max(chest.width*1.65,torso*.88,hips.width*1.55);
 const rows=[];
 function add(cx,y,w,h,scope){
  const patch=cropCanvas(c,cx-w/2,y,w,h);
  rows.push({patch,scope})
 }
 const waist=hips.y+.1*torso;
 add((chest.x+hips.x)/2,chest.y-torso*.14,span,torso*1.24,[0,3]);
 if(c.height-waist>torso*.24){
  const bottom=feet?.y||Math.min(c.height,hips.y+torso*1.55);
  if(bottom-waist>torso*.22)add((hips.x+(knee||hips).x)/2,waist,span*.87,bottom-waist,[1])
 }
 if(feet&&feet.y>waist+.48*torso&&c.height-feet.y>torso*.04){
  add(feet.x,feet.y-.1*torso,Math.max(span*.9,feet.width+.54*torso),.4*torso,[4])
 }
 return rows
}
async function detectLook(c){
 const regions=await outfitRegions(c);
 const whole=await scanFrame(c),full=classify(whole);
 if(!regions.length||full.cat===2&&!full.uncertain)regions.splice(0,regions.length,{patch:c,vector:whole});
 const results=[];
 for(const r of regions){
  const v=r.vector||await scanFrame(r.patch);
  const {kind,cat}=classify(v,r.scope);
  const {width:w,height:h}=r.patch;
  const color=estimateColor(cropCanvas(r.patch,w*.23,h*.15,w*.54,h*.7));
  results.push({kind,cat,color,style:0,sig:pack(v),src:compressPhoto(r.patch,260,50000)})
 }
 return results
}
const cachedVisuals=new WeakMap();
const visualSig=i=>!isUser(i)?visionLabels.samples[i.sample]:i.sig||cachedVisuals.get(i);
function compareVisual(a,b){
 const x=visualSig(a),y=visualSig(b);
 if(!x||!y)return null;
 return dot(unpack(x),unpack(y))
}
async function scanExisting(i){
 if(visualSig(i))return;
 const im=new Image();im.src=photo(i);await im.decode();
 cachedVisuals.set(i,pack(await scanFrame(im)))
}
async function autoTag(c,token){
 let skip;
 const skipJob=new Promise(resolve=>{skip=()=>resolve(null)});
 const err=$('#uploadError');
 err.innerHTML='<div class="aiStatus">Scanning clothes on this device…<br>First use downloads the AI model. <button type="button" class="text" id="skipAI">Enter manually</button></div>';
 $('#skipAI').onclick=skip;
 try{
  const v=await Promise.race([scanFrame(c),skipJob]);
  if(!v||token!==reading)return null;
  const {kind,cat,uncertain}=classify(v);
  const color=[0,2,3].includes(cat)?estimateColor(cropCanvas(c,c.width*.29,c.height*.32,c.width*.42,c.height*.36)):estimateColor(c);
  return {kind,cat,color,uncertain,sig:pack(v)}
 }catch{return null}
}
function photoTools(selected,update){
 let cover,tags=[],busy=false,seq=0;
 const mount=$('#fitPanel');
 function renderFit(note=''){
  mount.innerHTML=`${cover?'<img class="fitPhoto" src="'+cover+'" alt="Outfit photo preview">':''}
   <div class="fitControls"><button type="button" class="btn outline" id="chooseFit">${icon('upload')}${cover?'Change photo':'Add outfit photo'}</button>${cover?'<button type="button" class="text" id="clearFit">Remove</button>':''}</div>
   <p class="fitHint" role="status">${esc(note||(!cover?'Try a standing photo with one person in frame. AI looks for clothing on your device.':''))}</p>
   ${busy&&cover?'<button type="button" class="text" id="skipFit">Tag manually</button>':''}
   <div id="tagReview"></div>`;
  $('#chooseFit').onclick=()=>{
   const input=document.createElement('input');input.type='file';input.accept='image/jpeg,image/png,image/webp';input.onchange=()=>read(input.files[0]);input.click()
  };
  if($('#clearFit'))$('#clearFit').onclick=()=>{seq++;cover=undefined;tags=[];busy=false;renderFit()};
  if($('#skipFit'))$('#skipFit').onclick=()=>{seq++;busy=false;tags=[manual()];renderFit('Select the visible pieces and colors.')};
  drawTags();update()
 }
 function manual(){
  const cat=[0,1,4,3,5].find(x=>!tags.some(t=>t.cat===x));
  return {cat,kind:garmentTypes[cat][0],color:'Black',style:0,src:compressPhoto(preview,180,48000)}
 }
 function drawTags(){
  const list=$('#tagReview');
  if(!cover||busy){list.innerHTML='';return}
  if(selected.size){list.innerHTML='<p class="fitHint">Using the wardrobe pieces selected below. Clear your selection to use photo tags instead.</p>';return}
  list.innerHTML='<strong>Check the pieces</strong>'+tags.map((tag,n)=>`<div class="tagRow">
   ${img(tag)}<select aria-label="Piece ${n+1}" data-type="${n}">${garmentTypes.map((g,j)=>`<optgroup label="${categories[j]}">${g.map(k=>`<option ${k===tag.kind?'selected':''}>${k}</option>`).join('')}</optgroup>`).join('')}</select>
   <select aria-label="Color ${n+1}" data-tone="${n}">${Object.keys(colors).map(k=>`<option ${k===tag.color?'selected':''}>${k}</option>`).join('')}</select>
   <button type="button" data-untag="${n}" aria-label="Remove piece ${n+1}">${icon('close')}</button></div>`).join('')+(tags.length<4?'<button type="button" id="newTag" class="text">+ Tag another piece</button>':'');
  list.querySelectorAll('[data-type]').forEach(el=>el.onchange=()=>{
   const t=tags[+el.dataset.type];t.kind=el.value;t.cat=garmentTypes.findIndex(g=>g.includes(t.kind));update()
  });
  list.querySelectorAll('[data-tone]').forEach(el=>el.onchange=()=>{tags[+el.dataset.tone].color=el.value;update()});
  list.querySelectorAll('[data-untag]').forEach(el=>el.onclick=()=>{tags.splice(+el.dataset.untag,1);drawTags();update()});
  if($('#newTag'))$('#newTag').onclick=()=>{tags.push(manual());drawTags();update()}
 }
 let preview;
 async function read(file){
  if(!file)return;
  const id=++seq;
  busy=true;cover=undefined;tags=[];renderFit('Reading photo…');
  const current=()=>seq===id&&mount.isConnected;
  try{
   if(!/^image\/(jpeg|webp|png)$/.test(file.type)||file.size>20*1024*1024)throw Error();
   const im=await createImageBitmap(file);
   if(!current()){im.close();return}
   const scale=Math.min(1,1200/Math.max(im.width,im.height)),c=document.createElement('canvas');
   c.width=Math.max(1,Math.round(im.width*scale));c.height=Math.max(1,Math.round(im.height*scale));
   const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0,c.width,c.height);im.close();
   preview=c;cover=compressPhoto(c,1000,195000);
   renderFit('Looking for clothing on this device…');
   const results=await detectLook(c);
   if(!current())return;
   tags=results;busy=false;renderFit('AI suggestions can be wrong. Check each tag and the photo before publishing.')
  }catch(e){
   if(!current())return;
   busy=false;if(cover)tags=[manual()];
   renderFit(cover?'AI unavailable. Tag the visible clothes manually.':'Choose a JPG, PNG or WebP under 20 MB.')
  }
 }
 return {renderFit,drawTags,get busy(){return busy},get cover(){return cover},get tags(){return tags.map(t=>({...t,name:t.color+' '+t.kind.toLowerCase()}))}}
}

