(function(){
  const overlay=document.getElementById('notifyOverlay');
  const allow=document.getElementById('notifyAllow');
  const later=document.getElementById('notifyLater');
  const close=document.getElementById('notifyClose');
  const status=document.getElementById('notifyStatus');
  const bell=document.getElementById('notificationBell');
  const bellStatus=document.getElementById('notificationBellStatus');
  const key='tazkira_notify_snooze_until';
  const hide=()=>{if(!overlay)return;overlay.hidden=true;overlay.setAttribute('aria-hidden','true');document.body.classList.remove('notify-open');};
  const show=()=>{if(!overlay)return;overlay.hidden=false;overlay.setAttribute('aria-hidden','false');document.body.classList.add('notify-open');};
  const supported=('Notification' in window)&&('serviceWorker' in navigator);
  const register=()=>navigator.serviceWorker.register('/sw.js');
  const note=(message)=>{if(!bellStatus)return;bellStatus.textContent=message;bellStatus.classList.add('is-visible');window.clearTimeout(note.timer);note.timer=window.setTimeout(()=>bellStatus.classList.remove('is-visible'),5000);};
  const updateBell=()=>{if(!bell)return;const granted=supported&&Notification.permission==='granted';bell.classList.toggle('is-enabled',granted);bell.setAttribute('aria-label',granted?'Notifications enabled. Manage in browser settings':'Enable notifications');bell.title=granted?'Notifications enabled — manage in browser settings':'Enable notifications';};
  if(supported){
    updateBell();
    if(Notification.permission==='default'){
      let snoozed=false;try{snoozed=Number(localStorage.getItem(key)||0)>Date.now();}catch(e){}
      if(!snoozed&&overlay)window.setTimeout(show,450);
    }
  }
  const defer=()=>{try{localStorage.setItem(key,String(Date.now()+14*24*60*60*1000));}catch(e){}hide();};
  later?.addEventListener('click',defer);
  close?.addEventListener('click',defer);
  overlay?.addEventListener('click',e=>{if(e.target===overlay)defer();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&overlay&&!overlay.hidden)defer();});
  async function requestFromGesture(){
    if(!supported){note('This browser does not support web notifications.');return;}
    if(Notification.permission==='granted'){note('Notifications are already on. To change this, open your browser’s site settings.');return;}
    if(Notification.permission==='denied'){note('Notifications are blocked. Change the permission in your browser’s site settings.');return;}
    // Invoke permission API directly during the user's click gesture.
    let permissionPromise;try{permissionPromise=Notification.requestPermission();}catch(e){permissionPromise=Promise.reject(e);}
    hide();
    if(allow){allow.disabled=true;}
    try{
      const [,permission]=await Promise.all([register(),permissionPromise]);
      if(permission==='granted'){try{localStorage.setItem(key,'0');}catch(e){}note('You’re connected. Notifications are enabled.');}
      else if(permission==='denied')note('Notifications are blocked. You can change this in browser site settings.');
      else note('No problem. You can enable notifications whenever you like.');
    }catch(e){note('Could not set up notifications in this browser. Please try again.');}
    updateBell();if(allow)allow.disabled=false;
  }
  allow?.addEventListener('click',requestFromGesture);
  bell?.addEventListener('click',requestFromGesture);
})();