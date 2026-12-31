/* Node 22+. Local, in-memory protocol test. Never contacts a remote broker. */
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const sleep=t=>new Promise(r=>setTimeout(r,t));
const routes=new Map(),transport=[];
class Broker {
 constructor(url,proto){assert.equal(proto,'mqtt');this.readyState=1;this.bufferedAmount=0;setTimeout(()=>this.onopen(),0)}
 deliver(b){this.onmessage({data:Uint8Array.from(b).buffer})}
 send(buf){
  const bytes=Buffer.from(buf);let p=1,n=0,m=1,k;
  do{k=bytes[p++];n+=(k&127)*m;m*=128}while(k&128);
  assert.equal(bytes.length,n+p);
  if(bytes[0]===16){
   assert.equal(bytes.slice(p+2,p+6).toString(),'MQTT');assert.equal(bytes[p+6],4);this.deliver([32,2,0,0]);return
  }
  if(bytes[0]===130){
   this.topic=bytes.slice(p+4,p+4+bytes.readUInt16BE(p+2)).toString();routes.set(this.topic,this);
   this.deliver([144,3,0,1,0]);return
  }
  if(bytes[0]===192)return this.deliver([208,0]);
  assert.equal(bytes[0],48);
  const dst=bytes.slice(p+2,p+2+bytes.readUInt16BE(p)).toString(),r=routes.get(dst);
  transport.push(bytes);if(!r)return;
  r.deliver(bytes.slice(0,5));r.deliver(bytes.slice(5));
 }
 close(){this.readyState=3;routes.delete(this.topic);this.onclose()}
}
const root=path.resolve(__dirname,'..'),read=(base,p)=>fs.readFileSync(path.join(base,p),'utf8');
async function until(f){for(let i=0;i<240;i++){if(f())return;await sleep(10)}throw Error('Timed out: '+String(f))}
async function simulate(base,legacy=false){
 const side=(pc)=>{
  const elements={},noop=()=>{},map=new Map();
  let fixture={
   TextEncoder,TextDecoder,crypto:globalThis.crypto,console,WebSocket:Broker,URL,atob,btoa,
   setTimeout,clearTimeout,setInterval:(...a)=>setInterval(...a).unref(),clearInterval,
   location:{hash:'',pathname:'/desk.html'},history:{replaceState:noop},navigator:{},localStorage:{removeItem(k){delete this[k]}},
   addEventListener:noop,confirm:()=>true,alert:x=>{throw Error(x)},suipaiViewer:()=>({hide:noop}),
   chrome:{runtime:{onMessage:{addListener:noop}},tabs:{sendMessage:async(t,m)=>m.type==='bind'?{title:'demo',route:'https://chatgpt.com/c/demo'}:m.type==='status'?{matched:true,ready:true,route:'https://chatgpt.com/c/demo',round:0,changed:!!fixture.changed}:m.type==='put'?{state:'ok'}:{}}},
   document:{hidden:false,body:{},addEventListener:noop,createElement:()=>({append:noop,style:{},getContext:()=>({fillRect:noop})}),
   getElementById:id=>elements[id]||(elements[id]={id,value:id==='mode'?'public':id==='limit'?'10':'',append:noop,click(){if(this.onclick)return this.onclick()},addEventListener:noop,style:{},getContext:()=>({fillRect:noop})})},
   store:{put:async x=>map.set(x.id,{...x}),all:async()=>[...map.values()],del:async id=>map.delete(id),delMany:async ids=>ids.forEach(id=>map.delete(id))},Image:class{}
  };
  fixture.window=fixture;
  const src=read(base,'Edge/link.js')+'\nSP.open=async()=>store;\n'+(pc?read(base,'Edge/desk.js')+'\nminiature=async()=>"test";':read(base,'Source/phone.js')+'\ncamera=async()=>true;');
  const ctx=vm.createContext(fixture);
  vm.runInContext(src,ctx);
  return s=>vm.runInContext(s,ctx)
 };
 const pc=side(true),mobile=side(false);
 await until(()=>pc('!!db')&&mobile('!!db'));
 await pc('bind(123)');await pc("$('connect').onclick()");
 const secret=pc('key');
 await mobile("$('pair').value='"+secret+"';$('connect').onclick()");
 await until(()=>mobile('state()')&&pc('alive>0'));
 console.log(legacy?'06':'08','bound handshake OK');
 if(!legacy){
  assert.equal(pc('link.health().tag'),mobile('link.health().tag'));
  await until(()=>pc('link.health().echoed')&&mobile('link.health().echoed'))
 }
 await pc('changed=true;run()');assert(!pc('routeOK'));
 pc('alive=0');mobile("seenAt=0;hello()");
 await sleep(170);
 if(legacy){
  assert(pc('alive===0')&&!mobile('state()'));console.log('06: both wait after route loss reproduced')
 }else{
  assert(pc('alive>0')&&mobile('standbyAt>0')&&!mobile('state()'));
  console.log('08: both online, waiting for tab, photos gated');
 }
 await pc('changed=false;bind(456)');mobile('hello()');await until(()=>mobile('state()'));
 assert.equal(pc('session'),mobile('session'));
 await mobile("items.push({id:SP.id(),dest:session,time:Date.now(),state:'wait',raw:'/9j/'+('A'.repeat(330000))});pump()");
 await until(()=>pc('rows.length===1')&&mobile("['shown','sent'].includes(items[0].state)"));
 assert.equal(pc('rows[0].raw'),mobile('items[0].raw'));
 console.log('rebind + transfer OK');
 if(!legacy){
  await pc("claim(tab,targetRoute)");await sleep(50);
  await pc("changed=true;run()");mobile('hello()');await sleep(130);
  assert(pc('locked&&!routeOK')&&mobile('state()&&targetLocked'));
  await mobile("items.push({id:SP.id(),dest:session,time:Date.now(),state:'wait',raw:'/9j/'+('A'.repeat(33000))});pump()");
  await until(()=>pc("rows.length===2&&rows[1].status==='wait'"));
  await pc("changed=false;run()");await until(()=>pc("rows[1].status==='ok'"));
  await pc("$('clear').onclick()");assert(pc('rows.length===0&&link.ready()'));
  await mobile("$('clear').onclick()");assert(mobile('items.length===0&&link.ready()'));
  await mobile("items.push({id:SP.id(),dest:session,time:Date.now(),state:'wait',raw:'/9j/'+('A'.repeat(33000))});pump()");
  await until(()=>pc('rows.length===1')&&mobile("['shown','sent'].includes(items[0].state)"));
  console.log('PASS: locked route queue, return, online clear on both devices, immediate next transfer')
 }
 mobile('disconnect()');pc('link.close()');
}
(async()=>{if(process.argv[2])await simulate(path.resolve(process.argv[2]),true);await simulate(root);process.exit(0)})().catch(e=>{console.error(e);process.exit(1)})
