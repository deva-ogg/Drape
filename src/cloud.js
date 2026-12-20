let account='',revision=0,guest,uploaded=new Map(),saving=false,pending=false,failed=0,fetching=false,loading=true;
const accountButton=$('#account'),syncBar=$('#sync');
const authIcon='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/></svg>';
const channels='BroadcastChannel' in window?new BroadcastChannel('drape-auth'):null;
const authChanged=()=>{channels?.postMessage('changed');location.reload()};
if(channels)channels.onmessage=()=>{pending=false;saving=false;failed=0;location.reload()};
function statusLine(msg='',actions=''){
 syncBar.hidden=!msg;
 syncBar.innerHTML=esc(msg)+' '+actions;
}
function refreshButton(){
 accountButton.innerHTML=authIcon+'<span>'+esc(account||'Log in')+'</span>';
 accountButton.title=account?'Manage '+account:'Log in or create account';
 accountButton.setAttribute('aria-label',accountButton.title)
}
async function api(action,fields={}){
 const r=await fetch('/api/wardrobe',{method:'POST',headers:{'Content-Type':'application/json','x-drape':'1'},body:JSON.stringify({action,...fields}),signal:AbortSignal.timeout(30000),cache:'no-store'});
 if(!r.ok)throw Object.assign(Error('Request failed'),{status:r.status});
 return r.json()
}
function signForm(join=false){
 const title=join?'Create account':'Log in';
 openPanel(title,'<p class="muted">Your clothes and saved outfits will sync across devices. Guest items stay on this browser until you choose to import them.</p><form id="auth"><label class="field">Username<input id="handle" name="username" required autocomplete="username" autocapitalize="none" spellcheck="false" pattern="[a-zA-Z0-9_]{3,24}" maxlength="24" title="Use 3–24 letters, numbers or underscores"></label><label class="field">Password<input type="password" id="password" name="password" required minlength="12" maxlength="128" autocomplete="'+(join?'new-password':'current-password')+'"></label>'+(join?'<p class="muted info">Use 3–24 letters, numbers or underscores for your username and at least 12 characters for your password. Save both in a password manager. You’ll get a one-use recovery code.</p><label class="field">Confirm password<input type="password" id="confirmPass" autocomplete="new-password" required></label>':'')+'<div class="error" id="authError" role="alert"></div><div class="actions"><button class="btn">'+title+'</button></div></form><div class="actions"><button class="text" id="switchAuth">'+(join?'Already registered? Log in':'New to Drape? Create account')+'</button></div>');
 addLoginOptions(join);
 $('#switchAuth').onclick=()=>signForm(!join);
 $('#auth').onsubmit=async e=>{
  e.preventDefault();const form=e.target,button=form.querySelector('button'),error=$('#authError');
  const handle=$('#handle').value.trim().toLowerCase(),password=$('#password').value;
  if(join&&$('#confirmPass').value!==password){error.textContent='Passwords don’t match.';return}
  button.disabled=true;button.textContent=join?'Creating account…':'Logging in…';error.textContent='';
  try{
   const result=await api(join?'signup':'login',{handle,password});form.reset();
   if(join&&result.code)showCode(handle,result.code,true);else authChanged()
  }catch(e){
   error.textContent=e.status===429?'Too many attempts. Try again in 15 minutes.':e.status===401?(join?'Couldn’t create account. Try a different username.':'Check your username and password.'):e.status===400?'Check the username and password format.':'Couldn’t connect. Try again.';
   button.disabled=false;button.textContent=title
  }
 }
}
function passwordForm(){
 openPanel('Change password','<p class="muted">Changing your password signs you out everywhere.</p><form id="change">'+['Current password','New password (12+ characters)','Confirm new password'].map((title,i)=>'<label class="field">'+title+'<input type="password" autocomplete="'+(i?'new':'current')+'-password" required minlength="12" maxlength="128"></label>').join('')+'<div class="error" role="alert"></div><div class="actions"><button class="btn">Change password</button></div></form>');
 $('#change').onsubmit=async e=>{
  e.preventDefault();const form=e.target,button=form.querySelector('button'),error=form.querySelector('.error');
  const [password,replacement,confirm]=Array.from(form.querySelectorAll('input'),el=>el.value);
  if(replacement!==confirm){error.textContent='Passwords don’t match.';return}
  button.disabled=true;
  try{await api('password',{handle:account,password,replacement});authChanged()}catch(e){button.disabled=false;error.textContent=e.status===401?'Check the current password.':e.status===429?'Try again in 15 minutes.':'Couldn’t update password. Try again.'}
 }
}
function manageAccount(){
 if(!account){signForm();return}
 const canImport=guest.items.some(isUser)||guest.liked.length||guest.saved.length;
 openPanel(account,'<p class="muted">Your wardrobe syncs with this account. Log out before sharing this device.</p><div class="accountList">'+(canImport?'<button id="importGuest">Import guest wardrobe '+icon('right')+'</button>':'')+'<button id="refresh">Refresh wardrobe '+icon('right')+'</button><button id="pass">Change password '+icon('right')+'</button><button id="logout">Log out</button><button id="everywhere">Log out on all devices</button></div><div role="alert" class="error" id="authError"></div>');
 $('#pass').insertAdjacentHTML('beforebegin','<button id="security">Login &amp; recovery '+icon('right')+'</button>');
 $('#security').onclick=recoverySettings;
 $('#pass').onclick=passwordForm;
 $('#refresh').onclick=()=>location.reload();
 if(canImport)$('#importGuest').onclick=importGuest;
 for(const action of ['logout','everywhere'])$('#'+action).onclick=async e=>{
  if(saving||pending||failed){
   if(!confirm('You have unsynced changes. Log out and discard them?'))return;
  }
  e.currentTarget.disabled=true;
  try{await api(action);pending=false;failed=0;saving=false;authChanged()}catch(e){if(e.status===401){location.reload();return}if($('#authError'))$('#authError').textContent='Logout failed. Reconnect and try again.'}
 }
}
accountButton.onclick=manageAccount;
function importGuest(){
 const fresh=guest.items.filter(i=>isUser(i)&&!item(i.id));
 openPanel('Import guest wardrobe','<p class="muted">Copy '+label(fresh.length)+' and available favorites from this browser to '+esc(account)+'? Only import your own clothes. The guest copy will stay on this device.</p><div class="actions"><button class="btn outline" data-do="close">Cancel</button><button id="copyGuest" class="btn">Import</button></div>');
 $('#copyGuest').onclick=()=>{
  if(state.items.length+fresh.length>166){$('#copyGuest').textContent='Too many pieces';return}
  state.items.unshift(...fresh);
  state.liked=[...new Set([...state.liked,...guest.liked.filter(item)])];
  for(const l of guest.saved)if(l.ids.every(item)&&!state.saved.some(x=>x.key===l.key)&&state.saved.length<500)state.saved.push(l);
  navigate('wardrobe');persist()
 }
}
let saveTimer,lastCheck=0;
function persist(){
 if(!account){persistGuest();return}
 pending=true;
 if(!saving&&!failed){
  statusLine('Saving…');
  clearTimeout(saveTimer);saveTimer=setTimeout(push,360)
 }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&pending&&!failed)push()});
