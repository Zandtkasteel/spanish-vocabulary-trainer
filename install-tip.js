// v9.13: tip voor nieuwe bezoekers in de browser (niet ingelogd, nog geen account op dit apparaat):
// de app kan geïnstalleerd worden. Verborgen in de geïnstalleerde app, na "Niet nu" (deze sessie)
// en zodra iemand op dit apparaat ooit succesvol heeft ingelogd (localStorage spaans-has-account).
(()=>{'use strict';
const tip=document.getElementById('installTip');if(!tip)return;
const installed=()=>window.navigator.standalone===true||['standalone','fullscreen','minimal-ui','window-controls-overlay'].some(m=>window.matchMedia&&matchMedia('(display-mode: '+m+')').matches);
const flag=(store,key)=>{try{return store.getItem(key)==='1';}catch(e){return false;}};
let state=window.spaansAuthState||'unknown';
const update=()=>{tip.hidden=!(state==='out'||state==='pending')||installed()||flag(localStorage,'spaans-has-account')||flag(sessionStorage,'spaans-install-tip-dismissed');};
document.addEventListener('spaans-auth',e=>{state=e.detail;update();});
window.addEventListener('appinstalled',update);
document.getElementById('installTipBtn')?.addEventListener('click',()=>{const b=document.getElementById('settingsInstallBtn');if(b)b.click();});
document.getElementById('installTipClose')?.addEventListener('click',()=>{try{sessionStorage.setItem('spaans-install-tip-dismissed','1');}catch(e){}update();});
update();
})();
