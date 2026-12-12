'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const {fixture}=require('./host-fixture.cjs');
const M=require('../extension/js/model.js');
const B=require('../extension/js/bridge.js');
const offset=(f,extra={})=>f.call({op:'offset',live:true,scope:'auto',mode:'offset',frames:5,region:'after',
  direction:1,compMarkers:false,mediaPolicy:'skip',smart:true,preview:true,...extra});
const apply=(f,d)=>f.call({op:'applyPreview',token:d.state.token,previewId:d.preview.id});
const idle=f=>assert.deepEqual([f.groups(),f.writes(),f.undo()],[0,0,0]);

test('Hints are optional snapshot metadata and never walk a property tree or read values',()=>{
  const f=fixture(),l=f.comp.layer(1),p=l.property(1),s=f.state();
  assert.equal(s.hasSelectedKeys,false);
  let reads=0;
  p.selectedKeys=[2];l.selectedProperties=[p];
  p.keyValue=p.keySelected=l.property=()=>{reads++;throw Error('expensive read');};
  const next=f.state();
  assert.equal(next.hasSelectedKeys,true);
  assert.equal(next.hasSelectedKeysInSelection,true);
  assert.equal(next.token,s.token);
  assert.equal(next.cursorToken,s.cursorToken);
  assert.equal(reads,0);
  idle(f);
});
test('Auto and All hints can disagree, then agree after the selection changes',()=>{
  const f=fixture(),l=f.comp.layer(2);
  l.selected=false;l.selectedProperties=[l.property(1)];
  const s=f.state();
  assert.equal(s.hasSelectedKeys,true);
  assert.equal(s.hasSelectedKeysInSelection,false);
  f.comp.layer(1).selected=false;
  const next=f.state();
  assert.equal(next.hasSelectedKeys,true);
  assert.equal(Object.hasOwn(next,'hasSelectedKeysInSelection'),false);
  l.keys[1].selected=false;assert.equal(f.state().hasSelectedKeys,false);
  idle(f);
});
test('An oversized composition can still supply an exact hint for a small selection',()=>{
  const f=fixture(),l=f.comp.layer(1);
  while(f.comp.numLayers<25)f.addLayer(0,5);
  let accesses=0;
  for(const a of f.comp.items.slice(1))Object.defineProperty(a,'selectedProperties',{get(){accesses++;return [];}});
  assert.equal(f.state().hasSelectedKeys,undefined);
  for(const a of f.comp.items.slice(1))a.selected=false;
  const s=f.state();
  assert.equal(s.hasSelectedKeys,undefined);
  assert.equal(s.hasSelectedKeysInSelection,false);
  l.selectedProperties=[l.property(1)];
  assert.equal(f.state().hasSelectedKeys,true);
  assert.equal(accesses,0);
  idle(f);
});
for(const [name,n,props,fallback] of [['selected properties',1,33,false],['native key count',513,1,false],['keySelected fallback',17,1,true]]){
  test('Budget exhausted on '+name+' means unknown, never a false Layers hint',()=>{
    const f=fixture(),l=f.comp.layer(1);
    let touches=0;
    const p={propertyType:1,numKeys:n,keySelected(){touches++;return true;}};
    if(!fallback)Object.defineProperty(p,'selectedKeys',{get(){touches++;return [1];}});
    l.selectedProperties=Array(props).fill(p);
    const s=f.state();
    assert.equal(Object.hasOwn(s,'hasSelectedKeys'),false);
    assert.equal(Object.hasOwn(s,'hasSelectedKeysInSelection'),false);
    assert.equal(touches,0);idle(f);
  });
}
test('An unreadable native selection keeps a read useful but cannot broaden a live Smart Shift',()=>{
  const f=fixture(),l=f.comp.layer(1),p=l.property(1);
  l.selectedProperties=[p];Object.defineProperty(p,'selectedKeys',{get(){throw Error('Selection unavailable');}});
  assert.equal(f.state().hasSelectedKeys,undefined);
  const r=offset(f,{preview:false});
  assert.equal(r.ok,false);assert.match(r.error.message,/Selection unavailable/);idle(f);
});
test('Property groups and separated leaders do not count as selected keyframes',()=>{
  const f=fixture(),l=f.comp.layer(1);
  l.selectedProperties=[{propertyType:2,numKeys:1,selectedKeys:[1]},
    {propertyType:1,isSeparationLeader:true,dimensionsSeparated:true,numKeys:2,selectedKeys:[2]}];
  assert.equal(f.state().hasSelectedKeys,false);idle(f);
});
test('Smart Shift checks the actual selection on a large comp even if the snapshot omitted the hint',()=>{
  const f=fixture(),l=f.comp.layer(1),p=l.property(1);
  while(f.comp.numLayers<25)f.addLayer(0,5);
  l.selectedProperties=[p];p.selectedKeys=[2];
  assert.equal(f.state().hasSelectedKeys,undefined);
  const d=offset(f).data;
  assert.equal(d.preview.mode,'selectedKeys');
  assert.equal(d.preview.counts.changes,0,'The selected key is Before. After must not shift edges.');
  idle(f);
});
for(const startSelected of [false,true])test('Captured Smart Shift rejects a changed key selection before Undo, initially selected = '+startSelected,()=>{
  const f=fixture(),l=f.comp.layer(1),p=l.property(1);
  f.comp.time=1.5;
  if(startSelected){l.selectedProperties=[p];p.selectedKeys=[2];}
  const d=offset(f).data;
  assert.ok(d.preview.counts.changes>0);idle(f);
  // A property outside the previewed target set gains a key selection.
  const other=f.comp.layer(2),q=other.property(1);
  other.selectedProperties=[q];q.selectedKeys=[2];
  assert.equal(f.state().token,d.state.token);
  const r=apply(f,d);
  assert.ok(r.data.failure,r.data.report);
  assert.match(r.data.failure.error.message,/Smart Shift selection changed/);
  idle(f);
});
test('Stable Smart Shift preview survives hint reads, applies once, and preserves both edges',()=>{
  const f=fixture(),l=f.comp.layer(1),p=l.property(1);
  l.selectedProperties=[p];p.selectedKeys=[2];f.comp.time=1.5;
  const d=offset(f).data;
  assert.equal(f.state().hasSelectedKeys,true);
  assert.equal(apply(f,d).data.result.ok,true);
  assert.equal(apply(f,d).ok,false);
  assert.deepEqual(l.keys.map(k=>Math.round(k.time*24)),[24,53,72]);
  assert.deepEqual([l.inPoint,l.outPoint,f.groups(),f.undo()],[0,6,1,0]);
});
test('Clamped and skipped counts remain separate on preview, Apply and diagnostics',()=>{
  const f=fixture(),a=f.comp.layer(1),b=f.comp.layer(2);
  a.source.duration=6+2/24;b.source.duration=8;a.keys[2].time=5;
  const d=offset(f,{smart:false}).data,c=d.preview.counts;
  assert.deepEqual([c.mediaClamped,c.mediaSkipped,c.changes,d.warning],[1,1,1,true]);idle(f);
  assert.match(d.message,/limited by source: 1/i);
  const result=apply(f,d).data.result;
  assert.deepEqual([result.mediaClamped,result.mediaSkipped],[1,1]);
  assert.deepEqual([Math.round(a.outPoint*24),Math.round(a.keys[2].time*24),b.outPoint],[146,122,8]);
  assert.equal(f.undo(),0);
});
test('AE names round-trip through ASCII escapes for surrogate pairs and unmatched code units',()=>{
  const f=fixture();
  const name='Кадр \ud83c\udfac\u2028\ud800 \udc00 "A"';
  f.comp.name=name;
  const raw=f.ctx.$.global.FrameFlowCEP.dispatch(encodeURIComponent(JSON.stringify({version:B.VERSION,id:'read:unicode',data:{op:'read'}})));
  assert.doesNotMatch(raw,/[\ud800-\udfff\u2028]/);
  assert.equal(JSON.parse(raw).data.state.name,name);idle(f);
});
test('Malformed op types and field names spanning two schema slots fail before a write',()=>{
  const f=fixture();
  for(const extra of [{op:['offset']},{'op||token':true},{'frames|':2},{'':false}]){
    const r=offset(f,{preview:false,...extra});
    assert.equal(r.ok,false);
  }
  idle(f);
});
test('Bootstrap keeps stage, line and readable diagnostics when native UTF-16 is truncated',async()=>{
  const f=fixture({unloaded:true,loadError:Object.assign(Error('Missing \ud800 file'),{line:84})});
  const b=B.createCEP({getSystemPath:()=>'/FrameFlow',evalScript(script,cb){cb(vm.runInContext(script,f.ctx));}});
  try{await assert.rejects(b.call({op:'read'}),e=>e.code==='BOOT_HOST'&&e.stage==='load'&&+e.host.line===84&&/Missing .* file/.test(e.message));}
  finally{b.dispose();}
});
for(const [label,payload] of [['array',[]],['no snapshot',{message:'OK'}],['wrong version',{state:{version:'0',token:'x',layers:[]}}],['false idle',{inactive:true}]]){
  test('A write reply with '+label+' fails closed, without replay or silent confirmation',async()=>{
    const f=fixture();let malformed=false;
    const b=B.createCEP({getSystemPath:()=>'/FrameFlow',evalScript(script,cb){
      const raw=vm.runInContext(script,f.ctx);
      if(malformed&&script.startsWith('$.global.'))cb(JSON.stringify({...JSON.parse(raw),data:payload}));else cb(raw);
    }});
    try{
      const s=(await b.call({op:'read'})).state;
      malformed=true;
      const edit={op:'offset',token:s.token,frames:2,region:'after',direction:1,scope:'all',mode:'offset',compMarkers:false};
      await assert.rejects(b.call(edit),e=>e.code==='RPC_DATA');
      assert.equal(b.uncertain,true);assert.equal(b.needsReconnect,true);
      await assert.rejects(b.call(edit));assert.equal(f.groups(),1);
      malformed=false;await b.call({op:'read'});
      assert.equal(b.uncertain,false);assert.equal(f.groups(),1);assert.equal(f.undo(),0);
    }finally{b.dispose();}
  });
}
test('Local defaults protect malformed bytes and concurrent changes during save and reset',()=>{
  for(const corrupt of [true,false]){
    let raw=corrupt?'{bad':null,writes=0;
    const s=M.defaultsStorage({getItem:()=>raw,setItem(){writes++;},removeItem(){writes++;}});
    assert.equal(!!s.load().error,corrupt);
    if(!corrupt)raw=JSON.stringify({...M.defaults,frames:99});
    assert.throws(()=>s.save(M.defaults));assert.throws(()=>s.clear());assert.equal(writes,0);
  }
});
test('A silent defaults removal failure is observable and recoverable',()=>{
  let raw=null,canDelete=false;
  const s=M.defaultsStorage({getItem:()=>raw,setItem:(key,v)=>{raw=v;},removeItem(){if(canDelete)raw=null;}});
  s.load();s.save({...M.defaults,frames:7});
  assert.throws(()=>s.clear(),/removal/);
  assert.equal(s.load().value.frames,7);
  canDelete=true;s.clear();assert.equal(s.load().value,null);
});
test('Wrapped settings validate all field names before constructing a partial merge',()=>{
  const values=JSON.parse('{"frames":8,"__proto__":{"frames":100}}');
  assert.throws(()=>M.parseImportedSettings({type:'FrameFlow settings',version:4,values}),/параметр/);
  assert.equal(M.parseImportedSettings({type:'FrameFlow settings',version:4,values:{spacing:0,motion:false}}).prefs.spacing,0);
});
