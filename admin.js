(() => {
  const $ = (id) => document.getElementById(id);
  const client = window.supabase.createClient(window.TAZKIRA_SUPABASE_URL, window.TAZKIRA_SUPABASE_PUBLISHABLE_KEY);
  const allowedEmail = window.TAZKIRA_ADMIN_EMAIL.toLowerCase();
  const say = (id, msg='') => { $(id).textContent = msg; };
  const esc = (s='') => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  async function verifyAdmin() {
    const {data:{user},error} = await client.auth.getUser();
    if (error || !user) { $('loginPanel').hidden=false; $('dashboard').hidden=true; return false; }
    if ((user.email||'').toLowerCase() !== allowedEmail || user.app_metadata?.role !== 'tazkira_admin') {
      await client.auth.signOut(); $('loginPanel').hidden=false; $('dashboard').hidden=true;
      say('loginError','This account is not enabled as the TAZKIRA administrator.'); return false;
    }
    $('loginPanel').hidden=true; $('dashboard').hidden=false; say('signedIn',user.email); return true;
  }
  $('loginForm').addEventListener('submit', async e => {
    e.preventDefault(); say('loginError','Signing in…');
    const {error} = await client.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});
    if(error){say('loginError',error.message);return;}
    // One-time, email-restricted role claim. The Edge Function keeps the service key server-side.
    const {error: claimError} = await client.functions.invoke('claim-tazkira-admin', {body:{}});
    if(claimError){say('loginError','Signed in, but admin activation failed: '+claimError.message);return;}
    await client.auth.refreshSession();
    if(!(await verifyAdmin()))return;
    await loadAll();
  });
  $('logout').addEventListener('click',async()=>{await client.auth.signOut();location.reload();});
  let previewWindow=null;
  $('openHomePreview').addEventListener('click',async()=>{
    // Open synchronously from the click so mobile browsers do not block the new tab.
    previewWindow=window.open('about:blank','tazkira-private-preview');
    if(!previewWindow){say('loginError','Your browser blocked the preview tab. Allow pop-ups for this site and try again.');return;}
    previewWindow.document.write('<!doctype html><title>Opening TAZKIRA preview…</title><body style="margin:0;background:#11110f;color:#eeeae1;font:16px sans-serif;display:grid;place-items:center;min-height:100vh"><p>Opening your private TAZKIRA preview…</p></body>');
    const {data:{user}}=await client.auth.getUser();
    const {data:{session}}=await client.auth.getSession();
    if(!user||!session){previewWindow.close();say('loginError','Please sign in again to preview.');return;}
    previewWindow.location.href=location.origin+'/?tazkira_admin_preview=1';
    const sendSession=()=>{if(previewWindow&&!previewWindow.closed)previewWindow.postMessage({type:'TAZKIRA_PREVIEW_AUTH',session},location.origin);};
    const onReady=event=>{
      if(event.origin!==location.origin||event.source!==previewWindow||event.data?.type!=='TAZKIRA_PREVIEW_READY')return;
      sendSession();
      window.removeEventListener('message',onReady);
    };
    window.addEventListener('message',onReady);
    // A ready handshake handles the normal case; a short retry covers browsers that
    // complete navigation before the listener is attached.
    setTimeout(sendSession,1200);
  });

  document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('.view').forEach(v=>v.hidden=v.id!==b.dataset.tab);if(b.dataset.tab==='posts')loadPosts();if(b.dataset.tab==='profile')loadProfile();if(b.dataset.tab==='layout')loadLayout();if(b.dataset.tab==='messages')loadMessages();}));
  async function count(table){const {count,error}=await client.from(table).select('*',{count:'exact',head:true});return error?'—':count;}
  async function loadAll(){ $('postCount').textContent=await count('posts');$('messageCount').textContent=await count('contact_messages');$('feedbackCount').textContent=await count('feedback_messages'); }
  async function loadPosts(){const {data,error}=await client.from('posts').select('*').order('created_at',{ascending:false});if(error){$('postList').textContent=error.message;return;}$('postList').innerHTML=data.length?data.map(p=>`<article class="item"><strong>${esc(p.title_en||'Untitled')}</strong><small>${esc(p.status||'draft')} · ${esc(p.category||'Uncategorised')} · ${p.created_at?new Date(p.created_at).toLocaleDateString():''}</small><button data-edit="${p.id}" class="quiet">Edit</button><button data-delete="${p.id}" class="quiet">Delete</button></article>`).join(''):'No stories yet. Add your first story.';document.querySelectorAll('[data-edit]').forEach(b=>b.addEventListener('click',()=>editPost(b.dataset.edit)));document.querySelectorAll('[data-delete]').forEach(b=>b.addEventListener('click',()=>deletePost(b.dataset.delete)));}
  async function deletePost(id){if(!window.confirm('Delete this story permanently? This cannot be undone.'))return;const {data,error:readError}=await client.from('posts').select('media_path,storage_bucket').eq('id',id).single();if(readError){window.alert('Could not load story: '+readError.message);return;}const {error}=await client.from('posts').delete().eq('id',id);if(error){window.alert('Story was not deleted: '+error.message);return;}if(data?.media_path){const {error:mediaError}=await client.storage.from(data.storage_bucket||'site-public').remove([data.media_path]);if(mediaError)window.alert('Story deleted, but its old media could not be removed: '+mediaError.message);}await loadPosts();await loadAll();}
  function clearPost(){ $('postId').value='';$('postTitle').value='';$('postTitleHi').value='';$('postContent').value='';$('postContentHi').value='';$('postCategory').value='personal_story';$('postStatus').value='draft';$('postFeatured').checked=false;$('postSeoTitle').value='';$('postSeoDescription').value='';$('postSeoKeywords').value='';$('postSeoSlug').value='';$('postOgImagePath').value='';say('postError'); }
  $('newPost').addEventListener('click',()=>{clearPost();$('postFormTitle').textContent='New story';$('postForm').hidden=false;});$('cancelPost').addEventListener('click',()=>$('postForm').hidden=true);
  async function editPost(id){const {data,error}=await client.from('posts').select('*').eq('id',id).single();if(error){say('postError',error.message);return;} $('postId').value=data.id;$('postTitle').value=data.title_en||'';$('postTitleHi').value=data.title_hi||'';$('postContent').value=data.content_en||'';$('postContentHi').value=data.content_hi||'';$('postCategory').value=data.category||'personal_story';$('postStatus').value=data.status||'draft';$('postFeatured').checked=!!data.featured;$('postSeoTitle').value=data.seo_title||'';$('postSeoDescription').value=data.seo_description||'';$('postSeoKeywords').value=data.seo_keywords||'';$('postSeoSlug').value=data.seo_slug||'';$('postOgImagePath').value=data.og_image_path||'';$('postMedia').value='';say('mediaCurrent',data.media_path?'Existing media: '+data.media_path:'No attached media.');$('postFormTitle').textContent='Edit story';$('postForm').hidden=false;$('postForm').scrollIntoView({behavior:'smooth'});}
  $('postForm').addEventListener('submit',async e=>{
    e.preventDefault();say('postError','Saving story…');
    const id=$('postId').value,file=$('postMedia').files[0];
    let previousMedia=null;
    if(id&&file){const {data,error}=await client.from('posts').select('media_path,storage_bucket').eq('id',id).single();if(error){say('postError','Could not read existing media: '+error.message);return;}previousMedia=data;}
    const payload={title_en:$('postTitle').value.trim(),title_hi:$('postTitleHi').value.trim()||null,content_en:$('postContent').value,content_hi:$('postContentHi').value,category:$('postCategory').value||'personal_story',status:$('postStatus').value,featured:$('postFeatured').checked,seo_title:$('postSeoTitle').value.trim()||null,seo_description:$('postSeoDescription').value.trim()||null,seo_keywords:$('postSeoKeywords').value.trim()||null,seo_slug:$('postSeoSlug').value.trim().toLowerCase()||null,og_image_path:$('postOgImagePath').value.trim()||null,updated_at:new Date().toISOString()};
    if(payload.status==='published'&&!id)payload.published_at=new Date().toISOString();
    if(file){
      const valid=file.type.startsWith('image/')||['video/mp4','video/webm','video/quicktime'].includes(file.type);
      if(!valid){say('postError','Choose an image or MP4, WebM, or MOV video.');return;}
      const limit=file.type.startsWith('image/')?12*1024*1024:100*1024*1024;
      if(file.size>limit){say('postError',file.type.startsWith('image/')?'Image limit is 12 MB.':'Video limit is 100 MB.');return;}
      const {data:{user}}=await client.auth.getUser();
      const name=file.name.toLowerCase().replace(/[^a-z0-9._-]+/g,'-');
      const path='stories/'+user.id+'/'+Date.now()+'-'+name;
      const {error:upErr}=await client.storage.from('site-public').upload(path,file,{upsert:false,contentType:file.type});
      if(upErr){say('postError','Upload failed: '+upErr.message);return;}
      payload.media_path=path;payload.media_type=file.type.startsWith('image/')?'image':'video';payload.storage_bucket='site-public';
    }
    const q=id?client.from('posts').update(payload).eq('id',id):client.from('posts').insert(payload);
    const {error}=await q;if(error){if(file&&payload.media_path)await client.storage.from('site-public').remove([payload.media_path]);say('postError',error.message);return;}
    if(file&&previousMedia?.media_path){const {error:cleanupError}=await client.storage.from(previousMedia.storage_bucket||'site-public').remove([previousMedia.media_path]);if(cleanupError)say('postError','Story saved, but previous media cleanup failed: '+cleanupError.message);}
    $('postForm').hidden=true;clearPost();await loadPosts();await loadAll();
  });

  function publicMediaUrl(bucket,path){const {data}=client.storage.from(bucket||'site-public').getPublicUrl(path);return data?.publicUrl||'';}
  let previewObjectUrl=null;
  function closePreview(){if(previewObjectUrl){URL.revokeObjectURL(previewObjectUrl);previewObjectUrl=null;}$('previewMedia').innerHTML='';$('storyPreview').hidden=true;}
  $('closePreview').addEventListener('click',closePreview);
  $('storyPreview').addEventListener('click',e=>{if(e.target===$('storyPreview'))closePreview();});
  $('previewPost').addEventListener('click',async()=>{
    const title=$('postTitle').value.trim()||'Untitled story';
    $('previewHeading').textContent=title;
    $('previewCategory').textContent=$('postCategory').selectedOptions[0]?.textContent||'Story';
    $('previewBody').textContent=$('postContent').value;
    $('previewHindi').textContent=$('postContentHi').value;
    $('previewHindi').hidden=!$('postContentHi').value.trim();
    const media=$('previewMedia');media.innerHTML='';
    const file=$('postMedia').files[0];
    let url='',type='';
    if(file){previewObjectUrl=URL.createObjectURL(file);url=previewObjectUrl;type=file.type.startsWith('video/')?'video':'image';}
    else if($('postId').value){
      const {data,error}=await client.from('posts').select('media_path,media_type,storage_bucket').eq('id',$('postId').value).single();
      if(error){say('postError','Preview could not load media: '+error.message);return;}
      if(data?.media_path){url=publicMediaUrl(data.storage_bucket,data.media_path);type=data.media_type||'image';}
    }
    if(url){const el=document.createElement(type==='video'?'video':'img');el.src=url;if(type==='video'){el.controls=true;el.preload='metadata';}else{el.alt=title;}media.appendChild(el);}
    $('storyPreview').hidden=false;
  });
  async function loadProfile(){const {data,error}=await client.from('site_profile').select('*').limit(1).single();if(error){say('profileError',error.message);return;} $('siteName').value=data.site_name||'TAZKIRA';$('byline').value=data.byline||'by Danish Daneer';$('tagline').value=data.tagline||'A life in stories';$('displayName').value=data.display_name||'Danish Daneer';$('bioEn').value=data.bio_en||'';$('bioHi').value=data.bio_hi||'';$('profileForm').dataset.id=data.id;}
  $('profileForm').addEventListener('submit',async e=>{e.preventDefault();const payload={site_name:$('siteName').value.trim(),byline:$('byline').value.trim(),tagline:$('tagline').value.trim(),display_name:$('displayName').value.trim(),bio_en:$('bioEn').value,bio_hi:$('bioHi').value,updated_at:new Date().toISOString()};const {error}=await client.from('site_profile').update(payload).eq('id',$('profileForm').dataset.id);say('profileError',error?error.message:'Profile saved.');});
  const contentFields={
    heroKicker:'hero_kicker',heroTitleEn:'hero_title_en',heroTitleHi:'hero_title_hi',heroIntroEn:'hero_intro_en',heroIntroHi:'hero_intro_hi',
    aboutTitleEn:'about_title_en',aboutTitleHi:'about_title_hi',storiesTitleEn:'stories_title_en',storiesTitleHi:'stories_title_hi',storiesIntroEn:'stories_intro_en',storiesIntroHi:'stories_intro_hi',
    journalTitleEn:'journal_title_en',journalTitleHi:'journal_title_hi',journalIntroEn:'journal_intro_en',journalIntroHi:'journal_intro_hi',
    interestsTitleEn:'interests_title_en',interestsTitleHi:'interests_title_hi',interestsList:'interests',contactTitleEn:'contact_title_en',contactTitleHi:'contact_title_hi',
    contactIntroEn:'contact_intro_en',contactIntroHi:'contact_intro_hi',footerNoteEdit:'footer_note',privacyTextEdit:'privacy_text',disclaimerTextEdit:'disclaimer_text'
  };
  async function loadLayout(){
    const {data,error}=await client.from('site_content').select('id,content').limit(1).maybeSingle();
    if(error){say('layoutStatus',error.message);return;}
    $('layoutForm').dataset.id=data?.id||'';
    const c=data?.content||{};
    Object.entries(contentFields).forEach(([id,key])=>{if($(id))$(id).value=c[key]??'';});
    $('globalSeoTitle').value=c.seo_title||'TAZKIRA — A life in stories';
    $('globalSeoDescription').value=c.seo_description||'TAZKIRA — A life in stories, by Danish Daneer.';
    $('globalSeoKeywords').value=c.seo_keywords||'TAZKIRA, Danish Daneer, personal journal, stories';
    $('globalCanonical').value=c.canonical_url||location.origin+'/';
    $('globalOgImage').value=c.og_image_url||'';
    $('allowIndexing').checked=c.allow_indexing!==false;
    const visible=c.section_visibility||{};
    Object.entries({showAbout:'about',showStories:'stories',showJournal:'journal',showInterests:'interests',showContact:'contact',showPrivacy:'privacy',showDisclaimer:'disclaimer'}).forEach(([id,key])=>{if($(id))$(id).checked=visible[key]!==false;});
    $('sectionOrder').value=(c.section_order||['about','stories','journal','interests','contact','privacy','disclaimer']).join(',');

  }
  $('layoutForm').addEventListener('submit',async e=>{
    e.preventDefault();
    const id=$('layoutForm').dataset.id;
    const {data:existing,error:readError}=await client.from('site_content').select('content').eq('id',id).maybeSingle();
    if(readError){say('layoutStatus',readError.message);return;}
    const c=existing?.content||{};
    Object.entries(contentFields).forEach(([field,key])=>{if($(field))c[key]=$(field).value.trim();});
    c.seo_title=$('globalSeoTitle').value.trim();
    c.seo_description=$('globalSeoDescription').value.trim();
    c.seo_keywords=$('globalSeoKeywords').value.trim();
    c.canonical_url=$('globalCanonical').value.trim();
    c.og_image_url=$('globalOgImage').value.trim();
    c.allow_indexing=$('allowIndexing').checked;
    c.section_visibility={about:$('showAbout').checked,stories:$('showStories').checked,journal:$('showJournal').checked,interests:$('showInterests').checked,contact:$('showContact').checked,privacy:$('showPrivacy').checked,disclaimer:$('showDisclaimer').checked};
    const allowedSections=['about','stories','journal','interests','contact','privacy','disclaimer'];
    const requested=$('sectionOrder').value.split(',').map(x=>x.trim().toLowerCase()).filter(x=>allowedSections.includes(x));
    c.section_order=[...new Set(requested),...allowedSections.filter(x=>!requested.includes(x))];

    const q=id?client.from('site_content').update({content:c,updated_at:new Date().toISOString()}).eq('id',id):client.from('site_content').insert({content:c});
    const {error}=await q;
    if(error){say('layoutStatus',error.message);return;}
    say('layoutStatus','Homepage content and SEO settings saved.');
  });
  async function renderMessages(table,target){const {data,error}=await client.from(table).select('*').order('created_at',{ascending:false}).limit(100);if(error){$(target).textContent=error.message;return;}$(target).innerHTML=data.length?data.map(m=>`<article class="item"><strong>${esc(m.sender_name||'Visitor')} — ${esc(m.subject||m.feedback_type||'Message')}</strong><small>${esc(m.sender_email||'')} · ${m.created_at?new Date(m.created_at).toLocaleString():''}</small><p>${esc(m.message||'')}</p><small>Status: ${esc(m.status||'new')}</small></article>`).join(''):'Nothing here yet.';}
  async function loadMessages(){await renderMessages('contact_messages','messageList');await renderMessages('feedback_messages','feedbackList');}
  verifyAdmin().then(ok=>{if(ok)loadAll();});
})();
