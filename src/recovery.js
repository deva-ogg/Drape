let googleLibrary,challenge,challengeAt=0;
function googleOptions(){
 if(!challenge||Date.now()-challengeAt>240000){
  challengeAt=Date.now();challenge=api('challenge').catch(()=>{challenge=null;return {enabled:false}})
 }
 return challenge
}
async function googleButton(holder,onCredential,label='continue_with'){
 const options=await googleOptions();
 if(!holder.isConnected||!options.enabled)return;
 holder.hidden=false;
 holder.textContent='Loading Google sign-in…';
 try{
  if(!googleLibrary)googleLibrary=new Promise((resolve,reject)=>{
    const script=document.createElement('script');script.src='https://accounts.google.com/gsi/client';
    script.onload=resolve;script.onerror=reject;document.head.append(script)
  });
  await googleLibrary;
  if(!holder.isConnected)return;
  holder.textContent='';
  const slot=document.createElement('div');holder.append(slot);
  google.accounts.id.initialize({client_id:options.clientId,nonce:options.nonce,auto_select:false,callback:({credential})=>{
   if(holder.isConnected&&credential)onCredential(credential)
  }});
  google.accounts.id.renderButton(slot,{theme:'outline',size:'large',text:label,shape:'pill',width:Math.min(378,Math.max(215,holder.clientWidth-4))});
  }catch{googleLibrary=null;holder.textContent='Google sign-in could not load. Check your connection or browser settings.'}
}
function authMessage(e){
 return e.status===429?'Too many attempts. Try again in 15 minutes.':e.status===409?'This Google account is already linked.':e.status===404?'This Google account isn’t linked. Create an account or log in with your Drape username to link it.':e.status===401?'Couldn’t verify those details. Check them and try again.':e.status===400?'Check the username, code, and new password.':'Couldn’t connect. Please try again.'
}
function showCode(handle,code,joining=false){
 openPanel('Save your recovery code','<p class="muted">Use this code with the username <strong>'+esc(handle)+'</strong> if you forget your password. Save it in a password manager. It works once and replaces any previous code.</p><div class="backup"><code id="myCode">'+esc(code)+'</code><button type="button" class="text" id="copyCode">Copy code</button></div><p class="muted">This is the only time you’ll see it. Keep it private.</p><div class="actions"><button class="btn" id="codeDone">I’ve saved it</button></div>');
 $('#copyCode').onclick=async()=>{try{await navigator.clipboard.writeText(code);$('#copyCode').textContent='Copied'}catch{$('#copyCode').textContent='Select and copy the code above'}};
 if(joining)modal.addEventListener('close',authChanged,{once:true});
 $('#codeDone').onclick=()=>modal.close()
}
function addLoginOptions(join){
 const auth=$('#auth');
 auth.insertAdjacentHTML('beforebegin','<div class="googleSlot" id="gAuth" hidden></div>');
 googleButton($('#gAuth'),async credential=>{
  const err=$('#authError');err.textContent='Checking your account…';
  try{await api('google',{join,credential});authChanged()}catch(e){
   if(!err.isConnected)return;
   if(e.status===404&&!join){firstGoogleVisit(credential);return}
   err.textContent=authMessage(e)
  }
 },join?'signup_with':'signin_with');
 if(!join){
  $('#password').closest('label').insertAdjacentHTML('afterend','<div class="forgot"><button id="forgot" type="button" class="text">Forgot password?</button></div>');
  $('#forgot').onclick=()=>resetForm($('#handle').value)
 }
}
function firstGoogleVisit(credential){
 openPanel('Welcome to Drape','<p class="muted">This Google account isn’t linked to a wardrobe yet.</p><div class="actions"><button class="btn" id="newGoogle">Create a wardrobe with Google</button></div><p class="muted info">Already have clothes saved? Log in with your username, then choose <strong>Login &amp; recovery → Link Google account</strong> to keep your existing wardrobe.</p><button class="text" id="existingLogin">Use my Drape username</button><div class="error" role="alert" id="firstError"></div>');
 $('#existingLogin').onclick=()=>signForm();
 $('#newGoogle').onclick=async e=>{
  const button=e.currentTarget;button.disabled=true;button.textContent='Creating wardrobe…';
  try{await api('google',{join:true,credential});authChanged()}catch(error){
   if(!button.isConnected)return;
   challenge=null;signForm(true);$('#authError').textContent=error.status===401?'Google sign-in expired. Please choose Google again.':authMessage(error)
  }
 }
}
function resetForm(handle='',googleMode=false){
 const info=googleMode?'Choose a new password, then verify the Google account you linked to Drape.':'Enter your username and the one-use code you saved at signup or in account settings.';
 openPanel('Reset password','<p class="muted">'+info+' Resetting signs you out on all devices.</p><form id="resetForm">'+(googleMode?'':'<label class="field">Username<input id="resetName" autocomplete="username" required maxlength="24" value="'+esc(handle)+'"></label><label class="field">Recovery code<input id="resetCode" maxlength="64" autocomplete="off" spellcheck="false" required placeholder="XXXX-XXXX-XXXX-XXXX-…"></label>')+'<label class="field">New password<input id="newPass" type="password" minlength="12" maxlength="128" required autocomplete="new-password" placeholder="At least 12 characters"></label><label class="field">Confirm new password<input id="repeatPass" type="password" required maxlength="128" autocomplete="new-password"></label><div id="resetError" class="error" role="alert"></div>'+(googleMode?'<div class="googleSlot" id="resetGoogle" hidden></div>':'<div class="actions"><button class="btn">Reset password</button></div>')+'</form><div class="actions"><button class="text" id="resetSwitch" hidden></button><button class="text" id="backLogin">Back to login</button></div>');
 const form=$('#resetForm'),err=$('#resetError'),swap=$('#resetSwitch');
 googleOptions().then(o=>{if(o.enabled){swap.hidden=false;swap.textContent=googleMode?'Use a code':'Use linked Google account';swap.onclick=()=>resetForm(handle,!googleMode)}});
 $('#backLogin').onclick=()=>account?manageAccount():signForm();
 let busy=false;
 async function submit(credential){
  if(busy||!form.reportValidity())return;
  const replacement=$('#newPass').value;
  if(replacement!==$('#repeatPass').value){err.textContent='Passwords don’t match.';return}
  busy=true;err.textContent='Resetting password…';
  try{
    if(googleMode)await api('google_reset',{credential,replacement});
    else await api('recover',{handle:$('#resetName').value,code:$('#resetCode').value,replacement});
    challenge=null;form.reset();
    if(account){authChanged();return}
    channels?.postMessage('changed');signForm();$('#authError').textContent='Password updated. Log in with your new password.';$('#authError').style.color='#20633b';
  }catch(e){busy=false;err.textContent=authMessage(e)}
 }
 form.onsubmit=e=>{e.preventDefault();if(!googleMode)submit()};
 if(googleMode)googleButton($('#resetGoogle'),submit)
}
async function recoverySettings(){
 openPanel('Login & recovery','<div id="methodInfo" class="muted">Checking your account…</div><div class="accountList" id="methodList"></div>');
 const info=$('#methodInfo'),list=$('#methodList');
 try{
  const [methods,options]=await Promise.all([api('methods'),googleOptions()]);
  if(!info.isConnected)return;
  info.textContent=(methods.code?'You have an active recovery code.':'Save a recovery code before you forget your password.')+(methods.linked?' Google is linked. You can verify it to set a password.':'');
  list.innerHTML='<button id="generate">'+(methods.code?'Replace recovery code':'Get recovery code')+icon('right')+'</button>'+(options.enabled?(methods.linked?'<button id="viaGoogle">Set password with Google '+icon('right')+'</button><button id="unlink">Unlink Google '+icon('right')+'</button>':'<button id="link">Link Google account '+icon('right')+'</button>'):'')+'<button id="backSettings">Back to account</button>';
  $('#generate').onclick=()=>methodForm('issue');
  if($('#viaGoogle'))$('#viaGoogle').onclick=()=>resetForm(account,true);
  if($('#link'))$('#link').onclick=()=>methodForm('link');
  if($('#unlink'))$('#unlink').onclick=()=>methodForm('unlink');
  $('#backSettings').onclick=manageAccount
 }catch(e){info.textContent=authMessage(e)}
}
function methodForm(action){
 const name={issue:'Create new code',link:'Link Google',unlink:'Unlink Google'}[action];
 const info={issue:'Your previous recovery code will stop working.',link:'Use your Drape password, then choose the Google account you want to use for login and recovery.',unlink:'This removes Google access and signs out your other devices. Make sure you have a recovery code.'}[action];
 openPanel(name,'<p class="muted">'+info+'</p><form id="methodForm"><label class="field">Current Drape password<input id="confirmCurrent" type="password" autocomplete="current-password" required minlength="12" maxlength="128"></label><div id="methodError" class="error" role="alert"></div>'+(action==='link'?'<div id="linkGoogle" class="googleSlot" hidden></div>':'<div class="actions"><button class="btn">'+name+'</button></div>')+'</form>');
 const form=$('#methodForm'),err=$('#methodError');let busy=false;
 async function submit(credential){
  if(busy||!form.reportValidity())return;
  busy=true;err.textContent='Checking…';
  try{
    const result=await api(action,{handle:account,password:$('#confirmCurrent').value,credential});
    form.reset();challenge=null;
    if(action==='issue')showCode(account,result.code);else recoverySettings()
  }catch(e){busy=false;err.textContent=authMessage(e)}
 }
 form.onsubmit=e=>{e.preventDefault();if(action!=='link')submit()};
 if(action==='link')googleButton($('#linkGoogle'),submit)
}
