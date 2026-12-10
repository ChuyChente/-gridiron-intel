(() => {
 const button=document.getElementById("installApp");
 if(!button)return;
 let promptEvent=null;
 const isStandalone=()=>window.matchMedia("(display-mode: standalone)").matches||window.navigator.standalone===true;
 function updateState(){
  if(isStandalone()){button.textContent="✓ Installed";button.disabled=true;button.title="Already running as an app";}
 }
 window.addEventListener("beforeinstallprompt",event=>{
  event.preventDefault();
  promptEvent=event;
  if(!isStandalone()){button.textContent="⬇ Install App";button.title="Install Gridiron Intel";}
 });
 window.addEventListener("appinstalled",()=>{promptEvent=null;updateState();});
 button.addEventListener("click",async()=>{
  if(isStandalone())return;
  if(promptEvent){
   const event=promptEvent;promptEvent=null;
   try{await event.prompt();await event.userChoice;}catch(e){console.warn("Install prompt unavailable",e);}
   return;
  }
  const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent);
  if(isIOS)alert("In Safari, tap Share, then Add to Home Screen to install Gridiron Intel.");
  else alert("To install Gridiron Intel, open the browser menu and select Install app or Apps → Install this site as an app. If no install option appears, check that the latest site deployment is live.");
 });
 if("serviceWorker" in navigator){
  window.addEventListener("load",()=>{
   navigator.serviceWorker.register("/sw.js",{scope:"/"}).catch(error=>console.warn("Offline support unavailable",error));
  });
 }
 updateState();
})();