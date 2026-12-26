'use strict'
const $=q=>document.querySelector(q), page=$('#page'), settings=$('dialog')
const key='adventure-diary-v1.',esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
const fmt=s=>new Date(s+'T12:00:00').toLocaleDateString('ja-JP',{month:'long',day:'numeric',weekday:'short'})
const read=k=>{try{return localStorage.getItem(key+k)||''}catch{return ''}}
function origin(raw){
 try{
  const u=new URL(raw.includes('://')?raw:'http://'+raw.replace(/\/$/,'').replace(/:47836$/,'')+':47836')
  const h=u.hostname
  if(u.protocol==='http:'&&u.port==='47836'&&!u.username&&!u.password&&(/^[a-z0-9-]+\.local$/.test(h)||/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)\d/.test(h)&&/^\d+(\.\d+){3}$/.test(h)||h==='127.0.0.1'))return u.origin
 }catch{}
 return ''
}
let mac=origin(read('mac')), popup, data, dates=[],day,month
const setup=origin(new URLSearchParams(location.hash.slice(1)).get('mac')||'')
if(setup){
 if(!mac||mac===setup){mac=setup;try{localStorage.setItem(key+'mac',mac)}catch{}}
 history.replaceState(null,'',location.pathname)
}
function tab(){try{return decodeURIComponent(location.hash.slice(1))||'日誌'}catch{return '日誌'}}
function accept(v,save){
 if(v?.format!=='journal-1'||!Array.isArray(v.days)||!Array.isArray(v.cards)||!v.days.every(d=>/^\d{4}-\d\d-\d\d$/.test(d.date)&&Array.isArray(d.items)&&d.items.every(Array.isArray))||!v.cards.every(d=>Array.isArray(d.states)&&d.states.every(Array.isArray)))throw Error()
 if(save)localStorage.setItem(key+'snapshot',JSON.stringify(v))
 data=v;dates=v.days.map(d=>d.date).sort()
 day=dates.filter(d=>d<v.today).at(-1)||dates.at(-1)||v.today
 if(!/^\d{4}-\d\d-\d\d$/.test(day))throw Error()
 month=day.slice(0,7);render()
}
function render(){
 const t=tab()
 document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('active',a.querySelector('span').textContent===t))
 if(!data){
  page.innerHTML='<article class="welcome"><img src="book.svg" alt=""><h1>冒険日誌</h1><p>最初に、自宅のWi-Fiで<br>日誌をこの端末に取り込みます。</p><button class="go" data-sync>Macから取り込む</button></article>';return
 }
 const pending=c=>c.states.some(([,state])=>state==='確認待ち')
 const n=data.cards.filter(c=>c.post&&pending(c)).length
 $('#badge').hidden=!n;$('#badge').textContent=n
 $('#stamp').textContent='端末の控え　'+String(data.at).slice(0,16).replace('T',' ')+' 収集分'
 let h=''
 if(t==='カレンダー'){
  const [y,m]=month.split('-').map(Number)
  h='<div class="row"><button data-step="-1">‹ 前月</button><h2>'+y+'年 '+m+'月</h2><button data-step="1">次月 ›</button></div><article><div class="grid">'+[...'日月火水木金土'].map(x=>'<b>'+x+'</b>').join('')+'<span></span>'.repeat(new Date(y,m-1,1).getDay())
  for(let i=1;i<=new Date(y,m,0).getDate();i++){const k=month+'-'+String(i).padStart(2,'0');h+='<button data-day="'+k+'" '+(dates.includes(k)?'':'disabled')+'>'+i+'</button>'}
  h+='</div></article>'
  for(const d of data.days.filter(d=>d.date.startsWith(month)).reverse())h+='<article><button data-day="'+d.date+'">'+fmt(d.date)+'</button>　'+esc(d.items[0]?.[1])+'</article>'
 }else if(t==='ネタ帳'||t==='投稿待ち'){
  const post=t==='投稿待ち'
  h='<div class="row"><h1>'+t+'</h1><button data-live>'+ (post?'確認・編集':'編集・依頼')+' ↗</button></div>'
  for(const d of data.cards.filter(c=>post?c.post:!c.locked).sort((a,b)=>Number(pending(b))-Number(pending(a)))){
   h+='<article><div class="tags">'+d.states.map(([net,state])=>'<span class="'+(state==='確認待ち'?'waiting':String(state).startsWith('投稿済み')?'posted':'other')+'">'+esc(net)+'　'+esc(state)+'</span>').join('')+'</div><h2>'+esc(d.title)+'</h2></article>'
  }
 }else{
  const i=dates.indexOf(day)
  h='<div class="row bar"><button data-day="'+(dates[i-1]||'')+'" '+(i<=0?'disabled':'')+'>‹ 前</button><h1>'+fmt(day)+'</h1><button data-day="'+(dates[i+1]||'')+'" '+(!dates[i+1]?'disabled':'')+'>次 ›</button></div>'
  const items=data.days.find(d=>d.date===day)?.items||[]
  for(const [time,title,body,tag] of items)h+='<article><time>'+esc(time)+'</time><em>'+esc(tag)+'</em><h2>'+esc(title)+'</h2><p>'+esc(body)+'</p></article>'
  if(!items.length)h+='<article>この日の記録はありません。</article>'
  h+='<button data-live>Macで写真と最新の日誌を見る ↗</button>'
 }
 page.innerHTML=h
}
function config(){$('#host').value=mac;$('#err').textContent='';settings.showModal()}
function openMac(sync){
 if(!mac)return config()
 const target=mac+'/#'+(sync?'reader':encodeURIComponent(tab()))
 if(!sync){window.open(target,'_blank','noopener');return}
 popup=window.open(target,'_blank')
 $('#msg').textContent=popup?'Mac版で「この端末に取り込む」を押してください。':'別タブを許可するか、設定から日誌ファイルを選んでください。'
}
window.onmessage=e=>{
 if(!popup||e.source!==popup||e.origin!==mac)return
 if(e.data==='journal-ready'){popup.postMessage('journal-reader',mac);return}
 try{
  accept(e.data,true);popup.postMessage('journal-saved',mac);popup=null;$('#msg').textContent='取り込みました。'
 }catch{$('#msg').textContent='保存できませんでした。端末の空き容量を確認してください。'}
}
$('#sync').onclick=()=>openMac(true)
$('#settings').onclick=config
$('#close').onclick=()=>settings.close()
$('#save').onclick=()=>{
 const value=origin($('#host').value.trim())
 if(!value){$('#err').textContent='スマホ接続に表示されたURLを入力してください。';return}
 try{localStorage.setItem(key+'mac',value);mac=value;settings.close();openMac(true)}catch{$('#err').textContent='このブラウザでは保存できません。'}
}
$('#import').onchange=async e=>{
 try{const file=e.target.files[0];if(!file||file.size>4500000)throw Error();accept(JSON.parse(await file.text()),true);settings.close();$('#msg').textContent='取り込みました。'}catch{$('#err').textContent='日誌ファイルを読み込めませんでした。'}finally{e.target.value=''}
}
$('#clear').onclick=()=>{if(confirm('このブラウザの控えと接続先を削除しますか？')){for(const k of ['snapshot','mac'])localStorage.removeItem(key+k);location.reload()}}
page.onclick=e=>{
 const ds=e.target.dataset
 if('sync' in ds)return openMac(true)
 if('live' in ds)return openMac(false)
 if(ds.day){day=ds.day;month=day.slice(0,7);location.hash='日誌';render();scrollTo(0,0)}
 if(ds.step){const [y,m]=month.split('-').map(Number);month=new Date(Date.UTC(y,m-1+Number(ds.step),1)).toISOString().slice(0,7);render()}
}
window.onhashchange=()=>{render();scrollTo(0,0)}
try{accept(JSON.parse(read('snapshot')),false)}catch{data=null;render()}
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{$('#msg').textContent='オフラインの準備ができませんでした。'})
