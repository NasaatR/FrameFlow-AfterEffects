'use strict';
// A separate context keeps CEP clipboard stubs and guard fixtures out of other dock tests.
const path=require('node:path');
const vm=require('node:vm');
const fs=require('node:fs');
const crypto=require('node:crypto');
const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const {fixture}=require('../tests/host-fixture.cjs');
const root=path.resolve(__dirname,'..'), output=path.join(root,'artifacts');
const sourceHashes={};
function hash(file){return crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex');}
for(const file of ['extension/index.html','extension/css/panel.css',...fs.readdirSync(path.join(root,'extension/js')).map(f=>'extension/js/'+f),'extension/jsx/host.jsx','tests/host-fixture.cjs','tools/browser-guard.cjs'])sourceHashes[file]=hash(file);
fs.mkdirSync(output,{recursive:true});
const screenshot=(page,name)=>page.screenshot({path:path.join(output,name+'.png')});
const pageErrors=[], checks=[];
async function check(name,run){await run();assert.deepEqual(pageErrors,[]);checks.push({name,status:'pass'});}
(async()=>{
  const report=path.join(output,'browser-guard.json');
  fs.rmSync(report,{force:true});
  const browser=await chromium.launch({headless:true,executablePath:process.env.FRAMEFLOW_CHROMIUM||undefined});
  const browserVersion=browser.version();
  try{
    await check('Guarded live shift and clipboard snapshot round trip in the minimum dock',async()=>{
      const c=await browser.newContext({viewport:{width:320,height:280},reducedMotion:'reduce'});
      try {
        const panel=await c.newPage(),f=fixture(),find=id=>panel.locator('#'+id);
        panel.on('pageerror',e=>pageErrors.push(e.message));
        f.comp.layer(1).hasAudio=true;f.comp.layer(1).shy=true;
        await panel.exposeFunction('__guardHost',script=>vm.runInContext(script,f.ctx));
        await panel.addInitScript(()=>{
          window.__adobe_cep__={getSystemPath:()=>'/test/FrameFlow',evalScript(script,cb){window.__guardHost(script).then(cb);}};
          let saved='';
          // Exercise the Clipboard API fallback inside CEP without reading the OS clipboard.
          const exec=document.execCommand.bind(document);
          document.execCommand=(command,...args)=>command==='copy'?false:exec(command,...args);
          Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{saved=text;},readText:async()=>saved}});
        });
        await panel.goto('file://'+path.join(root,'extension/index.html'));
        await panel.waitForSelector('#offset-context.has-guard');
        await find('offset-context').hover();
        const guardHover=await find('offset-context').evaluate(el=>({bg:getComputedStyle(el).backgroundColor,fg:getComputedStyle(el).color}));
        assert.deepEqual(guardHover,{bg:'rgb(255, 207, 119)',fg:'rgb(55, 32, 0)'});
        await panel.mouse.down();
        const guardActive=await find('offset-context').evaluate(el=>({bg:getComputedStyle(el).backgroundColor,fg:getComputedStyle(el).color}));
        await panel.mouse.move(0,0);
        await panel.mouse.up();
        assert.deepEqual(guardActive,{bg:'rgb(255, 207, 119)',fg:'rgb(55, 32, 0)'});
        await find('after-plus').click();
        await panel.waitForSelector('.guard-pills');
        assert.match(await panel.locator('.guard-pills').innerText(),/Audio 1/);
        assert.equal(f.groups(),0);
        await screenshot(panel,'guard-minimum');
        await find('close-offset-plan').click();
        await find('open-settings').click();
        await find('tab-workflow').click();
        const cascade=panel.locator('#settings-workflow [data-toggle="cascade"]');
        assert.equal(await cascade.isChecked(),false);
        await cascade.check();
        await find('tab-data').click();
        await find('copy-settings').click();
        await panel.waitForFunction(async()=>Boolean(await navigator.clipboard.readText()));
        const copied=await panel.evaluate(async()=>JSON.parse(await navigator.clipboard.readText()));
        assert.equal(copied.values.cascade,true);
        await find('tab-workflow').click();
        await cascade.uncheck();
        await find('tab-data').click();
        await find('import-clipboard').click();
        await panel.waitForFunction(()=>document.querySelector('#copy-settings-status').textContent.includes('applied'));
        await find('tab-workflow').click();
        assert.equal(await cascade.isChecked(),true);
        assert.ok(await find('dialog-body').evaluate(n=>n.scrollWidth<=n.clientWidth+1));
        assert.equal(f.groups(),0);
      }finally{await c.close();}
    });
  } finally {await browser.close();}
  for(const file of Object.keys(sourceHashes))assert.equal(hash(file),sourceHashes[file],'Source changed during UI run: '+file);
  const result={version:require('../package.json').version,host:'Simulated AE/CEP and clipboard',engine:'Chromium',
    browserVersion,checks,sourceHashes,status:'pass',passed:checks.length,failed:0,screenshots:['guard-minimum.png']};
  fs.writeFileSync(report,JSON.stringify(result,null,2)+'\n');
  console.log('Guard and clipboard UI passed in Chromium '+browserVersion);
})().catch(error=>{console.error(error);process.exitCode=1;});
