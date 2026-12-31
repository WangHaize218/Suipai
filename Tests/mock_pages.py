from pathlib import Path
import os
os.chdir(Path(__file__).resolve().parents[1])
Path('work').mkdir(exist_ok=True)
root=Path('Edge')
Path('work/fixture-attach.js').write_text((root/'attach.js').read_text().replace("mode:'closed'","mode:'open'").replace("location.origin==='https://chatgpt.com'","location.protocol==='file:'").replace('location.origin+location.pathname','(window.mockRoute||"https://chatgpt.com/c/alpha")'))
d=(root/'desk.html').read_text().replace('href="desk.css"','href="../Edge/desk.css"').replace('src="preview.js"','src="../Edge/preview.js"').replace('src="mark.png"','src="../Edge/mark.png"')
d=d.replace('<script src="link.js"></script><script src="desk.js"></script>', '''
<form><textarea id="prompt-textarea">保留这段话</textarea><input id="upload-files" type=file multiple><div id="here"></div></form>
<script>
Object.defineProperty(document,'hidden',{value:false,configurable:true});window.WebSocket=class{constructor(){throw Error('mock page')}};
localStorage.clear();
window.onerror=(msg,src,line)=>console.error("ERR",msg,line);
window.onunhandledrejection=e=>console.error('unhandled',e.reason.stack)
let prompts=0;
window.confirm=()=>{prompts++;return true};window.alert=s=>console.error("alert",s);
const old=document.createElement('div');old.style.cssText='position:fixed;right:14px;top:70px;z-index:2147483640';old.attachShadow({mode:'closed'});document.documentElement.append(old);
let handler,deskHandler,successes=0;
window.chrome={runtime:{onMessage:{addListener(f){if(!handler)handler=f;else deskHandler=f}},sendMessage:m=>new Promise(resolve=>deskHandler(m,{tab:{id:123}},resolve))},tabs:{sendMessage:(id,m)=>new Promise(resolve=>handler(m,null,resolve))}};
document.querySelector("form").addEventListener("submit",e=>{e.preventDefault();console.error("UNEXPECTED SEND")});
function preview(f){console.error("file",f.name,f.type,f.size);let im=new Image();im.src=URL.createObjectURL(f);const tile=document.createElement("div");const b=document.createElement("button");b.type="button";b.setAttribute("aria-label","移除文件");b.onclick=()=>tile.remove();tile.append(im,b);document.querySelector("#here").append(tile);successes++}
document.querySelector("#upload-files").onchange=e=>preview(e.target.files[0]);
document.querySelector('textarea').onpaste=e=>{e.preventDefault();preview(e.clipboardData.files[0])};
document.querySelector("textarea").ondrop=e=>{e.preventDefault();preview(e.dataTransfer.files[0])};
</script><script src="fixture-attach.js"></script>
<script src="../Edge/link.js"></script><script src="../Edge/desk.js"></script>
<script>
setTimeout(async()=>{
console.error('loaded',!!db,document.getElementById('secret').textContent.length);
for(let i=0;i<80&&!db;i++)await wait(40);if(!db)throw Error($('note').textContent);await db.clear();rows=[];await bind(123);console.error('binding',tab,!!handler);
for(let i=0;i<2;i++){let c=document.createElement('canvas');c.width=560;c.height=320;await enqueue({id:SP.id(),raw:c.toDataURL('image/jpeg').split(',')[1]})}await run();console.error('first',successes);$('drop').value='drop';await run();
console.error("results",successes,rows.map(x=>x.status),$('prompt-textarea').value);
await tell('put',{id:rows[0].id,raw:rows[0].raw,name:'again.jpg'});console.error('dedup',successes);
const p3=await tell('put',{mode:'paste',id:'test3',raw:rows[0].raw,name:'third.jpg'});console.error('paste',p3.state,successes)
await run();
const host=$('suipai-draft-panel'),ui=host.shadowRoot,u=q=>ui.querySelector(q);
console.error('only one panel',!old.isConnected,document.querySelectorAll('#suipai-draft-panel').length);
console.error('no row actions',document.querySelectorAll('.pic .op').length);
console.error('two active',ui.querySelectorAll('.item').length);
u('.item').click();await wait(180);
console.error("raw preview",u('.screen img').naturalWidth,!u('.sp-view').hidden);
u('.screen img').click();console.error("zoom",u('.screen img').classList.contains('large'));
u('.sp-view button').click();
console.error('close viewer only',u('.sp-view').hidden,host.isConnected,$('here').children.length);
u('.item').click();await wait(120);window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
console.error('esc',u('.sp-view').hidden);
u('#dismiss').click();console.error('close panel',host.style.display);
window.__sp08Show();console.error('restore panel',host.style.display,await bind(123));
document.querySelector('.tile').click();await wait(120);console.error('desk viewer',document.querySelector('.screen img').naturalWidth);document.querySelector('.sp-view button').click();
const msgs=[];link={send:async m=>{msgs.push(m);return true},ready:()=>true};
const id=rows[0].id;
await receive({type:'revoke',s:session,id});console.error('ignored old revoke',msgs.pop().type==='denied',$('here').children.length);
$('here').querySelector('button').click();await wait(900);await run();
console.error('manual delete kept copies',rows.length,(await db.all()).length,rows[0].status);
console.error('no gone signal',msgs.every(x=>x.type!=='gone'));
console.error('prompts',prompts);
u('#lock').click();await wait(120);console.error('locked',locked,u('#lock').textContent);
u('#lock').click();await wait(120);console.error('still locked',locked,u('#lock').disabled,u('#lock').textContent);

await park();render();document.querySelector('.tile').click();await wait(130);
console.error('parked actions only in viewer',document.querySelectorAll('.pic button').length===rows.length,document.querySelector('.extra button').textContent);
document.querySelector('.sp-view button').click();
console.error('lease protected',(await tell('put',{lease:'wrong',id:'unknown',raw:rows[0].raw})).state);
},400)
</script>''')
Path('work/fixture.html').write_text(d)
import sys
sys.path.insert(0,str(Path('Source').resolve()))
import build,os
os.chdir('..')
p=build.html.replace('<body>','''<body><script>
Object.defineProperty(document,'hidden',{value:false,configurable:true});window.WebSocket=class{constructor(){throw Error('mock page')}};
localStorage.clear();
window.onerror=(msg,src,line)=>console.error("ERR",msg,line);
window.onunhandledrejection=e=>console.error('unhandled',e.reason.stack)
</script>''').replace('</body>','''<script>
setTimeout(async()=>{
function cameras(n){return Array.from({length:n},(_,i)=>({kind:'videoinput',deviceId:'d'+i,label:''}))}
const labelled=cameras(6);labelled[5].label='camera2 4, facing back';
console.error('lens',fourth(cameras(4)).deviceId,fourth(labelled).deviceId,!fourth(cameras(3)));
const md=navigator.mediaDevices;let calls=0,current='',opened=[];
Object.defineProperty(navigator,'mediaDevices',{configurable:true,value:{
 enumerateDevices:async()=>cameras(calls===0?1:5),getUserMedia:async constraints=>{
  calls++;current=constraints.video.deviceId?.exact||'d1';opened.push(current);
  const t={getSettings:()=>({deviceId:current}),stop(){},readyState:'live'};
  return {getVideoTracks:()=>[t],getTracks:()=>[t]}
 }
}});
Object.defineProperty(vid,'srcObject',{value:null,writable:true});vid.play=async()=>{};
await camera();console.error('default-lens-after-permission',opened.join(','),$('lens').value);
stopCam();await camera();console.error('reopen',current);
stopCam();Object.defineProperty(navigator,'mediaDevices',{value:md});
for(let n=0;n<100&&!window.suiBooted;n++)await delay(40);console.error('phone loaded',!!db,$('status').textContent);
let c=document.createElement('canvas');c.width=2600;c.height=1350;let ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
await db.clear();items=[];await savePicture(c,c.width,c.height);
console.error('phone rendered',items.length,$('tray').children.length,items[0].raw.slice(0,4), (await db.all()).length);
let img=new Image();img.onload=()=>console.error('resized',img.width,img.height);img.src='data:image/jpeg;base64,'+items[0].raw;
await savePicture(c,c.width,c.height,2);console.error('crop',items[1].size);
const blob=await new Promise(ok=>c.toBlob(ok,'image/jpeg'));await $('file').onchange({target:{files:[blob,blob]}});
console.error('import',items.length,items[2].size);
link={send:async()=>true,ready:()=>false};session='abc';await receive({type:'gone',s:session,id:items[0].id});
await receive({type:'here',s:'abc',phone,gone:[items[0].id]});
console.error('preserved',items.length,(await db.all()).length);
$('tray').firstChild.click();console.error('phone view',!$('detail').hidden,!!$('remove'),!$('revoke'));$('done').click();console.error('phone close',$('detail').hidden);
$('tray').firstChild.click();await $('remove').onclick();
console.error('deleted one',items.length,(await db.all()).length,!$('undoBar').hidden,!!link);
await $('undo').onclick();console.error('undo',items.length,(await db.all()).length);
sending=true;inflight=items[0].id;await $('clear').onclick();
console.error('protected',items.length,(await db.all()).length,items[0].id===inflight,!!link)
},650)
</script></body>''')
Path('work/phone.html').write_text(p)
