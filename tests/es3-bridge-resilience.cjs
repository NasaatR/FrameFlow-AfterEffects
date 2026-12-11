'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm');
const B=require('../extension/js/bridge.js'),{fixture}=require('./host-fixture.cjs');
function cep(f){return {getSystemPath:()=> 'file:///C:/Users/%D0%A2%D0%B5%D1%81%D1%82/FrameFlow',evalScript(script,cb){cb(vm.runInContext(script,f.ctx));}};}
const small={bootTimeout:100,timeout:100,readRetryDelays:[5,5]};
test('transient RPC_EMPTY on read retries cleanly without dropping offline, while mutations never retry',async()=>{
  const f=fixture({unloaded:true}),c=cep(f);
  let emptyReadsRemaining=2, readAttempts=0, moveAttempts=0, failMoveEmpty=false;
  const b=B.createCEP({...c,evalScript(script,cb){
    if(script.startsWith('$.global.FrameFlowCEP.dispatch')){
      const req=JSON.parse(decodeURIComponent(script.slice(script.indexOf('("')+2,-2)));
      if(req.data.op==='read'){
        readAttempts++;
        if(readAttempts>1&&emptyReadsRemaining>0){emptyReadsRemaining--;cb('EvalScript error.');return;}
      }
      if(req.data.op==='move'){
        moveAttempts++;
        if(failMoveEmpty){cb('');return;}
      }
    }
    c.evalScript(script,cb);
  }},small);
  try{
    const first=await b.call({op:'read'});
    assert.equal(b.connected,true);
    const recovered=await b.call({op:'read'});
    assert.equal(recovered.state.version,B.VERSION);
    assert.equal(readAttempts,4);
    assert.equal(b.connected,true);
    assert.equal(b.uncertain,false);
    assert.equal(b.needsReconnect,false);
    failMoveEmpty=true;
    await assert.rejects(b.call({op:'move',token:first.state.token,ids:[101],deltaFrames:6}),e=>e.code==='RPC_EMPTY');
    assert.equal(moveAttempts,1);
    assert.equal(b.connected,false);
    assert.equal(b.needsReconnect,true);
  }finally{b.dispose();}
});
test('persistent RPC_EMPTY on read exhausts retries and marks panel offline cleanly',async()=>{
  const f=fixture({unloaded:true}),c=cep(f);
  let dropAllReads=false, readAttempts=0;
  const b=B.createCEP({...c,evalScript(script,cb){
    if(dropAllReads&&script.startsWith('$.global.FrameFlowCEP.dispatch')){readAttempts++;cb('');return;}
    c.evalScript(script,cb);
  }},small);
  try{
    await b.call({op:'read'});
    dropAllReads=true;
    await assert.rejects(b.call({op:'read'}),e=>e.code==='RPC_EMPTY');
    assert.equal(readAttempts,3);
    assert.equal(b.connected,false);
    assert.equal(b.needsReconnect,true);
  }finally{b.dispose();}
});
