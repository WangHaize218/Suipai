'use strict';
const $=id=>document.getElementById(id),vid=$('video');
let prior='',started=0,connecting=false,profile='';
let db,items=[],session='',seenAt=0,net='未连接',link=null,phone=SP.id(),selected=null,stream=null,scanning=false,scanLock=false,sending=false,lastPush=0,shotLock=false,inflight='',storageFail=false;
function info(s){$('info').hidden=!s;$('info').textContent=s}
function state(){return session&&Date.now()-seenAt<12500}
const label=x=>({park:'仅本机',wait:'排队',sent:'电脑已收',shown:'已添加',finished:'已发送'})[x.state]||'待传';
const persist=async x=>{if(x.deleting)return;try{await db.put(x)}catch(e){storageFail=true}};
function detailInfo(){
 if(!selected)return;
 const x=selected;
 $('detailText').textContent=label(x)+' · '+(x.size||'')+' · '+megabytes(x)+' · 点图查看实际像素。';
 $('retry').hidden=x.state!=='park';
 $('remove').textContent=x.state==='wait'?'取消待传并删除':'删除这张照片'
}
function render(){
 detailInfo();
 let tray=$('tray');tray.textContent='';
 for(let x of items){
  let b=document.createElement('button');b.style.backgroundImage='url(data:image/jpeg;base64,'+x.thumb+')';
  let t=document.createElement('span');t.textContent=label(x);b.append(t);
  b.onclick=()=>{selected=x;$('photo').className='';$('photo').src='data:image/jpeg;base64,'+x.raw;detailInfo();$('detail').hidden=false};tray.append(b)
 }
 tray.scrollLeft=tray.scrollWidth;
 $('msg').textContent=(storageFail?'仅内存，别退出 · ':'')+'共 '+items.length+' 张　待传 '+items.filter(x=>x.state==='wait').length+' 张　·　保持应用在前台';
}
// Match the camera label shown in 04 before using its one-based fallback index.
function fourth(devices){
 const list=devices.filter(d=>d.kind==='videoinput'&&d.deviceId);
 return list.find(d=>/(?:镜头|摄像头|camera2?|lens)\s*[:#-]?\s*4(?!\d)/i.test(d.label||''))||list[3]||null
}
let preferFour=true,lens='',caps={},digital=1,zoom=1,camBusy=null,camEpoch=0,focusTimer,noticeTimer,zoomTimer,zoomChanging=false,focusAt=0;
const delay=n=>new Promise(ok=>setTimeout(ok,n));
const track=()=>stream&&stream.getVideoTracks()[0];
function flash(s,ms=2000){clearTimeout(noticeTimer);info(s);noticeTimer=setTimeout(()=>{if(!scanning&&$('info').textContent===s)info('')},ms)}
async function camera(){
 if(track()&&track().readyState==='live')return true;
 if(camBusy)return camBusy;
 const epoch=++camEpoch;
 camBusy=(async()=>{
 try{
  const video={facingMode:{ideal:'environment'},width:{ideal:3840},height:{ideal:2880},aspectRatio:{ideal:4/3}};
  const media=navigator.mediaDevices;
  const cameras=async()=>media.enumerateDevices?media.enumerateDevices().catch(()=>[]):[];
  if(preferFour&&!scanning){const d=fourth(await cameras());if(d)lens=d.deviceId}
  if(scanning){video.width.ideal=1280;video.height.ideal=960}
  if(lens&&!scanning)video.deviceId={exact:lens};
  let s,unavailable=false;
  try{s=await navigator.mediaDevices.getUserMedia({video,audio:false})}
  catch(e){if(!lens||scanning)throw e;unavailable=true;delete video.deviceId;lens='';s=await navigator.mediaDevices.getUserMedia({video,audio:false})}
  if(epoch!==camEpoch){s.getTracks().forEach(t=>t.stop());return false}
  // Some WebViews expose the complete device list only after granting permission.
  const devices=await cameras();
  if(epoch!==camEpoch){s.getTracks().forEach(t=>t.stop());return false}
  const preferred=!scanning&&preferFour&&fourth(devices);
  if(preferred&&!unavailable&&preferred.deviceId!==lens){
   lens=preferred.deviceId;
   if(s.getVideoTracks()[0].getSettings().deviceId!==lens){
    s.getTracks().forEach(t=>t.stop());
    video.deviceId={exact:lens};
    try{s=await media.getUserMedia({video,audio:false})}
    catch{unavailable=true;lens='';delete video.deviceId;s=await media.getUserMedia({video,audio:false})}
   }
  }
  if(epoch!==camEpoch){s.getTracks().forEach(t=>t.stop());return false}
  stream=s;vid.srcObject=s;await vid.play();
  const t=s.getVideoTracks()[0];if(epoch!==camEpoch)return false;
  caps=t.getCapabilities?t.getCapabilities():{};
  if((caps.focusMode||[]).includes('continuous'))await t.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{});

  if(epoch!==camEpoch)return false;
  const sel=$('lens');sel.textContent='';sel.add(new Option('自动 · 后摄',''));
  devices.filter(d=>d.kind==='videoinput'&&d.deviceId).forEach((d,i)=>sel.add(new Option(d.label||'镜头 '+(i+1),d.deviceId)));
  sel.value=lens;sel.hidden=sel.options.length<=2;
  focusAt=Date.now();setZoom(1);info('');if(!scanning&&preferFour&&(!preferred||unavailable))flash('镜头 4 不可用，已尝试自动后摄');return true
 }catch(e){if(epoch===camEpoch){stopCam();info('相机未就绪 · 轻触重试，或用系统相机 / 相册')}return false}
 })();
 try{return await camBusy}finally{if(epoch===camEpoch)camBusy=null}
}
function stopCam(){camEpoch++;camBusy=null;clearTimeout(zoomTimer);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;vid.srcObject=null}
$('lens').onchange=()=>{preferFour=false;lens=$('lens').value;stopCam();camera()};
function rect(){
 const b=$('preview').getBoundingClientRect(),k=Math.min(b.width/vid.videoWidth,b.height/vid.videoHeight),w=k*vid.videoWidth,h=k*vid.videoHeight;
 return {x:b.x+(b.width-w)/2,y:b.y+(b.height-h)/2,w,h}
}
function paintZoom(){
 const r=rect();
 vid.style.transform='scale('+digital+')';
 if(r.w)vid.style.clipPath='inset('+Math.max(0,(vid.clientHeight-r.h/digital)/2)+'px '+Math.max(0,(vid.clientWidth-r.w/digital)/2)+'px)';
 $('factor').textContent=zoom.toFixed(1)+'×'+(digital>1.01?' 裁切':'')
}
async function applyZoom(){
 const t=track();if(!t||zoomChanging)return;
 const want=zoom;zoomChanging=true;
 try{
  if(caps.zoom&&caps.zoom.max>1){
   const z=Math.max(caps.zoom.min,Math.min(caps.zoom.max,want));
   if(Math.abs((t.getSettings().zoom||1)-z)>.01)try{await t.applyConstraints({advanced:[{zoom:z}]});focusAt=Date.now()}catch{}
  }
  if(t===track()){const actual=t.getSettings().zoom||1;digital=Math.max(1,want/actual);paintZoom()}
 }finally{zoomChanging=false;if(want!==zoom||t!==track())applyZoom()}
}
function setZoom(n){
 zoom=Math.max(1,Math.min(4,Math.round(n*10)/10));$('zoom').value=zoom;clearTimeout(zoomTimer);
 if(!caps.zoom||caps.zoom.max<=1){digital=zoom;paintZoom()}else zoomTimer=setTimeout(applyZoom,35)
}
$('zoom').oninput=e=>setZoom(+e.target.value);$('factor').onclick=()=>setZoom(1);
window.addEventListener('resize',paintZoom);vid.onresize=paintZoom;
const pad=$('touch'),points=new Map();
let pinch=0,base=1,moved=false,down;
const distance=()=>{const [a,b]=Array.from(points.values());return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)};
pad.onpointerdown=e=>{
 pad.setPointerCapture(e.pointerId);points.set(e.pointerId,e);
 if(points.size===1){moved=false;down=e}
 if(points.size===2){moved=true;pinch=distance();base=zoom}
};
pad.onpointermove=e=>{
 if(!points.has(e.pointerId))return;points.set(e.pointerId,e);
 if(points.size===2&&pinch&&!scanning)setZoom(base*distance()/pinch);
 if(Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)>10)moved=true
};
pad.onpointercancel=e=>{moved=true;points.delete(e.pointerId)};
pad.onpointerup=async e=>{
 points.delete(e.pointerId);const t=track();if(moved||!t||!vid.videoWidth)return;
 const r=rect(),x=(e.clientX-r.x)/r.w,y=(e.clientY-r.y)/r.h;
 if(x<0||x>1||y<0||y>1)return;
 const ring=$('ring'),p=pad.getBoundingClientRect();ring.hidden=false;ring.style.left=e.clientX-p.left+'px';ring.style.top=e.clientY-p.top+'px';
 clearTimeout(focusTimer);focusTimer=setTimeout(()=>ring.hidden=true,1100);
 const modes=caps.focusMode||[],canPoint=!!(caps.pointsOfInterest||'pointsOfInterest' in t.getSettings());
 const opt={};if(canPoint)opt.pointsOfInterest=[{x:.5+(x-.5)/digital,y:.5+(y-.5)/digital}];
 if(modes.includes('single-shot'))opt.focusMode='single-shot';else if(modes.includes('continuous'))opt.focusMode='continuous';
 if(Object.keys(opt).length){
  try{await t.applyConstraints({advanced:[opt]});focusAt=Date.now();
   if(opt.focusMode==='single-shot'&&modes.includes('continuous'))setTimeout(()=>{if(track()===t&&Date.now()-focusAt>2400)t.applyConstraints({advanced:[{focusMode:'continuous'}]}).catch(()=>{})},2600);
   if(canPoint)return
  }catch{}
 }
 ring.hidden=true;if(!scanning)flash('当前镜头未提供点按对焦，请试「系统相机」')
};
$('info').onclick=()=>camera();
let scanEpoch=0,scanSince=0,scanConnecting=false;
function scanHint(s){$('scanHint').textContent=s}
function stopScan(){
 const was=scanning;scanning=false;scanEpoch++;
 document.body.classList.remove('scanning');$('target').hidden=true;$('sheet').hidden=false;
 $('settings').textContent='设置';$('appTitle').textContent='随拍';info('');
 if(was)stopCam()
}
$('scan').onclick=async()=>{
 if(scanning||connecting||shotLock)return;
 const epoch=++scanEpoch;scanSince=Date.now();
 scanning=true;stopCam();$('sheet').hidden=true;document.body.classList.add('scanning');
 $('settings').textContent='取消';$('appTitle').textContent='扫描配对图';$('target').hidden=false;
 scanHint('相机启动中…');info('');
 const ok=await camera();if(epoch!==scanEpoch)return;
 if(!ok){stopScan();$('err').textContent='相机未打开，请检查相机权限或输入配对码。';return}
 scanHint('对准电脑接收台的黑框图，识别后自动连接')
};
const scanCanvas=document.createElement('canvas');
async function readGrid(){
 if(!scanning||!vid.videoWidth||!vid.videoHeight||scanLock||document.hidden)return;
 scanLock=true;const epoch=scanEpoch;
 try{
  const w=vid.videoWidth,h=vid.videoHeight,k=Math.min(1,600/Math.max(w,h));
  const W=Math.round(w*k),H=Math.round(h*k);
  if(scanCanvas.width!==W||scanCanvas.height!==H){scanCanvas.width=W;scanCanvas.height=H}
  const ctx=scanCanvas.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(vid,0,0,W,H);
  const data=ctx.getImageData(0,0,W,H).data,gray=new Uint8Array(W*H);
  for(let i=0;i<gray.length;i++)gray[i]=(data[i*4]+data[i*4+1]*2+data[i*4+2])>>2;
  const found=await Scan07.read(gray,W,H);
  if(!scanning||epoch!==scanEpoch)return;
  if(!found.key){scanHint(found.hint+(Date.now()-scanSince>7000?' · 点电脑配对图可放大':''));return}
  const k0=found.key;
  stopScan();$('pair').value=k0;$('err').textContent='识别成功，正在连接…';
  if(!$('fields').hidden&&!$('url').value.trim()){$('err').textContent='配对码已填好，请填写自己的中转地址再连接。';return}
  scanConnecting=true;$('connect').click()
 }catch(e){if(scanning)scanHint('读取画面失败，可取消后手动输入配对码')}
 finally{scanLock=false}
}
setInterval(readGrid,255);
async function savePicture(src,w,h,crop=1){
 if(items.length>=100)throw Error('已暂存 100 张，请先清理');
 if(!w||!h)throw Error('无法读取图片');
 const c=document.createElement('canvas'),p=c.getContext('2d'),cw=w/crop,ch=h/crop;
 function jpg(side,q){
  let scale=Math.min(1,side/Math.max(cw,ch));c.width=Math.max(1,Math.round(scale*cw));c.height=Math.max(1,Math.round(scale*ch));
  p.imageSmoothingQuality='high';p.drawImage(src,(w-cw)/2,(h-ch)/2,cw,ch,0,0,c.width,c.height);
  return c.toDataURL('image/jpeg',q).split(',')[1]
 }
 const side=+$('quality').value;let raw=jpg(side,side===4096?.95:side===2880?.92:.90);
 if(raw.length>10000000)raw=jpg(3200,.90);
 if(raw.length>10000000)raw=jpg(2400,.86);
 if(!raw.startsWith('/9j/')||raw.length>10000000)throw Error('图像过大，请降低画质重试');
 const size=c.width+' × '+c.height;
 let item={raw,size,thumb:jpg(150,.82),id:SP.id(),time:Math.max(Date.now(),(items[items.length-1]?.time||0)+1),state:link?'wait':'park',dest:prior};
 await persist(item);items.push(item);render();pump();flash(size+'   ·   已加入 '+items.length+' 张',1000)
}
async function fromBlob(blob,crop=1){
 const url=URL.createObjectURL(blob),img=new Image();
 try{
  await new Promise((yes,no)=>{img.onload=yes;img.onerror=()=>no(Error('请改用 JPG 或 PNG'));img.src=url});
  await savePicture(img,img.naturalWidth,img.naturalHeight,crop)
 }finally{img.src='';URL.revokeObjectURL(url)}
}
async function shoot(){
 if(shotLock||scanning||!$('pairResult').hidden||!$('sheet').hidden||!$('detail').hidden)return;shotLock=true;$('shot').disabled=true;
 try{
  if(!await camera()||scanning)return;
  clearTimeout(zoomTimer);await applyZoom();
  for(let j=0;j<10&&zoomChanging;j++)await delay(40);
  const t=track();await delay(Math.max(65,430-(Date.now()-focusAt)));
  if(!t||t!==track())return;
  if(window.ImageCapture){
   let blob;try{
    const ic=new ImageCapture(t);
    blob=await Promise.race([ic.takePhoto(),delay(3500).then(()=>null)])
   }catch{}
   if(blob&&blob.size&&track()===t){try{await fromBlob(blob,digital);return}catch{}}
  }
  if(t===track()){await savePicture(vid,vid.videoWidth,vid.videoHeight,digital);if(Math.max(vid.videoWidth,vid.videoHeight)/digital<1800)flash('预览分辨率偏低 · 建议使用系统相机')}
 }catch(e){flash(e.message)}finally{shotLock=false;$('shot').disabled=false}
}
$('shot').onclick=shoot;
function choose(id){if(scanning||shotLock)return;
 if(items.length>=100)return flash('已暂存 100 张，请先清理');
 stopCam();$(id).click();setTimeout(()=>{if(!document.hidden&&!track()&&!shotLock&&$('sheet').hidden)camera()},1800)}
