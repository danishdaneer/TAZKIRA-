(() => {
  const grid=document.getElementById('publishedStories');
  if(!grid||!window.supabase)return;
  const db=window.supabase.createClient(window.TAZKIRA_SUPABASE_URL,window.TAZKIRA_SUPABASE_PUBLISHABLE_KEY);
  const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  async function load(){
    const {data,error}=await db.from('posts').select('id,title_en,content_en,published_at,created_at,media_path,media_type,storage_bucket').eq('status','published').order('published_at',{ascending:false,nullsFirst:false}).order('created_at',{ascending:false}).limit(30);
    if(error||!data||!data.length)return;
    grid.innerHTML=data.map(p=>{
      let media='';
      if(p.media_path&&p.media_type){
        const {data:u}=db.storage.from(p.storage_bucket||'site-public').getPublicUrl(p.media_path);
        if(u&&u.publicUrl)media=p.media_type==='video'?'<video class="story-media" controls preload="metadata" playsinline src="'+esc(u.publicUrl)+'"></video>':'<img class="story-media" loading="lazy" src="'+esc(u.publicUrl)+'" alt="'+esc(p.title_en)+'">';
      }
      const d=p.published_at||p.created_at;
      const date=d?new Date(d).toLocaleDateString('en-IN',{day:'2-digit',month:'short',year:'numeric'}).toUpperCase():'';
      return '<article class="story-card">'+media+'<p class="date">'+esc(date)+'</p><h3>'+esc(p.title_en||'Untitled')+'</h3><p class="story-copy">'+esc(p.content_en||'')+'</p></article>';
    }).join('');
  }
  load();
})();