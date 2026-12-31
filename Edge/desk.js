'use strict';
const $=id=>document.getElementById(id),wait=t=>new Promise(r=>setTimeout(r,t));
let binding=false,routeOK=false,locked=false,targetRoute='',cleaning=false,following=false;
let finishedIds=JSON.parse(localStorage.finished08||'[]');
function recordFinished(ids){
 if(!ids.length)return;
 finishedIds=[...new Set([...finishedIds,...ids])].slice(-150);
 localStorage.finished08=JSON.stringify(finishedIds)
}
let key=localStorage.pair||(localStorage.pair=SP.code()),db,rows=[],tab=0,lease='',busy=false,round=0,link=null,alive=0,session=SP.id(),lastState='',lastPhone='',seen=new Set(JSON.parse(localStorage.seen||'[]'));
const note=(s,w=false)=>{$('note').textContent=s;$('note').className=w?'warn':''};
const tell=(type,fields={})=>chrome.tabs.sendMessage(tab,{lease,type,...fields});
const confirmed=new Set(),viewer=suipaiViewer(document.body);
const rowLabels={park:'上次暂存',capacity:'等待发送',ok:'已添加',wait:'排队中',check:'请核对',adding:'添加中',sent:'已发送',removed:'已从草稿移除'};
const live=x=>!['park','sent','removed'].includes(x.status)&&x.bound===lease;
const pending=x=>['wait','check','adding','capacity'].includes(x.status);
function view(){
 const active=rows.filter(live);
 return {online:!!link&&Date.now()-alive<11000,locked,
  hint:active.some(x=>x.status==='capacity')?'附件已满，发送后继续':active.some(x=>x.status==='check')?'请到接收台核对附件':active.length?'':'等待手机拍照',
  rows:active.map(x=>({id:x.id,thumb:x.thumb||'',name:x.name,label:rowLabels[x.status]}))}
}
async function tool(m){
 if(m.action==='open'){await reveal();return {ok:true}}
 if(m.action==='preview'){
  const x=rows.find(r=>r.id===m.id&&live(r));
  return x&&routeOK&&!binding?{ok:true,raw:x.raw}:{ok:false}
 }
 return {ok:false}
}
function describe(){
 $('lock').disabled=locked||!routeOK;
 $('lock').textContent=locked?'已锁定':'锁定该对话';
 $('status').textContent=locked?(routeOK?'已锁定 · 在其他对话点「锁定该对话」即可切换':'已锁定 · 返回原对话或在其他浮窗指定新目标'):(routeOK?'跟随当前 ChatGPT 对话':'请打开目标 ChatGPT 对话')
}
// Serialize explicit requests. The latest click supersedes requests still waiting.
let claimNumber=0,claiming=false;
async function claim(id,path){
 const ticket=++claimNumber;
 claiming=true;
 try{
  for(let n=0;n<220&&ticket===claimNumber&&(busy||binding||following||cleaning);n++)await wait(50);
  if(ticket!==claimNumber)return {ok:false,note:'已选择其他对话'};
  if(busy||binding||cleaning||following||!db)return {ok:false,note:'正在处理，请稍后重试'};
  const ok=await bind(id,false,{path,ticket});
  if(!ok||ticket!==claimNumber)return {ok:false,note:'目标已变化，请在目标对话重新点击'};
  return {ok:true,note:'已锁定，新照片发到这里'}
 }finally{
  if(ticket===claimNumber){claiming=false;setTimeout(run,0)}
 }
}
$('lock').onclick=async()=>{const result=await claim(tab,targetRoute);note(result.note,!result.ok)};
const chatURL=url=>/^https:\/\/chatgpt\.com\/(?:$|[?#]|c\/|g\/)/.test(url||'');
async function activeChat(){
 if(!chrome.tabs.query)return null;
 const [t]=await chrome.tabs.query({active:true,lastFocusedWindow:true});
 return t&&chatURL(t.url)?t:null
}
async function inject(id){
 if(chrome.scripting)await chrome.scripting.executeScript({target:{tabId:id},files:['preview.js','attach.js']})
}
// A panel is not a binding. Only the current receiver gets thumbnails and PUTs.
async function panel(id,reveal=false){
 const message=()=>chrome.tabs.sendMessage(id,{type:'panel',reveal,owner:id===tab?lease:'',locked});
 try{
  try{const existing=await message();if(existing?.panel)return existing}catch{}
  await inject(id);return await message()
 }catch{return null}
}
async function mountChat(t){
 if(!t||!chatURL(t.url)||t.discarded||t.status==='loading')return;
 await panel(t.id)
}
async function mountAll(){
 if(!chrome.tabs.query)return;
 const tabs=await chrome.tabs.query({url:'https://chatgpt.com/*'});
 await Promise.all(tabs.map(mountChat))
}
async function follow(){
 if(locked||claiming||!tab||binding||busy||cleaning||following||!chrome.tabs.query)return;
 following=true;
 try{
  const t=await activeChat();
  if(t&&t.id!==tab&&!locked&&!claiming&&!binding&&!busy&&t.status!=='loading')await bind(t.id,true)
 }catch{}finally{following=false}
}
chrome.tabs.onActivated?.addListener(({tabId})=>{
 chrome.tabs.get(tabId).then(mountChat).catch(()=>{});follow()
});
chrome.tabs.onUpdated?.addListener((id,change,t)=>{
 if(change.status==='complete'||change.url){mountChat(t);if(t.active)follow()}
});
chrome.windows?.onFocusChanged?.addListener(()=>follow());
const draw=async()=>{
 $('secret').textContent=key.match(/.{4}/g).join(' ');
 const ctx=$('grid').getContext('2d'),s=await pattern(key);
 ctx.fillStyle='#fff';ctx.fillRect(0,0,616,448);
 ctx.fillStyle='#000';ctx.fillRect(28,28,560,392);
 ctx.fillStyle='#fff';ctx.fillRect(56,56,504,336);
 ctx.fillStyle='#000';Array.from(s,(v,i)=>{if(v==='1')ctx.fillRect(84+i%16*28,84+Math.floor(i/16)*28,28,28)})
};
$('grid').onclick=()=>$('pairing').classList.toggle('big');
$('grid').onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();$('grid').click()}};
async function reveal(){
 if(!chrome.tabs.getCurrent)return;
 const page=await chrome.tabs.getCurrent();if(page){await chrome.tabs.update(page.id,{active:true});if(chrome.windows)await chrome.windows.update(page.windowId,{focused:true})}
}
async function park(){
 for(const x of rows)if(['adding','check','wait','capacity'].includes(x.status)||x.status==='ok'){
  x.wasDraft=['ok','check'].includes(x.status);x.status='park';await db.put(x)
 }
}
async function bind(id,automatic=false,request=null){
 if(!id){$('status').textContent='请在 chatgpt.com 的目标对话点击扩展图标';return false}
 if(binding||!db||cleaning||(!request&&claiming))return false;
 if(locked&&!request&&id!==tab){await panel(id,true);return true}
 binding=true;
 try{
  if(tab===id){
   const old=await tell('status',{reveal:!automatic}).catch(()=>null);
   if(old&&!old.changed&&old.matched){
    if(request){
     if(request.ticket!==claimNumber||old.route!==request.path)return false;
     locked=true;targetRoute=old.route
    }
    routeOK=true;describe();return request?true:!!old.restored
   }
   if(locked&&!request){await panel(id,true);return true}
  }
  for(let n=0;n<85&&busy;n++)await wait(100);
  if(busy){note('仍在添加，请稍后重试。',true);return false}
  await inject(id);
  if(automatic&&(locked||claiming||(await activeChat())?.id!==id))return false;
  if(tab&&routeOK){
   const previous=await tell('status').catch(()=>null);
   if(previous?.matched&&!previous.changed)await syncResults(previous,[])
  }
  if(request&&request.ticket!==claimNumber)return false;
  // Validate the clicked path in the receiving tab before retiring the old target.
  const next=SP.id(),oldTab=tab,oldLease=lease;
  const r=await chrome.tabs.sendMessage(id,{type:'bind',lease:next,locked:!!request,expectedRoute:request?.path});
  if(!r?.route||(request&&r.route!==request.path))return false;
  viewer.hide();routeOK=false;session=SP.id();assemble=SP.assembler();
  tab=id;lease=next;round=0;targetRoute=r.route;
  if(request)locked=true;
  if(oldTab&&oldTab!==id)await chrome.tabs.sendMessage(oldTab,{type:'off',lease:oldLease,locked}).catch(()=>{});
  confirmed.clear();await park();
  $('title').textContent=r.title;routeOK=true;
  history.replaceState(null,'',location.pathname);render();describe();
  if(link&&lastPhone)await link.send(helloReply(lastPhone)).catch(()=>{});
  if(!link){
   const c=await Quick.read(key);
   if(c)await start(c)
  }
  return !!request||!!link;
 }catch(e){note('请检查配对设置或刷新后重试。'+e.message,true);return false}
 finally{binding=false}
}
async function restore(){
 // A URL without a conversation ID cannot identify a draft after reloading.
 if(!targetRoute.includes('/c/'))return;
 if(chrome.tabs.get){
  const t=await chrome.tabs.get(tab);
  if(!t.url||t.status==='loading'||t.url.split(/[?#]/)[0]!==targetRoute)return
 }
 await inject(tab);
 const r=await tell('bind',{expectedRoute:targetRoute,locked});
 if(r?.route===targetRoute){routeOK=true;round=0;describe()}
}
function render(){
 const n=rows.filter(x=>x.status==='ok').length;
 $('count').textContent=rows.length;$('added').textContent=n;$('waiting').textContent=rows.filter(pending).length;
 const box=$('items');box.textContent='';
 for(const row of [...rows].reverse()){
  const el=document.createElement('div'),tile=document.createElement('button');el.className='pic';tile.className='tile';tile.title='预览 '+row.name;
  const pic=new Image();pic.alt=row.name;pic.loading='lazy';pic.src='data:image/jpeg;base64,'+(row.thumb||row.raw);
  const description=document.createElement('span'),num=document.createElement('b');
  num.textContent=row.name.split('-')[0].split('.')[0];description.append(num,rowLabels[row.status]||'已收到');
  tile.append(pic,description);el.append(tile);const actions=[];tile.onclick=()=>viewer.show(tile,row.name,()=>row.raw,actions);
  function action(text,run){actions.push({text,run})}
  if(row.status==='capacity')action('重新尝试',async()=>{if(!rows.includes(row)||row.status!=='capacity')return;row.status='wait';await db.put(row);render()});
  if(row.status==='check')action('已有图片',async()=>{if(!rows.includes(row))return;row.status='ok';await db.put(row);render()});
  if(['park','check'].includes(row.status))action(row.status==='park'?'添加到当前对话':'重新添加',async()=>{
   if(!routeOK||binding)return note('请先在目标对话点随拍图标。',true);
   if(!rows.includes(row)||!['check','park'].includes(row.status))return;
   row.bound=lease;row.status='wait';row.attempt=SP.id();await db.put(row);render()
  });
  box.append(el)
 }
}
async function miniature(raw){
 const img=new Image();
 try{await new Promise((yes,no)=>{img.onload=yes;img.onerror=no;img.src='data:image/jpeg;base64,'+raw});
 let w=img.width,h=img.height,k=112/Math.max(w,h),c=document.createElement('canvas');
 c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));
 c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',.7).split(',')[1]
 }catch{return ''}
}
async function enqueue(x){
 if(seen.has(x.id)||rows.some(r=>r.id===x.id))return true;
 if(rows.length>=100){note('队列已满 100 张，请在更多设置中清空电脑暂存。',true);return false}
 const num=Number(localStorage.seq||0)+1;localStorage.seq=num;
 const assigned=lease,thumb=await miniature(x.raw);if(assigned!==lease||binding)return false;

 const row={...x,thumb,bound:assigned,time:Math.max(Date.now(),(rows[rows.length-1]?.time||0)+1),name:'题图'+String(num).padStart(3,'0')+'-'+x.id.slice(0,6)+'.jpg',status:'wait'};
 try{await db.put(row)}catch{note('本机保存失败，请检查浏览器存储空间。',true);return false}

 if(assigned!==lease||binding){row.status='park';await db.put(row)}
 rows.push(row);seen.add(x.id);localStorage.seen=JSON.stringify([...seen].slice(-1200));render();return true
}
async function syncResults(r,acked){
 for(const id of acked)confirmed.delete(id);
 for(const id of r.removed||[]){
  const row=rows.find(x=>x.id===id&&x.bound===lease);
  if(!cleaning&&row&&row.status==='ok'){row.status='removed';await db.put(row);render()}
  confirmed.add(id)
 }
 const sent=(r.finished||[]).filter(id=>rows.some(x=>x.id===id&&x.bound===lease&&x.status==='ok'));
 if(sent.length){
  recordFinished(sent);
  await db.delMany(sent);rows=rows.filter(x=>!sent.includes(x.id));render();viewer.hide()
 }
 for(const id of r.finished||[])confirmed.add(id);
 if(r.round>round){
  round=r.round;
  const retry=rows.find(x=>x.status==='capacity'&&x.bound===lease);
  if(retry&&!cleaning){retry.status='wait';await db.put(retry)}
  note('已检测到手动发送，回复完成后继续添加。')
 }
}
async function run(){
 if(claiming||binding||busy||cleaning||following||!tab||!db)return;
 await follow();
 if(claiming||binding||busy||cleaning||following)return;
 let x=rows.find(pending);
 const text=!link?'未连接':Date.now()-alive<11000?'手机在线':'等待手机';
 const count=rows.filter(x=>live(x)&&x.status==='ok').length;
 busy=true;
 try{
 const acked=[...confirmed];
 const r=await tell('status',{confirmed:acked,view:view(),text:'随拍 · '+text+' · '+count+' 张'});
 routeOK=!!(r?.matched&&!r.changed);
 if(r?.matched&&r.route)targetRoute=r.route;
 if(routeOK&&r.title)$('title').textContent=r.title;
 describe();
 if(!routeOK){
  if(locked&&!r?.matched){await restore();return}
  if(!locked&&r?.changed&&r.eligible){
   const t=await activeChat();
   if(t?.id===tab)setTimeout(()=>{if(!locked&&!routeOK&&!busy&&tab===t.id)bind(t.id,true)},0)
  }
  return
 }
 if(cleaning)return;
 await syncResults(r,acked);
 if(claiming||cleaning||!r.ready||!x||!rows.includes(x)||x.status!=='wait')return;
 x.status='adding';await db.put(x);render();
 if(!locked){
  const t=await activeChat();
  if(claiming||(t&&t.id!==tab)){x.status='wait';await db.put(x);render();return}
 }
 if(claiming){x.status='wait';await db.put(x);render();return}
 const out=await tell('put',{raw:x.raw,name:x.name,photoId:x.id,id:x.attempt||x.id,mode:$('drop').value,locked});
 x.status=['ok','wait','capacity'].includes(out.state)?out.state:'check';
 await db.put(x);render();
 if(x.status==='ok'){
  note('点击照片放大。在 ChatGPT 输入框移除附件或发送消息。');
  if(link)await link.send({type:'shown',id:x.id,s:session}).catch(()=>{})
 }
 if(x.status==='capacity')note('网页提示附件已满，发送后自动继续。');
 if(x.status==='check')note('没有确认新附件，请打开对话核对。若没有图片，点开题图后选「重新添加」。',true);
 }catch(e){
 routeOK=false;
 if(x?.status==='adding'){x.status='check';await db.put(x).catch(()=>{});render()}
 describe();
 try{
  if(locked)await restore();
  else if((await activeChat())?.id===tab&&targetRoute.includes('/c/'))await restore();
  if(!locked&&!routeOK&&(await activeChat())?.id===tab)setTimeout(()=>{if(!locked&&!routeOK&&!busy)bind(tab,true)},0)
 }catch{}
 }finally{busy=false}
}
function helloReply(phone){
 return {type:'here',s:session,phone,repair:1,shown:rows.filter(x=>x.status==='ok').map(x=>x.id),finished:finishedIds,locked}
}
let assemble=SP.assembler();
async function receive(m){
 if(!link)return;
 if(m.type==='hello'){
  alive=Date.now();lastPhone=m.phone;
  const bound=!!(tab&&(routeOK||locked)&&!binding);
  if(!bound){
   await link.send({type:'standby07',phone:m.phone});return
  }
  await link.send(helloReply(m.phone));return}
 if(binding||!tab||(!routeOK&&!locked)||m.s!==session)return;
 if(m.type==='revoke'&&/^[0-9a-f]{24}$/.test(m.id)){
  if(link)await link.send({type:'denied',s:m.s,id:m.id});return
 }
 if(m.type==='probe'&&/^[a-f0-9]{24}$/.test(m.id)&&Number.isInteger(m.n)&&m.n>0&&m.n<=240){
  const response={id:m.id,s:session,seq:m.seq};
  if(seen.has(m.id))return link.send({...response,type:'ack'});
  if(rows.length>=100)return link.send({...response,type:'blocked',reason:'full'});
  const indices=assemble.missing(m.id,m.n);
  if(indices.length)$('flow').textContent='已收 '+(m.n-indices.length)+' / '+m.n+' 块 · 等待补传 '+indices.length+' 块';
  return link.send({...response,type:'missing',indices})
 }
 if(m.type!=='part')return;
 alive=Date.now();
 if(seen.has(m.id)){if(m.i===0)await link.send({type:'ack',id:m.id,s:session});return}
 const obj=assemble(m);
 if(obj){
  const active=session;
  const success=await enqueue(obj);
  if(active!==session||!link)return;
  if(success){
   $('flow').textContent='已收 '+(obj.raw.length*.75/1000000).toFixed(2)+' MB · '+m.n+' 块完整';
   await link.send({type:'ack',id:m.id,s:session});setTimeout(run,0)
  }else await link.send({type:'blocked',id:m.id,s:session,reason:rows.length>=100?'full':'storage'})
 }else if(m.i%4===0&&Number.isInteger(m.n)&&m.n>0&&m.n<=240){
  $('flow').textContent='接收中 · '+(m.n-assemble.missing(m.id,m.n).length)+' / '+m.n+' 块'
 }
}
function updateMode(){
 $('fields').hidden=$('mode').value==='public';
 $('publicInfo').hidden=!$('fields').hidden;
 $('pairing').open=true;$('brief').textContent=link?'请用随拍扫码':'扫码配对';
 $('reset').hidden=!!link;
 for(const id of ['mode','url','user','pass'])$(id).disabled=!!link;
 $('connect').textContent=link?'断开并取消自动连接':$('fields').hidden?'连接公共中转':'连接自有中转'
}
$('mode').onchange=updateMode;
async function start(c){
 session=SP.id();assemble=SP.assembler();
 link=await SP.connect(key,'pc',c,receive,s=>{lastState=s;alive=0});updateMode()
}
$('connect').onclick=async()=>{
 if(link){
  link.close();link=null;alive=0;lastState='已断开';await Quick.clear();$('pass').value='';updateMode();note('已断开，自动连接已关闭。');return
 }

 try{
  const c=Quick.cfg();
  localStorage.mode=$('mode').value;localStorage.srv=$('url').value;localStorage.user=$('user').value;
  await start(c);
  try{await Quick.save(key,c);note($('auto').checked?'已记住，下次点扩展即可。':'已开启本次连接。')}catch{note('连接已开启，但本机无法保存自动连接。',true)}
 }catch(e){note(e.message,true)}
};
$('back').onclick=async()=>{if(tab){let t=await chrome.tabs.update(tab,{active:true}).catch(()=>null);if(t)await chrome.windows.update(t.windowId,{focused:true})}};
$('reset').onclick=()=>{if(link)return note('请先断开中转',true);if(confirm('原配对将失效。确定更换？')){Quick.clear();key=localStorage.pair=SP.code();draw()}};
$('clear').onclick=async()=>{
 if(cleaning||binding||!db)return;
 const ids=rows.filter(x=>x.status!=='adding').map(x=>x.id);
 if(!ids.length)return note('暂无可清理的照片，正在处理的照片会保留。');
 cleaning=true;viewer.hide();
 try{
  await db.delMany(ids);
  rows=rows.filter(x=>!ids.includes(x.id));render();
  note('已清理 '+ids.length+' 张电脑暂存，手机和对话未改动。')
 }catch{note('清理失败，请重试。',true)}
 finally{cleaning=false}
};
chrome.runtime.onMessage.addListener((m,from,reply)=>{
 const id=from.tab?.id;
 if(m.bind&&!from.tab){bind(m.bind).then(quick=>reply({quick}));return true}
 if(!id||from.frameId>0)return;
 const respond=p=>p.then(reply,()=>reply({ok:false,note:'操作失败，请重试'}));
 // A non-owner may claim its own current page, but may not read another draft.
 if(m.action==='lock'&&chatURL(m.path)){
  respond(claim(id,m.path));return true
 }
 if(m.action==='open'||(m.action==='preview'&&id===tab&&m.lease===lease)){
  respond(tool(m));return true
 }
});
(async()=>{
 Quick.init();await draw();db=await SP.open();rows=await db.all();
 const sent=rows.filter(x=>x.status==='sent').map(x=>x.id);
 if(sent.length){recordFinished(sent);await db.delMany(sent);rows=rows.filter(x=>x.status!=='sent')}
 await park();rows.forEach(x=>seen.add(x.id));
 $('mode').value=localStorage.mode||'public';$('url').value=localStorage.srv||'';$('user').value=localStorage.user||'';updateMode();render();
 if(rows.some(x=>x.status==='park'))note('上次的照片不会自动加入。需要补传时点开图片。');

 if(localStorage.method)$('drop').value=localStorage.method;

 $('drop').onchange=()=>{localStorage.method=$('drop').value};
 if(location.hash&&!await bind(Number(location.hash.slice(1))))await reveal();
 mountAll().catch(()=>{});
 function paint(){
  const ok=!!link&&Date.now()-alive<11000,h=link?.health?.(),tag=h?' · 配对标识 '+h.tag:'';
  let state=lastState||'中转未连接',explain='';
  if(ok){
   state=routeOK?'● 手机在线':locked?'● 手机在线 · 暂存中':'● 手机在线 · 待绑定';
   explain=routeOK?'':locked?'回到原对话继续添加，或在新对话的浮窗点击「锁定该对话」。':'设备已连通，请在目标 ChatGPT 对话点随拍图标。'
  }else if(link?.ready()){
   state='等手机连接';
   explain=h?.echoed?'中转自检通过 · 请核对手机配对标识和中转地址':h?.age>5000?'中转没有回包，正在重试':'正在检测中转收发…'
  }else if(h?.failures)explain='中转未返回自检消息，正在重连';
  $('net').textContent=state+tag;$('health').textContent=explain;
  if(ok&&!wasOnline){$('pairing').open=false;$('pairing').classList.remove('big');$('brief').textContent='已连接 · 展开查看'}
  if(!ok&&wasOnline)$('brief').textContent='等待手机 · 展开扫码';
  wasOnline=ok
 }
 let wasOnline=false;
 if(!tab&&!link){try{const c=await Quick.read(key);if(c)await start(c)}catch{note('请重新选择中转并连接',true)}}
 paint();setInterval(()=>{paint();run()},1000)
})().catch(e=>{note('启动失败 '+e.message,true);reveal()})
