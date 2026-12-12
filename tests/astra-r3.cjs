'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {fixture}=require('./host-fixture.cjs');
const M=require('../extension/js/model.js');
const req={mode:'offset',scope:'selected',region:'after',direction:1,frames:6,compMarkers:false};
const preview=(f,extra={})=>f.action('offset',{...req,preview:true,cascade:true,...extra});
const apply=(f,d)=>f.call({op:'applyPreview',token:d.state.token,previewId:d.preview.id});
function scene(){
  const f=fixture(),child=fixture().comp;
  Object.setPrototypeOf(child,f.ctx.CompItem.prototype);
  Object.assign(child,{id:20,name:'Inside',frameDuration:1/30,usedIn:[f.comp]});
  child.items.length=1;
  child.layer(1).id=303;
  Object.assign(f.comp.layer(1),{stretch:200,source:child});
  f.comp.time=0;
  return {f,child,layer:f.comp.layer(1)};
}
test('Whole cascade translates trim and source exactly once across clocks, with one Undo and one-shot Apply',()=>{
  const {f,child,layer}=scene();
  const result=preview(f);
  assert.equal(result.ok,true,JSON.stringify(result.error));
  const d=result.data;
  assert.equal(d.preview.blocked,false,JSON.stringify(d.preview));
  assert.deepEqual(d.preview.nestedSources,[{name:'Inside',id:20,depth:1}]);
  assert.deepEqual(d.preview.targets[0].keySpan,[1,3,1.25,3.25]);
  assert.equal(d.preview.targets[0].layerLabel,8);
  assert.equal(f.writes(),0);
  const a=apply(f,d);
  assert.ok(a.data?.result?.ok,JSON.stringify(a.data?.failure||a.error));
  assert.equal(layer.startTime,0);
  assert.deepEqual([layer.inPoint,layer.outPoint],[.25,6.25]);
  assert.equal(layer.keys[1].time,2.25);assert.equal(child.layer(1).keys[1].time,2.125);
  assert.equal(child.layer(1).startTime,.125);
  assert.equal(apply(f,d).ok,false);
  assert.equal(f.groups(),1);assert.equal(f.undo(),0);
});
test('Before cascade with safe head handles, and crossing-layer nested keys',()=>{
  const {f,layer,child}=scene();
  f.comp.time=8;layer.inPoint=1;
  const d=preview(f,{region:'before',direction:-1,mode:'layers'}).data;
  assert.ok(apply(f,d).data.result?.ok,JSON.stringify(d.preview));
  assert.equal(layer.inPoint,.75);assert.equal(child.layer(1).keys[0].time,.875);
  f.comp.time=4;
  const next=preview(f).data;assert.ok(apply(f,next).data.result?.ok);
  assert.deepEqual(child.layer(1).keys.map(k=>k.time),[.875,1.875,3]);
});
test('No direct cascade, untrusted flags, time remap, partial window, external usage or guarded descendant',()=>{
  const {f,layer,child}=scene();
  for(const opt of [{preview:false},{cascade:1},{protectShy:42},{protectAudio:'no'}])assert.equal(preview(f,opt).ok,false);
  layer.timeRemapEnabled=true;assert.equal(preview(f).ok,false);layer.timeRemapEnabled=false;
  layer.outPoint=24;
  assert.equal(preview(f,{mediaPolicy:'skip'}).data.preview.blocked,true);
  layer.outPoint=6;child.layer(1).hasAudio=true;
  const blocked=preview(f).data;assert.equal(blocked.preview.blocked,true);
  assert.equal(apply(f,blocked).data.failure.ok,false);
  child.layer(1).hasAudio=false;
  f.comp.layer(2).source=child;
  assert.match(preview(f).error.message,/outside/);assert.equal(f.groups(),0);
});
test('Guard captures shy, audio and locked layers and forces a preview on a live shift',()=>{
  for(const field of ['hasAudio','shy','locked']){
    const f=fixture(),l=f.comp.layer(1);l[field]=true;
    const d=f.call({op:'offset',...req,live:true,skipLocked:true}).data;
    assert.equal(f.groups(),0);assert.equal(d.preview.counts.skipped,1);
    assert.equal(d.preview.guard[field==='hasAudio'?'audio':field],1);
    const old=l.outPoint;assert.equal(apply(f,d).data.result.ok,true);assert.equal(l.outPoint,old);
    assert.equal(f.comp.layer(2).outPoint,8.25);
  }
});
test('Explicit audio opt-in still needs review. Stale guard or nested timing invalidates captured plan',()=>{
  const {f,child,layer}=scene();
  layer.hasAudio=true;
  const d=f.action('offset',{...req,protectAudio:false}).data;
  assert.equal(d.preview.guard.protectAudio,false);assert.equal(f.groups(),0);
  layer.shy=true;assert.equal(apply(f,d).ok,false);
  layer.shy=false;layer.hasAudio=false;
  const next=preview(f).data;child.layer(1).shy=true;
  assert.equal(apply(f,next).data.failure.ok,false);assert.equal(f.groups(),0);
});
test('Cascade failure after parent write recovers parent and closes Undo',()=>{
  const {f,child,layer}=scene(),d=preview(f).data;
  const before=layer.keys.map(k=>k.time);
  let once=true;
  const native=f.app.beginUndoGroup;
  f.app.beginUndoGroup=()=>{native();const prop=child.layer(1).property(1),value=prop.keyTime;
    prop.keyTime=i=>{if(once){once=false;throw Error('interrupted');}return value(i);};};
  const r=apply(f,d);
  assert.equal(r.data.failure.ok,false);assert.equal(layer.inPoint,0);
  assert.deepEqual(layer.keys.map(k=>k.time),before);assert.equal(f.undo(),0);assert.equal(f.groups(),1);
});
test('Existing v4 settings inherit safe guard defaults. Snapshot preserves false and zero.',()=>{
  assert.equal(M.validate({version:4}).cascade,false);
  const prefs=M.validate({version:4,cascade:true,protectShy:false,spacing:0});
  assert.equal(prefs.protectAudio,true);
  assert.deepEqual(M.parseImportedSettings(M.snapshotSettings(prefs)).prefs,prefs);
  assert.throws(()=>M.validate({version:4,cascade:'yes'}));
});
