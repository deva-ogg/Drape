// Install controls and home-screen shortcuts.
const standaloneMode=matchMedia('(display-mode: standalone)');
let installRequest=null,installedHere=false;
function mobileControls(){
 const installed=installedHere||standaloneMode.matches||navigator.standalone===true;
 $('#installTop').hidden=$('#installBottom').hidden=installed;
 if($('#installNow'))$('#installNow').hidden=installed||!installRequest;
 if(installed&&$('#installGuide'))modal.close();
}
addEventListener('beforeinstallprompt',event=>{
 event.preventDefault();
 installRequest=event;
 mobileControls()
});
addEventListener('appinstalled',()=>{
 installedHere=true;installRequest=null;mobileControls();notify('Drape installed')
});
standaloneMode.addEventListener('change',mobileControls);
function showInstallGuide(){
 const apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const android=/Android/.test(navigator.userAgent);
 const showCode=!apple&&!android&&location.hostname==='drape-wardrobe-theta.vercel.app';
 const safari='<h3>iPhone or iPad</h3><ol><li>Open Drape in <b>Safari</b> and tap <b>Share</b>. You may find it under More.</li><li>Choose <b>Add to Home Screen</b>.</li><li>Turn on <b>Open as Web App</b> if shown, then tap <b>Add</b>.</li></ol>';
 const chrome='<h3>Android</h3><ol><li>Open Drape in <b>Chrome</b> and tap <b>⋮</b>.</li><li>Choose <b>Install and create shortcut</b> or <b>Add to Home screen</b>, then <b>Install</b>.</li></ol>';
 openPanel('Install Drape','<div id="installGuide">'+
  '<div class="appIntro"><img width="54" height="54" src="/icons/drape-192.png" alt=""><span>Open your wardrobe from your home screen.</span></div>'+
  '<button class="btn" id="installNow" hidden>Install on this device</button>'+
  (showCode?'<div class="scanCode"><img src="/icons/install.png" width="150" height="150" alt="QR code for Drape’s mobile install guide"><span>Scan with your phone’s camera to get started.</span></div>':'')+
  (apple?safari:android?chrome:chrome+safari)+
  '<p class="muted">Sign in to the same account in the app to sync your wardrobe. Guest items may stay in your browser.</p></div>');
 mobileControls();
 $('#installNow').onclick=async()=>{
  const request=installRequest;
  if(!request)return;
  installRequest=null;mobileControls();
  try{
   await request.prompt();
   const choice=await request.userChoice;
   if(choice.outcome==='accepted'&&$('#installGuide'))modal.close()
  }catch{ /* Manual installation instructions remain available. */ }
 }
}
function connectionNotice(event){
 const bar=$('#offline');
 const cached=performance.getEntriesByType('navigation')[0]?.serverTiming?.some(t=>t.name==='drape-offline');
 bar.hidden=navigator.onLine;
 bar.textContent=account?'Offline · Keep Drape open until changes sync.':'Offline · Guest changes stay on this device.';
 if(!event&&cached&&navigator.onLine&&!account){
  bar.hidden=false;bar.textContent='Opened from this device · Guest changes stay here.'
 }
}
function launchMobile(){
 $('#installTop').onclick=$('#installBottom').onclick=showInstallGuide;
 mobileControls();connectionNotice();
 addEventListener('offline',connectionNotice);
 addEventListener('online',connectionNotice);
 const url=new URL(location.href),guide=url.searchParams.get('install')==='1',action=url.searchParams.get('open');
 if(guide||['add','outfits','saved'].includes(action)){
  url.searchParams.delete('install');url.searchParams.delete('open');
  history.replaceState(history.state,'',url);
  if(guide){if(!$('#installBottom').hidden)showInstallGuide()}
  else if(action==='add')upload();
  else navigate(action)
 }
}
if(window.isSecureContext&&'serviceWorker' in navigator){
 navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'}).catch(()=>{
  console.warn('Drape could not enable offline access.')
 })
}
