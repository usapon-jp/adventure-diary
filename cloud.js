'use strict'
const media=new Map(),digests=new Map()
let loadingMedia=false,serial=0,conflicts=[],busy=false
const rootURL=new URL('./',location.href).href
const legacyMac=new URLSearchParams(location.hash.slice(1)).get('mac')
if(legacyMac&&/^[a-z0-9-]+\.local$/i.test(legacyMac)){
 try{localStorage.setItem('adventure-diary-v1.mac','http://'+legacyMac+':47836')}catch{}
}
function releaseMedia(){
 media.forEach(url=>URL.revokeObjectURL(url));media.clear();digests.clear()
}
function landing(message='本人用の非公開の日誌です。'){
 serial++;data=null;dialog.close();$('#detail').replaceChildren();releaseMedia()
 $('nav').hidden=$('#refresh').hidden=true
 page.innerHTML='<article class="welcome"><img src="book.svg" alt=""><h1>冒険日誌</h1><p>'+esc(message)+'</p><button id="login">Googleで開く</button><p><a href="mac.html">自宅のMac版を開く ↗</a></p></article>'
 $('#login').onclick=async()=>{
  try{
   const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:rootURL,queryParams:{prompt:'select_account'}}})
   if(error)throw error
  }catch{landing('Googleログインを開始できませんでした。')}
 }
}
function notice(){
 let h=conflicts.map(({nonce,payload:p})=>'<section class="notice"><b>変更を確認してください</b><p>'+esc(data.drafts.find(d=>d.id===p.id)?.title||'候補')+' ・ '+esc(p.network||'')+'</p><p>'+esc(p.text||p.decision)+'</p><small>元の内容が変わり、反映していません。</small><button data-dismiss="'+esc(nonce)+'">確認しました</button></section>').join('')
 if(data.drafts.some(d=>d.pending))h+='<div class="sync">クラウド保存済み ・ Mac反映待ち</div>'
 return h
}
function overlay({payload:p,nonce}){
 const d=data.drafts.find(r=>r.id===p.id)
 if(!d||d.rev!==p.rev||(d.pending||null)!==(p.after||null)){data.error='変更の照合中です。Macの同期後に確認してください。';return}
 if(p.action==='edit'){d.copy=p.text;d.version=(d.version||0)+1}
 if(p.action==='request'){
  d.requests.push({text:p.text,at:'Mac反映待ち',version:d.version||0})
  for(const c of Object.values(d.channels))if(c.state==='確認待ち'){c.state='修正依頼中';c.actions=['自分で投稿した']}
 }
 if(p.action==='mark')data.flags[d.id]=p.text
 if(p.decision){
  const c=d.channels[p.network]
  c.seq++
  c.state=({'自分で投稿した':'投稿済み（本人）','おまかせ':'おまかせ依頼中','今すぐ':'今すぐ依頼中','停止依頼':'停止確認中','確認に戻す':'確認待ち'})[p.decision]||p.decision
  if(!c.verified&&['おまかせ','今すぐ'].includes(p.decision))c.state='投稿先の確認中'
  c.actions=c.state.startsWith('投稿済み')?[]:['自分で投稿した']
  if(c.state.endsWith('依頼中'))c.actions.unshift('停止依頼')
  if(['延期','却下','投稿先の確認中'].includes(c.state))c.actions.unshift('確認に戻す')
  if(c.state==='確認待ち')c.actions.unshift('おまかせ','今すぐ','延期','却下')
  if(c.state.endsWith('依頼中')||c.state==='停止確認中')d.canEdit=false
 }
 d.pending=nonce
}
async function queue(d,fields){
 if(busy)throw Error('保存中です')
 busy=true
 try{
  const payload=d?{id:d.id,rev:d.rev,after:d.pending||null,...fields}:fields
  const {data:ok,error}=await client.rpc('enqueue',{p_nonce:crypto.randomUUID(),p_data:payload})
  if(error)throw Error('保存結果を確認できません。更新して確認してください。')
  if(!ok)throw Error('内容が変わりました。更新して再確認してください。')
 }finally{busy=false}
}
async function getMedia([key,{digest,mime}],generation){
 if(digests.get(key)===digest)return
 if(!/^[a-f0-9]{64}$/.test(digest)||!['image/jpeg','image/png','image/webp','video/mp4'].includes(mime))return
 const {data:file,error}=await client.from('media').select('content').eq('digest',digest).single()
 if(error||!file?.content?.startsWith('\\x'))return
 const str=file.content.slice(2),bytes=new Uint8Array(str.length/2)
 for(let i=0;i<bytes.length;i++)bytes[i]=parseInt(str.slice(i*2,i*2+2),16)
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')
 if(generation!==serial||sha!==digest)return
 media.set(key,URL.createObjectURL(new Blob([bytes],{type:mime})));digests.set(key,digest)
}
async function load(){
 const current=++serial
 const {data:doc,error,status}=await client.rpc('get_journal')
 if(current!==serial)return
 if(status===401||status===403||error?.code==='42501')return landing('登録済みのGoogleアカウントで開いてください。')
 if(error)throw Error('日誌を開けません。通信を確認してください。')
 if(!doc?.body){page.innerHTML='<article>初回の同期を待っています。<p><a class="pill" href="mac.html">自宅のMac版を開く ↗</a></p></article>';$('#refresh').hidden=false;return}
 data=doc.body;data.days={};conflicts=doc.conflicts||[]
 for(const [k,h] of digests)if(data.files[k]?.digest!==h){URL.revokeObjectURL(media.get(k));media.delete(k);digests.delete(k)}
 for(const event of doc.pending)overlay(event)
 dates=Object.keys(data.stories).sort()
 if(!selected||!dates.includes(day))day=dates.filter(x=>x<data.today).at(-1)||dates.at(-1)||data.today
 month=month||day.slice(0,7)
 $('nav').hidden=$('#refresh').hidden=false
 const need=Object.entries(data.files).filter(([k,f])=>digests.get(k)!==f.digest&&(f.mime!=='video/mp4'||route()==='投稿待ち'))
 loadingMedia=need.length>0
 render()
 if(need.length){
  await Promise.allSettled(need.map(entry=>getMedia(entry,current)))
  if(current===serial){
   loadingMedia=false
   const key=page.querySelector('[data-toggle][aria-expanded="true"]')?.dataset.toggle
   render()
   if(key){
    const button=Array.from(page.querySelectorAll('[data-toggle]')).find(b=>b.dataset.toggle===key)
    if(button){
     button.setAttribute('aria-expanded','true')
     document.getElementById(button.getAttribute('aria-controls')).hidden=false
    }
   }
  }
 }
}
async function refresh(){
 if(dialog.open||busy)return
 try{await load()}catch(e){$('#refresh').hidden=false;page.innerHTML='<article>読み込めませんでした。接続を確認して「更新」を押してください。</article>'}
}
$('#help').onclick=()=>{
 modal('<h2>冒険日誌</h2><p>下書きと判断はクラウドに保存します。Macが起きたら手帳に反映します。</p><p>投稿結果は「投稿済み」で確認してください。</p><div class="tools"><a class="pill" href="mac.html">自宅のMac版</a><button id="logout">ログアウト</button></div>')
 $('#logout').onclick=async()=>{await client.auth.signOut({scope:'local'});landing()}
}
page.addEventListener('click',async e=>{
 if(!e.target.dataset.dismiss)return
 try{await queue(null,{action:'dismiss',target:e.target.dataset.dismiss});await load()}catch(err){alert(err.message)}
})
$('#refresh').onclick=refresh
window.addEventListener('hashchange',()=>{if(data&&route()==='投稿待ち')refresh()})
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&data)refresh()})
window.addEventListener('online',()=>{if(data)refresh()})
client.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')landing()})
async function init(){
 const {data:{session}}=await client.auth.getSession()
 if(location.search||location.hash.startsWith('#mac='))history.replaceState(null,'',location.pathname)
 if(!session)return landing()
 await refresh()
}
init().catch(()=>landing('もう一度ログインしてください。'))
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
