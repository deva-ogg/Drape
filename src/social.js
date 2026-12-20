Object.assign(paths,{compass:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM16 8l-2.5 5.5L8 16l2.5-5.5Z',chat:'M21 11a9 9 0 0 1-12 8.5L3 21l1.5-5A9 9 0 1 1 21 11Z',bookmark:'M6 3h12v18l-6-4-6 4z',star:'m12 2 3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z'});
const aliases=[
 ['tee|tees|t shirts?|tshirts?','shirts?|oxford|button (up|down)','polo','tank|cami','blouse','hoodie|hoody','sweater|jumper|pullover','cardigan','sweatshirt','crop(ped)? top','kurta|kurti','vest'],
 ['jeans?|denims?','trousers?|pants?|slacks','chinos?','skirts?','shorts','joggers?|sweatpants','leggings?','cargos?','palazzo'],
 ['dress(es)?','jumpsuit','romper','saree|sari','gown'],
 ['jackets?','coats?|trench|parka','blazer','bomber','puffer','windbreaker'],
 ['sneakers?|trainers?|running shoes?|kicks','loafers?|moccasins?','boots?','sandals?|slides?','heels?|pumps?|stilettos?','flats?|ballerinas?','oxfords?|brogues?','slippers?'],
 ['bag|backpack|handbag|tote|purse|clutch','shades|sunglasses|glasses','belt','cap|hat|beanie','scarf','watch','necklace|chain','earrings?','bracelet','ring','tie']
];
function typeOfPiece(i){
 if(i.kind)return i.kind;
 const name=i.name.toLowerCase().replace(/[^a-z]+/g,' ');
 let best='',score=-1;
 aliases[i.cat].forEach((pattern,n)=>{
  if(new RegExp('\\b('+pattern+')\\b').test(name)){
   const specificity=([1,1,0,0,0,0][i.cat]===n?0:1);
   if(specificity>score){score=specificity;best=garmentTypes[i.cat][n]}
  }
 });return best
}
function prepareKind(i){
 $('#pieceStyle').closest('label').insertAdjacentHTML('beforebegin','<label class="field">Garment type<select id="kind"></select></label>');
 const refresh=()=>$('#kind').innerHTML='<option value="">Use item name for matching</option>'+garmentTypes[+$('#pieceCat').value].map(k=>`<option ${k===i.kind?'selected':''}>${k}</option>`).join('');
 refresh();$('#pieceCat').addEventListener('change',refresh)
}
function matchesFor(target,demo){
 const kind=typeOfPiece(target),tone=target.color;
 const families=[['White','Cream','Beige'],['Black','Gray','Navy'],['Navy','Blue','Light blue'],['Brown','Beige'],['Red','Burgundy','Pink'],['Orange','Yellow']];
 return state.items.filter(i=>i.cat===target.cat&&(demo||isUser(i))).map(i=>{
  const t=typeOfPiece(i),same=!!kind&&kind===t,color=i.color===tone;
  const close=families.some(group=>group.includes(i.color)&&group.includes(tone));
  const sim=compareVisual(target,i);
  const visual=sim===null?0:Math.max(-5,Math.min(18,(sim-.64)*52));
  const score=(isUser(i)?120:0)+(same?44:!kind||!t?5:0)+(color?26:close?10:0)+visual+(i.style===target.style?5:0)+(state.liked.includes(i.id)?1:0);
  const why=(same&&color?'Type & color match':same?'Same type · different color':color?'Color match · check type':close?'Similar color · check type':'Category alternative')+(sim!==null&&sim>.78?' · similar photo':'');
  return {i,score,why}
 }).sort((a,b)=>b.score-a.score)
}
let feedMode={mode:'all'},posts=[],weekNo=0,browseId=0;
const theme=w=>themes[w%themes.length];
const social=(op,args={})=>api('social',{op,handle:account,...args});
const sb=(key,label,props='',cls='text')=>`<button type="button" class="${cls}" data-social="${key}" ${props}>${label}</button>`;
const msg=e=>({401:'Please log in again.',404:'This is no longer available.',409:'Your wardrobe or challenge changed. Refresh before posting.',429:'You’ve reached the posting limit. Try again later.'}[e.status]||'Couldn’t complete that. Check your connection and retry.');
function trouble(e){
 if(!modal.open)return notify(msg(e));
 if(!$('#socialError'))panel.insertAdjacentHTML('beforeend','<p id="socialError" role="alert" class="error"></p>');
 $('#socialError').textContent=msg(e);$('#socialError').scrollIntoView({block:'nearest'})
}
function visit(mode='all',who,post){
 feedMode={mode,who,post};navigate('discover')
}
function profileLink(who){
 return who?sb('author',`<i>${esc(who[0].toUpperCase())}</i><span>@${esc(who)}</span>`,`data-who="${esc(who)}"`,'creator'):'<span class="creator"><i>'+icon('spark')+'</i>Drape Studio</span>'
}
function board(pieces){
 return `<div class="board ${pieces.length===3?'three':pieces.length===2?'two':''}">${pieces.map(img).join('')}</div>`
}
function reaction(p,key,sym,title,n,active){
 return sb(key,icon(sym)+(n??''),`aria-label="${title}" title="${title}" ${['save','like'].includes(key)?'aria-pressed="'+!!active+'"':''}`,'react '+(active?'active':''))
}
function reactions(p){
 return reaction(p,'like','heart','Like',p.likes,p.liked)+reaction(p,'comments','chat','Comments',p.comments)+reaction(p,'rate','star','Rate outfit',p.average??'–',p.rating)+reaction(p,'save','bookmark','Bookmark','',p.saved)+sb('more','•••','aria-label="Post options"','react')
}
function postCard(p){
 if(p.samples)p.pieces=p.samples.map(n=>defaults().items.find(i=>i.sample===n));
 return `<article class="post" data-post="${p.id}">
 <div class="byline">${profileLink(p.author)}<small>${p.author?new Date(p.created).toLocaleDateString(undefined,{day:'numeric',month:'short'}):'Sample look'}</small></div>
 ${p.cover?'<button class="fitCover" data-social="viewFit" aria-label="View outfit photo"><img loading="lazy" alt="Outfit as worn" src="'+p.cover+'"></button>':board(p.pieces)}
 <div class="reacts">${reactions(p)}</div>
 <strong>${esc(p.caption)}</strong>
 ${p.parent?sb('source','Remix of '+(p.credit==='Studio'?'Drape Studio':'@'+esc(p.credit)),'','credit'):''}
 <div class="tags">${p.week!=null?'<span>'+theme(p.week)+'</span>':''}${p.advice?sb('comments','Style advice wanted','','advice'):''}</div>
 ${sb('recreate',icon('spark')+'Recreate with my wardrobe','','btn outline')}</article>`
}
function profileHead(who,info){
 const mine=who===account;
 return `<section class="theme"><div><h3>@${esc(who)}</h3><p>${esc(info.bio||'')} </p><small>${info.followers} follower${info.followers===1?'':'s'}</small></div><div class="profileActions">${mine?sb('editProfile','Edit profile','','btn outline')+sb('blocks','Blocked accounts'):sb('follow',info.following?'Unfollow':'Follow',`data-on="${!info.following}"`,'btn')+sb('block','Block')}</div></section>`
}
let profileInfo;
async function discover(more=false){
 const ticket=++browseId,{mode,who}=feedMode;
 if(!more){
 posts=[];
 main.innerHTML=`<div class="toolbar"><h2>Discover</h2>${sb('publish',icon('plus')+'Post outfit','','btn')}</div>
 <div class="tabs socialTabs">${[['all','Latest'],['following','Following'],['week','Challenge'],['advice','Style advice'],['saved','Bookmarks'],['profile','My profile']].map(([k,t])=>sb('browse',t,`data-mode="${k}"`,'pill '+(mode===k&&(k!=='profile'||who===account)?'on':''))).join('')}</div>
 <div id="highlight"></div><div id="feed"></div><div id="tail" class="end"></div>`;
 if(!account){$('#tail').innerHTML=empty('Discover the community','Log in to share outfits and recreate looks with your clothes.','loginSocial','Log in','compass');$('#tail button').onclick=()=>signForm();return}
 }
 $('#tail').textContent='Loading looks…';
 try{
  const data=await social('feed',{...feedMode,before:more?posts.at(-1).id:undefined});
  if(view!=='discover'||ticket!==browseId)return;
  weekNo=data.week;profileInfo=data.profile;
  $('#highlight').innerHTML=mode==='profile'?profileHead(who,data.profile):['all','week'].includes(mode)?`<section class="theme"><div><small>Weekly challenge</small><h3>${theme(weekNo)}</h3><p>Share your take by Sunday, 23:59 UTC.</p></div>${sb(mode==='week'?'join':'challenge',mode==='week'?'Join challenge':'View challenge '+icon('right'),'','btn outline')}</section>`:'';
  posts.push(...data.posts);
  $('#feed').insertAdjacentHTML('beforeend',data.posts.map(postCard).join(''));
  $('#tail').innerHTML=!posts.length?`<h3>${({saved:'Bookmark a look to find it here',following:'Follow creators to see their outfits here',week:'Be the first to join this week',advice:'No open style questions yet',profile:'No posts yet'})[mode]||'No looks here yet'}</h3>${sb('latest','Browse latest','','btn outline')}`:data.posts.length===6?sb('next','More looks','','btn outline'):''
 }catch(e){
  if(ticket===browseId&&view==='discover')$('#tail').innerHTML=esc(msg(e))+' '+sb('retry','Retry')
 }
}
function refreshPost(p){
 const card=$('[data-post="'+p.id+'"] .reacts');if(card)card.innerHTML=reactions(p)
}
async function thumbnail(i){
 const im=new Image();im.src=photo(i);await im.decode();
 const c=document.createElement('canvas'),s=Math.min(1,360/Math.max(im.width,im.height));
 c.width=Math.max(1,Math.round(im.width*s));c.height=Math.max(1,Math.round(im.height*s));c.getContext('2d').drawImage(im,0,0,c.width,c.height);
 for(const q of [.83,.67,.45,.25]){const src=c.toDataURL('image/jpeg',q);if(src.length<=85000)return {...i,src}}
 throw Error()
}
function compose(ids=[],original=null,challenge=false){
 if(!account)return signForm();
 const own=state.items.filter(isUser);
 const selected=new Set(ids);
 openPanel(original?'Post remix':'Post outfit',`<p class="muted">${original?'Inspired by '+(original.author?'@'+esc(original.author):'Drape Studio')+'. ':''}Share a photo of what you’re wearing${own.length>=2?' or build a look from your wardrobe':''}.</p>
 <div id="fitPanel"></div>
 ${own.length>=2?'<p class="fitHint">Wardrobe board · Choose 2–4 uploads, one per category.</p>':''}
 <div class="picker">${own.map(i=>sb('piece',img(i)+`<span>${esc(i.name)}</span>`,`data-piece="${i.id}" aria-pressed="${selected.has(i.id)}"`,'choice')).join('')}</div>
 <label class="field">Caption or style question<input id="caption" maxlength="200" placeholder="What would you wear with this?"></label>
 <label class="check"><input type="checkbox" id="advice">Ask for style advice</label>
 ${weekNo?`<label class="check"><input type="checkbox" id="join" ${challenge?'checked':''}>Join this week’s ${theme(weekNo)} challenge</label>`:''}
 <div class="publishNote">Everyone signed in can see @${esc(account)}, your caption, the full outfit photo and any selected pieces or tags. Check faces and backgrounds before sharing. Delete the post separately to remove these copies.</div>
 <div id="preview"></div><button class="btn wide" id="sendPost">Publish to Discover</button>`);
 const update=()=>{
  const tagged=fit.cover&&!selected.size,pieces=tagged?fit.tags:[...selected].map(item),cs=new Set(pieces.map(i=>i.cat));
  const good=pieces.length>=(tagged?1:2)&&cs.size===pieces.length&&(cs.has(2)?!cs.has(0)&&!cs.has(1):tagged||cs.has(0)&&cs.has(1));
  $('#preview').textContent=good?pieces.map(i=>i.name).join(' · '):tagged?'Use one tag per category. Use a dress or separates.':selected.size?'Choose a top and bottom or a dress with another piece.':'';
  $('#sendPost').disabled=fit.busy||!good||!$('#caption').value.trim()
 };
 const fit=photoTools(selected,update);fit.renderFit();
 if(own.length<2)panel.querySelector('.picker').hidden=true;
 panel.querySelectorAll('[data-piece]').forEach(b=>b.onclick=()=>{
  const id=b.dataset.piece;
  if(selected.has(id))selected.delete(id);else if(selected.size<4)selected.add(id);else return $('#preview').textContent='Deselect a piece to swap it.';
  b.setAttribute('aria-pressed',selected.has(id));fit.drawTags();update()
 });
 $('#caption').oninput=update;update();
 $('#sendPost').onclick=async e=>{
  const b=e.currentTarget,form=panel.querySelectorAll('input,.choice,#sendPost,#fitPanel button,#fitPanel select');
  const fields={caption:$('#caption').value,advice:$('#advice').checked,week:$('#join')?.checked?weekNo:null,post:original?.id,cover:fit.cover,photoTags:!selected.size};
  form.forEach(el=>el.disabled=true);b.textContent='Publishing…';
  try{
   if(!revision&&!pending&&!saving&&!failed)persist();
   if(pending&&!failed)await push();
   while(saving)await new Promise(resolve=>setTimeout(resolve,100));
   if(failed||pending)throw {status:409};
   const pieces=fields.photoTags?fit.tags:await Promise.all([...selected].map(id=>thumbnail(item(id))));
   if(!b.isConnected)return;
   await social('publish',{...fields,pieces,revision});
   if(b.isConnected){visit(fields.week===null?'all':'week');notify('Outfit published')}
  }catch(e){if(b.isConnected){form.forEach(el=>el.disabled=false);b.textContent='Publish to Discover';trouble(e)}}
 }
}
function recreate(p,demo=false){
 const rows=p.pieces.map(t=>matchesFor(t,demo)),choice=rows.map(r=>r[0]?.i.id||'');
 openPanel('Recreate this look',`<p class="muted" id="rankNote">Matches use garment type, color, style and available AI photo details. Swap any piece below.</p>
 ${state.items.some(i=>!isUser(i))?`<label class="check"><input id="demo" type="checkbox" ${demo?'checked':''}>Include sample previews</label>`:''}
 <div class="matchLabel">Original <span>Your wardrobe</span></div><div id="matches"></div><p class="muted" id="matchInfo"></p>
 <button class="btn wide" id="storeMatch">Save outfit</button><button class="btn outline wide" id="remix">Post remix</button><button class="text wide" data-do="upload">Add clothes</button>`);
 if($('#demo'))$('#demo').onchange=e=>recreate(p,e.target.checked);
 function paint(){
  $('#matches').innerHTML=rows.map((r,n)=>{
   const t=p.pieces[n],match=r.find(m=>m.i.id===choice[n]),i=match?.i;
   return `<div class="match"><div>${img(t)}<strong>${esc(t.name)}</strong><small>${t.color} · ${typeOfPiece(t)||labels[t.cat]}</small></div>
   <div>${i?img(i):'<div class="gap">'+icon(categories[t.cat])+'</div>'}
   ${r.length?`<select data-swap="${n}" aria-label="Swap ${esc(t.name)}">${r.map(({i})=>`<option value="${i.id}" ${choice[n]===i.id?'selected':''}>${isUser(i)?'':'Sample · '}${esc(i.name)} (${i.color})</option>`).join('')}<option value="" ${!i?'selected':''}>Skip this piece</option></select>`:'<strong>Missing '+labels[t.cat].toLowerCase()+'</strong>'}
   <small>${i?(isUser(i)?i.color+' · '+match.why:'Sample preview only'):r.length?'Skipped':'No matching category'}</small></div></div>`
  }).join('');
  const pieces=choice.filter(Boolean).map(item),cats=pieces.map(i=>i.cat),ids=pieces.map(i=>i.id),key=ids.slice().sort().join('_');
  const valid=pieces.length>=2&&(cats.includes(2)||cats.includes(0)&&cats.includes(1)),hasSamples=pieces.some(i=>!isUser(i)),already=state.saved.some(l=>l.key===key);
  $('#matchInfo').textContent=pieces.filter(isUser).length+' of '+rows.length+' from your uploads. '+(hasSamples?'Samples are preview only.':!valid?'Add a top and bottom or a dress with another piece to save.':ids.length<rows.length?'You can save just the selected pieces.':'');
  $('#storeMatch').disabled=!valid||hasSamples||already;$('#remix').disabled=!valid||hasSamples;
  $('#storeMatch').textContent=already?'Already saved':ids.length<rows.length?'Save selected pieces':'Save outfit';
  $('#storeMatch').onclick=()=>{
   changed=true;
   if(state.saved.length>=500)return $('#matchInfo').textContent='Remove a saved outfit first.';
   state.saved.unshift({key,ids,occasion:0});persist();paint()
  };
  $('#remix').onclick=()=>compose(ids,p);
  panel.querySelectorAll('[data-swap]').forEach(el=>el.onchange=()=>{changed=true;$('#rankNote').textContent='Using your selection.';choice[+el.dataset.swap]=el.value;paint()})
 }
 let changed=false;paint();
 const note=$('#rankNote'),todo=[...new Set([...p.pieces,...rows.flat().map(m=>m.i)])].filter(i=>!visualSig(i));
 if(todo.length&&rows.some(r=>r.length>1)){
  (async()=>{
   try{
    for(const [n,i] of todo.entries()){
     if(!note.isConnected||changed)return;
     note.textContent='Checking photos on this device · '+(n+1)+' of '+todo.length+'. Swap to keep your choice.';
     await scanExisting(i)
    }
    if(!note.isConnected||changed)return;
    p.pieces.forEach((t,n)=>{rows[n]=matchesFor(t,demo);choice[n]=rows[n][0]?.i.id||''});
    paint();note.textContent='Updated using AI photo similarity, type, color and style.'
   }catch{note.textContent='Photo scan unavailable. Using garment details instead.'}
  })()
 }
}
function editText(title,description,initial,n,label,save){
 openPanel(title,`<p class="muted">${esc(description)}</p><label class="field">${label}<textarea maxlength="${n}" rows="3" id="newText">${esc(initial)}</textarea></label><button class="btn wide" id="submitText">${title}</button>`);
 $('#submitText').onclick=async e=>{
  const b=e.currentTarget;b.disabled=true;
  try{await save($('#newText').value.trim())}catch(e){b.disabled=false;trouble(e)}
 }
}
function comments(p){
 openPanel(p.advice?'Style advice':'Comments',`<p class="muted">${esc(p.caption)}</p><div class="reply"><input maxlength="300" placeholder="Write a comment" aria-label="Comment" id="newReply"><button class="btn" id="sendReply">Send</button></div><div id="thread">Loading…</div>`);
 const root=$('#thread');
 async function read(before){
  try{
   const data=await social('thread',{post:p.id,before});
   if(!root.isConnected)return;
   if(!before)root.innerHTML='';
   $('#older')?.remove();
   root.insertAdjacentHTML('beforeend',data.comments.map(c=>`<div class="comment" data-comment="${c.id}">${profileLink(c.actor)}<p>${esc(c.val)}</p>
   ${c.actor===account||p.author===account?sb('erase','Delete'):''} ${c.actor!==account?sb('flag','Report'):''}</div>`).join('')||(!before?'<p class="muted">Start the conversation.</p>':''));
   if(data.comments.length===40){root.insertAdjacentHTML('beforeend','<button class="text wide" id="older">Older comments</button>');$('#older').onclick=()=>read(data.comments.at(-1).id)}
  }catch(e){if(root.isConnected)root.textContent=msg(e)}
 }
 $('#sendReply').onclick=async e=>{
  const b=e.currentTarget,input=$('#newReply'),value=input.value.trim();
  if(!value)return;b.disabled=input.disabled=true;
  try{await social('comment',{post:p.id,value});p.comments++;refreshPost(p);input.value='';if(root.isConnected)await read()}catch(e){trouble(e)}
  finally{b.disabled=input.disabled=false}
 };
 $('#newReply').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('#sendReply').click()};
 root.onclick=async e=>{
  const b=e.target.closest('[data-social]'),row=b?.closest('.comment');
  if(!row||!['erase','flag'].includes(b.dataset.social))return;
  const comment=+row.dataset.comment;
  if(b.dataset.social==='flag')return report(p,comment);
  if(!confirm('Delete this comment?'))return;
  try{await social('erase',{post:p.id,comment});row.remove();p.comments=Math.max(0,p.comments-1);refreshPost(p)}catch(e){trouble(e)}
 };
 read()
}
function report(p,comment){
 editText('Send report','This will hide the '+(comment?'comment':'outfit')+' for you and send a report to Drape for review.','',300,'Reason',async value=>{
  if(!value)return $('#newText').focus();
  await social(comment?'flag':'report',{post:p.id,comment,value});visit();notify('Report submitted')
 })
}
function rate(p){
 openPanel('Rate outfit',`<p class="muted">${esc(p.caption)}</p><div class="stars">${[1,2,3,4,5].map(n=>sb('star',icon('star'),`aria-label="${n} stars" data-num="${n}"`,n<=+p.rating?'active':'')).join('')}</div><p class="muted">Average · ${p.average??'No ratings yet'}</p>${p.rating?sb('star','Remove my rating','data-num="0"','text wide'):''}`);
 if(p.author===account){panel.querySelector('.stars').remove();return}
 panel.querySelectorAll('[data-num]').forEach(b=>b.onclick=async()=>{
  try{
   panel.querySelectorAll('[data-num]').forEach(el=>el.disabled=true);
   await social('rate',{post:p.id,value:+b.dataset.num});modal.close();
   const data=await social('feed',{mode:'single',post:p.id});
   if(data.posts.length){Object.assign(p,data.posts[0]);refreshPost(p)}
  }catch(e){trouble(e)}
 })
}
document.addEventListener('click',async e=>{
 const b=e.target.closest('[data-social]');if(!b)return;
 const {social:key,who,mode}=b.dataset;
 if(['piece','erase','flag','star'].includes(key))return;
 const p=posts.find(x=>x.id===+b.closest('[data-post]')?.dataset.post),author=feedMode.who;
 b.disabled=true;
 try{
  if(!account)return signForm();
  switch(key){
   case 'author':return visit('profile',who);
   case 'browse':return visit(mode,mode==='profile'?account:undefined);
   case 'challenge':return visit('week');
   case 'source':return visit('single',undefined,p.parent);
   case 'latest':return visit();
   case 'retry':return discover();
   case 'next':return await discover(true);
   case 'publish':case 'join':return compose([],null,key==='join'||feedMode.mode==='week');
   case 'shareLook':return compose(currentLook(b.dataset.key).ids);
   case 'viewFit':openPanel('Outfit photo','<img class="fitPhoto large" src="'+p.cover+'" alt="Full outfit"><p class="muted">'+esc(p.caption)+'</p><button class="btn wide" id="viewRecreate">Recreate with my wardrobe</button>');$('#viewRecreate').onclick=()=>recreate(p);return;
   case 'recreate':return recreate(p);
   case 'comments':return comments(p);
   case 'rate':return rate(p);
   case 'like':case 'save':{
    const field=key==='save'?'saved':'liked',on=!p[field];
    if(p.busy)return;
    p.busy=true;
    try{await social(key,{post:p.id,on});p[field]=on;if(key==='like')p.likes+=on?1:-1;refreshPost(p);
     if(key==='save'&&!on&&feedMode.mode==='saved')discover()
    }finally{p.busy=false}break
   }
   case 'more':{
    openPanel('Post options',`<p class="muted">${esc(p.caption)}</p><div class="accountList">${p.author===account?'<button id="removePost" class="danger">Delete post</button>':'<button id="report">Report post</button>'+(p.author?'<button id="blockPost">Block @'+esc(p.author)+'</button>':'')}</div>`);
    if($('#removePost'))$('#removePost').onclick=async()=>{
     if(!confirm('Remove this post, its comments and reactions?'))return;
     try{await social('remove',{post:p.id});modal.close();discover()}catch(e){trouble(e)}
    };
    if($('#report'))$('#report').onclick=()=>report(p);
    if($('#blockPost'))$('#blockPost').onclick=()=>blockCreator(p.author);
    break
   }
   case 'editProfile':return editText('Save profile','Your bio and username are visible to signed-in members.',profileInfo.bio||'',140,'My style',async value=>{await social('bio',{value});modal.close();discover()});
   case 'follow':await social('follow',{who:author,on:b.dataset.on==='true'});return discover();
   case 'block':return blockCreator(author);
   case 'blocks':return openPanel('Blocked accounts','<div class="accountList">'+((profileInfo.blocked||[]).map(h=>sb('unblock','Unblock @'+esc(h),`data-who="${esc(h)}"`)).join('')||'No blocked accounts.')+'</div>');
   case 'unblock':await social('unblock',{who});modal.close();return discover()
  }
 }catch(e){trouble(e)}finally{b.disabled=false}
});
async function blockCreator(who){
 if(!confirm('Block @'+who+'? You’ll stop following each other and hide each other’s posts and comments.'))return;
 try{await social('block',{who,on:true});visit();notify('Account blocked')}catch(e){trouble(e)}
}
