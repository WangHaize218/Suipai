(()=>{
 const cleanOld=()=>{
  for(const node of document.documentElement.children){
   if(node.tagName!=='DIV'||node.children.length||node.id||node.className||node.textContent)continue;
   const s=node.style;
   if(s.position!=='fixed'||s.zIndex!=='2147483640')continue;
   if((s.top==='70px'&&s.right==='14px'&&s.length===4)||
      (s.maxWidth==='calc(100vw - 12px)'&&s.length<=6))node.remove()
  }
 };
 cleanOld();
 if(window.__sp08Show)return;
 const current=()=>location.origin+location.pathname;
 let route=current(),lease='',busy=false,pinned=false,reopened=false,dismissed=false;
 const host=document.createElement('div');
 host.id='suipai-draft-panel';
 document.getElementById(host.id)?.remove();
 host.style.cssText='position:fixed;right:16px;top:88px;z-index:2147483640;max-width:calc(100vw - 12px)';
 const ui=host.attachShadow({mode:'closed'});
 ui.innerHTML=`<style>
 :host{all:initial}*{box-sizing:border-box}section{font:13px/1.4 system-ui,sans-serif;color:#40291d;border:1px solid #ebd18c;background:#fff2b4;box-shadow:0 6px 30px #59360826;border-radius:18px;width:252px;max-width:calc(100vw - 12px);overflow:hidden}
 #bar{display:flex;align-items:center;padding:9px 10px 6px;gap:8px;cursor:move;touch-action:none;user-select:none}
 i{width:8px;height:8px;border-radius:50%;background:#ba8c44;flex-shrink:0}i.on{background:#43834c}strong{font-size:14px}small{font-size:12px;flex:1;color:#69512e;white-space:nowrap}
 button{cursor:pointer;border:0;border-radius:10px;color:inherit;background:#fffaf0;font:inherit;padding:8px}button:hover{background:#ffffff}#lock:disabled{background:#f1db8f;color:#513718;cursor:default}button:focus-visible{outline:2px solid #965a00}
 #body{padding:0 10px 10px}#strip{display:flex;gap:7px;overflow-x:auto;padding:5px 0 8px;scrollbar-width:thin;scrollbar-color:#c6a55688 transparent}#strip:empty{display:none}
 .item{position:relative;flex-shrink:0;padding:0;overflow:hidden;cursor:zoom-in}.item img{width:68px;height:78px;object-fit:cover;display:block}.item:hover img{filter:brightness(1.15)}
 .item span{color:#fff5c3;position:absolute;bottom:0;left:0;right:0;text-align:center;font-size:11px;background:#362117e3;padding:2px 0}
 #actions{display:flex;gap:6px}#actions button{flex:1;white-space:nowrap;font-size:12px;padding:8px 5px}#open{background:#472e20;color:#fff4c1}#hint{font-size:12px;color:#6c512b;margin:4px 0 8px}#hint:empty{display:none}
 #lock:not(:disabled){background:#ffdf63;font-weight:600}#open:hover{background:#644026}
 #dismiss{border-radius:50%;padding:0;width:26px;height:26px;font-size:18px;line-height:24px}
 </style><section><div id="bar"><i></i><strong>随拍</strong><small>连接中</small><button id="dismiss" title="关闭浮窗，继续接收" aria-label="关闭浮窗">×</button></div>
 <div id="body"><div id="strip"></div><div id="hint"></div><div id="actions"><button id="lock">锁定该对话</button><button id="open">接收台 ↗</button></div></div></section>`;
 const u=s=>ui.querySelector(s),viewer=suipaiViewer(ui);host.style.display="none";
 let drag=null,lastView='',noticeUntil=0,lockout=false;
 function position(x,y){host.style.right='auto';host.style.left=Math.max(4,Math.min(x,innerWidth-host.offsetWidth-4))+'px';host.style.top=Math.max(4,Math.min(y,innerHeight-host.offsetHeight-4))+'px'}
 u('#bar').onpointerdown=e=>{if(e.target.closest('button'))return;drag=[e.clientX-host.offsetLeft,e.clientY-host.offsetTop];u('#bar').setPointerCapture(e.pointerId)};
 u('#bar').onpointermove=e=>{if(drag)position(e.clientX-drag[0],e.clientY-drag[1])};
 u('#bar').onpointercancel=u('#bar').onpointerup=()=>drag=null;
 u('#dismiss').onclick=()=>{dismissed=true;viewer.hide();host.style.display='none'};
 window.__sp08Show=()=>{
  dismissed=false;reopened=host.style.display==='none';
  if(!host.isConnected)document.documentElement.append(host);
  host.style.display='block';if(host.style.left)position(host.offsetLeft,host.offsetTop)
 };
 window.addEventListener('resize',()=>{if(host.offsetWidth)position(host.offsetLeft,host.offsetTop)});
 function hint(s){noticeUntil=Date.now()+4000;u('#hint').textContent=s}
 let requesting=false;
 async function command(action){
  if(requesting&&action==='lock')return;
  const path=current();
  if(action==='lock'){requesting=true;paintLock(false)}
  try{
   const r=await chrome.runtime.sendMessage({action,lease,path});
   if(path!==current())return;
   if(action==='lock'&&r?.ok&&valid(lease))pinned=true;
   if(r?.note)hint(r.note);else if(!r?.ok)hint('请重新点击随拍扩展图标')
  }catch{hint('接收台未打开，请点击随拍图标')}
  finally{if(action==='lock'){requesting=false;paintLock(pinned&&valid(lease))}}
 }
 for(const k of ['lock','open'])u('#'+k).onclick=()=>command(k);
 function paintLock(value){
  const button=u('#lock');
  button.disabled=!!value||requesting;
  button.textContent=requesting?'正在锁定…':value?'已锁定':'锁定该对话';
  button.title=value?'新照片只添加到这里':'将新照片发到这个对话';
  button.setAttribute('aria-pressed',String(!!value))
 }
 function standby(){
  lease='';pinned=false;lockout=false;firstSend=0;intent=0;lastView='';noticeUntil=0;
  viewer.hide();mapped.clear();removed.clear();finished.clear();u('#strip').textContent='';
  u('i').classList.remove('on');show('待接收');paintLock(false);
  u('#hint').textContent='点击锁定，新照片发到这里'
 }
 function show(s,v){
  u('small').textContent=s.replace(/^随拍 · /,'');
  if(!v)return;
  u('i').classList.toggle('on',v.online);pinned=!!v.locked;paintLock(pinned);
  if(Date.now()>noticeUntil)u('#hint').textContent=v.hint;
  const signature=JSON.stringify(v.rows.map(x=>[x.id,x.label]));
  if(signature===lastView)return;lastView=signature;
  const strip=u('#strip');strip.textContent='';
  for(const x of v.rows){
   const el=document.createElement('button'),pic=new Image(),t=document.createElement('span');
   el.className='item';pic.src='data:image/jpeg;base64,'+x.thumb;pic.alt=x.name;t.textContent=x.label;
   el.title='预览 '+x.name;el.onclick=()=>{
    const token=lease;
    if(!valid(token))return hint('已切换对话，请重新绑定');
    viewer.show(el,x.name,async()=>{
     const r=await chrome.runtime.sendMessage({action:'preview',lease:token,id:x.id});
     return valid(token)&&r?.raw
    })
   };
   el.append(pic,t);strip.append(el)
  }
  strip.scrollLeft=strip.scrollWidth;if(host.style.left&&host.offsetWidth)position(host.offsetLeft,host.offsetTop)
 }
 function checkRoute(){
  if(!lease)return;
  if(current()!==route){
   // A first message changes the draft URL to /c/<id>. Require a user send
   // and evidence that the current composer submitted, never a sidebar click.
   if(!route.includes('/c/')&&current().includes('/c/')&&Date.now()-firstSend<12000&&firstSend&&
      (sentAt===firstSend||submitted())){
    route=current();firstSend=0;lockout=false;
   }else{
    if(!lockout){viewer.hide();lockout=true;lastView='';u('#strip').textContent=''}
    paintLock(false);show(pinned?'已锁定其他对话':'正在切换');
    u('#hint').textContent=pinned?'点击锁定，新照片发到这里':'正在寻找当前输入框';
    return
   }
  }else if(lockout&&route.includes('/c/')){lockout=false;noticeUntil=0}
 }
 setInterval(checkRoute,230);
 function editor(){return [...document.querySelectorAll('#prompt-textarea, [contenteditable="true"].ProseMirror, textarea[data-testid="prompt-textarea"]')].find(e=>e.getClientRects().length&&!e.closest('article,[data-message-author-role]'))}
 function valid(key){return lease&&key===lease&&!lockout&&current()===route&&location.origin==='https://chatgpt.com'}
 function imgs(){return new Set([...document.querySelectorAll('img')].filter(el=>!el.closest('article,nav,aside,[data-message-author-role]')&&((el.src||'').startsWith('blob:')||el.closest('form,[data-type="unified-composer"],[data-testid*="attachment"]'))).map(x=>x.currentSrc||x.src).filter(Boolean))}
 function removes(){return [...document.querySelectorAll('button[aria-label],button[title],[data-testid*="remove-file"]')].filter(e=>!e.closest('article,nav,aside,[data-message-author-role]')&&/remove (file|image|attachment|upload)|删除(文件|图片|附件)|移除(图片|文件|附件)|remove-file/i.test([e.title,e.ariaLabel,e.getAttribute('aria-label'),e.dataset.testid].join(' '))).length}
 function findFile(ed){
 const files=[...document.querySelectorAll('input[type=file]')].filter(x=>!x.disabled&&!x.closest('article,nav,aside,dialog')&&(!x.accept||/image|jpg|png|jpeg|\*\/\*/i.test(x.accept)));
 return files.find(x=>x.id==='upload-files')||files.find(x=>ed.closest('form')?.contains(x))||files.find(x=>x.multiple)|| (files.length===1?files[0]:null)
 }
 // Track the draft image first. ChatGPT can render its close button later, on hover.
 const mapped=new Map(),removed=new Set(),finished=new Set();
 const excluded='article,nav,aside,dialog,[role="dialog"],[data-message-author-role],[data-testid^="conversation-turn"],[data-testid*="message-action"]';
 const visual='img,[style*="background-image"]';
 const controls='button,[role="button"],[data-testid*="remove"],[aria-label][tabindex]';
 function root(){
  const ed=editor();if(!ed)return null;
  return ed.closest('#thread-bottom-container,[data-testid="composer-container"],[data-type="unified-composer"]')?.closest('form')||
   ed.closest('#thread-bottom-container,[data-testid="composer-container"],[data-type="unified-composer"]')||
   ed.closest('form,[data-testid="composer"],#composer-background')||ed.parentElement?.parentElement?.parentElement
 }
 function attrs(el){
  return el?['title','aria-label','data-testid','data-tooltip','data-filename','alt'].map(k=>el.getAttribute(k)||'').join(' ').trim():''
 }
 function unsafe(b){
  return !b||b.closest(excluded)||b.matches('[data-testid*=send],#composer-submit-button,[type=submit],a,input,textarea')||
   /\b(send|submit|edit|download|crop|preview|expand|retry)\b|发送|提交|编辑|下载|裁剪|预览|放大|重试/i.test(attrs(b))
 }
 function score(b){
  if(unsafe(b))return 0;
  const text=attrs(b)+' '+(b.textContent||'').trim().slice(0,100);
  if(/(?:^|[ _-])(remove|delete|discard|dismiss)(?:$|[ _-])|删除|移除|移去|取消上传|取消附加|移掉|清除附件|移除上傳/i.test(text))return 3;
  if(/(?:^|[ _-])(close|cross|xmark|x-mark)(?:$|[ _-])|关闭|關閉|^\s*[×✕✖]$/i.test(text))return 2;
  const icon=b.querySelector('svg');
  if(!icon)return 0;
  const tag=[icon.getAttribute('class'),attrs(icon),icon.querySelector('use')?.getAttribute('href'),icon.querySelector('title')?.textContent].join(' ');
  if(/(?:^|[ _#-])(x|cross|close|xmark|remove|delete|trash)(?:$|[ _#-])/i.test(tag))return 2;
  // An outline X drawn with two crossing line segments.
  const lines=[...icon.querySelectorAll('line')].map(l=>['x1','y1','x2','y2'].map(k=>+l.getAttribute(k)));
  for(const path of icon.querySelectorAll('path')){
   const d=path.getAttribute('d')||'';
   for(const m of d.matchAll(/M\s*([\d.]+)[ ,]+([\d.]+)\s*L?\s*([\d.]+)[ ,]+([\d.]+)/g))lines.push(m.slice(1).map(Number))
  }
  if(lines.length===2){
   const slopes=lines.map(([a,b,c,d])=>(a-c)*(b-d));
   if(slopes[0]*slopes[1]<0)return 1
  }
  return 0
 }
 function visuals(el){
  return [...el.querySelectorAll(visual)].filter(im=>!im.closest(excluded)&&
   !(im.tagName!=='IMG'&&im.querySelector('img'))&&
   !im.closest('[data-testid*="avatar"],[aria-label*="avatar" i]')&&
   (im.getAttribute('src')||im.currentSrc||im.style.backgroundImage))
 }
 function candidates(){
  const r=root();if(!r)return [];
  const out=[],ed=editor();
  for(const im of visuals(r)){
   const src=im.getAttribute('src')||im.currentSrc||im.style.backgroundImage;
   let box=im,chosen=null,labels=attrs(im);
   for(let el=im.parentElement;el&&el!==r&&!el.contains(ed);el=el.parentElement){
    if(visuals(el).length!==1)break;
    labels+=' '+attrs(el);
    if(el.textContent.length<180)labels+=' '+el.textContent;
    const buttons=[...el.querySelectorAll(controls)].filter(b=>!b.contains(im)&&!unsafe(b));
    const ranked=buttons.map(b=>[score(b),b]).filter(x=>x[0]>0).sort((a,b)=>b[0]-a[0]);
    if(ranked.length&&ranked[0][0]!==ranked[1]?.[0]){
     chosen=ranked[0][1];box=el;labels+=' '+attrs(chosen);break
    }
    if(el===im.parentElement||buttons.length||el.matches('[data-testid*="attachment"],[data-file-id],.group'))box=el;
   }
   out.push({b:chosen,im,src,box,name:labels})
  }
  // A few composer variants display a filename with no img element.
  for(const b of r.querySelectorAll(controls)){
   if(score(b)<3||out.some(x=>x.b===b))continue;
   for(let box=b.parentElement;box&&box!==r&&!box.contains(ed);box=box.parentElement){
    if(visuals(box).length)break;
    const name=attrs(b)+' '+attrs(box)+' '+box.textContent;
    if(/(?:题图|测试)\d+-[a-f0-9]{6}\.jpg/i.test(name)){out.push({b,box,im:null,src:'',name});break}
   }
  }
  return out
 }
 function resolve(v,all=candidates()){
  const named=all.filter(x=>x.name.includes(v.name));
  if(named.length)return named.length===1?named[0]:null;
  const exact=all.filter(x=>v.src&&x.src===v.src);
  if(exact.length)return exact.length===1?exact[0]:null;
  // Keep inter-frame identity when a blob preview is replaced by its uploaded URL.
  const same=all.filter(x=>v.im&&x.im===v.im&&x.box===v.box);
  if(!v.clicked&&same.length===1&&all.length===v.count&&![...mapped.values()].some(y=>y!==v&&y.src===same[0].src))return same[0];
  return null
 }
 function trackNew(id,name,base,now){
  const named=now.filter(x=>x.name.includes(name));
  const fresh=now.filter(x=>!base.some(y=>x.im&&x.im===y.im||x.src&&x.src===y.src||x.b&&x.b===y.b));
  const match=named.length===1?named[0]:now.length===base.length+1&&fresh.length===1?fresh[0]:null;
  if(match)mapped.set(id,{...match,name,count:now.length})
 }
 function recordDelete(id){mapped.delete(id);removed.add(id)}
 function tick(){
  if(!lease||lockout||current()!==route||!editor()||!mapped.size)return;
  const all=candidates();
  for(const [id,v] of mapped){
   const c=resolve(v,all);
   if(c){
    Object.assign(v,{b:c.b,im:c.im,src:c.src,box:c.box,missing:0,count:all.length});
    if(v.clicked&&Date.now()-v.clicked>4500)v.clicked=0;
    continue
   }
   if(v.clicked&&Date.now()-v.clicked<10000&&!intent&&all.length<v.before&&
      !all.some(a=>v.im&&a.im===v.im||a.src&&a.src===v.src||v.b&&v.b===a.b)){
    if(!v.missing)v.missing=Date.now();
    if(Date.now()-v.missing>=120)recordDelete(id)
   }
  }
 }
 function markClick(e){
  if(!lease||lockout||route!==current()||intent)return;
  const all=candidates();
  for(const v of mapped.values()){
   const c=resolve(v,all);
   if(c&&c.box.contains(e.target)&&(!c.b||c.b.contains(e.target))&&!(e.target.closest?.('button')&&unsafe(e.target.closest('button')))){
    v.clicked=Date.now();v.before=all.length;v.missing=0
   }
  }
 }
 document.addEventListener('pointerdown',markClick,true);
 document.addEventListener('click',markClick,true);
 setInterval(tick,350);
 // Observe explicit user actions only. Never invoke a send control.
 let intent=0,round=0,firstSend=0,sentAt=0,turnCount=0;
 const turns=()=>document.querySelectorAll('[data-message-author-role="user"]').length;
 function submitted(){
  return !!editor()&&!removes()&&!imgs().size&&!candidates().length&&
   (!!document.querySelector('button[data-testid="stop-button"]')||turns()>turnCount)
 }
 function remember(){
  if(valid(lease)&&(removes()||imgs().size||candidates().length)){
   intent=Date.now();turnCount=turns();
   if(!route.includes('/c/'))firstSend=intent
  }
 }
 document.addEventListener('pointerdown',e=>{if(e.target.closest?.('aside,nav,a[href]'))firstSend=0},true);
 window.addEventListener('popstate',()=>{firstSend=0});
 document.addEventListener('click',e=>{
  if(e.isTrusted&&e.target.closest?.('button[data-testid="send-button"],button#composer-submit-button,button[aria-label="Send prompt"],button[aria-label="发送提示"]'))remember()
 },true);
 document.addEventListener('keydown',e=>{
  if(e.isTrusted&&e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&editor()?.contains(e.target))remember()
 },true);
 setInterval(()=>{
  if(intent&&Date.now()-intent>12000)intent=0;
  checkRoute();
  if(intent&&valid(lease)&&submitted()){
   round++;sentAt=intent;intent=0;
   for(const id of mapped.keys())finished.add(id);
   mapped.clear()
  }
 },200);
 // Keep a clicked draft deletion observable even if the next upload is already queued.
 function settling(){return [...mapped.values()].some(v=>v.clicked&&Date.now()-v.clicked<950)}
 const sleep=t=>new Promise(r=>setTimeout(r,t));
 const seen=new Set();
 function limitNotice(){
  return [...document.querySelectorAll('[role="alert"],[data-sonner-toast],[data-testid*="toast"],[aria-live="assertive"]')]
   .filter(e=>e.getClientRects().length&&!e.closest(excluded))
   .map(e=>e.textContent||'').find(t=>/too many (files|images|attachments)|(?:at most|up to|maximum of|only upload) \d+ (?:files|images|attachments)|最多.{0,10}(?:张|个文件|个附件)|(?:图片|附件|文件)数量.{0,6}(?:上限|过多)/i.test(t))
 }
 async function add(m){
  if(seen.has(m.id))return {state:'ok'};
  const ed=editor();
  if(!valid(m.lease)||!ed||busy||intent||settling()||!ed.isConnected||!ed.getClientRects().length||[...document.querySelectorAll('dialog[open],[role=dialog][aria-modal=true],button[data-testid="stop-button"]')].some(e=>!e.hidden&&e.getClientRects().length))return {state:'wait'};
  busy=true;
  let fired=false;
  try{
   const bytes=Uint8Array.from(atob(m.raw),c=>c.charCodeAt(0));
   const f=new File([bytes],m.name,{type:'image/jpeg'});
   const dt=new DataTransfer();dt.items.add(f);
   const baseline=imgs(),n=removes(),before=candidates(),priorNotice=limitNotice();
   let input=findFile(ed);
   if(!valid(m.lease)||(!m.locked&&document.hidden))return {state:'wait'};
   if(m.mode==='paste'){
    fired=true;
    ed.dispatchEvent(new ClipboardEvent('paste',{clipboardData:dt,bubbles:true,cancelable:true,composed:true}));
   }else if(input && m.mode!=='drop'){
    input.files=dt.files;fired=true;
    input.dispatchEvent(new Event('change',{bubbles:true}));
   }else{
    fired=true;ed.dispatchEvent(new DragEvent('drop',{dataTransfer:dt,bubbles:true,cancelable:true,composed:true}));
   }
   let rejected=false;for(let j=0;j<40;j++){
    await sleep(150);
    if(!valid(m.lease))break;
    if(!priorNotice&&limitNotice())rejected=true;
    if(rejected&&j>=4&&before.length===candidates().length&&!intent)return {state:'capacity'};
    if(candidates().length>before.length||removes()>n||[...imgs()].some(x=>!baseline.has(x)&&imgs().size>baseline.size)){
      for(let z=0;z<6&&valid(m.lease);z++){
       trackNew(m.photoId||m.id,m.name,before,candidates());
       if(mapped.has(m.photoId||m.id))break;
       await sleep(100)
      }
      seen.add(m.id);return {state:'ok'};
    }
   }
   if(valid(m.lease)&&rejected&&candidates().length===before.length&&!intent)return {state:'capacity'};
   return {state:'check'};
  }catch(e){return {state:fired?'check':'failed',why:e.message}}finally{busy=false}
 }
 chrome.runtime.onMessage.addListener((m,_,reply)=>{
  if(m.type==='panel'){
   if(m.reveal)dismissed=false;
   if(!host.isConnected)document.documentElement.append(host);
   if(!dismissed)host.style.display='block';
   if(!lease||m.owner!==lease)standby();
   else checkRoute();
   reply({panel:true,route:current()});return
  }
  if(m.type==='bind'){
   if(m.expectedRoute&&m.expectedRoute!==current()){reply({});return}
   viewer.hide();dismissed=false;host.style.display='block';reopened=false;
   if(!host.isConnected)document.documentElement.append(host);
   mapped.clear();removed.clear();finished.clear();lastView='';u('#strip').textContent='';
   route=current();lockout=false;pinned=!!m.locked;paintLock(pinned);lease=m.lease;intent=0;firstSend=0;round=0;
   noticeUntil=0;u('#hint').textContent='';show('随拍 · 已连接');reply({title:document.title,route});return
  }
  if(m.type==='off'&&lease===m.lease){standby();reply({});return}
  if(m.type==='status'){
   if(m.lease!==lease){reply({matched:false,changed:true,eligible:true});return}
   if(m.view)pinned=!!m.view.locked;
   if(m.reveal&&host.style.display==='none')window.__sp08Show();
   checkRoute();
   for(const id of m.confirmed||[]){removed.delete(id);finished.delete(id)}
   if(!lockout&&current()===route){tick();if(m.view)show(m.text,m.view)}
   const restored=m.reveal&&reopened;if(m.reveal)reopened=false;
   reply({restored,removed:[...removed],finished:[...finished],matched:true,route,title:document.title,
    ready:Boolean(valid(m.lease)&&editor()&&!settling()),changed:lockout||current()!==route,
    eligible:!!editor()&&(!intent||!firstSend),round});return
  }
  if(m.type==='put'){add(m).then(reply);return true}
 });
})();
