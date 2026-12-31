const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
function api(p){return vm.runInThisContext('(()=>{'+fs.readFileSync(p,'utf8')+';return SP})()')}
const SP=api(path.join(__dirname,'../Edge/link.js'));
const prev=process.argv[2]&&api(process.argv[2]);
const bytes=Buffer.concat([Buffer.from([255,216,255]),require('node:crypto').randomBytes(4999997)]);
async function check({old=false,legacy=false,drop=[],loseAck=false,loseProbe=false,size=5000000}){
 const receiver=(old||legacy?prev:SP).assembler(),s=SP.id(),item={raw:bytes.subarray(0,size).toString('base64'),id:SP.id(),time:Date.now()};
 const seen=[],sent=[],omit=new Set(drop);
 const n=Math.ceil(item.raw.length/44000);
 let tx,acks=0,probes=0;
 function ack(m){
   if(loseAck&&++acks===1)return;
   if(tx)tx.reply({id:item.id,s,type:'ack'})
 }
 const link={ready:()=>true,send:async m=>{
   assert.equal(m.s,s);
   if(m.type==='part'){
    sent.push(m.i);
    if(!omit.delete(m.i)){
     if(seen.length){if(m.i===0)ack(m)}
     else{
      const obj=receiver(m);
      if(obj){seen.push(obj);ack(m)}
     }
    }
   }else{
    assert(!legacy);assert.equal(m.type,'probe');
    if(++probes===1&&loseProbe)return true;
    if(seen.length)ack(m);
    else setTimeout(()=>tx.reply({...m,type:'missing',indices:receiver.missing(m.id,n)}),10)
   }
   return true
 }};
 const start=performance.now();
 if(old)await prev.push(link,s,item,()=>false);
 else{
  tx=SP.transfer(link,s,item,!legacy,()=>false,()=>{});
  assert.equal((await tx.run()).type,'ack');
 }
 const elapsed=performance.now()-start;
 assert.equal(seen.length,1);assert.equal(seen[0].raw,item.raw);
 if(!legacy)assert.deepEqual(sent.slice(n),drop);
 console.log('PASS',JSON.stringify({old,legacy,size,n,drop,loseAck,loseProbe,blocks:sent.length,ms:Math.round(elapsed)}))
}
(async()=>{
 if(prev)await check({old:true});
 await check({});await check({drop:[0,13,77,151]});
 await check({drop:[1],loseProbe:true,size:110000});
 await check({loseAck:true,size:50000});
 if(prev){await check({legacy:true,size:90000});await check({legacy:true,loseAck:true,size:90000})}
})().catch(e=>{console.error(e);process.exit(1)})