$('album').onclick=()=>choose('file');
$('native').onclick=()=>choose('capture');
window.pickerError=()=>{camera().then(()=>flash('系统未能打开，请用手机相机拍好后点相册',4000))};
$('file').onchange=$('capture').onchange=async e=>{
 const files=Array.from(e.target.files);e.target.value='';if(!files.length){camera();return}
 shotLock=true;let failed=0;
 try{
  for(let i=0;i<files.length;i++){
   if(items.length>=100){failed+=files.length-i;break}
   try{await fromBlob(files[i])}catch{failed++}
  }
 }finally{
  shotLock=false;await camera();
  flash('已加入 '+(files.length-failed)+' 张'+(failed?' · '+failed+' 张未加入，请检查容量或格式':''),3000)
 }
};
$('settings').onclick=()=>{if(shotLock)return;stopScan();$('sheet').hidden=false};
$('photo').onclick=()=>$('photo').classList.toggle('big');
$('done').onclick=()=>{$('detail').hidden=true;$('photo').src='';selected=null};
$('retry').onclick=async()=>{
 if(!state()||!link){$('detailText').textContent='请先确认电脑在线。';return}
 if(!selected||selected.state!=='park')return;
 const x=selected;x.state='wait';x.dest=session;x.time=Date.now();
 items=items.filter(i=>i!==x);items.push(x);await persist(x);$('done').click();render();pump()
};
let deleting=false,undoTimer=0,undoPhoto=null;
async function erase(list){
 if(deleting||!list.length)return false;
 deleting=true;
 for(const x of list)x.deleting=true;
 try{
  if(db)await db.delMany(list.map(x=>x.id));
  items=items.filter(x=>!x.deleting);
  if(selected?.deleting)$('done').click();
  render();return true
 }catch{
  for(const x of list){delete x.deleting;await persist(x)}
  $('storageMsg').textContent=$('detailText').textContent='删除失败，请重试。';return false
 }finally{deleting=false;setTimeout(pump,0)}
}
function hideUndo(){
 clearTimeout(undoTimer);undoPhoto=null;$('undoBar').hidden=true
}
$('remove').onclick=async()=>{
 const x=selected;if(!x||!items.includes(x)||deleting)return;
 const transferring=sending&&x.id===inflight;
 if(!await erase([x]))return;
 hideUndo();undoPhoto=x;
 $('undoText').textContent=transferring?'已删手机副本，电脑可能已收到':'已删除手机副本';
 $('undoBar').hidden=false;undoTimer=setTimeout(hideUndo,6000);
 if(x.id===inflight)progress('')
};
$('undo').onclick=async()=>{
 const x=undoPhoto;if(!x||deleting)return;
 if(items.length>=100)return flash('暂存已满');
 hideUndo();delete x.deleting;
 // Undo never resends a photo automatically.
 if(x.state==='wait')x.state='park';
 items.push(x);items.sort((a,b)=>a.time-b.time);await persist(x);render()
};
$('clear').onclick=async()=>{
 if(deleting)return;
 const list=items.filter(x=>!(sending&&x.id===inflight));
 if(!list.length){$('storageMsg').textContent=items.length?'正在传输的照片已保留。':'暂无照片。';return}
 hideUndo();
 if(await erase(list))$('storageMsg').textContent='已清理 '+list.length+' 张手机暂存，连接状态不变。'
};
$('mode').onchange=()=>{$('fields').hidden=$('mode').value==='public';$('help').hidden=!$('fields').hidden};
function disconnect(){
 $('pairResult').hidden=true;
 if(link)link.close();link=null;net='已断开';prior=session='';profile='';seenAt=0;standbyAt=0;lastPush=0;phone=SP.id()
}
async function parkPending(){
 for(const x of items)if(x.state==='wait'){x.state='park';await persist(x)}
 render()
}
$('disconnect').onclick=async()=>{disconnect();await Quick.clear();$('pass').value='';await parkPending();$('err').textContent='已断开并取消自动连接，待传照片留在本机'};
$('offline').onclick=async()=>{disconnect();await parkPending();$('close').click()};
$('close').onclick=()=>{$('sheet').hidden=true;camera()};
async function reconcile(m){

 let changed=false;
 for(const x of items){
  let next=(m.finished||[]).includes(x.id)?'finished':(m.shown||[]).includes(x.id)?'shown':'';
  if(next&&next!==x.state&&x.state!=='finished'){x.state=next;await persist(x);changed=true}
 }
 if(changed)render()
}
let standbyAt=0,targetLocked=false;
async function receive(m){
 if(m.type==='standby07'&&m.phone===phone){
  session='';standbyAt=Date.now();seenAt=0;
  return
 }
 if(m.type==='here'&&m.phone===phone){
  standbyAt=0;repair=m.repair===1;targetLocked=!!m.locked;
  if(session!==m.s){
   for(const x of items){
    if(x.state!=='wait')continue;
    if((x.dest&&x.dest!==m.s)||(!x.dest&&Date.now()-x.time>45000)){x.state='park';await persist(x)}
    else x.dest=m.s
   }
   render()
  }
  if(!link||m.phone!==phone)return;
  session=prior=m.s;seenAt=Date.now();await reconcile(m);pump();return
 }
 if(m.s!==session)return;
 if(activeTransfer)activeTransfer.reply(m);
 if(m.type==='blocked')return;


 if(!['ack','shown'].includes(m.type))return;
 const item=items.find(x=>x.id===m.id);if(!item||item.state==='park')return;
 if(item.state!=='shown'&&item.state!=='finished')item.state=m.type==='ack'?'sent':'shown';
 if(item.id===inflight){
  lastPush=0;
  if(m.type==='ack')progress('电脑已收 · '+megabytes(item)+' · '+((Date.now()-item.time)/1000).toFixed(1)+' 秒')
 }
 await persist(item);render();pump()
}
async function start(k,c){
 disconnect();await parkPending();
 started=Date.now();profile=c.url===SP.pub?'公共':'私有';
 link=await SP.connect(k,'cam',c,receive,s=>{net=s;seenAt=0;standbyAt=0;session='';repair=false;setTimeout(hello,50)});
 if(scanConnecting){
  $('pairResult').hidden=false;$('pairLine').textContent='正在连接中转…';$('pairHelp').textContent='';
  $('sheet').hidden=false
 }else $('close').click()
}
$('cancelPair').onclick=()=>{$('pairResult').hidden=true;$('sheet').hidden=false;$('err').textContent='可修改中转方式或重新扫码。'};
$('connect').onclick=async()=>{
 if(connecting)return;
 const k=SP.clean($('pair').value);
 if(!SP.check(k)){$('err').textContent='核对 24 位配对码，不含数字 0、1 或字母 O、I';return}
 connecting=true;$('err').textContent='';
 try{
  const c=Quick.cfg();
  localStorage.pair=k;localStorage.mode=$('mode').value;localStorage.srv=$('url').value;localStorage.user=$('user').value;
  await start(k,c);
  try{await Quick.save(k,c)}catch{info('已连接，本机未能保存自动连接选项')}
 }catch(e){$('err').textContent=e.message}finally{connecting=false;scanConnecting=false}
};
let repair=false,activeTransfer=null;
const progress=s=>$('progress').textContent=s;
const megabytes=x=>(x.raw.length*.75/1000000).toFixed(2)+' MB';
function hello(){if(link&&link.ready())link.send({type:'hello',phone,v:8}).catch(()=>{})}
setInterval(hello,2400);
async function pump(){
 const x=items.find(x=>x.state==='wait'&&!x.deleting);
 const h=link?.health?.(),waiting=link&&Date.now()-standbyAt<11000;
 const flag=h?'配对标识 '+h.tag:'';
 let display=net,explain=flag;
 if(state()){display=sending?'正在传输':(targetLocked?'电脑在线 · 已锁定':profile+' · 电脑在线');explain=''}
 else if(waiting){display='电脑在线 · 待绑定';explain='请在电脑目标对话点随拍图标'}
 else if(link?.ready()){
  display='等电脑连接';
  explain=flag+(h?.echoed?' · 中转自检通过，请核对电脑标识及中转':h?.age>5000?' · 中转没有回包，正在重试':' · 正在检测中转收发…')
 }else if(h?.failures)explain=flag+' · 中转无回包，正在重连';
 $('status').textContent=display;$('health').textContent=explain;
 if(!$('pairResult').hidden){
  $('pairLine').textContent=display;$('pairHelp').textContent=explain;
  if(state()){
   $('pairResult').hidden=true;$('close').click();progress('配对成功 · 可以拍题了')
  }
 }
 if(!x||sending)return;
 if((!x.dest&&Date.now()-x.time>45000)||(session&&x.dest&&x.dest!==session)){
  x.state='park';await persist(x);render();progress('未发送 · 核对电脑对话后点图片补传');return
 }
 if(!state()||!link||!link.ready()){
  progress('等待电脑 · 请在目标对话点随拍图标');return
 }
 if(x.id===inflight&&Date.now()<lastPush)return;
 x.dest=session;inflight=x.id;sending=true;const sid=session,client=link;
 const stopped=()=>sid!==session||link!==client||!items.includes(x)||x.deleting||x.state!=='wait';
 const size=megabytes(x);
 try{
  activeTransfer=SP.transfer(client,sid,x,repair,stopped,(stage,i,total)=>{
   if(stopped())return;
   progress(size+' · '+stage+(total?' '+Math.floor(100*i/total)+'%':''))
  });
  const result=await activeTransfer.run();
  if(!stopped()){
   if(result?.type==='blocked'){
    progress(result.reason==='full'?'接收台已满，请清空电脑暂存':'电脑未能保存，请检查存储空间');
    lastPush=Date.now()+12000
   }else{
    lastPush=Date.now()+1200;
    progress('尚未确认，正在重试 · '+size)
   }
  }
 }catch{lastPush=Date.now()+1500;progress('传输中断，准备重试')}
 finally{activeTransfer=null;sending=false;if(x.state!=='wait')setTimeout(pump,0)}
}
setInterval(pump,400);
window.shoot=shoot;
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCam();else{hello();if($('sheet').hidden)camera()}});
(async()=>{
 try{db=await SP.open();items=await db.all()}catch{storageFail=true}
 await parkPending();Quick.init();
 $('quality').value=localStorage.quality||'2048';$('quality').onchange=()=>{localStorage.quality=$('quality').value};
 $('pair').value=localStorage.pair||'';$('mode').value=localStorage.mode||'public';$('user').value=localStorage.user||'';$('url').value=localStorage.srv||'';$('mode').onchange();render();window.suiBooted=true;
 if(!window.crypto||!window.crypto.subtle)$('err').textContent='B2 · 系统内核不支持安全连接，先使用离线拍照。'
 if(window.crypto&&window.crypto.subtle&&localStorage.quick3){
  try{
   const k=$('pair').value,c=await Quick.read(k);if(c)await start(k,c)
  }catch(e){$('err').textContent='自动连接未成功，请重新连接。'+e.message}
 }
})()
