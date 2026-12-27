'use strict'
const $=q=>document.querySelector(q), settings=$('dialog')
const key='adventure-diary-v1.'
const read=k=>{try{return localStorage.getItem(key+k)||''}catch{return ''}}
function origin(raw){
 try{
  const u=new URL(raw.includes('://')?raw:'http://'+raw.replace(/\/$/,'').replace(/:47836$/,'')+':47836')
  const h=u.hostname
  if(u.protocol==='http:'&&u.port==='47836'&&!u.username&&!u.password&&(/^[a-z0-9-]+\.local$/.test(h)||/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)\d/.test(h)&&/^\d+(\.\d+){3}$/.test(h)||h==='127.0.0.1'))return u.origin
 }catch{}
 return ''
}
let mac=origin(read('mac'))
const setup=origin(new URLSearchParams(location.hash.slice(1)).get('mac')||'')
if(setup){
 if(!mac||mac===setup){mac=setup;try{localStorage.setItem(key+'mac',mac)}catch{}}
 history.replaceState(null,'',location.pathname)
}
function config(){$('#host').value=mac;$('#err').textContent='';settings.showModal()}
function render(){
 $('#msg').textContent=mac?'Macと同じWi-Fiで開けます':'最初にMacの接続先を設定します'
 document.querySelectorAll('[data-tab]').forEach(a=>{
  a.href=mac?mac+'/#'+encodeURIComponent(a.dataset.tab):'#'
  a.onclick=e=>{if(!mac){e.preventDefault();config()}}
 })
}
$('#settings').onclick=config
$('#close').onclick=()=>settings.close()
$('#save').onclick=()=>{
 const value=origin($('#host').value.trim())
 if(!value){$('#err').textContent='スマホ接続に表示されたURLを入力してください。';return}
 try{localStorage.setItem(key+'mac',value);mac=value;settings.close();render()}catch{$('#err').textContent='このブラウザでは保存できません。'}
}
$('#clear').onclick=()=>{localStorage.removeItem(key+'mac');mac='';settings.close();render()}
render()
if('serviceWorker'in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
