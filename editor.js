function editTools(d){
 if(!d.canEdit)return ''
 const recent=d.requests.at(-1)
 return '<div class="tools editTools"><button data-edit="'+esc(d.id)+'">✎ 本文を編集</button><button data-ask="'+esc(d.id)+'">💌 どっちゃんにお願い</button></div>'+
 (recent?'<details class="history"><summary>修正依頼　'+esc(recent.at)+'</summary>'+d.requests.slice().reverse().map(r=>'<small>'+esc(r.at)+' ・ 第'+(r.version+1)+'版</small><p>'+esc(r.text)+'</p>').join('')+'</details>':'')
}
function openEditor(d,action){
 const ask=action==='request',initial=ask?'':d.copy
 const hint=ask?'例）このアプリのURL入れといて〜':'投稿の本文'
 modal('<div class="editor"><small>'+esc(d.title)+(d.xDone?' ・ Instagram用':'')+'</small><h2>'+(ask?'どっちゃんにお願い':'本文を編集')+'</h2>'+
 '<form><textarea aria-label="'+(ask?'お願いの内容':'投稿の本文')+'" required rows="'+(ask?4:8)+'" maxlength="'+(ask?1000:5000)+'" placeholder="'+hint+'"></textarea>'+
 '<small>'+(ask?'URLはおまかせでOK。':'保存のみ・投稿しません')+'</small>'+
 '<p class="warning" role="alert"></p><button type="submit" class="primary">'+(ask?'依頼を保存':'下書きを保存')+'</button></form></div>')
 const form=$('.editor form'),input=form.querySelector('textarea'),btn=form.querySelector('button'),warning=form.querySelector('.warning')
 input.value=initial
 dialog.scrollTop=0
 function dismiss(e){
  if(btn.disabled||input.value!==initial&&!confirm('入力中の内容を破棄しますか？')){e.preventDefault();return}
  dialog.close()
 }
 function clear(){dialog.removeEventListener('cancel',dismiss);$('#close').onclick=()=>dialog.close()}
 dialog.addEventListener('cancel',dismiss)
 dialog.addEventListener('close',clear,{once:true})
 $('#close').onclick=dismiss
 form.onsubmit=async e=>{
  e.preventDefault()
  const text=input.value.trim()
  if(!text){warning.textContent='内容を入力してください。';return}
  if(ask&&!confirm('どっちゃん宛てに依頼を保存します。\n\n'+text))return
  btn.disabled=true
  input.readOnly=true
  try{
   const same=!ask&&text===initial
   if(!same)await queue(d,{action,text})
   await load()
   dialog.close()
   const note=document.createElement('div')
   note.className='toast';note.role='status'
   note.textContent=ask?(same?'すでに修正依頼です':'依頼を保存しました。Macの同期後に手帳に届きます'):(same?'変更はありません':'下書きを保存しました')
   document.body.append(note);setTimeout(()=>note.remove(),2800)
  }catch(err){warning.textContent=err instanceof TypeError?'通信を確認してください。入力はこのまま残っています。':err.message;btn.disabled=false;input.readOnly=false}
 }
 input.focus()
 input.setSelectionRange(input.value.length,input.value.length)
}
