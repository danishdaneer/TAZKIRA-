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
  document.querySelectorAll('.tab').forEach(b=>b.addEventListener('click',()=>{document.querySelectorAll('.tab').forEach(x=>x.classList.toggle('active',x===b));document.querySelectorAll('.view').forEach(v=>v.hidden=v.id!==b.dataset.tab);if(b.dataset.tab==='posts')loadPosts();if(b.dataset.tab==='profile')loadProfile();if(b.dataset.tab==='messages')loadMessages();}));
  async function count(table){const {count,error}=await client.from(table).select('*',{count:'exact',head:true});return error?'—':count;}
  async function loadAll(){ $('postCount').textContent=await count('posts');$('messageCount').textContent=await count('contact_messages');$('feedbackCount').textContent=await count('feedback_messages'); }
  async function loadPosts(){const {data,error}=await client.from('posts').select('*').order('created_at',{ascending:false});if(error){$('postList').textContent=error.message;return;}$('postList').innerHTML=data.length?data.map(p=>`<article class="item"><strong>${esc(p.title_en||'Untitled')}</strong><small>${esc(p.status||'draft')} · ${esc(p.category||'Uncategorised')} · ${p.created_at?new Date(p.created_at).toLocaleDateString():''}</small><button data-edit="${p.id}" class="quiet">Edit</button></article>`).join(''):'No stories yet. Add your first story.';document.querySelectorAll('[data-edit]').forEach(b=>b.addEventListener('click',()=>editPost(b.dataset.edit)));}
  function clearPost(){ $('postId').value='';$('postTitle').value='';$('postTitleHi').value='';$('postContent').value='';$('postContentHi').value='';$('postCategory').value='personal_story';$('postStatus').value='draft';$('postFeatured').checked=false;say('postError'); }
  $('newPost').addEventListener('click',()=>{clearPost();$('postFormTitle').textContent='New story';$('postForm').hidden=false;});$('cancelPost').addEventListener('click',()=>$('postForm').hidden=true);
  async function editPost(id){const {data,error}=await client.from('posts').select('*').eq('id',id).single();if(error){say('postError',error.message);return;} $('postId').value=data.id;$('postTitle').value=data.title_en||'';$('postTitleHi').value=data.title_hi||'';$('postContent').value=data.content_en||'';$('postContentHi').value=data.content_hi||'';$('postCategory').value=data.category||'personal_story';$('postStatus').value=data.status||'draft';$('postFeatured').checked=!!data.featured;$('postMedia').value='';say('mediaCurrent',data.media_path?'Existing media: '+data.media_path:'No attached media.');$('postFormTitle').textContent='Edit story';$('postForm').hidden=false;$('postForm').scrollIntoView({behavior:'smooth'});}
  $('postForm').addEventListener('submit',async e=>{
    e.preventDefault();say('postError','Saving story…');
    const id=$('postId').value,file=$('postMedia').files[0];
    const payload={title_en:$('postTitle').value.trim(),title_hi:$('postTitleHi').value.trim()||null,content_en:$('postContent').value,content_hi:$('postContentHi').value,category:$('postCategory').value||'personal_story',status:$('postStatus').value,featured:$('postFeatured').checked,updated_at:new Date().toISOString()};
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
    const {error}=await q;if(error){say('postError',error.message);return;}
    $('postForm').hidden=true;clearPost();await loadPosts();await loadAll();
  });
  async function loadProfile(){const {data,error}=await client.from('site_profile').select('*').limit(1).single();if(error){say('profileError',error.message);return;} $('siteName').value=data.site_name||'TAZKIRA';$('byline').value=data.byline||'by Danish Daneer';$('tagline').value=data.tagline||'A life in stories';$('displayName').value=data.display_name||'Danish Daneer';$('bioEn').value=data.bio_en||'';$('bioHi').value=data.bio_hi||'';$('profileForm').dataset.id=data.id;}
  $('profileForm').addEventListener('submit',async e=>{e.preventDefault();const payload={site_name:$('siteName').value.trim(),byline:$('byline').value.trim(),tagline:$('tagline').value.trim(),display_name:$('displayName').value.trim(),bio_en:$('bioEn').value,bio_hi:$('bioHi').value,updated_at:new Date().toISOString()};const {error}=await client.from('site_profile').update(payload).eq('id',$('profileForm').dataset.id);say('profileError',error?error.message:'Profile saved.');});
  async function renderMessages(table,target){const {data,error}=await client.from(table).select('*').order('created_at',{ascending:false}).limit(100);if(error){$(target).textContent=error.message;return;}$(target).innerHTML=data.length?data.map(m=>`<article class="item"><strong>${esc(m.sender_name||'Visitor')} — ${esc(m.subject||m.feedback_type||'Message')}</strong><small>${esc(m.sender_email||'')} · ${m.created_at?new Date(m.created_at).toLocaleString():''}</small><p>${esc(m.message||'')}</p><small>Status: ${esc(m.status||'new')}</small></article>`).join(''):'Nothing here yet.';}
  async function loadMessages(){await renderMessages('contact_messages','messageList');await renderMessages('feedback_messages','feedbackList');}
  verifyAdmin().then(ok=>{if(ok)loadAll();});
})();
