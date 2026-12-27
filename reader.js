const $=s=>document.querySelector(s), page=$('#page'), dialog=$('dialog')
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
let data,day,month,dates,selected=false
const fmt=s=>new Date(s+'T12:00:00').toLocaleDateString('ja-JP',{month:'long',day:'numeric',weekday:'short'})
const route=()=>{try{return decodeURIComponent(location.hash.slice(1))||'日誌'}catch{return '日誌'}}
function modal(html){$('#detail').innerHTML=html;dialog.showModal()}
$('#close').onclick=()=>dialog.close()
function picture(key){return media.has(key)?'<img class="snap" data-zoom="'+esc(key)+'" src="'+esc(media.get(key))+'" alt="制作画像を拡大" tabindex="0" role="button">':''}
function status(){return '<details class="source"><summary>おはぎの手帳と更新状況</summary><p>'+ (data.book?'連絡ノートあり':'連絡ノートを確認できません')+'</p>'+['きなこ','どっちゃん'].map(n=>n+'　'+(data.ack.includes(n)?'受領済み':'受領待ち')).join('<br>')+'<small>最終収集 '+esc(data.at.replace('T',' ').slice(0,16))+'（日本時間）</small><small>連絡ノートの受領記録を表示しています。</small></details>'}
function diary(){
 const i=dates.indexOf(day),entries=data.stories[day]||[], sources=Object.entries(data.days[day]||{}).sort((a,b)=>a[1].first.localeCompare(b[1].first))
 let html='<div class="row bar"><button data-day="'+(dates[i-1]||'')+'" '+(i<=0?'disabled':'')+'>‹ 前</button><h1>'+fmt(day)+'</h1><button data-day="'+(dates[i+1]||'')+'" '+(i===dates.length-1?'disabled':'')+'>次 ›</button></div>'
 html+='<center class="sub">'+day.slice(0,4)+'年　·　'+(entries.length?entries.length+'件のエピソード':'自動記録　編集前')+'</center>'
 for(const [t,title,body,tag,img] of entries)html+='<article>'+picture(img)+'<time>'+esc(t)+'</time><em>'+esc(tag)+'</em><h2>'+esc(title)+'</h2><p>'+esc(body)+'</p></article>'
 if(!entries.length&&!sources.length)html+='<article>この日の制作記録はありません。</article>'
 return html
}
function calendar(){
 const [y,m]=month.split('-').map(Number)
 let h='<div class="row"><button data-step="-1">‹ 前月</button><h2>'+y+'年 '+m+'月</h2><button data-step="1">次月 ›</button></div><article><div class="grid">'+[...'日月火水木金土'].map(x=>'<b>'+x+'</b>').join('')+'<span></span>'.repeat(new Date(y,m-1,1).getDay())
 for(let n=1;n<=new Date(y,m,0).getDate();n++){const k=month+'-'+String(n).padStart(2,'0');h+='<button data-day="'+k+'" class="'+(day===k?'active':'')+'" '+(dates.includes(k)?'':'disabled')+'>'+n+'</button>'}
 return h+'</div><small>色のついた日に記録があります。</small></article>'+dates.filter(d=>d.startsWith(month)).reverse().map(d=>'<article><button data-day="'+d+'">'+fmt(d)+'</button>　'+esc(data.stories[d]?.[0]?.[1]||'制作記録')+'</article>').join('')
}
const pending=d=>Object.values(d.channels).some(c=>c.state==='確認待ち')
const totalPending=()=>data.drafts.filter(pending).length
function badges(d){
 return '<div class="tags">'+Object.entries(d.channels).map(([net,c])=>'<span class="'+(c.state.startsWith('投稿済み')?'posted':c.state==='確認待ち'?'waiting':'other')+'">'+net+'　'+esc(c.state)+'</span>').join('')+'</div>'
}
function decisions(d){
 let html=''
 for(const [net,c] of Object.entries(d.channels)){
  if(c.url&&/^https:\/\/(?:www\.)?(?:instagram\.com|x\.com)\//.test(c.url)){html+='<a class="pill" href="'+esc(c.url)+'" rel="noreferrer">'+net+'の投稿を見る ↗</a>';continue}
  if(!c.actions.length)continue
  html+='<div class="channel"><b>'+esc(c.account)+'</b>'
  if(!c.verified&&c.state==='確認待ち')html+='<small>　@確認後に最終OK</small>'
  html+='<div class="actions">'
  for(const a of c.actions){
   if(['おまかせ','今すぐ'].includes(a)&&!media.has(d.media))continue
   const label=(!c.verified&&a==='今すぐ')?'今すぐ希望':{'おまかせ':'OK・おまかせ','今すぐ':'今すぐ投稿','自分で投稿した':'✓ 自分で投稿した'}[a]||a
   html+='<button data-choose="'+esc(a)+'" data-key="'+esc(d.id)+'" data-net="'+net+'">'+label+'</button>'
  }
  html+='</div></div>'
 }
 return html
}
let onlyWaiting=false
function postCard(d,ready){
 const id=esc(d.id),title=esc(d.seriesTitle||d.title)
 const video=data.files[d.media]?.mime==='video/mp4'
 const src=ready?esc(media.get(d.media)):''
 const preview=ready?'<button class="mini" data-preview="'+id+'" aria-label="'+(video?'動画を再生':'画像を拡大')+'　'+title+'">'+(video?'<video muted playsinline preload="metadata" src="'+src+'#t=0.1"></video><span>▶</span>':'<img src="'+src+'" alt="">')+'</button>':(data.files[d.media]?'<small class="mini">'+(loadingMedia?'読込中':'読込失敗')+'</small>':'')
 let tabs='',panels=''
 for(const [net,c] of Object.entries(d.channels)){
  const key=esc(d.id+'-'+net),done=c.state.startsWith('投稿済み'),wait=c.state==='確認待ち'
  const tone=wait?'waiting':done?'posted':'other'
  const label='<strong>'+esc(net)+'</strong><span>'+(done?'✓ ':'')+esc(c.state)+'</span>'
  const panel=decisions({...d,channels:{[net]:c}})
  if(!panel){tabs+='<div class="social '+tone+'">'+label+'</div>';continue}
  tabs+='<button class="social '+tone+'" data-toggle="'+key+'" aria-controls="panel-'+key+'" aria-expanded="false">'+label+'</button>'
  panels+='<div class="options" id="panel-'+key+'" hidden>'+panel+'</div>'
 }
 return '<article class="postCard">'+(d.pending?'<small class="pending">Mac反映待ち</small>':'')+'<h2>'+title+'</h2><div class="brief">'+preview+'<div class="words"><p>'+esc(d.copy)+'</p>'+editTools(d,true)+'</div></div><div class="networks">'+tabs+'</div>'+panels+'</article>'
}
dialog.addEventListener('close',()=>{const v=$('#detail video');if(v){v.pause();v.remove()}})
function cards(post){
 if(!totalPending())onlyWaiting=false
 let h=post?'<div class="row"><h1>投稿待ち</h1><button id="waitingOnly" aria-pressed="'+onlyWaiting+'">'+(onlyWaiting?'✓ 確認待ちのみ':'確認待ちのみ')+' '+totalPending()+'件</button></div>':'<h1>ネタ帳</h1>'
 for(const d of [...data.drafts].sort((a,b)=>((a.episode||99)-(b.episode||99))||(post?Number(pending(b))-Number(pending(a)):0))){
 const ready=media.has(d.media),flag=data.flags[d.id]||'候補'
 if(post?!d.showPost:(d.locked&&!d.episode))continue
 if(post){
  if(!onlyWaiting||pending(d))h+=postCard(d,ready)
  continue
 }
 h+='<article>'+(d.pending?'<small class="pending">Mac反映待ち</small>':'')+(d.showPost?badges(d):'')+(post?'':'<span class="stamp">'+esc(flag+'　'+(ready?'素材あり':'素材待ち'))+'</span>')+'<h2>'+esc(d.seriesTitle||d.title)+'</h2>'
 h+='<p>'+esc(d.copy)+'</p>'+editTools(d)
 if(!post&&!d.showPost&&d.canEdit)h+='<details><summary>自分で投稿した</summary>'+decisions(d)+'</details>'
 if(!post&&!d.showPost&&!ready&&d.canEdit)h+='<div class="tools">'+(flag==='素材をお願い'?'<em>手帳に記録済み</em>':'<button data-id="'+esc(d.id)+'">素材をお願い</button>')+'<button data-id="'+esc(d.id)+'">'+(flag==='保留'?'候補':'保留')+'</button></div>'
 h+='</article>'
 }
 return h
}
async function choose(b){
 const d=data.drafts.find(r=>r.id===b.dataset.key),network=b.dataset.net,c=d.channels[network]
 const decision=b.dataset.choose
 const card=b.closest('article')
 card.querySelectorAll('button').forEach(x=>x.disabled=true)
 try{
  await queue(d,{network,decision,account:c.account,seq:c.seq,media:data.files[d.media]?.digest,copy:d.copy})
  await load()
  const t=document.createElement('div')
  t.className='toast';t.role='status';t.textContent=network+' ・ '+(decision==='自分で投稿した'?'本人投稿済み':decision==='確認に戻す'?'確認待ち':decision)+' ・ 保存済み'
  document.body.append(t);setTimeout(()=>t.remove(),2500)
 }catch(err){alert(err instanceof TypeError?'通信を確認して、日誌を開き直してください。':err.message);await load().catch(()=>{})}
}
function render(){
 const r=route()
 const badge=$('#badge'),n=totalPending()
 badge.hidden=!n;badge.textContent=n||'';badge.setAttribute('aria-label','確認待ち'+n+'件')
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.querySelector('span').textContent===r))
 page.innerHTML=notice()+(data.error?'<section class="notice">'+esc(data.error)+'</section>':'')+(r==='カレンダー'?calendar():r==='ネタ帳'||r==='投稿待ち'?cards(r==='投稿待ち'):diary())+status()
}
page.onclick=async e=>{
 const b=e.target.closest('button')||e.target,ds=b.dataset
 if(b.id==='waitingOnly'){onlyWaiting=!onlyWaiting;render();$('#waitingOnly').focus({preventScroll:true});return}
 if(ds.preview){
  const d=data.drafts.find(x=>x.id===ds.preview)
  const src=esc(media.get(d.media))
  modal(data.files[d.media]?.mime==='video/mp4'?'<video controls playsinline autoplay src="'+src+'"></video>':'<img src="'+src+'" alt="投稿候補">')
  return
 }
 if(ds.toggle){
  const open=b.getAttribute('aria-expanded')==='false'
  page.querySelectorAll('[data-toggle][aria-expanded="true"]').forEach(el=>{
   el.setAttribute('aria-expanded','false')
   document.getElementById(el.getAttribute('aria-controls')).hidden=true
  })
  if(open){
   b.setAttribute('aria-expanded','true')
   const panel=document.getElementById(b.getAttribute('aria-controls'))
   panel.hidden=false
   const delta=panel.getBoundingClientRect().bottom-document.querySelector('nav').getBoundingClientRect().top+10
   if(delta>0)scrollBy(0,delta)
  }
  return
 }
 if(ds.choose)return choose(b)
 if(ds.edit||ds.ask)return openEditor(data.drafts.find(d=>d.id===(ds.edit||ds.ask)),ds.edit?'edit':'request')
 if(ds.zoom)return modal('<img alt="拡大" src="'+esc(media.get(ds.zoom))+'">')
 if(ds.day){selected=true;day=ds.day;month=day.slice(0,7);location.hash='日誌';render();scrollTo(0,0)}
 if(ds.step){let [y,m]=month.split('-').map(Number);month=new Date(Date.UTC(y,m-1+Number(ds.step),1)).toISOString().slice(0,7);render()}
 if(ds.id){
 const action=b.textContent
 if(action==='素材をお願い'&&!confirm('おはぎの手帳に素材の準備依頼を残しますか？'))return
 b.disabled=true
 try{await queue(data.drafts.find(d=>d.id===ds.id),{action:'mark',text:action});await load()}catch(err){b.disabled=false;alert(err.message)}

 }
}
page.onkeydown=e=>{if(e.key==='Enter'&&e.target.dataset.zoom)e.target.click()}
window.onhashchange=()=>{if(!data)return;render();scrollTo(0,0)}
