/* Shared panel components. Product-specific actions belong in the command catalogue. */
(function(root){
  'use strict';
  const escapeMap={'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
  const escape=value=>String(value).replace(/[&<>"']/g,c=>escapeMap[c]);
  const htmlCache=new WeakMap(),labelNodes=new WeakMap();
  function html(node,value){if(htmlCache.get(node)!==value){node.innerHTML=value;htmlCache.set(node,value);}}
  function text(node,value){value=String(value);if(node.textContent!==value)node.textContent=value;}
  function attribute(node,key,value){value=String(value);if(node.getAttribute(key)!==value)node.setAttribute(key,value);}
  function toggleClass(node,name,force){const on=Boolean(force);if(node.classList.contains(name)!==on)node.classList.toggle(name,on);}
  function disabled(node,value){const on=Boolean(value);if(node.disabled!==on)node.disabled=on;}
  function hidden(node,value){const on=Boolean(value);if(node.hidden!==on)node.hidden=on;}
  function icon(id){if(!/^[a-z][a-z0-9-]*$/.test(id))throw Error('Invalid icon.');return '<svg aria-hidden="true"><use href="#i-'+id+'"/></svg>';}
  function label(button,value){
    let span=labelNodes.get(button);
    if(!span){span=button.querySelector('[data-button-label]');if(span)labelNodes.set(button,span);}
    if(span)text(span,value);
  }
  function actionButton({id,text:caption,variant='secondary',symbol,onClick}){
    if(!['secondary','quiet','primary'].includes(variant))throw Error('Invalid button variant.');
    const b=document.createElement('button');b.id=id;b.setAttribute('id',id);b.type='button';b.className=variant+'-button';
    b.innerHTML=(symbol?icon(symbol):'')+'<span data-button-label="true">'+escape(caption)+'</span>';
    const span=b.querySelector('[data-button-label]');if(span)labelNodes.set(b,span);
    b.onclick=onClick;return b;
  }
  root.FFUI={escape,icon,html,text,attribute,toggleClass,disabled,hidden,label,actionButton};
}(window));
