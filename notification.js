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
  if(!('Notification' in window)||!('serviceWorker' in navigator)||Notification.permission!=='default') return;
  try{if(Number(localStorage.getItem(key)||0)>Date.now()) return;}catch(e){}
  window.setTimeout(show,450);
  const defer=()=>{try{localStorage.setItem(key,String(Date.now()+14*24*60*60*1000));}catch(e){}hide();};
  later.addEventListener('click',defer);
  close.addEventListener('click',defer);
  overlay.addEventListener('click',e=>{if(e.target===overlay)defer();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!overlay.hidden)defer();});
  allow.addEventListener('click',async()=>{
    allow.disabled=true;status.textContent='Opening your browser permission…';
    // Request permission immediately in the user gesture, before awaiting registration.
    let permissionPromise;
    try{permissionPromise=Notification.requestPermission();}catch(error){permissionPromise=Promise.reject(error);}
    try{
      const [,permission]=await Promise.all([navigator.serviceWorker.register('/sw.js'),permissionPromise]);
      if(permission==='granted'){
        status.textContent='Notifications are enabled for this browser.';
        allow.textContent='You’re connected';allow.disabled=true;
        later.textContent='Close';later.onclick=hide;
        try{localStorage.setItem(key,'0');}catch(e){}
      }else if(permission==='denied'){
        status.textContent='Notifications are blocked in your browser settings.';
        allow.textContent='Permission blocked';allow.disabled=true;
        later.textContent='Close';later.onclick=hide;
      }else{
        status.textContent='No problem. You can decide another time.';
        allow.disabled=false;
      }
    }catch(error){status.textContent='This browser could not enable notifications. Please try again later.';allow.disabled=false;}
  });
})();