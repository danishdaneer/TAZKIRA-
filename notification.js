(function(){
  const overlay=document.getElementById('notifyOverlay');
  if(!overlay) return;
  const allow=document.getElementById('notifyAllow');
  const later=document.getElementById('notifyLater');
  const close=document.getElementById('notifyClose');
  const status=document.getElementById('notifyStatus');
  const key='tazkira_notify_snooze_until';
  const hide=()=>{overlay.hidden=true;overlay.setAttribute('aria-hidden','true');document.body.classList.remove('notify-open');};
  const show=()=>{overlay.hidden=false;overlay.setAttribute('aria-hidden','false');document.body.classList.add('notify-open');};
  const supported=('Notification' in window)&&('serviceWorker' in navigator);
  if(!supported||Notification.permission==='granted'||Notification.permission==='denied') return;
  try{if(Number(localStorage.getItem(key)||0)>Date.now()) return;}catch(e){}
  window.setTimeout(show,450);
  const defer=()=>{try{localStorage.setItem(key,String(Date.now()+14*24*60*60*1000));}catch(e){}hide();};
  later.addEventListener('click',defer);
  close.addEventListener('click',defer);
  overlay.addEventListener('click',e=>{if(e.target===overlay)defer();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!overlay.hidden)defer();});
  allow.addEventListener('click',async()=>{
    allow.disabled=true;status.textContent='Opening your browser permission…';
    try{
      const registration=await navigator.serviceWorker.register('/sw.js');
      const permission=await Notification.requestPermission();
      if(permission==='granted'){
        status.textContent='Notifications are enabled for this browser.';
        allow.textContent='You’re connected';
        later.textContent='Close';
        later.onclick=hide;
        allow.disabled=true;
        try{localStorage.setItem(key,'0');}catch(e){}
      }else if(permission==='denied'){
        status.textContent='Notifications are blocked in your browser settings.';
        allow.textContent='Permission blocked';allow.disabled=true;
        later.textContent='Close';later.onclick=hide;
      }else{
        status.textContent='No problem. You can decide another time.';
        allow.disabled=false;status.textContent='No problem. You can decide another time.';
      }
    }catch(error){status.textContent='This browser could not enable notifications. Please try again later.';allow.disabled=false;}
  });
})();