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
global.WebSocket=Broker;
const {SP,pattern,decodeGrid}=vm.runInThisContext(fs.readFileSync(path.join(__dirname,'../Edge/link.js'),'utf8')+';({SP,pattern,decodeGrid})');
async function until(f){for(let i=0;i<400;i++){if(f())return;await sleep(10)}throw Error('Timeout')}
(async()=>{
 const secret=SP.code(),s=SP.id();
 assert.equal(SP.ABC.length,32);assert(SP.check(secret));
 for(let j=0;j<100;j++){
  const sec=SP.code(),grid=Array.from(await pattern(sec),x=>x==='1'?20:230);
  assert.equal(await decodeGrid(grid),sec);grid[50]=250-grid[50];assert.equal(await decodeGrid(grid),'')
 }
 let acked=[],received=[],partial=SP.assembler(),pc,cam;
 const cfg={url:SP.pub};
 pc=await SP.connect(secret,'pc',cfg,async m=>{
   if(m.s!==s)return;
   const row=partial(m);
   if(row){received.push(row);await pc.send({type:'ack',id:m.id})}
 },()=>{});
 cam=await SP.connect(secret,'cam',cfg,m=>{if(m.type==='ack')acked.push(m.id)},()=>{});
 await until(()=>cam.ready()&&pc.ready());
 let total=0;
 for(let i=0;i<36;i++){
   const size=i===0?810000:3300+i*843;
   let x={id:SP.id(),time:Date.now(),raw:Buffer.concat([Buffer.from([255,216,255]),require('node:crypto').randomBytes(size)]).toString('base64')};
   if(i===6){routes.get([...routes.keys()].find(t=>t.endsWith('/pc'))).close();assert(!pc.ready());await until(pc.ready)}
   assert(await SP.push(cam,s,x,()=>false));await until(()=>acked.length===i+1);
   assert.equal(received[i].id,x.id);assert.equal(received[i].raw,x.raw);assert.equal(acked[i],x.id);
   total+=size;
 }
 assert(transport.every(b=>!b.includes(Buffer.from(secret))));
 assert(!transport[0].includes(Buffer.from(received[0].raw.slice(0,500))));
 pc.close();cam.close();
 console.log('PASS: 100 valid + 100 invalid pairing grids, 36 transfers with one reconnect, ordered ACKs, encrypted payloads, bytes:',total)
})().catch(e=>{console.error(e);process.exit(1)})