async function push(){
 if(saving||!account||!pending)return;
 saving=true;failed=0;statusLine('Saving…');
 try{
  while(pending){
   pending=false;
   const current={items:state.items.map(i=>({...i})),liked:[...state.liked],saved:[...state.saved]};
   const changed=current.items.filter(i=>isUser(i)&&uploaded.get(i.id)!==i.src);
   const batches=[[]];let bytes=0;
   for(const i of changed){
    if(i.src.length>2000000)throw {status:413};
    if(bytes+i.src.length>3350000){batches.push([]);bytes=0}
    batches.at(-1).push(i);bytes+=i.src.length
   }
   for(const batch of batches){
    const active=new Set([...uploaded.keys(),...batch.map(i=>i.id)]);
    const items=current.items.filter(i=>!isUser(i)||active.has(i.id)).map(({src,...m})=>m);
    const refs=new Set(items.map(i=>i.id));
    const wardrobe={items,liked:current.liked.filter(id=>refs.has(id)),saved:current.saved.filter(l=>l.ids.every(id=>refs.has(id)))};
    const images=Object.fromEntries(batch.map(i=>[i.id,i.src]));
    const result=await api('save',{handle:account,revision,wardrobe,images});
    revision=result.revision;
    for(const i of batch)uploaded.set(i.id,i.src);
    for(const id of uploaded.keys())if(!refs.has(id))uploaded.delete(id)
   }
  }
  statusLine();
  const line=$('#syncLabel');if(line)line.textContent='Synced to '+account;
 }catch(e){
  pending=true;failed=e.status||503;
  if(failed===401){pending=false;failed=0;location.reload();return}
  const reason=failed===409?'Another device changed your wardrobe. Your latest edits haven’t synced.':failed===413||failed===400?'Check the size of your newest upload or remove items to sync.':'Changes haven’t synced. Check your connection.';
  statusLine(reason,(failed!==409?'<button id="tryAgain">Retry</button>':'')+' <button id="discard">Reload saved version</button>');
  if($('#tryAgain'))$('#tryAgain').onclick=push;
  $('#discard').onclick=()=>{if(confirm('Discard unsynced edits and reload your saved wardrobe?')){pending=false;failed=0;location.reload()}}
 }finally{saving=false}
}
addEventListener('beforeunload',e=>{if(pending||saving){e.preventDefault();e.returnValue=true}});
addEventListener('online',()=>{if(failed===503)push()});
function hasGuestData(){return guest.items.some(isUser)||guest.liked.length||guest.saved.length}
async function startCloud(){
 guest=structuredClone(state);
 try{
  if(!document.cookie.split(';').some(s=>s.trim()==='__Host-drape-active=1'))throw {status:401};
  const saved=await api('load');
  const fresh=saved.wardrobe||defaults(),todo=fresh.items.filter(isUser);
  let page=saved;
  while(page.next){
   statusLine('Loading '+Object.keys(saved.images).length+' of '+todo.length+' photos…');
   page=await api('page',{after:page.next,handle:saved.handle,revision:saved.revision});
   Object.assign(saved.images,page.images)
  }
  for(const i of todo){
    const jpeg=saved.images[i.id];
    if(!jpeg||!/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(jpeg))throw Error('Image unavailable');
    i.src=jpeg;uploaded.set(i.id,jpeg)
  }
  lastCheck=Date.now();
  state=fresh;revision=saved.revision;account=saved.handle;
  $('#storage').hidden=true;statusLine();
  if(!saved.wardrobe&&hasGuestData()){
   statusLine('Your guest wardrobe is still on this browser.','<button id="bringOver">Review import</button>');
   $('#bringOver').onclick=importGuest
  }
 }catch(e){
  if(e.status===401){document.cookie='__Host-drape-active=; Path=/; Secure; SameSite=Strict; Max-Age=0'}
  else{
   statusLine('Cloud unavailable. You’re viewing local guest items.','<button id="reconnect">Reconnect</button>');
   $('#reconnect').onclick=()=>location.reload()
  }
 }
 refreshButton();document.querySelector('header').inert=false;loading=false;render();
 launchMobile();
}
async function checkChanges(){
 if(!account||pending||saving||fetching||loading||modal.open||document.hidden||Date.now()-lastCheck<15000)return;
 fetching=true;lastCheck=Date.now();
 try{
  const latest=await api('info');
  if(!saving&&!pending&&!modal.open&&(latest.revision!==revision||latest.handle!==account))location.reload()
 }catch(e){if(e.status===401&&!pending&&!saving)location.reload()}
 finally{fetching=false}
}
addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
document.addEventListener('visibilitychange',checkChanges);
setInterval(checkChanges,180000+Math.random()*30000);
init();
