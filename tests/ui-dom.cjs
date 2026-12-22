/* Focused UI wiring tests on a minimal DOM simulation. NOT browser/layout evidence. */
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),test=require('node:test'),assert=require('node:assert/strict');
test('frame editing avoids appearance writes and button replacement while coalescing preference saves',async()=>{
  const f=hostScene(),h=harness(f,{fresh:true});try{await h.settle();const a={...h.metrics},scopeChild=h.$('scope').children[0],modeChild=h.$('mode').children[0];
    for(let n=13;n<=32;n++){h.$('frame-slider').value=String(n);h.$('frame-slider').dispatch('input');}
    assert.equal(h.metrics.styleWrites,a.styleWrites);assert.equal(h.metrics.htmlWrites,a.htmlWrites);assert.equal(h.$('scope').children[0],scopeChild);assert.equal(h.$('mode').children[0],modeChild);assert.equal(h.$('after-plus').querySelector('.step-value').textContent,'32');assert.equal(f.groups(),0);
    await h.until(()=>h.metrics.storageWrites>a.storageWrites);await new Promise(r=>setTimeout(r,40));assert.equal(h.metrics.storageWrites-a.storageWrites,1);assert.equal(JSON.parse([...h.storage.values()][0]).frames,32);
  }finally{h.dispose();}
});
test('unchanged values do not save again and choosing the current preset repairs an invalid draft',async()=>{
  const h=harness(hostScene(),{fresh:true});try{await h.settle();const before={...h.metrics};h.$('frames').value='';h.$('frames').dispatch('input');assert.equal(h.$('after-plus').disabled,true);h.document.querySelector('[data-step="12"]').click();assert.equal(h.$('after-plus').disabled,false);assert.equal(h.$('frames').getAttribute('aria-invalid'),'false');assert.equal(Number(h.$('frames').value),12);await new Promise(r=>setTimeout(r,300));assert.equal(h.metrics.storageWrites,before.storageWrites);assert.equal(h.metrics.styleWrites,before.styleWrites);
    h.$('open-settings').click();const styles=h.metrics.styleWrites;h.$('pref-fontSize').value='15';h.$('pref-fontSize').dispatch('input');assert.ok(h.metrics.styleWrites>styles);assert.equal(h.document.documentElement.style['--font-size'],'15px');
  }finally{h.dispose();}
});
for(const next of ['close','help'])test('a late read-only preview respects '+next+' instead of reopening/replacing a dialog',async()=>{
  const f=hostScene(),pending=[],h=harness(f,{fresh:true,transport(script,cb){const result=vm.runInContext(script,f.ctx);if(script.includes(encodeURIComponent('"preview":true')))pending.push(()=>cb(result));else setTimeout(()=>cb(result),0);}});
  try{await h.settle();tool(h,'arrange-menu','stagger');h.$('arrange-preview').click();await h.until(()=>pending.length===1);assert.equal(pending.length,1);h.key('Escape');if(next==='help')h.$('open-help').click();pending[0]();await h.settle();assert.equal(f.groups(),0);assert.equal(h.$('apply-preview'),null);if(next==='close')assert.equal(h.$('overlay').hidden,true);else assert.equal(h.$('dialog-title').textContent,'How FrameFlow Works');}finally{h.dispose();}
});
const shortcut={id:'alignTailShortcut',op:'arrange',surface:'toolbar',form:'none',title:['Align tail','Конец к курсору'],args:{action:'alignOut',order:'top',anchor:'cursor',frames:1},context:['scope'],parameters:[],preview:'required'};
test('a catalogue-only toolbar button uses shared styling, preview and native application',async()=>{
  const f=hostScene(),h=harness(f,{fresh:true,extraCommands:[shortcut]});await h.settle();const b=h.$('alignTailShortcut');assert.ok(b);assert.equal(b.className,h.$('gap').className);assert.equal(b.getAttribute('data-command'),'alignTailShortcut');
  b.click();await h.settle();assert.equal(f.groups(),0);assert.equal(h.$('apply-preview').disabled,false);h.$('apply-preview').click();await h.settle();assert.equal(f.groups(),1);assert.deepEqual(f.comp.items.map(l=>l.outPoint),[4,4]);h.dispose();
});
test('new groups appear from metadata, localize and retain keyboard focus',async()=>{
  const f=hostScene(),h=harness(f,{fresh:true,extraGroups:[{id:'tools',element:'tools-menu',title:['Tools','Инструменты']}],extraCommands:[{...shortcut,id:'tailInTools',surface:'menu',group:'tools'}]});await h.settle();assert.equal(h.$('tools-menu').textContent,'Tools');h.$('tools-menu').click();assert.equal(h.$('tools-menu-tailInTools').textContent,'Align tail');h.key('Escape');assert.equal(h.document.activeElement,h.$('tools-menu'));
  h.$('open-settings').click();settingsTab(h,'data');h.$('dialog-body').querySelectorAll('[data-pref]').find(b=>b.dataset.pref==='language'&&b.dataset.value==='ru').click();h.$('close-dialog').click();assert.equal(h.$('tools-menu').textContent,'Инструменты');h.$('tools-menu').click();assert.equal(h.$('tools-menu-tailInTools').textContent,'Конец к курсору');h.dispose();
});
test('Preview keeps frame-independent actions available while invalid drafts disable shifts',async()=>{
  const h=harness(hostScene(),{fresh:true});
  try{
    await h.settle();
    h.$('frames').value='';h.$('frames').dispatch('input');
    assert.equal(h.$('preview-plan').disabled,false);
    preview(h,'gap');await h.settle();
    assert.equal(h.$('after-plus').disabled,true);
    assert.equal(h.$('offset-plan').hidden,false);
    assert.equal(h.$('overlay').hidden,true);
    assert.equal(h.$('preview-plan').getAttribute('aria-pressed'),'true');
    h.$('preview-plan').click();
    assert.equal(h.$('offset-plan').hidden,true);
    assert.equal(h.$('preview-plan').getAttribute('aria-pressed'),'false');
  }finally{h.dispose();}
});
test('Arrange routes four operations through read-only plans and reports each layer delta',async()=>{
  const f=hostScene(),h=harness(f,{fresh:true});await h.settle();
  for(const action of ['alignIn','alignCenter','alignOut','stagger','sequence']){
    tool(h,'arrange-menu',action);assert.ok(h.$('arrange-preview'));assert.equal(f.groups(),0);
    h.$('arrange-preview').click();await h.settle();assert.ok(h.$('apply-preview'));assert.equal(f.groups(),0);assert.match(h.$('dialog-body').textContent,/Whole layer/);
    assert.equal(h.$('dialog-body').scrollTop,0);assert.equal(h.$('apply-preview').parentElement.parentElement,h.$('dialog-footer'));h.$('dialog-body').scrollTop=300;
    if(action==='stagger'){assert.match(h.$('dialog-body').textContent,/\+96 frames/);assert.match(h.$('dialog-body').textContent,/−36 frames/);assert.match(h.$('dialog-body').textContent,/Top → Bottom/);}
    h.$('close-dialog').click();
  }
  h.dispose();
});
test('Sequence accepts zero, rejects invalid drafts, and applies explicit reverse order and anchor',async()=>{
  const f=hostScene(),h=harness(f,{fresh:true});await h.settle();tool(h,'arrange-menu','sequence');
  const field=h.$('arrange-frames');assert.equal(field.value,'0');field.value='-1';field.dispatch('input');assert.equal(h.$('arrange-preview').disabled,true);assert.equal(field.value,'-1');assert.match(h.$('arrange-error').textContent,/whole frame count/);
  field.value='0';field.dispatch('input');h.$('dialog-body').querySelector('[data-arrange-order="bottom"]').click();h.$('dialog-body').querySelector('[data-arrange-anchor="first"]').click();h.$('arrange-preview').click();await h.settle();assert.equal(f.groups(),0);h.$('apply-preview').click();await h.settle();
  assert.equal(f.groups(),1);assert.equal(f.comp.items[1].inPoint,6);assert.equal(f.comp.items[0].inPoint,8);assert.equal(f.comp.duration,12);h.dispose();
});
test('Arrange is disabled offline and Escape restores the group button focus',async()=>{
  const offline=harness(null,{fresh:true});assert.equal(offline.$('arrange-menu').disabled,true);offline.dispose();
  const h=harness(hostScene(),{fresh:true});await h.settle();tool(h,'arrange-menu','sequence');h.key('Escape');assert.equal(h.$('overlay').hidden,true);assert.equal(h.document.activeElement,h.$('arrange-menu'));h.dispose();
});
test('pagehide disposes panel idempotently and removes window/document listeners once',async()=>{
  const h=harness(hostScene(),{fresh:true});
  try{
    await h.settle();
    const writesBefore=h.metrics.storageWrites;
    assert.ok((h.listeners.get('pagehide')||[]).length>=1);
    assert.ok((h.listeners.get('beforeunload')||[]).length>=1);
    for(const fn of [...(h.listeners.get('pagehide')||[])])fn();
    const writesAfterPagehide=h.metrics.storageWrites;
    assert.equal(writesAfterPagehide,writesBefore+1);
    assert.equal((h.listeners.get('keydown')||[]).length,0);
    assert.equal((h.listeners.get('focus')||[]).length,0);
    assert.equal((h.listeners.get('pagehide')||[]).length,0);
    assert.equal((h.listeners.get('beforeunload')||[]).length,0);
    h.dispose();
    assert.equal(h.metrics.storageWrites,writesAfterPagehide);
  }finally{
    h.dispose();
  }
});
function harness(host,options={}){
  const listeners=new Map(),storage=new Map(),copies=[],metrics={styleWrites:0,htmlWrites:0,storageWrites:0};let document;if(!options.fresh)options.savedPreferences={...require('../extension/js/model.js').defaults,...options.savedPreferences,language:'ru'};if(options.savedPreferences)storage.set('frameflow.preferences.v1',JSON.stringify(options.savedPreferences));
  const decode=s=>s.replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&amp;/g,'&');
  class Element{
    constructor(tag='div',attrs={}){this.tagName=tag.toUpperCase();this.attrs=attrs;this.children=[];this.parentElement=null;this.listeners={};this.style={setProperty(k,v){metrics.styleWrites++;this[k]=v;}};this._text='';this.value=attrs.value||'';this.checked='checked'in attrs;this.disabled='disabled'in attrs;this.scrollLeft=0;this.scrollTop=0;this.clientWidth=1180;this.clientHeight=450;this.offsetWidth=250;this.offsetHeight=150;this.dataset={};for(const k of Object.keys(attrs))if(k.startsWith('data-'))this.dataset[k.slice(5).replace(/-([a-z])/g,(_,x)=>x.toUpperCase())]=attrs[k];}
    get hidden(){return 'hidden'in this.attrs;}set hidden(v){if(v)this.attrs.hidden='';else delete this.attrs.hidden;}
    get className(){return this.attrs.class||'';}set className(v){this.attrs.class=v;}
    get classList(){const node=this;return {contains:k=>node.className.split(/\s+/).includes(k),toggle(k,on){const parts=new Set(node.className.split(/\s+/).filter(Boolean));if(on===undefined)on=!parts.has(k);if(on)parts.add(k);else parts.delete(k);node.className=[...parts].join(' ');},add(k){this.toggle(k,true);},remove(k){this.toggle(k,false);}};}
    append(...children){for(const child of children){if(child.parentElement)child.parentElement.children=child.parentElement.children.filter(c=>c!==child);child.parentElement=this;this.children.push(child);}}
    get innerHTML(){return this._html||'';}set innerHTML(html){metrics.htmlWrites++;this._html=html;this.children=[];this._text='';parse(html,this);}
    get textContent(){return this._text+this.children.map(c=>c.textContent).join('');}set textContent(v){this.children=[];this._text=String(v);}
    get nextElementSibling(){const a=this.parentElement.children;return a[a.indexOf(this)+1]||null;}
    setAttribute(k,v){this.attrs[k]=String(v);}getAttribute(k){return this.attrs[k]??null;}
    matches(sel){
      sel=sel.trim();if(sel==='input:focus')return this.tagName==='INPUT'&&document.activeElement===this;
      const attr=sel.match(/\[([^=\]]+)(?:="([^"]*)")?\]/);if(attr){if(!(attr[1]in this.attrs)||attr[2]!==undefined&&this.attrs[attr[1]]!==attr[2])return false;sel=sel.replace(attr[0],'');}
      if(sel.includes(':'))return false;
      const id=sel.match(/#([\w-]+)/);if(id&&this.attrs.id!==id[1])return false;
      const cls=sel.match(/\.([\w-]+)/);if(cls&&!this.classList.contains(cls[1]))return false;
      const tag=sel.match(/^[\w-]+/);return !tag||tag[0].toUpperCase()===this.tagName;
    }
    querySelectorAll(sel){const parts=sel.split(','),out=[];function visit(node){for(const c of node.children){if(parts.some(p=>c.matches(p)))out.push(c);visit(c);}}visit(this);return out;}
    querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
    closest(sel){let n=this;while(n){if(n.matches(sel))return n;n=n.parentElement;}return null;}
    contains(node){return node===this||this.children.some(c=>c.contains(node));}
    addEventListener(type,fn){(this.listeners[type]||(this.listeners[type]=[])).push(fn);}
    dispatch(type,extra={}){const e={target:this,preventDefault(){},...extra};if(this['on'+type])this['on'+type](e);for(const fn of this.listeners[type]||[])fn(e);}
    click(){if(!this.disabled)this.dispatch('click');}focus(){document.activeElement=this;}blur(){document.activeElement=document.body;}
    select(){}remove(){if(this.parentElement)this.parentElement.children=this.parentElement.children.filter(c=>c!==this);}
    insertAdjacentHTML(where,html){parse(html,this);}
    getBoundingClientRect(){return {left:0,top:0,bottom:30,right:this.clientWidth,width:this.clientWidth,height:this.clientHeight};}
    setPointerCapture(){}releasePointerCapture(){}
  }
  function parse(html,parent){
    const stack=[parent],voids=new Set(['META','LINK','INPUT','USE','PATH','CIRCLE','RECT','BR','HR']);
    const tokens=html.match(/<!--[\s\S]*?-->|<\/?[\w:-]+(?:[^>"']|"[^"]*"|'[^']*')*>|[^<]+/g)||[];
    for(const token of tokens){if(token.startsWith('<!--')||token.startsWith('<!'))continue;if(token.startsWith('</')){if(stack.length>1)stack.pop();continue;}if(token.startsWith('<')){const tag=token.match(/^<([\w:-]+)/);if(!tag)continue;const attrs={};const rest=token.slice(tag[0].length,-1).replace(/\/$/,'');for(const m of rest.matchAll(/([\w:-]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s]+)))?/g))attrs[m[1]]=decode(m[2]??m[3]??m[4]??'');const node=new Element(tag[1],attrs);stack[stack.length-1].append(node);if(!voids.has(node.tagName)&&!token.endsWith('/>'))stack.push(node);}else stack[stack.length-1]._text+=decode(token);}
  }
  const root=new Element('root');document={root,hidden:false,activeElement:null,createElement:tag=>new Element(tag),getElementById:id=>root.querySelector('#'+id),querySelector:sel=>root.querySelector(sel),querySelectorAll:sel=>root.querySelectorAll(sel),contains:node=>root.contains(node),hasFocus:()=>true,addEventListener(type,fn){(listeners.get(type)||listeners.set(type,[]).get(type)).push(fn);},removeEventListener(type,fn){const a=listeners.get(type);if(a)listeners.set(type,a.filter(x=>x!==fn));},execCommand:()=>{if(options.syncCopy===false)return false;copies.push(document.activeElement.value);return true;}};
  const extension=path.resolve(__dirname,'../extension');
  const html=fs.readFileSync(path.join(extension,options.standalone?'../PREVIEW.html':'index.html'),'utf8');
  const scripts=options.standalone?[...html.matchAll(/<script>([\s\S]*?)<\/script>/gi)].map(m=>m[1]):null;
  parse(options.standalone?html.replace(/<(style|script)>[\s\S]*?<\/\1>/gi,''):html,root);document.documentElement=root.querySelector('html');document.body=root.querySelector('body');document.activeElement=document.body;
  const ctx={document,location:{search:options.search!==undefined?options.search:(host?'':'?demo=1')},innerWidth:1180,innerHeight:650,URLSearchParams,URL,Blob,console,navigator:{clipboard:{writeText:async()=>{}}},localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>{metrics.storageWrites++;storage.set(k,v);}},setTimeout,clearTimeout,requestAnimationFrame:fn=>setTimeout(fn,0),ResizeObserver:class{observe(){}},addEventListener(type,fn){(listeners.get(type)||listeners.set(type,[]).get(type)).push(fn);},removeEventListener(type,fn){const a=listeners.get(type);if(a)listeners.set(type,a.filter(x=>x!==fn));}};
  if(options.clipboard)ctx.navigator.clipboard=options.clipboard;
  if(host)ctx.__adobe_cep__={getSystemPath:()=>'/test/FrameFlow',evalScript(script,cb){if(options.transport)return options.transport(script,cb);const result=vm.runInContext(script,host.ctx);setTimeout(()=>cb(result),0);},getHostEnvironment(){return JSON.stringify({appSkinInfo:{panelBackgroundColor:{color:{red:20,green:20,blue:20}}}});}};
  if(host&&options.cepEvents)Object.assign(ctx.__adobe_cep__,options.cepEvents);
  if(options.cepFs)ctx.cep={fs:options.cepFs};
  if(options.trackDownloads){
    const downloads=[];
    ctx.URL={createObjectURL(blob){const u='blob:mock-'+downloads.length;downloads.push({url:u,blob});return u;},revokeObjectURL(u){const d=downloads.find(x=>x.url===u);if(d)d.revoked=true;}};
    const origCreate=document.createElement;
    document.createElement=tag=>{
      const el=origCreate(tag);
      if(tag==='a'){
        const origClick=el.click.bind(el);
        el.click=()=>{downloads.push({clicked:true,download:el.download,href:el.href});origClick();};
      }
      return el;
    };
    options._downloads=downloads;
  }
  ctx.window=ctx;vm.createContext(ctx);
  if(scripts){for(const code of scripts)vm.runInContext(code,ctx,{filename:'PREVIEW.html'});}
  else for(const file of ['i18n.js','model.js','bridge.js','demo.js','commands.js','ui.js','panel.js']){vm.runInContext(fs.readFileSync(path.join(extension,'js',file),'utf8'),ctx,{filename:file});if(file==='commands.js'&&(options.extraCommands||options.extraGroups)){ctx.__extraCommands=JSON.stringify(options.extraCommands||[]);ctx.__extraGroups=JSON.stringify(options.extraGroups||[]);vm.runInContext('FFCommands=FFCommands.create(FFCommands.groups().concat(JSON.parse(__extraGroups)),FFCommands.all().concat(JSON.parse(__extraCommands)));',ctx);}}
  const $=id=>document.getElementById(id),until=async predicate=>{const deadline=Date.now()+3000;while(!predicate()){if(Date.now()>deadline)throw Error('UI did not reach the expected state: '+$('status').textContent);await new Promise(r=>setTimeout(r,5));}},settle=async()=>{await new Promise(r=>setTimeout(r,0));await until(()=>$('app').getAttribute('aria-busy')!=='true');};
  return {$,document,ctx,listeners,storage,copies,metrics,settle,until,dispose(){for(const fn of listeners.get('beforeunload')||[])fn();},focus(){for(const fn of listeners.get('focus')||[])fn();},key(key,extra={}){for(const fn of listeners.get('keydown')||[])fn({key,target:document.body,preventDefault(){},...extra});}};
}
function hostScene(){const f=require('./host-fixture.cjs').fixture();f.comp.items[0].inPoint=0;f.comp.items[0].outPoint=2;f.comp.items[1].inPoint=6;f.comp.items[1].outPoint=8;return f;}
function tool(h,owner,value){
  if(h.$(owner).getAttribute('aria-expanded')!=='true')h.$(owner).click();
  h.$(owner+'-'+value).click();
}
function viaPalette(h,query){
  h.key('k',{code:'KeyK',ctrlKey:true});
  const field=h.$('palette-search');field.value=query;field.dispatch('input');
  field.dispatch('keydown',{key:'Enter'});
}
function scope(h,value){h.$('scope').querySelector('[data-scope="'+value+'"]').click();}
function mode(h,value){h.$('mode').querySelector('[data-mode="'+value+'"]').click();}
function settingsTab(h,tab){h.$('settings-nav').querySelector('[data-settings-tab="'+tab+'"]').click();}
function selectedOption(h,id,attr){return h.$(id).querySelectorAll('[data-'+attr+']').find(b=>b.getAttribute('aria-pressed')==='true').dataset[attr];}
function preview(h,value='after:1'){
  if(h.$('preview-plan').getAttribute('aria-pressed')!=='true')h.$('preview-plan').click();
  const [region,direction]=value.split(':');
  h.$(direction===undefined?region:region+(direction==='1'?'-plus':'-minus')).click();
}
function offsetDetails(h){
  const toggle=h.$('offset-plan-details');
  toggle.open=true;toggle.dispatch('toggle');
  return h.$('offset-plan-details-body');
}
test('compact panel has no duplicate timeline and always exposes all four side actions',async()=>{const h=harness();try{await h.settle();assert.equal(h.$('timeline'),null);assert.equal(h.$('inspector'),null);assert.equal(h.document.querySelectorAll('[data-offset]').length,4);assert.equal(h.$('connection').textContent,'Демо');for(const value of ['offset','layers','keys','selectedKeys']){mode(h,value);assert.ok(h.$('after-plus'));assert.equal(h.$('after-plus').hidden,false);}}finally{h.dispose();}});
test('frame presets, stepper, Shift, slider and wheel avoid manual typing',async()=>{const h=harness();try{await h.settle();h.document.querySelector('[data-step="24"]').click();assert.equal(Number(h.$('frames').value),24);h.$('frame-plus').click();assert.equal(Number(h.$('frames').value),25);h.$('frame-minus').dispatch('click',{shiftKey:true});assert.equal(Number(h.$('frames').value),15);h.$('frame-slider').value='5';h.$('frame-slider').dispatch('input');assert.equal(Number(h.$('frames').value),5);h.$('frames').focus();h.$('frames').dispatch('wheel',{deltaY:-1});assert.equal(Number(h.$('frames').value),6);assert.equal(h.$('after-plus').querySelector('.step-value').textContent,'6');h.$('one-second').click();assert.equal(Number(h.$('frames').value),24);}finally{h.dispose();}});
for(const region of ['before','after'])for(const direction of [-1,1])test('UI '+region+' '+direction+' changes only the correct AE side',async()=>{const f=hostScene(),h=harness(f);try{await h.settle();mode(h,'layers');scope(h,'all');h.$(region+'-'+(direction===1?'plus':'minus')).click();await h.settle();assert.equal(f.comp.items[0].inPoint,region==='before'?direction*.5:0);assert.equal(f.comp.items[1].inPoint,region==='after'?6+direction*.5:6);assert.equal(f.groups(),1);assert.match(h.$('status').textContent,/Готово/);}finally{h.dispose();}});
test('Auto commands work with no selection and gap uses the same automatic scope',async()=>{const f=hostScene();f.comp.items.forEach(l=>l.selected=false);const h=harness(f);try{await h.settle();assert.match(h.$('scope').textContent,/Авто/);assert.equal(h.$('after-plus').disabled,false);h.$('gap').click();await h.settle();assert.equal(f.comp.items[1].inPoint,2);assert.equal(f.groups(),1);}finally{h.dispose();}});
test('commands refresh CTI before calculating the region without demanding manual refresh',async()=>{const f=hostScene(),h=harness(f);try{await h.settle();mode(h,'layers');scope(h,'all');f.comp.time=9;h.$('before-plus').click();await h.settle();assert.equal(f.comp.items[0].inPoint,.5);assert.equal(f.comp.items[1].inPoint,6.5);assert.equal(f.groups(),1);assert.doesNotMatch(h.$('status').textContent,/Обновите/);}finally{h.dispose();}});
test('Auto resolves a changed AE selection at action time, never cached UI IDs',async()=>{const f=hostScene(),h=harness(f);try{await h.settle();mode(h,'layers');f.comp.items[0].selected=false;f.comp.items[1].selected=true;h.$('after-plus').click();await h.settle();assert.equal(f.comp.items[0].inPoint,0);assert.equal(f.comp.items[1].inPoint,6.5);assert.equal(f.groups(),1);}finally{h.dispose();}});
test('Selected remains actionable, never widens scope, and consumes the first click after a selection',async()=>{
  const f=hostScene();f.comp.items.forEach(l=>l.selected=false);const h=harness(f);
  try{
    await h.settle();scope(h,'selected');
    assert.equal(h.$('after-plus').disabled,false);assert.equal(h.$('gap').disabled,false);
    assert.match(h.$('scope').querySelector('[data-scope="selected"]').title,/Нет выделенных/);
    h.$('after-plus').click();await h.settle();assert.equal(f.groups(),0);
    f.comp.items[1].selected=true;h.$('after-plus').click();await h.settle();
    assert.equal(f.groups(),1);assert.equal(f.comp.items[1].inPoint,6.5);
    assert.equal(f.comp.items[0].inPoint,0);assert.equal(h.$('selection-count').textContent,'1/2');
  }finally{h.dispose();}
});
test('invalid frame drafts survive; gap remains independent of step input',async()=>{const f=hostScene(),h=harness(f);try{await h.settle();h.$('frames').focus();h.$('frames').value='';h.$('frames').dispatch('input');assert.equal(h.$('frames').value,'');assert.equal(h.$('after-plus').disabled,true);assert.equal(h.$('gap').disabled,false);h.$('gap').click();await h.settle();assert.equal(f.comp.items[1].inPoint,2);}finally{h.dispose();}});
test('Preview can choose any side and never creates an Undo group',async()=>{const f=hostScene(),h=harness(f);try{await h.settle();mode(h,'layers');scope(h,'all');h.$('before-plus').click();await h.settle();const groups=f.groups(),before=f.comp.items[0].inPoint;preview(h,'before:1');await h.settle();assert.equal(f.groups(),groups);assert.equal(f.comp.items[0].inPoint,before);assert.equal(h.$('overlay').hidden,true);assert.equal(h.$('offset-plan').hidden,false);assert.match(h.$('offset-plan').textContent,/До курсора/);assert.ok(h.$('apply-preview'));assert.equal(h.copies.length,0);}finally{h.dispose();}});
test('removed timeline shortcuts cannot trigger whole-composition moves',async()=>{const f=hostScene(),h=harness(f);try{await h.settle();h.key('ArrowRight');h.key('ArrowLeft',{shiftKey:true});h.key('s');h.key('[');await h.settle();assert.equal(f.groups(),0);}finally{h.dispose();}});
test('Report opens and copies synchronously even if the browser clipboard would reject',async()=>{let asyncCopies=0;const h=harness(null,{clipboard:{writeText:async()=>{asyncCopies++;throw Error('NotAllowedError');}}});try{await h.settle();h.$('open-report').click();assert.equal(h.copies.length,1);assert.equal(h.copies[0],h.$('report-text').value);assert.match(h.$('report-copy-state').textContent,/Скопировано/);assert.equal(asyncCopies,0);}finally{h.dispose();}});
test('Report falls back to the browser clipboard, and reports a blocked copy honestly',async()=>{for(const fail of [false,true]){let copied='';const h=harness(null,{syncCopy:false,clipboard:{writeText:async value=>{if(fail)throw Error('Denied');copied=value;}}});try{await h.settle();h.$('open-report').click();await h.settle();if(fail){assert.match(h.$('report-copy-state').textContent,/заблокировано/);assert.equal(h.document.activeElement,h.$('report-text'));}else{assert.equal(copied,h.$('report-text').value);assert.match(h.$('report-copy-state').textContent,/Скопировано/);}}finally{h.dispose();}}});
test('settings save zero, theme and quick steps; appearance reset preserves timing choices',async()=>{const h=harness();try{await h.settle();h.document.querySelector('[data-step="24"]').click();scope(h,'all');mode(h,'keys');h.$('open-settings').focus();h.$('open-settings').click();h.$('pref-spacing').value='0';h.$('pref-spacing').dispatch('input');h.$('dialog-body').querySelectorAll('[data-pref]').find(b=>b.dataset.pref==='theme'&&b.dataset.value==='light').click();assert.equal(h.document.body.classList.contains('light'),true);settingsTab(h,'steps');h.$('quick-step-values').value='3, 7, 15';h.$('quick-step-values').dispatch('input');await h.until(()=>{const raw=[...h.storage.values()][0];return raw&&JSON.parse(raw).quickSteps.length===3;});const saved=JSON.parse([...h.storage.values()][0]);assert.equal(saved.version,4);assert.equal(saved.spacing,0);assert.deepEqual(saved.quickSteps,[3,7,15]);settingsTab(h,'appearance');h.$('reset-appearance').click();h.$('close-dialog').click();assert.equal(h.document.activeElement,h.$('open-settings'));assert.equal(Number(h.$('frames').value),24);assert.equal(selectedOption(h,'scope','scope'),'all');assert.equal(selectedOption(h,'mode','mode'),'keys');assert.equal(h.document.querySelectorAll('[data-step]').length,3);}finally{h.dispose();}});
test('settings restore their last tab and round-trip grayscale appearance without changing timing',async()=>{
  const M=require('../extension/js/model.js'),h=harness(hostScene(),{fresh:true,savedPreferences:{...M.defaults,accent:'#a7c7ff',frames:5,mediaPolicy:'stop'}});
  try{
    await h.settle();
    h.$('open-settings').click();
    const number=h.$('value-spacing'),slider=h.$('pref-spacing');
    number.value='-1';number.dispatch('input');
    assert.equal(number.getAttribute('aria-invalid'),'true');
    assert.equal(slider.value,'3');
    number.value='0';number.dispatch('input');
    assert.equal(number.getAttribute('aria-invalid'),'false');
    assert.equal(slider.value,'0');
    assert.equal(h.document.documentElement.style['--gap'],'0px');
    assert.match(h.document.documentElement.style['--accent'],/^#([a-f0-9]{2})\1\1$/i);
    settingsTab(h,'data');
    h.$('copy-appearance').click();
    const data=JSON.parse(h.copies[0]);
    assert.equal(data.type,'FrameFlow appearance');
    assert.equal(data.version,1);
    assert.equal(data.values.spacing,0);
    assert.equal(data.values.frames,undefined);
    h.$('close-dialog').click();h.$('open-settings').click();
    assert.equal(h.$('settings-data').hidden,false);
    assert.equal(h.$('settings-appearance').hidden,true);
    const input=h.$('import-file');
    const imported=JSON.stringify({...data,values:{...data.values,radius:0}});
    input.files=[{size:imported.length,text:async()=>imported}];
    input.dispatch('change');
    await h.until(()=>{const raw=[...h.storage.values()][0];return raw&&JSON.parse(raw).radius===0;});
    const saved=JSON.parse([...h.storage.values()][0]);
    assert.equal(saved.spacing,0);
    assert.equal(saved.radius,0);
    assert.equal(saved.frames,5);
    assert.equal(saved.mediaPolicy,'stop');
    assert.equal(h.$('settings-data').hidden,false);
  }finally{h.dispose();}
});
test('inline tools close with Escape and Help restores focus',async()=>{
  const h=harness(hostScene());
  try{
    await h.settle();
    h.$('time-menu').click();
    h.$('time-menu-insert').focus();
    assert.equal(h.$('command-tools').hidden,false);
    assert.equal(h.$('overlay').hidden,true);
    h.key('Escape');
    assert.equal(h.$('command-tools').hidden,true);
    assert.equal(h.document.activeElement,h.$('time-menu'));
    h.$('open-help').focus();h.$('open-help').click();
    assert.match(h.$('dialog-body').textContent,/Авто/);
    h.key('Escape');
    assert.equal(h.$('overlay').hidden,true);
    assert.equal(h.document.activeElement,h.$('open-help'));
  }finally{h.dispose();}
});
test('cold startup works with scoped evalFile and a detached global namespace',async()=>{const version=require('../package.json').version,f=require('./host-fixture.cjs').fixture({unloaded:true,detachedGlobal:true}),h=harness(f);try{await h.settle();assert.equal(h.$('connection').textContent,'AE');assert.equal(f.ctx.FrameFlowCEP,undefined);assert.equal(f.ctx.$.global.FrameFlowCEP.version,version);h.$('open-report').click();assert.match(h.copies[0],new RegExp('Загрузчик: ready / ядро: '+version.replace(/\./g,'\\.')));assert.match(h.copies[0],/build 99/);assert.equal(f.writes(),0);}finally{h.dispose();}});
test('cold bootstrap failure automatically recovers on heartbeat and retains the original diagnostic',async()=>{
  const f=hostScene();let broken=true,calls=0;
  const h=harness(f,{transport(script,cb){calls++;cb(broken?'EvalScript error.':vm.runInContext(script,f.ctx));}});
  try{
    await h.settle();assert.equal(calls,1);assert.equal(h.$('after-plus').disabled,false);
    broken=false;
    await h.until(()=>h.$('connection').textContent==='AE');
    assert.equal(calls,3);assert.equal(f.groups(),0);
    h.$('open-report').click();assert.match(h.copies[0],/BOOT_EMPTY/);
  }finally{h.dispose();}
});
test('invalid frame draft survives losing focus and a metadata refresh',async()=>{const f=hostScene(),h=harness(f);try{await h.settle();h.$('frames').focus();h.$('frames').value='';h.$('frames').dispatch('input');h.$('refresh').focus();h.$('refresh').click();await h.settle();assert.equal(h.$('frames').value,'');assert.equal(h.$('after-plus').disabled,true);h.document.querySelector('[data-step="5"]').click();assert.equal(Number(h.$('frames').value),5);assert.equal(h.$('after-plus').disabled,false);}finally{h.dispose();}});

test('explicit opt-out starts Auto and Layers + Keys while preserving the frame step',async()=>{const M=require('../extension/js/model.js'),h=harness(null,{savedPreferences:{...M.defaults,version:2,rememberContext:false,scope:'selected',mode:'keys',frames:5}});try{await h.settle();assert.equal(selectedOption(h,'scope','scope'),'auto');assert.equal(selectedOption(h,'mode','mode'),'offset');assert.equal(Number(h.$('frames').value),5);h.$('open-settings').click();assert.equal(h.$('dialog-body').querySelector('[data-toggle="rememberContext"]').checked,false);}finally{h.dispose();}});
test('remember-context is explicit and preserves a selected-only startup',async()=>{const M=require('../extension/js/model.js'),h=harness(null,{savedPreferences:{...M.defaults,scope:'selected',mode:'selectedKeys',rememberContext:true}});try{await h.settle();assert.equal(selectedOption(h,'scope','scope'),'selected');assert.equal(selectedOption(h,'mode','mode'),'selectedKeys');}finally{h.dispose();}});
test('default media skip is visible in status, report and history and can be changed to stop',async()=>{const f=require('./host-fixture.cjs').fixture(),l=f.comp.items[0];l.source.duration=6;f.comp.items[1].inPoint=7;const original=JSON.stringify(l.keys),h=harness(f);try{await h.settle();h.document.querySelector('[data-step="5"]').click();h.$('after-plus').click();await h.settle();assert.match(h.$('status').textContent,/без запаса: 1/);assert.equal(h.$('status-icon').classList.contains('warning'),true);assert.equal(l.outPoint,6);assert.equal(JSON.stringify(l.keys),original);assert.ok(Math.abs(f.comp.items[1].inPoint-7-5/24)<1e-10);h.$('open-report').click();assert.match(h.copies[0],/MediaPolicy=skip/);assert.match(h.copies[0],/Последние события:[\s\S]*offset Готово · изменений: 1 · ключей сдвинуто: 3 · без запаса: 1/);h.$('close-dialog').click();h.$('open-settings').click();settingsTab(h,'workflow');h.$('dialog-body').querySelectorAll('[data-pref]').find(b=>b.dataset.pref==='mediaPolicy'&&b.dataset.value==='stop').click();h.$('close-dialog').click();const writes=f.writes();h.$('after-plus').click();await h.settle();assert.match(h.$('status').textContent,/Строгая проверка/);assert.equal(f.writes(),writes);assert.equal(f.groups(),1);}finally{h.dispose();}});

test('Preview leaves AE unchanged until the captured plan is applied',async()=>{const f=hostScene(),h=harness(f);try{await h.settle();mode(h,'layers');assert.equal(h.$('preview-toggle'),null);preview(h);await h.settle();assert.equal(f.groups(),0);assert.equal(f.comp.items[1].inPoint,6);assert.equal(h.$('offset-plan').hidden,false);assert.equal(h.$('apply-preview').disabled,false);h.$('apply-preview').click();await h.settle();assert.equal(f.comp.items[1].inPoint,6.5);assert.equal(f.groups(),1);assert.equal(h.$('offset-plan').hidden,true);}finally{h.dispose();}});
test('gap has an inline preview and applies its checked gap interval',async()=>{const f=hostScene(),h=harness(f);try{await h.settle();preview(h,'gap');await h.settle();assert.equal(f.groups(),0);assert.match(h.$('offset-plan').textContent,/Убрать паузу/);assert.equal(h.$('overlay').hidden,true);h.$('apply-preview').click();await h.settle();assert.equal(f.comp.items[1].inPoint,2);assert.equal(f.groups(),1);}finally{h.dispose();}});
test('changing CTI while the preview is open cannot apply a retargeted operation',async()=>{const f=hostScene(),h=harness(f);try{await h.settle();mode(h,'layers');preview(h);await h.settle();f.comp.time=9;h.$('apply-preview').click();await h.settle();assert.equal(f.groups(),0);assert.match(h.$('status').textContent,/устарел|изменил/);}finally{h.dispose();}});
test('blocked media preview has no enabled Apply and gives reasons without copying diagnostics',async()=>{const f=require('./host-fixture.cjs').fixture(),l=f.comp.items[0];l.source.duration=6;f.comp.items[1].inPoint=7;const M=require('../extension/js/model.js'),h=harness(f,{savedPreferences:{...M.defaults,mediaPolicy:'stop'}});try{await h.settle();preview(h);await h.settle();assert.equal(h.$('apply-preview').disabled,true);const details=offsetDetails(h);assert.match(details.textContent,/Запись заблокирована/);assert.match(details.textContent,/Предел исходного медиа/);assert.equal(f.groups(),0);assert.equal(h.copies.length,0);h.$('plan-report').click();assert.match(h.$('report-text').value,/ПРОВЕРКА/);assert.equal(h.copies.length,1);}finally{h.dispose();}});
test('preview escapes composition layer titles as text',async()=>{const f=hostScene();f.comp.items[1].name='<img src=x onerror=boom> Very long layer name';const h=harness(f);try{await h.settle();mode(h,'layers');preview(h);await h.settle();assert.equal(h.$('offset-plan-details-body').innerHTML,'');const details=offsetDetails(h);assert.match(details.textContent,/<img src=x onerror=boom>/);assert.equal(details.querySelector('img'),null);assert.equal(f.groups(),0);}finally{h.dispose();}});

test('fresh English UI is compact and removes redundant visible controls',async()=>{const h=harness(null,{fresh:true});try{await h.settle();assert.equal(h.document.documentElement.getAttribute('lang'),'en');assert.match(h.$('scope').textContent,/Auto/);assert.equal(selectedOption(h,'mode','mode'),'offset');for(const id of ['scope-hint','cti-label','preview-toggle','mode-note'])assert.equal(h.$(id),null);assert.equal(h.document.querySelectorAll('[data-scope]').length,3);assert.equal(h.document.querySelectorAll('.shift-label').length,0);assert.equal(h.$('before-plus').textContent,'12');h.$('open-settings').click();assert.equal(h.$('dialog-title').textContent,'Settings');assert.match(h.$('dialog-body').textContent,/Language/);}finally{h.dispose();}});
test('language switch immediately updates main UI, settings, help and report and persists v4',async()=>{const f=hostScene();f.comp.name='Маркеры композиции';const h=harness(f,{fresh:true});try{await h.settle();assert.equal(h.$('comp-name').textContent,'Маркеры композиции');h.$('open-settings').click();settingsTab(h,'data');h.$('dialog-body').querySelectorAll('[data-pref]').find(b=>b.dataset.pref==='language'&&b.dataset.value==='ru').click();assert.equal(h.document.documentElement.getAttribute('lang'),'ru');assert.equal(h.$('dialog-title').textContent,'Настройки');h.$('close-dialog').click();assert.match(h.$('scope').textContent,/Авто/);h.$('open-help').click();assert.match(h.$('dialog-body').textContent,/Умный сдвиг/);h.$('close-dialog').click();h.$('open-report').click();assert.match(h.$('report-text').value,/Область:/);await h.until(()=>{const raw=[...h.storage.values()][0];return raw&&JSON.parse(raw).language==='ru';});const saved=JSON.parse([...h.storage.values()][0]);assert.equal(saved.language,'ru');assert.equal(saved.version,4);assert.equal(h.$('comp-name').textContent,'Маркеры композиции');}finally{h.dispose();}});
test('English host status, report and blocked reasons contain no own Russian text',async()=>{const f=require('./host-fixture.cjs').fixture();f.comp.items[0].source.duration=6;f.comp.items[1].inPoint=7;const h=harness(f,{fresh:true});try{await h.settle();h.$('after-plus').click();await h.settle();assert.match(h.$('status').textContent,/Done/);h.$('open-report').click();assert.doesNotMatch(h.$('report-text').value,/[А-Яа-яЁё]/);h.$('close-dialog').click();h.$('open-settings').click();settingsTab(h,'workflow');h.$('dialog-body').querySelectorAll('[data-pref]').find(b=>b.dataset.pref==='mediaPolicy'&&b.dataset.value==='stop').click();h.$('close-dialog').click();preview(h);await h.settle();const details=offsetDetails(h);assert.match(details.textContent,/Writing blocked/);assert.doesNotMatch(details.textContent,/[А-Яа-яЁё]/);}finally{h.dispose();}});
test('Insert and Remove Time route through an explicit interval plan without immediate writes',async()=>{for(const action of ['insert','remove']){const f=hostScene(),h=harness(f,{fresh:true});try{await h.settle();tool(h,'time-menu',action);assert.equal(f.groups(),0);assert.match(h.$('dialog-title').textContent,action==='insert'?/Insert/:/Remove/);h.$('interval-preview').click();await h.settle();assert.equal(f.groups(),0);assert.equal(h.$('apply-preview').disabled,false);assert.match(h.$('dialog-body').textContent,/No layers or keys are deleted/);h.$('apply-preview').click();await h.settle();assert.equal(f.groups(),1);assert.equal(f.comp.items[1].inPoint,action==='insert'?6.5:5.5);}finally{h.dispose();}}});


function kbarHarness(options={}){
  const f=hostScene(), requests=[];
  const listeners=new Map(),eventName='com.frameflow.ae.panel.kbar';
  const h=harness(f,{
    fresh:true,...options,
    cepEvents:{
      addEventListener:(name,fn)=>listeners.set(name,fn),
      removeEventListener:(name,fn)=>{if(listeners.get(name)===fn)listeners.delete(name);}
    },
    transport(script,reply){
      const dispatch=script.match(/^\$\.global\.FrameFlowCEP\.dispatch\("([^"]+)"\)$/);
      if(dispatch)requests.push(JSON.parse(decodeURIComponent(dispatch[1])).data);
      const result=vm.runInContext(script,f.ctx);
      setTimeout(()=>reply(result),0);
    }
  });
  return {...h,f,requests,send:argument=>listeners.get(eventName)({data:argument}),listening:()=>listeners.has(eventName)};
}
test('offset, preview and Apply each use one CEP request with current or captured timing',async()=>{
  const h=kbarHarness();
  try{
    await h.settle();mode(h,'layers');
    let from=h.requests.length;
    h.f.comp.time=7;
    h.$('after-plus').click();await h.settle();
    assert.deepEqual(h.requests.slice(from).map(r=>r.op),['offset']);
    assert.equal(h.requests.at(-1).live,true);
    assert.equal(h.f.comp.items[1].inPoint,6);
    assert.equal(h.f.groups(),0);
    assert.equal(h.$('overlay').hidden,true);
    assert.equal(h.$('offset-plan').hidden,true);

    from=h.requests.length;
    h.f.comp.time=4;
    preview(h);await h.settle();
    assert.deepEqual(h.requests.slice(from).map(r=>r.op),['offset']);
    assert.equal(h.requests.at(-1).live,true);
    assert.equal(h.f.groups(),0);

    from=h.requests.length;
    h.$('apply-preview').click();await h.settle();
    assert.deepEqual(h.requests.slice(from).map(r=>r.op),['applyPreview']);
    assert.equal(typeof h.requests.at(-1).token,'string');
    assert.equal(h.f.comp.items[1].inPoint,6.5);
    assert.equal(h.f.groups(),1);
  }finally{h.dispose();}
});
test('KBar maps all eight case-sensitive arguments to the same offset request and nested preview',async()=>{
  const h=kbarHarness();
  try{
    await h.settle();
    assert.equal(h.listening(),true);
    for(const [name,region] of [['Next','after'],['Before','before']]){
      for(const [sign,direction] of [['Plus',1],['Moins',-1]]){
        for(const nested of [false,true]){
          const groups=h.f.groups();
          await h.send('Offset'+name+sign+(nested?'Comp':''));
          const req=h.requests.at(-1);
          assert.equal(req.op,'offset');assert.equal(req.region,region);assert.equal(req.direction,direction);
          assert.equal(req.depth,nested?1:0);assert.equal(req.preview,nested);assert.equal(req.frames,12);
          if(nested){assert.equal(h.f.groups(),groups);assert.equal(h.$('overlay').hidden,true);assert.equal(h.$('offset-plan').hidden,false);h.key('Escape');assert.equal(h.$('offset-plan').hidden,true);}
        }
      }
    }
    const count=h.requests.length;
    for(const arg of ['OffsetNextMinus','OffsetNextPlus;123',{},''])await h.send(arg);
    assert.equal(h.requests.length,count);
  }finally{h.dispose();}
  assert.equal(h.listening(),false);
});
test('KBar waits for a focus read once and ignores additional events during an edit or open dialog',async()=>{
  const h=kbarHarness();
  try{
    await h.settle();h.focus();
    await Promise.all([h.send('OffsetNextPlus'),h.send('OffsetNextPlus')]);
    assert.equal(h.requests.filter(r=>r.op==='offset').length,1);
    const running=h.send('OffsetNextPlus');await h.send('OffsetBeforeMoins');await running;
    assert.equal(h.requests.filter(r=>r.op==='offset').length,2);
    h.$('open-settings').click();await h.send('OffsetNextPlus');
    assert.equal(h.requests.filter(r=>r.op==='offset').length,2);
  }finally{h.dispose();}
});
test('Shift-click and KBar ? prompt validate a one-shot step, preserve preferences and cancel cleanly',async()=>{
  const h=kbarHarness();
  try{
    await h.settle();
    h.$('before-minus').dispatch('click',{shiftKey:true});
    assert.equal(h.document.activeElement,h.$('shift-step'));
    h.key('Escape');assert.equal(h.requests.filter(r=>r.op==='offset').length,0);
    await h.send('OffsetNextMoins?');
    const field=h.$('shift-step');field.value='1/0';field.dispatch('input');
    assert.equal(field.getAttribute('aria-invalid'),'true');assert.equal(h.$('shift-step-go').disabled,true);
    field.value='2+3';field.dispatch('input');h.$('shift-step-go').click();await h.settle();
    const req=h.requests.at(-1);
    assert.equal(req.frames,5);assert.equal(req.preview,true);assert.equal(req.region,'after');assert.equal(req.direction,-1);
    assert.equal(h.f.groups(),0);assert.equal(Number(h.$('frames').value),12);
    h.$('apply-preview').click();await h.settle();assert.equal(h.f.groups(),1);
    assert.equal(Number(h.$('frames').value),12);
  }finally{h.dispose();}
});

test('time tools calculate exact steps and preview the cursor range before writing AE',async()=>{
  const f=hostScene(),h=harness(f,{fresh:true});try{
    await h.settle();
    const field=h.$('frames');field.focus();field.value='(24+6)/2';field.dispatch('input');assert.equal(h.$('after-plus').disabled,true);
    field.dispatch('keydown',{key:'Enter',preventDefault(){}});assert.equal(Number(field.value),15);assert.equal(h.$('after-plus').disabled,false);
    viaPalette(h,'Range from cursor');const end=h.$('zone-end');end.value='120';end.dispatch('input');
    assert.equal(f.comp.workAreaStart,0);h.$('use-zone').click();assert.equal(Number(field.value),24);assert.equal(f.groups(),0);
    viaPalette(h,'Range from cursor');h.$('apply-zone').click();await h.settle();assert.equal(f.comp.workAreaStart,4);assert.equal(f.comp.workAreaDuration,1);
    tool(h,'time-menu','measure-time');await h.settle();h.$('use-seam').click();assert.equal(Number(field.value),96);
  }finally{h.dispose();}
});

test('offset options inspect nested sources and import the actual selected key labels',async()=>{
  const {fixture}=require('./host-fixture.cjs');
  const f=fixture(),child=fixture().comp,layer=f.comp.layer(1);
  Object.setPrototypeOf(child,f.ctx.CompItem.prototype);
  child.id=203;child.name='Child <comp>';child.usedIn=[f.comp];
  layer.source=child;layer.property(1).keyLabel=()=>9;f.comp.layer(2).selected=false;
  const h=harness(f,{fresh:true});
  try{
    await h.settle();
    h.$('open-settings').click();settingsTab(h,'workflow');h.$('open-offset-options').click();
    h.$('use-selected-labels').click();await h.settle();
    assert.match(h.$('filter-hint').textContent,/AE labels · 9/);
    assert.equal(h.document.querySelectorAll('[data-label-id]').length,0);
    h.$('inspect-precomps').click();await h.settle();
    assert.match(h.$('dialog-body').innerHTML,/Child &lt;comp&gt;/);
    h.$('hierarchy-depth').querySelectorAll('input').forEach(input=>input.checked=input.value==='1');h.$('use-hierarchy-depth').click();
    assert.equal(h.document.querySelector('[data-depth-chip="1"]').getAttribute('aria-pressed'),'true');
    assert.equal(f.writes(),0);
  }finally{h.dispose();}
});

test('the reference picker lists only layers with markers and can clear an unavailable reference',async()=>{
  const f=hostScene(),source=f.comp.layer(2),property=source.property;
  let count=1;
  source.property=id=>id==='ADBE Marker'?{numKeys:count,keyTime:()=>5}:property(id);
  const h=harness(f,{fresh:true}),writes=f.writes();
  try{
    await h.settle();
    viaPalette(h,'Marker reference');await h.settle();
    assert.equal(h.$('marker-layer').querySelectorAll('input').find(input=>input.checked).value,String(source.id));
    assert.doesNotMatch(h.$('dialog-body').innerHTML, /Layer 101/);
    h.$('set-marker-reference').click();await h.settle();
    assert.equal(f.state().markerReference.layerId,source.id);
    count=0;
    viaPalette(h,'Marker reference');await h.settle();
    assert.equal(h.$('set-marker-reference').disabled,true);
    h.$('clear-marker-reference').click();await h.settle();
    assert.equal(f.state().markerReference,null);
    assert.equal(f.writes(),writes);
  }finally{h.dispose();}
});

test('four shift modes with no extra edge mode, direct edge and key move on first click',async()=>{
  const {fixture}=require('./host-fixture.cjs');
  const f=fixture(),layer=f.comp.layer(1);
  f.comp.layer(2).selected=false;f.comp.time=2.5;
  const h=harness(f,{fresh:true});
  try{
    await h.settle();
    assert.deepEqual(h.document.querySelectorAll('[data-mode]').map(node=>node.dataset.mode),['offset','layers','keys','selectedKeys']);
    h.$('after-minus').click();await h.settle();
    assert.equal(h.$('apply-preview'),null);
    assert.equal(f.groups(),1);
    assert.equal(layer.outPoint,5.5);
    assert.deepEqual(layer.keys.map(k=>k.time),[1,2,2.5]);
  }finally{h.dispose();}
});

test('quick steps can save the current value without changing other presets or editing the scene',async()=>{
  const f=hostScene(),h=harness(f,{fresh:true});
  try{
    await h.settle();
    const field=h.$('frames');
    field.value='23';field.dispatch('input');
    tool(h,'time-menu','favorite-step');
    assert.ok(h.document.querySelector('[data-step="23"]'));
    assert.ok(h.document.querySelector('[data-step="24"]'));
    h.$('open-settings').click();settingsTab(h,'steps');
    assert.equal(h.$('save-quick-step').disabled,true);
    assert.equal(h.$('quick-step-values').value,'1, 2, 5, 10, 12, 24, 48, 23');
    assert.equal(f.groups(),0);
  }finally{h.dispose();}
});

test('a direct key-order conflict offers a one-time preview without writing or persisting the skip',async()=>{
  const f=hostScene(),first=f.comp.layer(1),second=f.comp.layer(2);
  f.comp.time=53/24;
  first.outPoint=6;
  first.keys[0].time=50/24;first.keys[1].time=54/24;first.keys[2].time=80/24;
  second.inPoint=0;
  second.keys[0].time=1/24;second.keys[1].time=20/24;second.keys[2].time=30/24;
  const before=JSON.stringify(first.keys),h=harness(f,{fresh:true});
  try{
    await h.settle();
    h.$('frames').value='5';h.$('frames').dispatch('input');
    h.$('before-plus').click();await h.settle();
    assert.equal(f.groups(),0);
    assert.equal(h.$('apply-preview').disabled,true);
    h.$('preview-without-conflicts').click();await h.settle();
    assert.equal(f.groups(),0);
    assert.equal(h.$('apply-preview').disabled,false);
    assert.equal(h.$('preview-without-conflicts'),null);
    h.$('apply-preview').click();await h.settle();
    assert.equal(f.groups(),1);
    assert.equal(JSON.stringify(first.keys),before);
    assert.equal(second.inPoint,5*f.comp.frameDuration);

    h.$('before-plus').click();await h.settle();
    f.comp.time=54/24;
    h.$('preview-without-conflicts').click();await h.settle();
    assert.equal(f.groups(),1);
    assert.match(h.$('status').textContent,/changed/i);
    assert.equal(h.$('offset-plan').hidden,true);
  }finally{h.dispose();}
});

test('demo hides Try Demo button, frames tooltip stays localized, and inline summary uses singular/plural',async()=>{
  const h=harness(null,{fresh:true});
  try{
    await h.settle();
    assert.equal(h.$('demo').hidden,true);
    assert.match(h.$('frames').title,/calculation/i);
    h.$('open-settings').click();settingsTab(h,'data');
    h.$('dialog-body').querySelectorAll('[data-pref]').find(b=>b.dataset.pref==='language'&&b.dataset.value==='ru').click();
    h.$('close-dialog').click();
    assert.match(h.$('frames').title,/выражение/i);
  }finally{h.dispose();}
  const f=hostScene(),h2=harness(f,{fresh:true});
  try{
    await h2.settle();
    preview(h2);await h2.settle();
    assert.match(h2.$('offset-plan').textContent,/1 change · 3 keys/);
  }finally{h2.dispose();}
});

test('Settings Data supports pasting scoped appearance JSON without modifying timing preferences',async()=>{
  const M=require('../extension/js/model.js'),h=harness(hostScene(),{fresh:true,savedPreferences:{...M.defaults,frames:7,mediaPolicy:'stop'}});
  try{
    await h.settle();
    h.$('open-settings').click();settingsTab(h,'data');
    h.$('paste-appearance').click();
    assert.equal(h.$('appearance-json').hidden,false);
    assert.equal(h.$('apply-appearance-json').hidden,false);
    h.$('appearance-json').value='{"version":4,"frames":99}';
    h.$('apply-appearance-json').click();
    assert.match(h.$('copy-appearance-status').textContent,/Unsupported appearance/);
    assert.equal(Number(h.$('frames').value),7);
    h.$('appearance-json').value=JSON.stringify({type:'FrameFlow appearance',version:1,values:{theme:'light',spacing:1,radius:2}});
    h.$('apply-appearance-json').click();
    await h.until(()=>{const raw=[...h.storage.values()][0];return raw&&JSON.parse(raw).theme==='light';});
    const saved=JSON.parse([...h.storage.values()][0]);
    assert.equal(saved.theme,'light');assert.equal(saved.spacing,1);assert.equal(saved.radius,2);
    assert.equal(saved.frames,7);assert.equal(saved.mediaPolicy,'stop');
    assert.match(h.$('copy-appearance-status').textContent,/Appearance applied/);
  }finally{h.dispose();}
});

test('Time Inspect precomps opens expanded read-only conflict analysis without writing to AE',async()=>{
  const {fixture}=require('./host-fixture.cjs');
  const f=fixture(),child=fixture().comp,layer=f.comp.layer(1);
  Object.setPrototypeOf(child,f.ctx.CompItem.prototype);
  Object.assign(child,{id:310,name:'Shared Precomp',usedIn:[f.comp],frameDuration:1/30});
  layer.source=child;layer.stretch=200;
  f.comp.layer(2).source=child;f.comp.layer(2).timeRemapEnabled=true;
  const h=harness(f,{fresh:true});
  try{
    await h.settle();
    viaPalette(h,'Inspect precomps');await h.settle();
    assert.equal(h.$('dialog-title').textContent,'Precomp hierarchy');
    const text=h.$('dialog-body').textContent;
    assert.match(text,/Shared Precomp/);
    assert.match(text,/Time Remap/);
    assert.match(text,/Shared timing conflict/);
    assert.match(text,/FPS mismatch/);
    assert.match(text,/Read-only analysis/);
    assert.equal(f.writes(),0);
    assert.equal(f.groups(),0);
    h.$('hierarchy-depth').querySelectorAll('input').forEach(input=>input.checked=input.value==='1');
    h.$('use-hierarchy-depth').click();
    assert.equal(h.$('overlay').hidden,true);
    assert.match(h.$('offset-context').textContent,/Precomp depth 1/);
  }finally{h.dispose();}
});

test('segmented groups support arrow-key focus and Escape reverts an invalid frame draft',async()=>{
  const f=hostScene(),h=harness(f,{fresh:true});
  try{
    await h.settle();
    const [autoBtn,selectedBtn,allBtn]=h.$('scope').querySelectorAll('button');
    autoBtn.focus();
    h.key('ArrowRight',{target:autoBtn});
    assert.equal(h.document.activeElement,selectedBtn);
    h.key('End',{target:selectedBtn});
    assert.equal(h.document.activeElement,allBtn);
    h.key('Home',{target:allBtn});
    assert.equal(h.document.activeElement,autoBtn);
    assert.equal(f.groups(),0);

    const field=h.$('frames');
    field.focus();field.value='bad';field.dispatch('input');
    assert.equal(field.getAttribute('aria-invalid'),'true');
    assert.equal(h.$('after-plus').disabled,true);
    field.dispatch('keydown',{key:'Escape',preventDefault(){}});
    assert.equal(field.value,'12');
    assert.equal(field.getAttribute('aria-invalid'),'false');
    assert.equal(h.$('after-plus').disabled,false);
  }finally{h.dispose();}
});

test('sliders support double-click reset with race protection while numeric inputs keep text selection and beyond-rail entry',async()=>{
  const f=hostScene(),h=harness(f,{fresh:true});
  try{
    await h.settle();
    const slider=h.$('frame-slider'),frames=h.$('frames');
    frames.value='240';frames.dispatch('input');
    assert.equal(slider.getAttribute('data-extended'),'true');
    assert.equal(h.$('frame-reset').disabled,false);
    slider.dispatch('pointerdown');
    slider.value='77';slider.dispatch('input');
    slider.dispatch('dblclick');
    slider.dispatch('change'); // trailing change right after dblclick must not overwrite reset
    assert.equal(frames.value,'12');
    assert.equal(slider.value,'12');
    assert.equal(slider.getAttribute('data-extended'),'false');
    assert.equal(h.$('frame-reset').disabled,true);
    frames.value='36';frames.dispatch('input');
    frames.dispatch('dblclick'); // dblclick on numeric input preserves text selection, never resets
    assert.equal(frames.value,'36');

    h.$('open-settings').click();
    assert.equal(h.document.querySelector('[data-preset="balanced"]').getAttribute('aria-pressed'),'true');
    assert.equal(h.$('density-custom').hidden,true);
    h.$('value-fontSize').value='24';h.$('value-fontSize').dispatch('input');
    assert.equal(h.document.documentElement.style['--font-size'],'24px');
    assert.equal(h.$('pref-fontSize').getAttribute('data-extended'),'true');
    assert.equal(h.$('extended-fontSize').hidden,false);
    assert.equal(h.$('density-custom').hidden,false);
    h.$('pref-fontSize').dispatch('dblclick');
    assert.equal(h.$('value-fontSize').value,'12');
    assert.equal(h.document.documentElement.style['--font-size'],'12px');
    assert.equal(h.$('extended-fontSize').hidden,true);
    assert.equal(h.document.querySelector('[data-preset="balanced"]').getAttribute('aria-pressed'),'true');
  }finally{h.dispose();}
});

test('switches, accent popover, scoped resets and copy/paste/promote settings workflow work end-to-end',async()=>{
  const f=hostScene(),h=harness(f,{fresh:true});
  try{
    await h.settle();
    h.$('open-settings').click();
    const contrastSwitch=h.$('dialog-body').querySelector('[data-contrast]');
    assert.equal(contrastSwitch.getAttribute('role'),'switch');
    contrastSwitch.checked=true;contrastSwitch.dispatch('change');
    assert.equal(contrastSwitch.getAttribute('aria-checked'),'true');
    assert.equal(h.document.body.classList.contains('high-contrast'),true);

    h.$('accent-swatch-btn').click();
    assert.equal(h.$('accent-popover').hidden,false);
    assert.equal(h.$('accent-swatch-btn').getAttribute('aria-expanded'),'true');
    h.$('dialog-body').querySelector('[data-accent-swatch="#ffffff"]').click();
    assert.equal(h.$('value-accent').value,'#ffffff');
    h.key('Escape');
    assert.equal(h.$('accent-popover').hidden,true);
    assert.equal(h.$('overlay').hidden,false); // Escape closed popover only, kept Settings open
    assert.equal(h.document.activeElement,h.$('accent-swatch-btn'));
    h.$('pref-accent').dispatch('dblclick');
    assert.equal(h.$('value-accent').value,'#d7d7d7');

    settingsTab(h,'workflow');
    const compMarkers=h.$('dialog-body').querySelector('[data-toggle="compMarkers"]');
    assert.equal(compMarkers.getAttribute('role'),'switch');
    compMarkers.checked=true;compMarkers.dispatch('change');
    h.$('reset-workflow').click();
    assert.equal(h.$('dialog-body').querySelector('[data-toggle="compMarkers"]').checked,false);

    settingsTab(h,'data');
    h.$('copy-settings').click();
    const copied=JSON.parse(h.copies[0]);
    assert.equal(copied.type,'FrameFlow settings');
    assert.equal(copied.version,4);
    h.$('paste-settings').click();
    h.$('settings-json').value=JSON.stringify({...copied,values:{...copied.values,frames:30,fontSize:14}});
    h.$('promote-settings-json').click();
    assert.equal(h.$('frames').value,'30');
    assert.equal(h.document.documentElement.style['--font-size'],'14px');
    h.$('close-dialog').click();
    h.$('frame-slider').value='90';h.$('frame-slider').dispatch('input');
    h.$('frame-slider').dispatch('dblclick');
    assert.equal(h.$('frames').value,'30'); // dblclick resets to promoted default

    h.$('open-settings').click();settingsTab(h,'data');
    h.$('restore-factory-defaults').click();
    assert.equal(h.$('frames').value,'12');
    assert.equal(h.document.documentElement.style['--font-size'],'12px');
  }finally{h.dispose();}
});

test('time expressions, ArrowUp/Down in frames, panel shortcuts, and picker selection class work',async()=>{
  const f=hostScene(),h=harness(f,{fresh:true});
  try{
    await h.settle();
    const field=h.$('frames');
    field.focus();field.value='0.5s';field.dispatch('input');
    field.dispatch('keydown',{key:'Enter',preventDefault(){}});
    assert.equal(field.value,'12');
    field.dispatch('keydown',{key:'ArrowUp',shiftKey:true,preventDefault(){}});
    assert.equal(field.value,'22');
    assert.match(h.$('step-duration').textContent,/0\.92 s/);
    h.document.activeElement=h.document.body;
    h.key('p');
    assert.equal(h.$('preview-plan').getAttribute('aria-pressed'),'true');
    h.key('t');
    assert.equal(h.$('command-tools').hidden,false);
    h.key('Escape');
    assert.equal(h.$('command-tools').hidden,true);
  }finally{h.dispose();}
});

test('Align Center, Arrange smart units/chips, Shift-prompt comp FPS, and blur commit work',async()=>{
  const f=hostScene();f.comp.frameDuration=1/30;f.comp.time=4;
  const h=harness(f,{fresh:true});
  try{
    await h.settle();
    tool(h,'arrange-menu','alignCenter');
    assert.ok(h.$('arrange-preview'));
    h.$('arrange-preview').click();await h.settle();
    assert.equal(f.groups(),0);
    h.$('apply-preview').click();await h.settle();
    assert.equal(f.groups(),1);
    assert.equal((f.comp.items[0].inPoint+f.comp.items[0].outPoint)/2,4);
    assert.equal((f.comp.items[1].inPoint+f.comp.items[1].outPoint)/2,4);

    tool(h,'arrange-menu','stagger');
    const arrField=h.$('arrange-frames');
    arrField.value='0.5s';arrField.dispatch('input');
    assert.match(h.$('arrange-duration').textContent,/0\.50 s/);
    arrField.dispatch('blur');
    assert.equal(arrField.value,'15'); // 30 fps -> 0.5s = 15 frames
    h.$('dialog-body').querySelector('[data-arrange-step="12"]').click();
    assert.equal(arrField.value,'12');
    h.$('close-dialog').click();

    h.$('after-plus').dispatch('click',{shiftKey:true});
    const shiftField=h.$('shift-step');
    shiftField.value='0.5s';shiftField.dispatch('input');
    assert.equal(h.$('shift-step-go').disabled,false);
    h.$('shift-step-go').click();await h.settle();
    assert.match(h.$('offset-plan').textContent,/15 frames/);
    h.$('close-offset-plan').click();

    const frames=h.$('frames');
    frames.focus();frames.value='1m';frames.dispatch('input');
    frames.dispatch('blur');
    assert.equal(frames.value,'1800'); // 30 fps * 60s = 1800
    h.key('t');
    assert.equal(h.$('command-tools').hidden,false);
    frames.focus();frames.value='bad';frames.dispatch('input');
    let stopped=false;
    frames.dispatch('keydown',{key:'Escape',preventDefault(){},stopPropagation(){stopped=true;}});
    assert.equal(stopped,true);
    assert.equal(frames.value,'1800');
    assert.equal(h.$('command-tools').hidden,false);
    h.key('Escape');
    assert.equal(h.$('command-tools').hidden,true);
  }finally{h.dispose();}
});

test('Wave 2 color formats, extreme settings Escape recovery, save-defaults sync, and keyboard accelerators work',async()=>{
  const f=hostScene(),h=harness(f,{fresh:true});
  try{
    await h.settle();
    h.key('5');assert.equal(h.$('frames').value,'12');
    h.key('6');assert.equal(h.$('frames').value,'24');
    h.key(']');assert.equal(h.$('frames').value,'25');
    h.key('[',{shiftKey:true});assert.equal(h.$('frames').value,'15');
    h.key('m');assert.equal(selectedOption(h,'mode','mode'),'layers');
    h.key('s');assert.equal(selectedOption(h,'scope','scope'),'selected');
    h.key('s');assert.equal(selectedOption(h,'scope','scope'),'all');
    h.key('s');assert.equal(selectedOption(h,'scope','scope'),'auto');
    h.key('m');h.key('m');h.key('m');
    assert.equal(selectedOption(h,'mode','mode'),'offset');

    h.$('open-settings').click();
    h.$('accent-swatch-btn').click();
    h.$('dialog-body').querySelector('[data-accent-format="rgb"]').click();
    assert.equal(h.$('value-accent').value,'rgb(215, 215, 215)');
    h.$('dialog-body').querySelector('[data-accent-format="hsl"]').click();
    assert.equal(h.$('value-accent').value,'hsl(0, 0%, 84%)');
    h.$('dialog-body').querySelector('[data-accent-format="tone"]').click();
    assert.equal(h.$('value-accent').value,'215');
    h.$('dialog-body').querySelector('[data-accent-format="hex"]').click();
    assert.equal(h.$('value-accent').value,'#d7d7d7');

    const acc=h.$('value-accent');
    acc.focus();acc.value='#a7c7ff';acc.dispatch('input');
    assert.equal(acc.getAttribute('aria-invalid'),'false');
    assert.equal(h.$('hint-accent').hidden,false);
    acc.value='rgb(10,';acc.dispatch('input');
    assert.equal(acc.getAttribute('aria-invalid'),'true');
    assert.equal(h.$('reset-accent').disabled,false);
    acc.dispatch('keydown',{key:'Escape',preventDefault(){},stopPropagation(){}});
    assert.equal(acc.getAttribute('aria-invalid'),'false');
    assert.equal(acc.value,'#c4c4c4');
    h.$('reset-accent').click();
    assert.equal(h.$('hint-accent').hidden,true);

    const fontField=h.$('value-fontSize');
    fontField.value='48';fontField.dispatch('input');
    assert.equal(h.document.documentElement.style['--font-size'],'48px');
    fontField.value='999';fontField.dispatch('input');
    assert.equal(fontField.getAttribute('aria-invalid'),'true');
    assert.equal(h.$('reset-fontSize').disabled,false);
    fontField.dispatch('keydown',{key:'Escape',preventDefault(){},stopPropagation(){}});
    assert.equal(fontField.getAttribute('aria-invalid'),'false');
    assert.equal(fontField.value,'48');

    h.$('value-spacing').value='0';h.$('value-spacing').dispatch('input');
    settingsTab(h,'data');
    h.$('save-defaults').click();
    assert.equal(h.$('frame-reset').disabled,true);
    settingsTab(h,'appearance');
    assert.equal(h.$('reset-fontSize').disabled,true);
    assert.equal(h.$('reset-spacing').disabled,true);
    settingsTab(h,'data');
    h.$('restore-factory-defaults').click();
    assert.equal(h.$('frames').value,'12');
    assert.equal(h.document.documentElement.style['--font-size'],'12px');
  }finally{h.dispose();}
});

test('Wave 3 listener lifecycle, hidden-tab poll suppression, and WCAG 2.2 AA ARIA/focus contracts work',async()=>{
  const f=hostScene(),h=harness(f,{fresh:true});
  try{
    await h.settle();
    const h1=h.document.querySelector('h1');
    assert.ok(h1&&h1.textContent==='FrameFlow');
    assert.equal(h.$('dialog-title').tagName,'H2');
    assert.equal(h.$('presets').getAttribute('role'),'group');

    // Preset keyboard navigation
    const p0=h.$('presets').children[0],p1=h.$('presets').children[1];
    p0.focus();
    h.key('ArrowRight',{target:p0});
    assert.equal(h.document.activeElement,p1);

    // Settings reopen/language cycles must not leak pointerdown listeners on dialogBody
    for(let i=0;i<3;i++){
      h.$('open-settings').click();
      assert.equal(h.$('app').getAttribute('aria-hidden'),'true');
      settingsTab(h,'data');
      h.$('dialog-body').querySelectorAll('[data-pref]').find(b=>b.dataset.pref==='language'&&b.dataset.value===(i%2?'en':'ru')).click();
      h.$('close-dialog').click();
      assert.equal(h.$('app').getAttribute('aria-hidden'),'false');
    }
    assert.equal((h.$('dialog-body').listeners.pointerdown||[]).length,0);
    assert.equal((h.listeners.get('pointerdown')||[]).length,1);

    // WAI-ARIA APG tabs with roving tabindex + arrow activation
    h.$('open-settings').click();
    assert.equal(h.$('settings-nav').getAttribute('role'),'tablist');
    assert.equal(h.$('dialog-body').getAttribute('tabindex'),'-1');
    const tabData=h.$('tab-data'),tabApp=h.$('tab-appearance');
    assert.equal(tabData.getAttribute('role'),'tab');
    assert.equal(tabData.getAttribute('aria-selected'),'true');
    assert.equal(tabData.getAttribute('tabindex'),'0');
    assert.equal(tabApp.getAttribute('tabindex'),'-1');
    assert.equal(h.$('settings-data').getAttribute('role'),'tabpanel');
    tabData.focus();
    h.key('ArrowRight',{target:tabData});
    assert.equal(h.document.activeElement,tabApp);
    assert.equal(tabApp.getAttribute('aria-selected'),'true');
    assert.equal(h.$('settings-appearance').hidden,false);

    // Popover moves focus inside on open and outside pointerdown closes it
    h.$('accent-swatch-btn').click();
    assert.equal(h.$('accent-popover').contains(h.document.activeElement),true);
    for(const fn of h.listeners.get('pointerdown')||[])fn({target:h.$('dialog-title')});
    assert.equal(h.$('accent-popover').hidden,true);
    h.$('close-dialog').click();

    // Help body has no interactive controls, so dialog-body becomes keyboard-scrollable
    h.$('open-help').click();
    assert.equal(h.$('dialog-body').getAttribute('tabindex'),'0');
    assert.equal(h.$('dialog-body').getAttribute('role'),'region');
    h.$('close-dialog').click();

    // Hidden panel skips background polling until visible again
    h.document.hidden=true;
    for(const fn of h.listeners.get('visibilitychange')||[])fn();
    await new Promise(r=>setTimeout(r,30));
  }finally{
    h.dispose();
    assert.equal((h.listeners.get('keydown')||[]).length,0);
    assert.equal((h.listeners.get('pointerdown')||[]).length,0);
    assert.equal((h.listeners.get('visibilitychange')||[]).length,0);
  }
});

test('Wave 4 RU-layout physical shortcuts, Quick Command Palette, Paste Merge/Diff, and enriched Report work',async()=>{
  const f=hostScene(),h=harness(f,{fresh:true});
  try{
    await h.settle();
    // Physical KeyboardEvent.code works when RU layout sends Cyrillic chars
    assert.equal(h.$('refresh').getAttribute('aria-keyshortcuts'),'R');
    assert.equal(h.$('gap').getAttribute('aria-keyshortcuts'),'G');
    h.key('ь',{code:'KeyM'});
    assert.equal(selectedOption(h,'mode','mode'),'layers');
    h.key('ы',{code:'KeyS'});
    assert.equal(selectedOption(h,'scope','scope'),'selected');
    h.key('ъ',{code:'BracketRight'});
    assert.equal(h.$('frames').value,'13');
    h.key(',',{code:'Slash',shiftKey:true});
    assert.equal(h.$('dialog-title').textContent,'How FrameFlow Works');
    assert.match(h.$('dialog-body').textContent,/Ctrl\/Cmd\+K/);
    h.key('Escape');
    assert.equal(h.$('overlay').hidden,true);
    // Restore default context for palette checks
    h.key('ы',{code:'KeyS'});h.key('ы',{code:'KeyS'});
    h.key('ь',{code:'KeyM'});h.key('ь',{code:'KeyM'});h.key('ь',{code:'KeyM'});
    assert.equal(selectedOption(h,'scope','scope'),'auto');
    assert.equal(selectedOption(h,'mode','mode'),'offset');

    // Quick Command Palette: Ctrl+K toggle, bilingual fuzzy search, Shift+Enter preview, Escape focus restore
    h.$('open-settings').focus();
    h.key('л',{code:'KeyK',ctrlKey:true});
    assert.equal(h.$('overlay').hidden,false);
    assert.equal(h.$('dialog').classList.contains('palette-screen'),true);
    assert.equal(h.document.activeElement,h.$('palette-search'));
    assert.equal(h.$('palette-search').getAttribute('role'),'combobox');

    // Bilingual search in EN mode using Russian query
    h.$('palette-search').value='лесен';
    h.$('palette-search').dispatch('input');
    const staggerOpt=h.$('palette-list').querySelector('[role="option"]');
    assert.ok(staggerOpt);
    assert.match(staggerOpt.textContent,/Stagger/);

    // Arrow navigation + Shift+Enter preview on After cursor without mutating AE
    h.$('palette-search').value='after cursor +';
    h.$('palette-search').dispatch('input');
    h.$('palette-search').dispatch('keydown',{key:'ArrowDown',preventDefault(){}});
    h.$('palette-search').dispatch('keydown',{key:'ArrowUp',preventDefault(){}});
    h.$('palette-search').dispatch('keydown',{key:'Enter',shiftKey:true,preventDefault(){}});
    await h.settle();
    assert.equal(f.groups(),0);
    assert.equal(h.$('offset-plan').hidden,false);
    h.$('close-offset-plan').click();

    // Open via '/' physical Slash key even with RU '.' char, toggle closed via Ctrl+K, verify focus restore
    h.$('open-help').focus();
    h.key('.',{code:'Slash',target:h.document.body});
    assert.equal(h.$('overlay').hidden,false);
    h.key('Escape');
    assert.equal(h.$('overlay').hidden,true);
    assert.equal(h.document.activeElement,h.$('open-help'));

    // Settings -> Data: live pre-flight diff preview, Merge partial JSON, Escape invalid JSON, modified reset counts
    h.$('open-settings').click();
    settingsTab(h,'appearance');
    h.$('dialog-body').querySelectorAll('[data-pref]').find(b=>b.dataset.pref==='theme'&&b.dataset.value==='light').click();
    assert.match(h.$('reset-appearance').textContent,/\(1\)/);

    settingsTab(h,'data');
    h.$('paste-settings').click();
    assert.equal(h.$('paste-settings-mode').hidden,false);
    h.$('settings-json').value='{bad';
    h.$('settings-json').dispatch('input');
    assert.equal(h.$('settings-json').getAttribute('aria-invalid'),'true');
    let stopped=false;
    h.$('settings-json').dispatch('keydown',{key:'Escape',preventDefault(){},stopPropagation(){stopped=true;}});
    assert.equal(stopped,true);
    assert.equal(h.$('overlay').hidden,false);
    assert.equal(h.$('settings-json').getAttribute('aria-invalid'),'false');

    h.$('settings-json').value=JSON.stringify({frames:24,spacing:0});
    h.$('settings-json').dispatch('input');
    assert.equal(h.$('settings-paste-preview').hidden,false);
    assert.match(h.$('settings-paste-preview').textContent,/Merge/);
    assert.match(h.$('settings-paste-preview').textContent,/2 changes/);
    h.$('apply-settings-json').click();
    assert.equal(h.$('frames').value,'24');
    assert.equal(h.document.body.classList.contains('light'),true);
    assert.match(h.$('copy-settings-status').textContent,/2 changes/);
    h.$('close-dialog').click();

    // Enriched English report stays Cyrillic-free
    h.$('open-report').click();
    assert.match(h.$('report-text').value,/Layers: 2 \(2 selected\)/);
    assert.match(h.$('report-text').value,/Defaults: factory/);
    assert.doesNotMatch(h.$('report-text').value,/[А-Яа-яЁё]/);
    h.$('close-dialog').click();
  }finally{
    h.dispose();
  }
});

test('silent background sync avoids UI busy/disabled flicker and hands off cleanly to user clicks',async()=>{
  const f=hostScene();
  let holdReads=false,heldRead=null,readCalls=0,offsetCalls=0;
  const h=harness(f,{
    fresh:true,
    transport(script,cb){
      const isRead=script.includes(encodeURIComponent('"op":"read"'));
      const isOffset=script.includes(encodeURIComponent('"op":"offset"'));
      if(isRead)readCalls++;
      if(isOffset)offsetCalls++;
      const run=()=>vm.runInContext(script,f.ctx);
      if(holdReads&&isRead){heldRead=()=>cb(run());return;}
      setTimeout(()=>cb(run()),0);
    }
  });
  try{
    await h.settle();
    const initialReads=readCalls;
    holdReads=true;
    h.focus();
    await h.until(()=>!!heldRead);
    assert.equal(readCalls,initialReads+1);
    // While silent background sync is in flight, no busy state or control dimming occurs
    assert.equal(h.$('app').getAttribute('aria-busy'),'false');
    assert.equal(h.$('status-icon').classList.contains('busy'),false);
    for(const id of ['after-plus','before-minus','gap','refresh','frames','frame-slider','preview-plan']){
      assert.equal(h.$(id).disabled,false,id+' should stay enabled during background sync');
    }
    assert.equal(h.$('scope').querySelector('[data-scope="auto"]').disabled,false);
    assert.equal(h.$('mode').querySelector('[data-mode="offset"]').disabled,false);
    // Local controls remain responsive while background read is in flight
    h.document.querySelector('[data-step="24"]').click();
    assert.equal(h.$('frames').value,'24');
    // Clicking an AE command during an in-flight background read queues cleanly without dropping or colliding
    h.$('after-plus').click();
    assert.equal(h.$('app').getAttribute('aria-busy'),'true');
    assert.equal(offsetCalls,0);
    // Second click while waiting is ignored (single-flight protection)
    h.$('after-plus').click();
    const release=heldRead;heldRead=null;holdReads=false;
    release();
    await h.settle();
    assert.equal(offsetCalls,1);
    assert.equal(f.groups(),1);
    assert.match(h.$('status').textContent,/Done/);
    assert.equal(h.$('app').getAttribute('aria-busy'),'false');
    // Background sync recovers cleanly after a transient missing-comp error and clears the error dot
    const comp=f.comp;
    f.ctx.app.project.activeItem=null;
    await new Promise(r=>setTimeout(r,260));
    h.focus();
    await h.until(()=>h.$('connection').textContent==='Idle');
    assert.equal(h.$('after-plus').disabled,false);
    assert.equal(h.$('status-icon').classList.contains('error'),false);
    assert.equal(h.$('comp-name').textContent,comp.name);
    assert.equal(h.$('comp-name').getAttribute('data-stale'),'true');
    f.ctx.app.project.activeItem=comp;
    await new Promise(r=>setTimeout(r,260));
    h.focus();
    await h.until(()=>h.$('connection').textContent==='AE');
    assert.equal(h.$('status-icon').classList.contains('error'),false);
    assert.match(h.$('status').textContent,/Synced with AE/);
  }finally{
    h.dispose();
  }
});

test('file exports use window.cep.fs.showSaveDialogEx + writeFile in CEP 12, handle cancel/errors cleanly, and fall back to Blob outside CEP',async()=>{
  // 1. CEP mode: Save TXT, Export JSON, Export defaults, cancel, and write error
  const dialogs=[],writes=[];
  let nextDialog={err:0,data:'C:/Exports/out.txt'},nextWrite={err:0};
  const cepFs={
    showSaveDialogEx(title,initialPath,fileTypes,defaultName,friendly){
      dialogs.push({title,initialPath,fileTypes,defaultName,friendly});
      return nextDialog;
    },
    writeFile(target,content){
      writes.push({target,content});
      return nextWrite;
    }
  };
  const f=hostScene(),h=harness(f,{fresh:true,cepFs});
  try{
    await h.settle();
    // Save TXT from Report dialog
    h.$('open-report').click();
    h.$('export-report').click();
    assert.equal(dialogs.length,1);
    assert.deepEqual([...dialogs[0].fileTypes],['txt']);
    assert.match(dialogs[0].defaultName,/^FrameFlow-.*-report\.txt$/);
    assert.equal(writes.length,1);
    assert.equal(writes[0].target,'C:/Exports/out.txt');
    assert.match(writes[0].content,/FrameFlow/);
    assert.equal(h.$('report-copy-state').textContent,'Saved');
    h.$('close-dialog').click();

    // Export JSON settings and Export defaults from Settings -> Data
    h.$('open-settings').click();
    settingsTab(h,'data');
    nextDialog={err:0,data:'C:/Exports/settings.json'};
    h.$('export-settings').click();
    assert.equal(dialogs.length,2);
    assert.deepEqual([...dialogs[1].fileTypes],['json']);
    assert.equal(dialogs[1].defaultName,'FrameFlow-settings-v4.json');
    assert.equal(writes.length,2);
    assert.equal(JSON.parse(writes[1].content).type,'FrameFlow settings');
    assert.equal(JSON.parse(writes[1].content).version,4);

    nextDialog={err:0,data:'C:/Exports/defaults.json'};
    h.$('export-defaults').click();
    assert.equal(dialogs.length,3);
    assert.deepEqual([...dialogs[2].fileTypes],['json']);
    assert.equal(dialogs[2].defaultName,'FrameFlow-defaults-v4.json');
    assert.equal(writes.length,3);
    assert.equal(JSON.parse(writes[2].content).type,'FrameFlow defaults');
    assert.equal(JSON.parse(writes[2].content).version,4);

    // User cancellation (empty path with err: 0) does not write or flag an error
    nextDialog={err:0,data:''};
    h.$('export-defaults').click();
    assert.equal(writes.length,3);
    assert.equal(h.$('status-icon').classList.contains('error'),false);

    // CEP write error surfaces cleanly without throwing
    nextDialog={err:0,data:'C:/ReadOnly/defaults.json'};
    nextWrite={err:2};
    h.$('export-defaults').click();
    assert.equal(h.$('status-icon').classList.contains('error'),true);
    assert.match(h.$('defaults-status').textContent,/CEP error 2/);
  }finally{
    h.dispose();
  }

  // 2. Browser demo mode (no window.cep): falls back to <a download> Blob export
  const opts={fresh:true,trackDownloads:true};
  const demo=harness(null,opts);
  try{
    await demo.settle();
    demo.$('open-report').click();
    demo.$('export-report').click();
    const clickEvt=opts._downloads.find(x=>x.clicked);
    assert.ok(clickEvt,'Expected <a download> click in browser fallback');
    assert.match(clickEvt.download,/^FrameFlow-.*-report\.txt$/);
    assert.match(clickEvt.href,/^blob:mock-/);
  }finally{
    demo.dispose();
  }
});

test('CEP 12 CSS compatibility and nightly UI regressions (FF-1, FF-2, FF-4, FF-5, FF-7, FF-8, FF-9, FF-10)',async()=>{
  // FF-1: panel.css must not use :has() (unsupported in CEP 12 / Chromium 99)
  const css=fs.readFileSync(path.join(__dirname,'../extension/css/panel.css'),'utf8');
  assert.equal(css.includes(':has('),false,'extension/css/panel.css must not contain :has()');

  // FF-10: accent validation copy matches 128-255 while keeping dark-tone contrast message
  const FFModel=require(path.join(__dirname,'../extension/js/model.js'));
  assert.throws(()=>FFModel.parseAccentInput('not-a-color'),/128–255/);
  assert.throws(()=>FFModel.parseAccentInput('60'),/lighter accent color/i);

  // FF-2, FF-4, FF-7, FF-8, FF-9 in live simulated CEP harness
  const f=hostScene();
  let readCalls=0;
  const h=harness(f,{
    fresh:true,
    transport(script,cb){
      if(script.includes(encodeURIComponent('"op":"read"')))readCalls++;
      setTimeout(()=>cb(vm.runInContext(script,f.ctx)),0);
    }
  });
  try{
    await h.settle();
    // FF-2: Measure selection & Inspect precomps open even when inline #offset-plan is visible
    h.$('preview-plan').click();
    h.$('after-plus').click();
    await h.until(()=>!h.$('offset-plan').hidden);
    tool(h,'time-menu','measure-time');
    await h.until(()=>!h.$('overlay').hidden);
    assert.match(h.$('dialog-title').textContent,/span|Cursor/i);
    h.$('close-dialog').click();

    h.$('after-plus').click();
    await h.until(()=>!h.$('offset-plan').hidden);
    viaPalette(h,'Inspect precomps');
    await h.until(()=>!h.$('overlay').hidden);
    assert.equal(h.$('dialog-title').textContent,'Precomp hierarchy');
    h.$('close-dialog').click();
    h.$('preview-plan').click();

    // FF-4: Single-key dock shortcuts work when #frame-slider (type="range") is focused
    const beforePress=h.$('preview-plan').getAttribute('aria-pressed');
    h.key('з',{code:'KeyP',target:h.$('frame-slider')});
    assert.notEqual(h.$('preview-plan').getAttribute('aria-pressed'),beforePress);
    h.$('preview-plan').click();

    // FF-7: #apply-zone stays disabled across render() when span === 0 frames
    viaPalette(h,'Range from cursor');
    await h.until(()=>!h.$('overlay').hidden);
    const cursorFrame=String(Math.round(f.comp.time/f.comp.frameDuration));
    h.$('zone-end').value=cursorFrame;
    h.$('zone-end').dispatch('input');
    assert.equal(h.$('zone-end').getAttribute('aria-invalid'),'false');
    assert.equal(h.$('apply-zone').disabled,true);
    // Trigger render() via unrelated state refresh
    h.$('scope').querySelector('[data-scope="all"]').click();
    assert.equal(h.$('apply-zone').disabled,true);
    h.$('close-dialog').click();

    // FF-8: idle checks can be paused without turning off event-driven synchronization
    h.$('open-settings').click();
    settingsTab(h,'workflow');
    const autoChk=h.document.querySelector('[data-toggle="autoRefresh"]');
    autoChk.checked=false;
    autoChk.dispatch('change');
    h.$('close-dialog').click();
    const readsBefore=readCalls;
    await new Promise(r=>setTimeout(r,260));
    h.focus();
    await new Promise(r=>setTimeout(r,40));
    assert.equal(readCalls,readsBefore+1);

    // FF-9: Factory defaults clears stale aria-invalid="true" on #frames
    h.$('frames').value='bad-expr';
    h.$('frames').dispatch('input');
    assert.equal(h.$('frames').getAttribute('aria-invalid'),'true');
    h.$('open-settings').click();
    settingsTab(h,'data');
    h.$('restore-factory-defaults').click();
    assert.equal(h.$('frames').getAttribute('aria-invalid'),'false');
    h.$('close-dialog').click();
  }finally{
    h.dispose();
  }

  // FF-8: outside AE (no __adobe_cep__, no ?demo=1), window.focus keeps No AE and does not flip to Offline
  const noAe=harness(null,{fresh:true,search:''});
  try{
    await noAe.settle();
    assert.equal(noAe.$('connection').textContent,'No AE');
    await new Promise(r=>setTimeout(r,260));
    noAe.focus();
    await new Promise(r=>setTimeout(r,40));
    assert.equal(noAe.$('connection').textContent,'No AE');
  }finally{
    noAe.dispose();
  }
});

test('After three empty reads the last comp stays actionable and the first click reconnects once',async()=>{
  const f=hostScene();let fail=0,reads=0,edits=0;
  const h=harness(f,{fresh:true,transport(script,cb){
    if(script.includes(encodeURIComponent('"op":"read"'))){reads++;if(fail>0){fail--;cb('');return;}}
    if(script.includes(encodeURIComponent('"op":"offset"')))edits++;
    cb(vm.runInContext(script,f.ctx));
  }});
  try {
    await h.settle();fail=3;h.focus();
    await h.until(()=>h.$('connection').textContent==='Retry');
    assert.equal(h.$('comp-name').textContent,f.comp.name);
    assert.equal(h.$('after-plus').disabled,false);
    h.$('after-plus').click();await h.settle();
    assert.equal(reads,5);assert.equal(edits,1);assert.equal(f.groups(),1);
    assert.equal(h.$('connection').textContent,'AE');
  } finally {h.dispose();}
});
test('Losing a committed edit reply only schedules reads and keeps a warning after recovery',async()=>{
  const f=hostScene();let edits=0;
  const h=harness(f,{fresh:true,transport(script,cb){
    const result=vm.runInContext(script,f.ctx);
    if(script.includes(encodeURIComponent('"op":"offset"'))){edits++;cb('');return;}
    cb(result);
  }});
  try {
    await h.settle();h.$('after-plus').click();await h.settle();
    assert.equal(h.$('connection').textContent,'Retry');
    await h.until(()=>h.$('connection').textContent==='AE');
    assert.equal(edits,1);assert.equal(f.groups(),1);
    assert.match(h.$('status').textContent,/check the timeline/i);
    assert.equal(h.$('after-plus').disabled,false);
  } finally {h.dispose();}
});
test('Visibility, pointer entry and focus coalesce into one read and clean up on unload',async()=>{
  const f=hostScene();let reads=0;
  const h=harness(f,{fresh:true,transport(script,cb){
    if(script.includes(encodeURIComponent('"op":"read"')))reads++;
    const out=vm.runInContext(script,f.ctx);setTimeout(()=>cb(out),5);
  }});
  const fire=type=>{for(const fn of h.listeners.get(type)||[])fn();};
  try {
    await h.settle();h.document.hidden=true;fire('visibilitychange');fire('pointerenter');h.focus();
    assert.equal(reads,1);
    f.comp.name='Changed while hidden';h.document.hidden=false;fire('visibilitychange');fire('pointerenter');h.focus();
    await h.until(()=>h.$('comp-name').textContent===f.comp.name);
    assert.equal(reads,2);assert.equal(f.groups(),0);
  } finally {h.dispose();}
  for(const type of ['pointerenter','visibilitychange'])assert.equal(h.listeners.get(type).length,0);
});
test('No comp on startup is idle, then an immediate action rechecks the new comp',async()=>{
  const f=hostScene();f.app.project.activeItem=null;
  const h=harness(f,{fresh:true});
  try {
    await h.settle();assert.equal(h.$('connection').textContent,'Idle');
    h.$('after-plus').click();await h.settle();assert.equal(f.groups(),0);
    f.app.project.activeItem=f.comp;h.$('after-plus').click();await h.settle();
    assert.equal(f.groups(),1);assert.equal(h.$('connection').textContent,'AE');
  } finally {h.dispose();}
});
test('Alt Smart Shift uses live selected keys, then falls back to Layers + Keys without changing the saved mode',async()=>{
  const f=require('./host-fixture.cjs').fixture(),l=f.comp.layer(1),p=l.property(1);
  f.comp.layer(2).selected=false;f.comp.time=1.5;l.selectedProperties=[p];p.selectedKeys=[2];
  const h=harness(f,{fresh:true}),end=l.outPoint;
  try {
    await h.settle();mode(h,'layers');h.document.querySelector('[data-step="5"]').click();
    h.$('after-plus').dispatch('click',{altKey:true});await h.settle();
    assert.equal(f.groups(),1,h.$('status').textContent);
    assert.equal(l.outPoint,end);assert.deepEqual(l.keys.map(k=>Math.round(k.time*24)),[24,53,72]);
    l.selectedProperties=[];p.selectedKeys=[];l.keys.forEach(k=>k.selected=false);
    h.$('after-plus').dispatch('click',{altKey:true});await h.settle();
    assert.equal(f.groups(),2,h.$('status').textContent);
    assert.equal(Math.round((l.outPoint-end)*24),5);assert.deepEqual(l.keys.map(k=>Math.round(k.time*24)),[24,58,77]);
    assert.equal(selectedOption(h,'mode','mode'),'layers');
  } finally {h.dispose();}
});
test('Duration buttons work offline and work-area step uses fresh fractional-rate metadata',async()=>{
  const offline=harness(null,{fresh:true,search:''});
  try {
    await offline.settle();offline.$('one-second').click();assert.equal(+offline.$('frames').value,24);
    offline.$('half-second').click();assert.equal(+offline.$('frames').value,12);
  } finally {offline.dispose();}
  const f=hostScene(),h=harness(f,{fresh:true});
  try {
    await h.settle();const writes=f.writes();f.comp.frameDuration=1001/30000;f.comp.workAreaDuration=47*f.comp.frameDuration;
    tool(h,'time-menu','work-step');await h.settle();
    assert.equal(+h.$('frames').value,47);assert.equal(f.writes(),writes);
    h.$('half-second').click();assert.equal(+h.$('frames').value,15);
  } finally {h.dispose();}
});
test('A click during cold start waits for one read and executes exactly once',async()=>{
  const f=hostScene();let release,reads=0;
  const h=harness(f,{fresh:true,transport(script,cb){
    const value=vm.runInContext(script,f.ctx);
    if(script.includes(encodeURIComponent('"op":"read"'))){reads++;release=()=>cb(value);return;}
    cb(value);
  }});
  try {
    await h.until(()=>!!release);
    assert.equal(h.$('after-plus').disabled,false);
    h.$('after-plus').click();h.$('after-plus').click();
    assert.equal(f.groups(),0);
    release();await h.settle();
    assert.equal(f.groups(),1);assert.equal(reads,1);
  } finally {h.dispose();}
});
test('A live click just after a switch to Footage keeps context and never edits the cached comp',async()=>{
  const f=hostScene(),h=harness(f,{fresh:true});
  try {
    await h.settle();f.app.project.activeItem={name:'Footage'};
    h.$('after-plus').click();await h.settle();
    assert.equal(h.$('connection').textContent,'Idle');assert.equal(h.$('comp-name').textContent,f.comp.name);
    assert.equal(f.groups(),0);f.app.project.activeItem=f.comp;
    h.$('after-plus').click();await h.settle();assert.equal(f.groups(),1);
  } finally {h.dispose();}
});
test('Bilingual palette can run Smart Shift without changing the persistent mode',async()=>{
  for(const query of ['smart shift after plus','умный сдвиг после плюс']){
    const f=hostScene(),h=harness(f,{fresh:true});
    try {
      await h.settle();mode(h,'selectedKeys');viaPalette(h,query);await h.settle();
      assert.equal(f.groups(),1);assert.equal(f.comp.layer(2).inPoint,6.5);
      assert.equal(selectedOption(h,'mode','mode'),'selectedKeys');
    } finally {h.dispose();}
  }
});
test('The generated demo runs its real inline scripts without contacting a present CEP host',async()=>{
  const f=hostScene();let transports=0,events=0;
  const h=harness(f,{standalone:true,fresh:true,transport(){transports++;},cepEvents:{addEventListener(){events++;}}});
  try {
    await h.settle();assert.equal(h.$('connection').textContent,'Demo');
    h.$('after-plus').click();h.focus();await h.settle();
    assert.equal(transports,0);assert.equal(events,0);assert.equal(f.groups(),0);
  } finally {h.dispose();}
});
test('Selected scope re-reads after an in-flight pre-click poll that saw zero selected layers',async()=>{
  const f=hostScene();
  f.comp.layer(1).selected=false;f.comp.layer(2).selected=false;
  let holdRead=false,release=null,reads=0;
  // Focus starts the exact background read under test. Isolate that read from
  // the periodic timer so a slow runner cannot insert an unrelated fourth RPC.
  const savedPreferences={...require('../extension/js/model.js').defaults,autoRefresh:false};
  const h=harness(f,{fresh:true,savedPreferences,transport(script,cb){
    const isRead=script.includes(encodeURIComponent('"op":"read"'));
    if(isRead)reads++;
    const out=vm.runInContext(script,f.ctx);
    if(holdRead&&isRead){holdRead=false;release=()=>cb(out);return;}
    setTimeout(()=>cb(out),0);
  }});
  try {
    await h.settle();
    h.$('scope').querySelector('[data-scope="selected"]').click();
    await new Promise(r=>setTimeout(r,200));
    holdRead=true;h.focus();
    await h.until(()=>!!release);
    assert.equal(reads,2);
    // User selects Layer 2 in AE AFTER the background poll captured zero selection, then clicks After +12
    f.comp.layer(2).selected=true;
    h.$('after-plus').click();
    release();release=null;
    await h.settle();
    assert.equal(f.groups(),1,h.$('status').textContent);
    assert.equal(f.comp.layer(2).inPoint,6.5);
    assert.equal(reads,3);
  } finally {h.dispose();}
});

// Astra r3. Keep the visual hint independent from both the mode and the live edit.
const round2Fixture=()=>require('./host-fixture.cjs').fixture();
const eventOn=(h,event,data={})=>{for(const fn of h.listeners.get(event)||[])fn(data);};
test('All four shift buttons expose a hint without changing preferences, markup or sending an edit',async()=>{
  const f=round2Fixture(),h=harness(f,{fresh:true});
  try{
    await h.settle();
    const before={...h.metrics},targets=h.document.querySelectorAll('[data-offset]');
    assert.equal(targets.length,4);
    for(const button of targets){
      button.dispatch('pointerenter',{pointerType:'touch'});
      assert.equal(h.$('smart-shift-cue').hidden,true);
      button.dispatch('pointerenter',{pointerType:'mouse'});
      assert.equal(h.$('app').getAttribute('data-smart'),'hint');
      assert.match(button.getAttribute('aria-label'),/Alt-click for Smart Shift · Layers \+ Keys/);
      button.dispatch('pointerleave');
      assert.equal(h.$('smart-shift-cue').hidden,true);
    }
    assert.deepEqual(h.metrics,before);
    assert.equal(f.groups(),0);
  }finally{h.dispose();}
});
test('Physical Alt and Option keys, AltGr, mixed modifiers, focus loss and disposal leave no sticky action',async()=>{
  const f=round2Fixture(),h=harness(f,{fresh:true});
  const state=()=>h.$('app').getAttribute('data-smart');
  try{
    await h.settle();
    for(const code of ['AltLeft','AltRight']){
      h.key('Alt',{code,altKey:true});assert.equal(state(),'held');
      h.$('before-plus').dispatch('pointerenter',{altKey:true});
      eventOn(h,'keyup',{key:'Alt',code,altKey:false});assert.equal(state(),'hint');
      h.$('before-plus').dispatch('pointerleave');assert.equal(state(),'off');
    }
    h.key('AltGraph',{code:'AltRight',ctrlKey:true,altKey:true});assert.equal(state(),'off');
    h.$('before-plus').dispatch('click',{ctrlKey:true,altKey:true});await h.settle();assert.equal(f.groups(),0);
    h.key('Alt',{code:'AltLeft',altKey:true});eventOn(h,'blur');assert.equal(state(),'off');
    h.key('Alt',{code:'AltRight',altKey:true});h.$('open-help').click();assert.equal(state(),'off');
    h.key('Escape');assert.equal(state(),'off');
    h.key('Alt',{code:'AltLeft',altKey:true});h.document.hidden=true;eventOn(h,'visibilitychange');
    assert.equal(state(),'off');assert.equal(f.groups(),0);
  }finally{h.dispose();}
  for(const name of ['keydown','keyup','blur','visibilitychange'])assert.equal(h.listeners.get(name).length,0);
});
test('A missed keyup cannot turn an ordinary click into Smart Shift',async()=>{
  const f=round2Fixture(),l=f.comp.layer(1),h=harness(f,{fresh:true});
  try{
    await h.settle();
    l.selectedProperties=[l.property(1)];l.selectedProperties[0].selectedKeys=[2];
    h.key('Alt',{code:'AltLeft',altKey:true});
    h.$('after-plus').dispatch('click',{altKey:false});await h.settle();
    assert.equal(f.groups(),1);assert.equal(l.outPoint,6.5);
  }finally{h.dispose();}
});
test('The comp target follows scope and refresh. Missing or stale information has no badge',async()=>{
  const f=round2Fixture(),l=f.comp.layer(2);
  l.selected=false;l.selectedProperties=[l.property(1)];
  const h=harness(f,{fresh:true}),badge=()=>h.$('smart-target');
  try{
    await h.settle();assert.equal(badge().getAttribute('data-target'),'layers');
    scope(h,'all');assert.equal(badge().getAttribute('data-target'),'keys');
    assert.match(badge().getAttribute('aria-label'),/Selected Keys/);
    scope(h,'selected');assert.equal(badge().getAttribute('data-target'),'layers');
    f.comp.layer(1).selected=false;h.$('refresh').click();await h.settle();
    assert.equal(badge().hidden,true);
    scope(h,'auto');assert.equal(badge().getAttribute('data-target'),'keys');
    while(f.comp.numLayers<25)f.addLayer(1,8).selected=false;
    h.$('refresh').click();await h.settle();
    assert.equal(badge().hidden,true);assert.equal(badge().getAttribute('aria-label'),'');
    f.comp.layer(2).selected=true;h.$('refresh').click();await h.settle();
    assert.equal(badge().hidden,false);
    f.app.project.activeItem=null;h.$('refresh').click();await h.settle();
    assert.equal(badge().hidden,true);assert.equal(f.groups(),0);
  }finally{h.dispose();}
});
test('A missing :focus-visible selector in old CEF does not break keyboard discovery',async()=>{
  const h=harness(round2Fixture(),{fresh:true});
  try{
    await h.settle();
    const b=h.$('after-plus'),match=b.matches.bind(b);
    b.matches=s=>{if(s===':focus-visible')throw Error('unsupported selector');return match(s);};
    b.dispatch('focus');assert.equal(h.$('smart-shift-cue').hidden,false);
    b.dispatch('blur');assert.equal(h.$('smart-shift-cue').hidden,true);
  }finally{h.dispose();}
});
for(const language of ['en','ru'])test('The inline and modal limit summaries agree for a mixed plan · '+language,async()=>{
  const f=round2Fixture(),l=f.comp.layer(1);
  l.source.duration=6+2/24;f.comp.layer(2).source.duration=8;l.keys[2].time=5;
  const h=harness(f,{fresh:true,savedPreferences:{version:4,language,autoRefresh:false,frames:5}});
  try{
    await h.settle();h.$('after-plus').focus();preview(h);await h.settle();
    const ru=language==='ru';
    assert.match(h.$('offset-plan').textContent,ru?/1 огран\. · 1 пропуск$|1 огран\. · 1 пропуск[^о]/:/1 limited · 1 skipped/);
    offsetDetails(h);
    const inline=h.$('plan-media-limit').textContent;
    h.$('expand-offset-plan').click();assert.equal(h.$('offset-plan').hidden,true);
    assert.equal(h.document.querySelectorAll('#plan-media-limit').length,1);
    assert.equal(h.$('plan-media-limit').textContent,inline);
    assert.match(inline,ru?/1 слой ограничен исходником/:/1 layer limited by source/);
    assert.equal(h.$('apply-preview').getAttribute('aria-describedby'),'plan-media-limit');
    assert.match(h.$('dialog-body').textContent,ru?/Без запаса исходника: 1/:/Insufficient source handles: 1/);
    assert.equal(f.groups(),0);
    const apply=h.$('apply-preview');
    apply.click();apply.click();await h.settle();
    assert.equal(f.groups(),1);assert.equal(f.undo(),0);
    assert.equal(Math.round(l.outPoint*24),146);assert.equal(Math.round(l.keys[2].time*24),122);
  }finally{h.dispose();}
});
test('An expanded plan without a clamp has no orphaned description, and moving the cursor invalidates it',async()=>{
  const f=round2Fixture(),h=harness(f,{fresh:true});
  try{
    await h.settle();preview(h);await h.settle();h.$('expand-offset-plan').click();
    assert.equal(h.$('plan-media-limit'),null);
    assert.equal(h.$('apply-preview').getAttribute('aria-describedby'),null);
    f.comp.time+=1;h.$('apply-preview').click();await h.settle();
    assert.equal(f.groups(),0);assert.equal(f.writes(),0);
    assert.match(h.$('status').textContent,/expired|preview again/i);
  }finally{h.dispose();}
});
test('Zero-handle layers never appear as clamped, and a no-op remains disabled in both plan views',async()=>{
  const f=round2Fixture();
  for(const layer of f.comp.items)layer.source.duration=layer.outPoint;
  const h=harness(f,{fresh:true});
  try{
    await h.settle();preview(h);await h.settle();
    assert.equal(h.$('apply-preview').disabled,true);
    h.$('expand-offset-plan').click();
    assert.equal(h.$('plan-media-limit'),null);
    assert.equal(h.$('apply-preview').disabled,true);
    assert.match(h.$('dialog-body').textContent,/Insufficient source handles: 2/);
    assert.equal(f.groups(),0);
  }finally{h.dispose();}
});
test('Held G, a composing Enter and Ctrl+K inside an editor do not trigger commands on RU layouts',async()=>{
  const f=hostScene(),h=harness(f,{fresh:true});
  try{
    await h.settle();
    h.key('п',{code:'KeyG',repeat:true});await h.settle();assert.equal(f.groups(),0);
    h.key('л',{code:'KeyK',ctrlKey:true,target:h.$('frames')});assert.equal(h.$('overlay').hidden,true);
    h.key('л',{code:'KeyK',ctrlKey:true});
    const search=h.$('palette-search');search.value='close gap';search.dispatch('input');
    search.dispatch('keydown',{key:'Enter',isComposing:true});
    search.dispatch('keydown',{key:'Enter',keyCode:229});
    search.dispatch('keydown',{key:'Enter',repeat:true});
    await h.settle();assert.equal(f.groups(),0);assert.equal(h.$('overlay').hidden,false);
    h.key('Escape',{isComposing:true});assert.equal(h.$('overlay').hidden,false);
    h.key('Escape');h.key('п',{code:'KeyG'});await h.settle();assert.equal(f.groups(),1);
  }finally{h.dispose();}
});
test('A delayed clipboard promise leaves a newer Paste draft, feedback and keyboard focus intact',async()=>{
  let finish;
  const h=harness(round2Fixture(),{fresh:true,syncCopy:false,clipboard:{writeText:()=>new Promise(resolve=>{finish=resolve;})}});
  try{
    await h.settle();h.$('open-settings').click();settingsTab(h,'data');
    h.$('copy-settings').click();h.$('paste-settings').click();
    const field=h.$('settings-json');field.value='{"frames":55}';field.dispatch('input');
    finish();await h.settle();
    assert.equal(field.hidden,false);assert.equal(field.readOnly,false);
    assert.equal(field.value,'{"frames":55}');assert.equal(h.document.activeElement,field);
    assert.equal(h.$('copy-settings-status').textContent,'');
  }finally{h.dispose();}
});
test('Unsaved preferences are marked in copied settings and appearance after a failed save',async()=>{
  const h=harness(round2Fixture(),{fresh:true});
  try{
    await h.settle();
    h.ctx.localStorage.setItem=()=>{throw Error('Disk full');};
    h.$('frame-plus').click();h.$('open-settings').click();await h.until(()=>h.$('settings-status').textContent==='Disk full');
    h.$('copy-appearance').click();settingsTab(h,'data');h.$('copy-settings').click();
    assert.deepEqual(h.copies.map(s=>JSON.parse(s).saved),[false,false]);
    assert.equal(JSON.parse(h.copies[1]).values.frames,13);
  }finally{h.dispose();}
});
test('Concurrent local defaults survive factory reset and the current frame step is retained',async()=>{
  const h=harness(round2Fixture(),{fresh:true});
  try{
    await h.settle();h.$('frame-plus').click();h.$('open-settings').click();settingsTab(h,'data');
    h.storage.set('frameflow.customDefaults.v1','{"version":4,"frames":42}');
    h.$('restore-factory-defaults').click();
    assert.match(h.$('defaults-status').textContent,/another panel/);
    assert.equal(h.$('frames').value,'13');
    assert.equal(JSON.parse(h.storage.get('frameflow.customDefaults.v1')).frames,42);
  }finally{h.dispose();}
});
test('Inactive AE view clears stale guard badge and marker reference context',async()=>{
  const f=hostScene(),source=f.comp.layer(2),property=source.property;
  f.comp.layer(1).hasAudio=true;
  source.property=id=>id==='ADBE Marker'?{numKeys:1,keyTime:()=>5}:property(id);
  const h=harness(f,{fresh:true});
  try{
    await h.settle();
    viaPalette(h,'Marker reference');await h.settle();
    h.$('set-marker-reference').click();await h.settle();
    assert.equal(h.$('offset-context').hidden,false);
    assert.equal(h.$('offset-context').classList.contains('has-guard'),true);
    assert.match(h.$('offset-context').textContent,/Guard · 1/);
    assert.match(h.$('offset-context').textContent,/Markers · /);
    const origActive=f.ctx.app.project.activeItem;
    f.ctx.app.project.activeItem=null;
    h.$('refresh').click();
    await h.settle();
    assert.equal(h.$('connection').textContent,'Idle');
    assert.equal(h.$('offset-context').hidden,true);
    assert.equal(h.$('offset-context').classList.contains('has-guard'),false);
    assert.doesNotMatch(h.$('offset-context').textContent,/Guard|Markers/);
    f.ctx.app.project.activeItem=origActive;
  }finally{h.dispose();}
});
