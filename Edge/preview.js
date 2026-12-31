// The same local viewer is used on the receiver and in the chat panel.
// Only request the transmitted image when the user actually opens it.
globalThis.suipaiViewer=globalThis.suipaiViewer||function(root){
 const el=document.createElement('div');
 el.innerHTML=`<style>
 .sp-view[hidden]{display:none!important}
 .sp-view{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:#1d160fe8;color:white;z-index:2147483647;font:14px system-ui,sans-serif;overscroll-behavior:contain}
 .sp-view .screen{position:absolute;inset:55px 10px 18px;overflow:auto;display:flex;overscroll-behavior:contain}
 .sp-view .screen img{display:block;margin:auto;max-width:100%;max-height:100%;width:auto;height:auto;border-radius:3px;cursor:zoom-in}
 .sp-view .screen img.large{max-width:none;max-height:none;cursor:zoom-out}
 .sp-view .caption{position:absolute;top:18px;left:20px;right:70px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#fff}
 .sp-view button{position:absolute;right:14px;top:9px;line-height:36px;font:24px system-ui,sans-serif;cursor:pointer;background:#ffffff24;color:white;width:38px;height:38px;padding:0;border:0;border-radius:50%}
 .sp-view .extra{position:absolute;bottom:12px;left:0;right:0;text-align:center}
 .sp-view .extra:empty{display:none}
 .sp-view .extra button{position:static;width:auto;padding:0 15px;font-size:14px;background:#ffeb98;color:#432a1b;margin:0 4px;border-radius:12px}
 .sp-view .extra button:hover{background:#fff}
 .sp-view button:hover{background:#ffffff50}.sp-view button:focus-visible{outline:2px solid #ffdf69}
 </style><div class="sp-view" role="dialog" aria-modal="true" aria-label="题图预览" hidden><div class="caption"></div><div class="screen"><img alt="题图预览"></div><button type="button" aria-label="关闭预览">×</button><div class="extra"></div></div>`;
 root.append(el);
 const get=q=>el.querySelector(q),layer=get('.sp-view'),photo=get('img'),close=get('button'),screen=get('.screen'),title=get('.caption');
 let serial=0,opener=null;
 function hide(){
  if(layer.hidden)return;
  serial++;layer.hidden=true;get('.extra').textContent='';photo.removeAttribute('src');photo.classList.remove('large');
  window.removeEventListener('keydown',keys,true);
  if(opener?.isConnected)opener.focus({preventScroll:true});opener=null
 }
 function keys(e){
  if(e.key==='Escape'||e.key==='Tab'||e.key==='Enter'||e.key===' '){
   e.stopImmediatePropagation();e.preventDefault();
   if(e.key==='Tab'){
    const buttons=[...layer.querySelectorAll('button')],i=buttons.indexOf(root.activeElement||document.activeElement);
    buttons[(i+(e.shiftKey?-1:1)+buttons.length)%buttons.length].focus()
   }else if(e.key==='Escape')hide();
   else (root.activeElement||document.activeElement)===close?hide():(root.activeElement||document.activeElement)?.closest('.extra button')?.click()
  }
 }
 close.onclick=hide;
 layer.onclick=e=>{if(e.target===layer||e.target===screen)hide()};
 photo.onclick=e=>{
  const r=photo.getBoundingClientRect(),px=(e.clientX-r.left)/r.width,py=(e.clientY-r.top)/r.height;
  if(photo.classList.toggle('large')){
   screen.scrollLeft=px*photo.width-screen.clientWidth/2;screen.scrollTop=py*photo.height-screen.clientHeight/2
  }
 };
 async function show(trigger,name,load,actions=[]){
  const extra=get('.extra');extra.textContent='';screen.style.bottom=actions.length?'64px':'18px';
  for(const a of actions){
   const b=document.createElement('button');b.type='button';b.textContent=a.text;
   b.onclick=()=>{hide();a.run()};extra.append(b)
  }
  const job=++serial;opener=trigger;layer.hidden=false;title.textContent='正在打开…';photo.style.visibility='hidden';
  photo.classList.remove('large');close.focus({preventScroll:true});window.addEventListener('keydown',keys,true);
  try{
   const raw=await load();
   if(job!==serial)return;
   if(typeof raw!=='string'||!raw.startsWith('/9j/'))throw Error();
   photo.src='data:image/jpeg;base64,'+raw;
   if(photo.decode)await photo.decode();
   if(job!==serial)return;
   photo.style.visibility='visible';screen.scrollTop=screen.scrollLeft=0;
   title.textContent=name+'   ·   '+photo.naturalWidth+' × '+photo.naturalHeight+'   ·   点图缩放'
  }catch{if(job===serial)title.textContent='图片暂时无法打开，请确认接收台仍在运行'}
 }
 return {show,hide}
};
