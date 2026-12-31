"""After mock_pages.py, load work/scan-test.html in an offline Chromium engine."""
from pathlib import Path
import os
os.chdir(Path(__file__).resolve().parents[1])
s=Path('work/phone.html').read_text()
i=s.index('await camera();console.error(\'default-lens-after-permission')
s=s[:i]+"""
const keyTest=SP.code();
let hb=null;
SP.connect=async(k,side,c,onData,onStatus)=>{
 if(k!==keyTest)throw Error('wrong key');
 onStatus('已连接中转');hb=onData;return {ready:()=>true,send:async()=>true,close(){}}
};
const source=document.createElement('canvas');source.width=420;source.height=550;
const c=source.getContext('2d');
c.fillStyle='white';c.fillRect(0,0,420,550);
c.translate(55,140);c.rotate(.09);c.scale(0.5,0.5);
const bits=await pattern(keyTest);
c.fillStyle='#000';c.fillRect(28,28,560,392);c.fillStyle='white';c.fillRect(56,56,504,336);
c.fillStyle='#000';Array.from(bits,(v,i)=>{if(v==='1')c.fillRect(84+i%16*28,84+Math.floor(i/16)*28,28,28)});
const draw=CanvasRenderingContext2D.prototype.drawImage;
CanvasRenderingContext2D.prototype.drawImage=function(img,...args){return draw.call(this,img===vid?source:img,...args)};
Object.defineProperty(vid,'videoWidth',{value:420});Object.defineProperty(vid,'videoHeight',{value:550});
Object.defineProperty(document,'hidden',{value:false});
await $('scan').onclick();
console.error('Scan screen',scanning,getComputedStyle($('shot').parentNode).display,!$('testCard'),$('appTitle').textContent);
await shoot();console.error('no picture when scanning',items.length);
await readGrid();await delay(180);
console.error('Decoded and waiting',!!hb,!scanning,!$('pairResult').hidden,$('pair').value===keyTest);
await hb({type:'standby07',phone});await pump();
console.error('Unbound',$('pairLine').textContent,!$('pairResult').hidden);
await hb({type:'here',s:'test',phone});await delay(160);
console.error('Camera only after connected',$('sheet').hidden,$('pairResult').hidden,$('status').textContent, current);
},650)
</script></body></html>"""
Path('work/scan-test.html').write_text(s)
