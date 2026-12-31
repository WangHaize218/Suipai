const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const {SP,pattern,Scan07}=vm.runInThisContext(['../Edge/link.js','../Source/scan.js'].map(p=>fs.readFileSync(path.join(__dirname,p),'utf8')).join('\n')+';({SP,pattern,Scan07})');
(async()=>{
 const w=380,h=510;
 let seed=43,success=0;
 const r=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 for(let n=0;n<120;n++){
  const secret=SP.code(),bits=await pattern(secret);
  const f=new Uint8Array(w*h);
  const side=115+145*r(),tilt=(r()-.5)*.6+(n%4===0?Math.PI/2:0);
  const cx=w/2+42*(r()-.5),cy=130+218*r(),skew=(r()-.5)*.44,mirror=n%3===0?-1:1;
  const s=Math.sin(tilt),c=Math.cos(tilt);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const a=((x-cx)*c+(y-cy)*s)/side,b=((y-cy)*c-(x-cx)*s)/side;
   const i=Math.floor(10+mirror*a*20/(1+b*skew)),j=Math.floor(7+b*20/(1+b*skew));
   const black=i>=0&&i<20&&j>=0&&j<14&&(i===0||i===19||j===0||j===13||(i>=2&&i<18&&j>=2&&j<12&&bits[(j-2)*16+i-2]==='1'));
   f[y*w+x]=(black?26:199)+22*r()+13*Math.sin(x/9)+x/27;
  }
  const g=f.slice();
  for(let i=w+1;i<g.length-w-1;i++)g[i]=(f[i]*2+f[i-1]+f[i+1]+f[i-w]+f[i+w])/6;
  const got=await Scan07.read(g,w,h);
  if(got.key)assert.equal(got.key,secret);
  success+=Number(got.key===secret)
 }
 console.log(success,'/120 projected images');assert(success>=116);
 for(let i=0;i<12;i++)assert(!(await Scan07.read(Uint8Array.from({length:w*h},()=>255*r()),w,h)).key);
 console.log('PASS: noise rejected')
})().catch(e=>{console.error(e);process.exit(1)})
