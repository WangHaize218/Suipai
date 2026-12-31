"""Run after mock_pages.py. Offline file fixtures, no messages sent to a service."""
from pathlib import Path
root=Path(__file__).resolve().parents[1]/'work'
src=(root/'fixture.html').read_text().split("console.error('loaded'")[0]
src=src.replace('src="fixture-attach.js"','src="queue-attach.js"').replace('<script src="../Edge/desk.js">','<script src="queue-desk.js">')
(root/'queue-desk.js').write_text((root.parent/'Edge/desk.js').read_text().replace('setInterval(()=>{paint();run()},1000)','void 0'))
(root/'queue-attach.js').write_text((root/'fixture-attach.js').read_text()
 .replace('location.origin+location.pathname','window.mockRoute')
 .replace("location.protocol==='file:'","['file:','about:'].includes(location.protocol)")
 .replace('e.isTrusted&&','(e.isTrusted||window.mockSend)&&'))
def test(name,body):
 (root/(name+'.html')).write_text(src+"""
 const check=(state,label)=>{if(!state)throw Error(label);console.error('PASS',label)};
 window.mockRoute='https://chatgpt.com/c/alpha';
 for(let i=0;i<80&&!db;i++)await wait(40);if(!db)throw Error($('note').textContent);await db.clear();rows=[];await bind(123);
 const socket={send:async()=>true,ready:()=>true};link=socket;
 const raw=document.createElement('canvas').toDataURL('image/jpeg').split(',')[1];
 const push=()=>enqueue({id:SP.id(),raw});
 const sent=async()=>{
  window.mockSend=true;
  const b=document.createElement('button');b.dataset.testid='send-button';document.body.append(b);b.click();b.remove();
  window.mockSend=false;
  $('here').textContent='';const turn=document.createElement('article');turn.dataset.messageAuthorRole='user';document.body.append(turn);
  await wait(330);
 };
"""+body+"""
 console.error('DONE');
 },400)
</script>""")
test('queue',"""
 for(let i=0;i<13;i++){await push();await run()}
 check(successes===13&&rows.every(x=>x.status==='ok'),'13 in order, no batch stop');
 await sent();await run();
 check(rows.length===0&&(await db.all()).length===0&&finishedIds.length===13,'verified send clears temporary copies');
 await push();await push();const id=rows[0].id;
 const adding=run();await wait(70);const cleared=$('clear').onclick();await push();await cleared;await adding;
 check(rows.length===2&&rows[0].id===id&&rows[0].status==='ok'&&rows[1].status==='wait','clear kept in-progress and later arrival');
 check(link===socket&&prompts===0&&$('here').children.length===1,'clear preserves link and draft without prompts');
""")
test('routing',"""
 chrome.tabs.query=async()=>[{id:123,url:mockRoute}];
 mockRoute='https://chatgpt.com/c/beta';await run();await wait(220);await run();
 check(!locked&&routeOK&&targetRoute===mockRoute,'automatic follow before first lock');
 const ui=$('suipai-draft-panel').shadowRoot,btn=ui.querySelector('#lock');
 btn.click();await wait(260);
 check(locked&&btn.disabled&&btn.textContent==='已锁定','picture target locked');
 btn.click();await wait(120);check(locked,'no unlock');
 await push();await run();
 mockRoute='https://chatgpt.com/c/other';await push();await run();
 check(!routeOK&&successes===1&&rows[1].status==='wait'&&!btn.disabled,'sidebar change keeps claim button');
 mockRoute='https://chatgpt.com/c/beta';await run();
 check(routeOK&&successes===2,'return to original resumes');
 mockRoute='https://chatgpt.com/';await run();btn.click();await wait(250);
 check(locked&&targetRoute===mockRoute&&btn.disabled,'same tab take over');
 await push();await run();const firstLease=lease;await sent();mockRoute='https://chatgpt.com/c/created';await run();
 check(locked&&routeOK&&targetRoute===mockRoute&&firstLease===lease,'first user message retains lock');
""")
test('panels',"""
 const a=$('suipai-draft-panel'),aBtn=a.shadowRoot.querySelector('#lock');
 const frame=document.createElement('iframe');document.body.append(frame);
 const b=frame.contentWindow;
 b.mockRoute='https://chatgpt.com/c/beta';
 b.document.body.innerHTML='<form><textarea id="prompt-textarea"></textarea><input type="file" multiple id="upload-files"><div id="here"></div></form>';
 let received=0;
 b.document.querySelector('input').onchange=e=>{
  const img=new b.Image();img.src=URL.createObjectURL(e.target.files[0]);
  b.document.getElementById('here').append(img);received++
 };
 Object.defineProperty(b.document,'hidden',{value:false,configurable:true});
 let second=null,active=123;
 const toDesk=(m,id)=>new Promise(resolve=>{
  const asyncReply=deskHandler(m,{tab:{id},frameId:0},resolve);
  if(!asyncReply)resolve(null)
 });
 b.chrome={runtime:{onMessage:{addListener(f){second=f}},sendMessage:m=>toDesk(m,456)}};
 for(const file of ['../Edge/preview.js','queue-attach.js']){
  const js=b.document.createElement('script');js.src=new URL(file,location.href).href;
  await new Promise((resolve,reject)=>{js.onload=resolve;js.onerror=reject;b.document.body.append(js)})
 }
 const pages=[{id:123,url:mockRoute},{id:456,url:b.mockRoute}];
 chrome.tabs.query=async q=>q.active?pages.filter(t=>t.id===active):pages;
 chrome.tabs.sendMessage=async(id,m)=>new Promise(resolve=>{
   const pending=(id===123?handler:second)(m,null,resolve);if(!pending)resolve(null)
 });
 await mountAll();
 const other=b.document.getElementById('suipai-draft-panel'),bBtn=other.shadowRoot.querySelector('#lock');
 check(a.isConnected&&other.isConnected&&other.style.display!=='none','panels mounted on both pages');
 active=456;await follow();check(!locked&&tab===456&&a.isConnected,'automatic follow to B');
 active=123;await follow();check(!locked&&tab===123&&other.isConnected,'automatic follow to A');
 aBtn.click();await wait(220);active=456;await follow();
 await push();await run();await run();
 check(locked&&tab===123&&aBtn.disabled&&!bBtn.disabled&&successes===1&&received===0,'A locked, opening B does not redirect');
 const old=lease;
 check(!await toDesk({action:'preview',lease:old,id:rows[0].id},456),'B cannot preview A');
 await push();bBtn.click();await wait(250);
 check(tab===456&&locked&&lease!==old&&rows.every(x=>x.status==='park'),'B takes priority without moving old queue');
 check(a.isConnected&&!aBtn.disabled&&bBtn.disabled&&!a.shadowRoot.querySelector('.item'),'A ready to claim again without stale thumbnails');
 await push();await run();check(received===1&&successes===1,'next picture to B only');
 const stale=await toDesk({action:'lock',path:'https://chatgpt.com/c/stale'},123);
 check(!stale.ok&&tab===456&&locked,'stale request rejected');
 aBtn.click();await wait(200);await push();await run();
 check(locked&&tab===123&&successes===2&&received===1&&other.isConnected&&!bBtn.disabled,'A takes back priority, both panels remain');
 busy=true;
 const early=toDesk({action:'lock',path:b.mockRoute},456),late=toDesk({action:'lock',path:mockRoute},123);
 busy=false;await Promise.all([early,late]);check(tab===123&&locked,'last click wins during active transfer');
""")
test('capacity',"""
 await push();await run();await push();
 const input=$('upload-files'),old=input.onchange;
 input.onchange=()=>{const alert=document.createElement('div');alert.setAttribute('role','alert');alert.innerText='最多上传 10 张图片';document.body.append(alert)};
 await run();
 check(rows[1].status==='capacity'&&successes===1,'explicit attachment limit holds queue');
 input.onchange=old;await sent();await run();
 check(rows.length===1&&rows[0].status==='ok'&&successes===2,'manual send resumes blocked photo');
""")
