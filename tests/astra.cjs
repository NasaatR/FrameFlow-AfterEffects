'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {fixture}=require('./host-fixture.cjs');
const model=require('../extension/js/model.js');
const bridge=require('../extension/js/bridge.js');
const vm=require('node:vm');
const shift=(f,overrides={})=>f.call({op:'offset',live:true,scope:'selected',mode:'offset',frames:5,region:'after',direction:1,mediaPolicy:'skip',compMarkers:false,...overrides});
const frames=(f,n)=>Math.round(n/f.comp.frameDuration*1000)/1000;

for(const region of ['before','after']) for(const direction of [1,-1]){
  test('Smart shift • crossing edge, marker, CTI key and whole layer • '+region+' '+direction,()=>{
    const f=fixture(), l=f.comp.layer(1),whole=f.comp.layer(2),fd=f.comp.frameDuration;
    l.inPoint=1;l.outPoint=8;l.keys.forEach((k,i)=>k.time=[2,4,6][i]);
    const carrier=f.addLayer(0,8);carrier.selected=false;
    const mark=carrier.property(1),prop=l.property(1);
    carrier.keys.splice(0,3,...[2,5].map((time,i)=>({time,value:{comment:String(i),duration:0,protectedRegion:false,getParameters(){return {};}},selected:false})));
    Object.assign(mark,{matchName:'ADBE Marker',propertyValueType:f.ctx.PropertyValueType.MARKER,propertyIndex:2,propertyGroup:()=>l});
    l.numProperties=2;l.property=k=>(k===2||k==='ADBE Marker')?mark:prop;
    const before=region==='before',d=direction*5;
    whole.inPoint=before?1:6;whole.outPoint=before?3:8;
    const r=shift(f,{region,direction});
    assert.equal(r.data.result?.ok,true,r.data.report);
    assert.deepEqual([l.startTime,l.inPoint,l.outPoint].map(n=>frames(f,n)),[0,24+(before?d:0),192+(before?0:d)]);
    assert.deepEqual(l.keys.map(k=>frames(f,k.time)),[48+(before?d:0),96+(before?0:d),144+(before?0:d)]);
    assert.deepEqual(carrier.keys.map(k=>frames(f,k.time)),[48+(before?d:0),120+(before?0:d)]);
    assert.deepEqual(carrier.keys.map(k=>k.value.comment),['0','1']);
    assert.equal(whole.startTime,fd*d);assert.equal(f.groups(),1);assert.equal(f.undo(),0);
  });
}
for(const region of ['before','after'])test('Finite handle uses the same smaller delta for the edge and animation • '+region,()=>{
  const f=fixture({clampPrecompEdges:true}),l=f.comp.layer(1),before=region==='before',fd=f.comp.frameDuration;
  f.comp.layer(2).selected=false;
  l.inPoint=2*fd;l.outPoint=6;l.keys[2].time=5;
  if(!before)l.source=Object.assign(new f.ctx.CompItem(),{id:7,duration:6+2*fd});
  const r=shift(f,{region,direction:before?-1:1}).data;
  assert.equal(r.result?.ok,true,r.report);
  assert.equal(r.result.mediaClamped,1);assert.equal(r.warning,true);assert.equal(r.result.mediaSkipped,0);
  assert.equal(frames(f,before?l.inPoint:l.outPoint),before?0:146);
  assert.deepEqual(l.keys.map(k=>frames(f,k.time)),before?[22,46,120]:[24,48,122]);
});
test('Scrubbing keeps context identity while a captured plan still checks the cursor',()=>{
  const f=fixture(),s=f.state(),p=shift(f,{preview:true}).data.preview;
  f.comp.time+=0.1;
  assert.equal(f.state().token,s.token);
  assert.equal(f.call({op:'applyPreview',token:s.token,previewId:p.id}).ok,false);
  assert.equal(f.writes(),0);
  f.comp.layer(1).selected=false;assert.notEqual(f.state().token,s.token);
});
test('Remember context defaults on, respects opt-out and migrates legacy edges',()=>{
  assert.equal(model.defaults.rememberContext,true);
  assert.equal(model.startup({version:4,mode:'keys'}).mode,'keys');
  assert.equal(model.startup({version:4,mode:'edges',rememberContext:true}).mode,'offset');
  assert.equal(model.startup({version:4,mode:'keys',rememberContext:false}).mode,'offset');
});
test('A timeout retries only a read, ignoring its late reply',async()=>{
  const f=fixture();let late,reads=0;
  const cep={getSystemPath:()=>'/extension',evalScript(script,cb){
    const out=vm.runInContext(script,f.ctx);
    if(script.startsWith('$.global.')&&++reads===1){late=()=>cb(out);f.comp.time=6;return;}
    cb(out);
  }};
  const b=bridge.createCEP(cep,{timeout:10,readRetryDelays:[2]});
  try {
    const reply=await b.call({op:'read'});late();
    assert.equal(reply.state.time,6);assert.equal(reads,2);assert.equal(b.busy,false);assert.equal(b.uncertain,false);
  } finally {b.dispose();}
});
test('A silently ignored Out write rolls back both the earlier edge and its keys',()=>{
  const f=fixture(),a=f.comp.layer(1),b=f.comp.layer(2);
  a.outPoint=7;b.outPoint=8;a.keys[2].time=5;b.keys[2].time=6;
  const snapshot=()=>f.comp.items.map(l=>[l.inPoint,l.outPoint,l.startTime,l.keys.map(k=>[k.time,k.value,k.selected])]);
  const before=snapshot();
  f.useNativeTime(v=>Math.abs(v-(8+5/24))<1e-8?8:v);
  const r=shift(f).data;
  assert.equal(r.failure?.restored,true,r.report);
  assert.deepEqual(snapshot(),before);assert.equal(f.groups(),1);assert.equal(f.undo(),0);
});
test('Limited footage cannot reduce the requested delta on the next layer',()=>{
  const f=fixture(),l=f.comp.layer(1),other=f.comp.layer(2);
  l.source.duration=6+2/24;l.outPoint=6;l.keys[2].time=5;
  other.outPoint=7;other.keys[2].time=5;
  const r=shift(f).data;
  assert.equal(r.result?.mediaClamped,1,r.report);
  assert.equal(frames(f,other.outPoint),173);
  assert.equal(frames(f,other.keys[2].time),125);
});
test('Fractional-rate clamped source note formats clean frame count without float noise',()=>{
  const f=fixture(),l=f.comp.layer(1);
  f.comp.layer(2).selected=false;
  f.comp.frameDuration=1001/30000;
  l.inPoint=0;l.outPoint=180*f.comp.frameDuration;l.source.duration=182*f.comp.frameDuration;
  f.comp.time=120*f.comp.frameDuration;
  l.keys[0].time=30*f.comp.frameDuration;l.keys[1].time=60*f.comp.frameDuration;l.keys[2].time=150*f.comp.frameDuration;
  const r=shift(f).data;
  assert.equal(r.result?.mediaClamped,1,r.report);
  assert.match(r.report,/applied frames = 2(?:\r?\n|$)/);
  assert.doesNotMatch(r.report,/1\.999999|2\.000000/);
});
test('Panel CSS uses only neutral channel values and no left border',()=>{
  const css=require('node:fs').readFileSync(require.resolve('../extension/css/panel.css'),'utf8');
  assert.doesNotMatch(css,/border-(?:left|inline-start)\b|\bhsla?\(/i);
  const colors=[...css.matchAll(/#([\da-f]{6}|[\da-f]{3})\b/gi)];
  assert.ok(colors.length>0);
  for(const [,hex] of colors){
    const c=hex.length===3?[...hex]:hex.match(/../g);
    assert.equal(new Set(c).size,1,hex);
  }
  for(const [,r,g,b] of css.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/gi)){
    assert.equal(r,g);assert.equal(r,b);
  }
});
