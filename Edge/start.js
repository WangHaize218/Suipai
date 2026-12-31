chrome.action.onClicked.addListener(async tab=>{
 const target=/^https:\/\/chatgpt\.com\/(?:$|[?#]|c\/|g\/)/.test(tab.url||'')?tab.id:0;
 const url=chrome.runtime.getURL('desk.html');
 const ctx=chrome.runtime.getContexts?(await chrome.runtime.getContexts({contextTypes:['TAB']})).find(c=>c.documentUrl?.split('#')[0]===url):null;
 const existing=ctx?{id:ctx.tabId,windowId:ctx.windowId}:(await chrome.tabs.query({})).find(t=>t.url?.split('#')[0]===url);
 if(!existing){await chrome.tabs.create({url:url+'#'+target,active:!target});return}
 let show=!target;
 if(target){
  try{
   if(existing.discarded||(await chrome.tabs.get(existing.id)).discarded){
    await chrome.tabs.update(existing.id,{url:url+'#'+target});await chrome.tabs.reload(existing.id);return
   }
   const r=await chrome.runtime.sendMessage({bind:target});
   show=!r?.quick
  }catch{show=true}
 }
 if(show){await chrome.tabs.update(existing.id,{active:true});await chrome.windows.update(existing.windowId,{focused:true})}
});
