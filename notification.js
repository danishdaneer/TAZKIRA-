(function(){
  const overlay=document.getElementById('notifyOverlay');
  const allow=document.getElementById('notifyAllow');
  const later=document.getElementById('notifyLater');
  const close=document.getElementById('notifyClose');
  const key='tazkira_notify_snooze_until';

  // Create the floating control at runtime so it appears consistently on every page
  // that loads this shared script, without taking space in the header.
  const bell=document.createElement('button');
  bell.type='button';
  bell.id='notificationBell';
  bell.className='notification-fab';
  bell.setAttribute('aria-label','Enable or manage notifications');
  bell.title='Notifications';
  bell.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9"/><path d="M10 21h4"/></svg>';
  const bellStatus=document.createElement('div');
  bellStatus.id='notificationBellStatus';
  bellStatus.className='notification-fab-status';
  bellStatus.setAttribute('role','status');
  bellStatus.setAttribute('aria-live','polite');
  document.body.append(bell,bellStatus);

  const hide=()=>{if(!overlay)return;overlay.hidden=true;overlay.setAttribute('aria-hidden','true');document.body.classList.remove('notify-open');};
  const show=()=>{if(!overlay)return;overlay.hidden=false;overlay.setAttribute('aria-hidden','false');document.body.classList.add('notify-open');};
  const supported=('Notification' in window)&&('serviceWorker' in navigator);
  const register=()=>navigator.serviceWorker.register('/sw.js');
  const note=(message)=>{bellStatus.textContent=message;bellStatus.classList.add('is-visible');window.clearTimeout(note.timer);note.timer=window.setTimeout(()=>bellStatus.classList.remove('is-visible'),6500);};
  const updateBell=()=>{const granted=supported&&Notification.permission==='granted';bell.classList.toggle('is-enabled',granted);bell.setAttribute('aria-label',granted?'Notifications enabled. Manage in browser settings':'Enable or manage notifications');bell.title=granted?'Notifications enabled — manage in browser settings':'Enable notifications';};
  if(supported){
    updateBell();
    if(Notification.permission==='default'){
      let snoozed=false;try{snoozed=Number(localStorage.getItem(key)||0)>Date.now();}catch(e){}
      if(!snoozed&&overlay)window.setTimeout(show,450);
    }
  }else{
    bell.title='Notifications are not supported in this browser';
  }
  const defer=()=>{try{localStorage.setItem(key,String(Date.now()+14*24*60*60*1000));}catch(e){}hide();};
  later?.addEventListener('click',defer);
  close?.addEventListener('click',defer);
  overlay?.addEventListener('click',e=>{if(e.target===overlay)defer();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&overlay&&!overlay.hidden)defer();});
  async function requestFromGesture(){
    if(!supported){note('This browser does not support web notifications. Try opening TAZKIRA in a supported browser.');return;}
    if(Notification.permission==='granted'){note('Notifications are already enabled. To manage them, open this site’s browser settings.');return;}
    if(Notification.permission==='denied'){note('Notifications are blocked. Open your browser’s site settings, choose TAZKIRA, then change Notifications to Allow.');return;}
    // Permission request must be invoked directly inside the user's tap gesture.
    let permissionPromise;
    try{permissionPromise=Notification.requestPermission();}catch(e){permissionPromise=Promise.reject(e);}
    hide();
    if(allow)allow.disabled=true;
    try{
      const [,permission]=await Promise.all([register(),permissionPromise]);
      if(permission==='granted'){try{localStorage.setItem(key,'0');}catch(e){}note('You’re connected. Notifications are enabled for this site.');}
      else if(permission==='denied')note('Notifications were blocked. You can change this in your browser’s site settings.');
      else note('No problem. You can enable notifications whenever you like.');
    }catch(e){note('Could not finish notification setup. Check browser permissions and try again.');}
    updateBell();if(allow)allow.disabled=false;
  }
  allow?.addEventListener('click',requestFromGesture);
  bell.addEventListener('click',requestFromGesture);
})();