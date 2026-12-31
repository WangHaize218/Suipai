'use strict';
const SP=(()=>{
 const utf=new TextEncoder(),decoder=new TextDecoder(),ABC='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
 const rand=n=>crypto.getRandomValues(new Uint8Array(n));
 const hex=x=>Array.from(x,c=>c.toString(16).padStart(2,'0')).join('');
 const id=()=>hex(rand(12));
 const code=()=>Array.from(rand(24),x=>ABC[x%32]).join('');
 const clean=s=>s.normalize('NFKC').toUpperCase().replace(/[\s-]/g,'');
 const check=s=>s.length===24&&Array.from(s).every(x=>ABC.includes(x));
 const join=(...xs)=>{let a=new Uint8Array(xs.reduce((s,x)=>s+x.length,0)),i=0;for(const x of xs){a.set(x,i);i+=x.length}return a};
 const pack=n=>[n>>8,n&255],str=s=>{let b=utf.encode(s);return join(pack(b.length),b)};
 function packet(c,...xs){
  let b=join(...xs),n=b.length,h=[c];
  do{let r=n%128;n=Math.floor(n/128);h.push(n?r|128:r)}while(n);
  return join(h,b)
 }
 const digest=async s=>new Uint8Array(await crypto.subtle.digest('SHA-256',utf.encode(s)));
 const bytes64=a=>{let s='';for(let i=0;i<a.length;i+=16384)s+=String.fromCharCode(...a.subarray(i,i+16384));return btoa(s)};
 const un64=s=>Uint8Array.from(atob(s),x=>x.charCodeAt(0));
 const pub='wss://broker.emqx.io:8084/mqtt';
 async function connect(secret,side,cfg,onData,onStatus){
  if(!check(secret))throw Error('请填完整的 24 位配对码');
  if(!/^wss:\/\/[a-z0-9.-]+(:\d+)?\/[a-z0-9_./-]*$/i.test(cfg.url))throw Error('中转地址需要使用 wss://主机:端口/mqtt');
  const base='suipai/v1/'+hex(await digest('topic:'+secret)).slice(0,36)+'/';
  const rx=base+side,tx=base+(side==='pc'?'cam':'pc');
  const key=await crypto.subtle.importKey('raw',await digest('key:'+secret),'AES-GCM',false,['encrypt','decrypt']);
  let ws,alive=false,done=false,tick,retry,last,backoff=1000,chain=Promise.resolve();
  const tag=hex(await digest('pair-check:'+secret+'|'+cfg.url)).slice(0,6).toUpperCase();
  let nonce='',since=0,echoed=false,probeAt=0,peerAt=0,failures=0,probeTimer;
  const health=()=>({tag,echoed,failures,age:alive?Date.now()-since:0});
  async function publish(m,dest){
   if(!alive||done||ws.readyState!==1||ws.bufferedAmount>320000)return false;
   const socket=ws;const iv=rand(12),b=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf.encode(dest)},key,utf.encode(JSON.stringify(m)));
   if(!alive||done||ws!==socket||ws.readyState!==1)return false;
   ws.send(packet(48,str(dest),iv,new Uint8Array(b)));return true
  }
  const send=m=>publish(m,tx);
  function test(){
   if(!alive||done||echoed||Date.now()-probeAt<1900)return;
   probeAt=Date.now();publish({type:'loop07',nonce},rx).catch(()=>{})
  }
  function close(){done=true;clearInterval(probeTimer);alive=false;clearTimeout(retry);clearInterval(tick);if(ws)ws.close()}
  function start(){
   if(done)return;
   onStatus('连接中');last=Date.now();
   ws=new WebSocket(cfg.url,'mqtt');ws.binaryType='arraybuffer';
   ws.onopen=()=>{
    let user=cfg.user||'',pass=cfg.pass||'';
    ws.send(packet(16,str('MQTT'),[4,user?194:2,0,36],str('sp'+id().slice(0,19)),...(user?[str(user),str(pass)]:[])));
   };
   tick=setInterval(()=>{if(Date.now()-last>33000)ws.close();else if(ws.readyState===1)ws.send(new Uint8Array([192,0]))},12000);
   let rest=new Uint8Array(0);
   ws.onmessage=e=>{
    rest=join(rest,new Uint8Array(e.data));last=Date.now();
    while(rest.length>=2){
     let i=1,len=0,k=1,n;
     do{if(i===rest.length)return;n=rest[i++];len+=(n&127)*k;k*=128;if(i>5||len>120000){ws.close();return}}while(n&128);
     if(rest.length<i+len)return;
     const op=rest[0],b=rest.slice(i,i+len);rest=rest.slice(i+len);
     if(op===32){
      if(b[1]){onStatus('认证失败');ws.close();return}
      ws.send(packet(130,[0,1],str(rx),[0]));
     }else if(op===144){
      if(b[2]===128){ws.close();return}
      alive=true;backoff=1000;since=Date.now();peerAt=0;nonce=id();echoed=false;probeAt=0;
      onStatus('中转已连接');test();clearInterval(probeTimer);
      probeTimer=setInterval(()=>{
       if(!alive||done)return;
       test();
       if(!echoed&&!peerAt&&Date.now()-since>14500){failures++;ws.close()}
      },2500);
     }else if(op===48&&alive){
      const offset=b[0]*256+b[1]+2;
      if(decoder.decode(b.slice(2,offset))!==rx)continue;
      const epoch=nonce;chain=chain.then(async()=>{
       const clear=await crypto.subtle.decrypt({name:'AES-GCM',iv:b.slice(offset,offset+12),additionalData:utf.encode(rx)},key,b.slice(offset+12));
       if(done||epoch!==nonce||!alive)return;
       const message=JSON.parse(decoder.decode(clear));
       if(message.type==='loop07'){if(message.nonce===nonce)echoed=true;return}
       peerAt=Date.now();await onData(message);
      }).catch(()=>{});
     }
    }
   };
   ws.onerror=()=>ws.close();
   ws.onclose=()=>{clearInterval(probeTimer);alive=false;clearInterval(tick);if(!done){onStatus('断线重连');retry=setTimeout(start,backoff);backoff=Math.min(15000,backoff*2)}};
  }
  start();return {send,close,health,ready:()=>alive&&!done}
 }
 async function open(){
  let db=await new Promise((ok,no)=>{let q=indexedDB.open('sp_v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('items',{keyPath:'id'});q.onsuccess=()=>ok(q.result);q.onerror=()=>no(q.error)});
  const run=(op,v)=>new Promise((ok,no)=>{const t=db.transaction('items',op==='getAll'?'readonly':'readwrite');let req=t.objectStore('items')[op](v);t.oncomplete=()=>ok(req.result);t.onabort=()=>no(t.error)});
  // One transaction, limited to the IDs visible at the time of the click.
  const delMany=ids=>new Promise((ok,no)=>{
   const t=db.transaction('items','readwrite'),s=t.objectStore('items');
   for(const id of ids)s.delete(id);
   t.oncomplete=()=>ok();t.onabort=()=>no(t.error)
  });
  return {delMany,all:async()=> (await run('getAll')).sort((a,b)=>a.time-b.time),put:x=>run('put',x),del:id=>run('delete',id),clear:()=>run('clear')}
 }
 const chunk=44000;
 const wait=ms=>new Promise(r=>setTimeout(r,ms));
 // Keep the 03/04 payload format so either side can be updated first.
 async function push(link,session,item,stopped,options={}){
  const n=Math.ceil(item.raw.length/chunk);
  if(n<1||n>240)throw Error('图片过大');
  const list=options.only||Array.from({length:n},(_,i)=>i);
  for(let j=0;j<list.length;j++){
   if(stopped())return false;
   const i=list[j];
   const msg={type:'part',s:session,id:item.id,i,n,time:item.time,raw:item.raw.slice(i*chunk,(i+1)*chunk)};
   let begin=Date.now();
   while(!await link.send(msg)){
    if(!link.ready()||stopped()||Date.now()-begin>6000)return false;
    await wait(40)
   }
   if(options.progress)options.progress(j+1,list.length);
   if(j+1<list.length){
    if(options.slow)await wait(40);
    else if((j+1)%4===0)await wait(52)
   }
  }
  return true
 }
 function assembler(){
  let pending=null;
  function add(m){
   if(!Number.isInteger(m.n)||m.n<1||m.n>240||!Number.isInteger(m.i)||m.i<0||m.i>=m.n||typeof m.raw!=='string'||m.raw.length>chunk||!/^[a-f0-9]{24}$/.test(m.id))return;
   if(!pending||pending.id!==m.id||m.n!==pending.n)pending={id:m.id,n:m.n,count:0,parts:[]};
   if(pending.parts[m.i]===undefined){pending.parts[m.i]=m.raw;pending.count++}
   if(pending.count===m.n){
    let raw=pending.parts.join('');pending=null;
    if(raw.startsWith('/9j/')&&/^[a-zA-Z0-9+/]+=*$/.test(raw))return {raw,id:m.id};
   }
  }
  add.missing=(id,n)=>{
   if(!Number.isInteger(n)||n<1||n>240)return [];
   const gaps=[];
   for(let i=0;i<n;i++)if(!pending||pending.id!==id||pending.n!==n||pending.parts[i]===undefined)gaps.push(i);
   return gaps
  };
  return add
 }
 // A probe travels in order behind the chunks. A repeated probe also recovers a lost final ACK.
 function transfer(link,s,item,repair,stopped,report){
  const n=Math.ceil(item.raw.length/chunk);
  let wake,answer=null,finished=false,seq=0;
  function reply(m){
   if(m.id!==item.id||m.s!==s||finished)return;
   if(['ack','shown','gone','blocked'].includes(m.type))finished=true;
   else if(m.type!=='missing'||m.seq!==seq||!Array.isArray(m.indices)||!m.indices.length||m.indices.length>n||
      !m.indices.every(i=>Number.isInteger(i)&&i>=0&&i<n))return;
   answer=m;if(wake)wake()
  }
  function pause(ms){
   if(answer||stopped())return Promise.resolve();
   return new Promise(ok=>{
    const t=setTimeout(done,ms);
    function done(){clearTimeout(t);wake=null;ok()}
    wake=done
   })
  }
  async function run(){
   let only=null,loss=0,checks=0;
   while(!finished&&!stopped()&&link.ready()){
    if(checks===0){
     answer=null;
     const ok=await push(link,s,item,()=>finished||stopped(),{only,slow:loss>0,
      progress:(i,total)=>report(only?'补传':'发送',i,total)});
     if(!ok||finished||stopped())break;
    }
    report('等待电脑确认',0,0);
    if(repair){
     seq++;answer=null;
     await link.send({type:'probe',id:item.id,s,n,seq});
     await pause(checks<2?1800:3800)
    }else{
     // Older receivers ACK duplicate chunk zero after saving. Probe before resending.
     if(checks===1)await push(link,s,item,()=>finished||stopped(),{only:[0]});
     await pause(3000)
    }
    if(finished||stopped())break;
    if(answer&&answer.type==='missing'){
     only=[...new Set(answer.indices)];loss++;checks=0;
     await wait(Math.min(1800,loss*140))
    }else if(++checks>=(repair?4:2)){
     if(repair)break;
     checks=0;loss++;only=null
    }
   }
   return finished?answer:null
  }
  return {run,reply}
 }
 return {id,ABC,code,clean,check,connect,pub,open,push,assembler,transfer,bytes64,un64,digest}
})();
async function pattern(text){
 let bits=Array.from(text,c=>SP.ABC.indexOf(c).toString(2).padStart(5,'0')).join('');
 let sum=await SP.digest('scan:'+text);
 return bits+Array.from(sum.slice(0,5),x=>x.toString(2).padStart(8,'0')).join('')
}
async function decodeGrid(pixels){
 let lo=Math.min(...pixels),hi=Math.max(...pixels);if(hi-lo<72)return '';
 let bits=pixels.map(n=>n<(lo+hi)*.5?'1':'0').join('');
 let s=bits.slice(0,120).match(/.{5}/g).map(x=>SP.ABC[parseInt(x,2)]).join('');
 return (await pattern(s))===bits?s:''
}

// Switch on only after explicit consent. Do not put a broker password in localStorage.
const Quick=(()=>{
 const enc=new TextEncoder();
 async function vault(op,value){
  const db=await new Promise((resolve,reject)=>{
   const q=indexedDB.open('sp_device_v3',1);
   q.onupgradeneeded=()=>q.result.createObjectStore('prefs');
   q.onsuccess=()=>resolve(q.result);q.onerror=()=>reject(q.error)
  });
  try{return await new Promise((resolve,reject)=>{
   const t=db.transaction('prefs',op==='read'?'readonly':'readwrite'),s=t.objectStore('prefs');
   const r=op==='read'?s.get('relay'):op==='clear'?s.delete('relay'):s.put(value,'relay');
   t.oncomplete=()=>resolve(r.result);t.onabort=()=>reject(t.error)
  })}finally{db.close()}
 }
 function cfg(){return $('mode').value==='public'?{url:SP.pub}:{url:$('url').value.trim(),user:$('user').value.trim(),pass:$('pass').value}}
 function tag(key,c){return JSON.stringify([key,$('mode').value,c.url,c.user||''])}
 async function clear(){
  localStorage.removeItem('quick3');$('auto').checked=false;
  try{await vault('clear')}catch{}
 }
 async function save(key,c){
  const enabled=$('auto').checked;
  localStorage.removeItem('quick3');
  if(!enabled){await clear();return}
  const t=tag(key,c);
  if(c.pass){
   const secret=await crypto.subtle.generateKey({name:'AES-GCM',length:256},false,['encrypt','decrypt']);
   const iv=crypto.getRandomValues(new Uint8Array(12));
   const blob=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(t)},secret,enc.encode(c.pass));
   await vault('write',{secret,iv,blob})
  }else try{await vault('clear')}catch{}
  localStorage.quick3=JSON.stringify({t,protected:!!c.pass})
 }
 async function read(key){
  let saved;try{saved=JSON.parse(localStorage.quick3||'null')}catch{return null}
  const c=cfg();
  if(!saved||!SP.check(key)||saved.t!==tag(key,c))return null;
  if(saved.protected){
   const v=await vault('read');if(!v)return null;
   c.pass=new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:v.iv,additionalData:enc.encode(saved.t)},v.secret,v.blob))
  }
  $('auto').checked=true;return c
 }
 function init(){
  $('auto').onchange=()=>{if(!$('auto').checked)clear()};
  for(const id of ['mode','url','user','pass','pair'])if($(id))$(id).addEventListener('input',()=>{if(localStorage.quick3)clear()})
 }
 return {cfg,clear,read,save,init}
})();
