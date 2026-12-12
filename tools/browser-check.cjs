'use strict';
// Real Chromium layout/interaction checks with a simulated AE transport, not an AE execution test.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{fixture}=require('../tests/host-fixture.cjs');
const root=path.resolve(__dirname,'..'),output=path.join(root,'artifacts');fs.mkdirSync(output,{recursive:true});
const results={version:require('../package.json').version,sourceRef:process.env.GITHUB_SHA||'local',engine:'Chromium',host:'simulated AE/CEP fixture; no actual Adobe connection',checks:[],screenshots:[],sourceHashes:{}};
const errors=[];
function hash(file){return crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex');}
for(const file of ['extension/index.html','extension/css/panel.css',...fs.readdirSync(path.join(root,'extension/js')).map(f=>'extension/js/'+f),'extension/jsx/host.jsx',...fs.readdirSync(path.join(root,'src')).filter(f=>f.endsWith('.jsxinc')).map(f=>'src/'+f),'tools/runtime-sources.cjs',...fs.readdirSync(path.join(root,'src/commands')).filter(f=>f.endsWith('.jsxinc')).map(f=>'src/commands/'+f),'tools/command-modules.cjs','tools/build.cjs','tests/host-fixture.cjs','tools/browser-check.cjs'])results.sourceHashes[file]=hash(file);
async function check(name,fn){try{await fn();results.checks.push({name,status:'pass'});}catch(e){results.checks.push({name,status:'fail',message:e.message});errors.push(name+': '+e.message);}}
async function screenshot(page,name){const file=path.join(output,name+'.png');await page.screenshot({path:file});results.screenshots.push(name+'.png');}
function logScreenshot(name){const data=fs.readFileSync(path.join(output,name)).toString('base64');for(let i=0;i<data.length;i+=8000)console.log('FF_SCREENSHOT '+name+' '+Math.floor(i/8000)+' '+data.slice(i,i+8000));}
(async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.FRAMEFLOW_CHROMIUM||undefined});results.browserVersion=browser.version();
  try{
    const context=await browser.newContext({viewport:{width:360,height:290},reducedMotion:'reduce'}),page=await context.newPage(),pageErrors=[];
    page.on('pageerror',e=>pageErrors.push(e.message));
    page.on('console',m=>{if(m.type()==='error')pageErrors.push('console: '+m.text());});
    const host=fixture();host.comp.name='Edit · long composition title';host.comp.items[0].name='Title / animation';host.comp.items[1].name='Scene 02 · animation';host.comp.items[0].inPoint=0;host.comp.items[0].outPoint=2;host.comp.items[1].inPoint=6;host.comp.items[1].outPoint=8;
    let heldPreview=null,holdPreviews=false,heldRead=null,holdReads=false;await page.exposeFunction('__ffHostEval',script=>{if(holdPreviews&&script.includes(encodeURIComponent('"preview":true')))return new Promise(resolve=>{heldPreview=()=>resolve(vm.runInContext(script,host.ctx));});if(holdReads&&script.includes(encodeURIComponent('"op":"read"')))return new Promise(resolve=>{heldRead=()=>resolve(vm.runInContext(script,host.ctx));});return vm.runInContext(script,host.ctx);});
    await page.addInitScript(()=>{window.__adobe_cep__={getSystemPath:()=>'/test/FrameFlow',evalScript(script,cb){window.__ffHostEval(script).then(cb);},getHostEnvironment:()=>JSON.stringify({appSkinInfo:{panelBackgroundColor:{color:{red:24,green:24,blue:26}}}})};});
    await page.goto('file://'+path.join(root,'extension/index.html'));await page.waitForFunction(()=>document.getElementById('connection').textContent==='AE');
    const tool=async(owner,value)=>{
      const trigger=page.locator('#'+owner);
      if(await trigger.getAttribute('aria-expanded')!=='true')await trigger.click();
      await page.locator('#'+owner+'-actions [data-choice="'+value+'"]').click();
    };
    const preview=async(id)=>{
      const control=page.locator('#preview-plan');
      if(await control.getAttribute('aria-pressed')!=='true')await control.click();
      await page.locator('#'+id).click();
    };
    const tab=id=>page.locator('[data-settings-tab="'+id+'"]').click();
    const mode=id=>page.locator('[data-mode="'+id+'"]').click();
    const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
      ['.content','#offset-plan'].every(selector=>{const region=document.querySelector(selector);return region.scrollWidth<=region.clientWidth;}));
    await screenshot(page,'main-dark');
    await check('English default and reduced controls',async()=>{assert.equal(await page.locator('html').getAttribute('lang'),'en');assert.match(await page.locator('#scope').textContent(),/Auto/);assert.equal(await page.locator('[data-mode=offset]').getAttribute('aria-pressed'),'true');for(const selector of ['#preview-toggle','#cti-label','#scope-hint','.shift-label','#menu','select'])assert.equal(await page.locator(selector).count(),0);assert.equal(await page.locator('#before-plus').textContent(),'12');});
    await check('all main commands fit the default 360x290 panel',async()=>{const fit=await page.evaluate(()=>{const box=document.querySelector('.content').getBoundingClientRect(),bottom=Math.max(...[...document.querySelectorAll('.utility-row button')].map(el=>el.getBoundingClientRect().bottom));return {bottom,limit:box.bottom,scroll:document.querySelector('.content').scrollHeight,client:document.querySelector('.content').clientHeight};});assert.ok(fit.bottom<=fit.limit+1,JSON.stringify(fit));});
    for(const width of [320,360,650]){await page.setViewportSize({width,height:290});await check('no horizontal overflow at '+width,async()=>assert.equal(await fits(),true));}
    await page.setViewportSize({width:360,height:290});
    await check('20 frame edits retain segmented button nodes and avoid global style/HTML mutations',async()=>{const observed=await page.evaluate(async()=>{let styles=0,html=0;const scope=document.querySelector('#scope button'),mode=document.querySelector('#mode button'),a=new MutationObserver(records=>styles+=records.length),b=new MutationObserver(records=>html+=records.length);a.observe(document.documentElement,{attributes:true,attributeFilter:['style']});for(const id of ['scope','mode'])b.observe(document.getElementById(id),{childList:true,subtree:true});const slider=document.getElementById('frame-slider');for(let n=13;n<=32;n++){slider.value=String(n);slider.dispatchEvent(new Event('input',{bubbles:true}));}await new Promise(requestAnimationFrame);a.disconnect();b.disconnect();return {styles,html,same:scope===document.querySelector('#scope button')&&mode===document.querySelector('#mode button'),step:document.querySelector('#after-plus .step-value').textContent};});assert.deepEqual(observed,{styles:0,html:0,same:true,step:'32'});await page.locator('#frames').fill('12');});
    await preview('after-plus');await page.waitForSelector('#apply-preview');await screenshot(page,'plan-dark');
    await check('Timeline plots native label, before and after without writing',async()=>{
      const bars=page.locator('.mini-axis i');
      assert.equal(await bars.count(),2);
      assert.equal(await bars.nth(1).evaluate(n=>getComputedStyle(n).backgroundColor),'rgb(103, 126, 215)');
      assert.notEqual(await bars.first().getAttribute('style'),await bars.nth(1).getAttribute('style'));
      assert.equal(host.groups(),0);
    });
    await check('preview is read-only and Apply executes the captured plan once',async()=>{assert.equal(host.groups(),0);assert.equal(await page.locator('#overlay').isHidden(),true);assert.equal(await page.locator('#offset-plan-details-body .plan-target').count(),0);await page.locator('#offset-plan-details summary').click();await page.waitForSelector('#offset-plan-details-body .plan-target');assert.equal(await page.locator('#apply-preview').isEnabled(),true);await page.locator('#apply-preview').click();await page.waitForFunction(()=>document.getElementById('overlay').hidden&&document.getElementById('status').textContent.includes('Done'));assert.equal(host.groups(),1);assert.equal(host.comp.items[1].inPoint,6.5);});
    await preview('after-plus');await page.waitForSelector('#apply-preview');host.comp.time=9;
    await check('changed AE cursor rejects the captured plan without writing',async()=>{await page.locator('#apply-preview').click();await page.waitForFunction(()=>/expired|changed/i.test(document.getElementById('status').textContent));assert.equal(host.groups(),1);});host.comp.time=4;await page.locator('#preview-plan').click();
    await check('Time buttons open an explicit interval policy before read-only preview',async()=>{await tool('time-menu','insert');await page.waitForSelector('#interval-preview');assert.equal(host.groups(),1);await page.locator('#interval-preview').click();await page.waitForSelector('#apply-preview');assert.equal(host.groups(),1);assert.match(await page.locator('#dialog-body').textContent(),/No layers or keys are deleted/);assert.equal(await page.locator('#apply-preview').isEnabled(),true);await page.locator('#close-dialog').click();});
    await check('a dismissed slow preview never replaces a newer dialog or writes a scene',async()=>{const groups=host.groups();holdPreviews=true;await tool('arrange-menu','stagger');await page.locator('#arrange-preview').click();const deadline=Date.now()+5000;while(!heldPreview){if(Date.now()>deadline)throw Error('No pending preview');await new Promise(resolve=>setTimeout(resolve,10));}await page.keyboard.press('Escape');await page.locator('#open-help').click();heldPreview();heldPreview=null;holdPreviews=false;await page.waitForFunction(()=>document.getElementById('app').getAttribute('aria-busy')==='false');assert.equal(await page.locator('#dialog-title').textContent(),'How FrameFlow Works');assert.equal(await page.locator('#apply-preview').count(),0);assert.equal(host.groups(),groups);await page.locator('#close-dialog').click();});
    await check('Arrange policies preview without writing and show per-layer shifts',async()=>{await tool('arrange-menu','stagger');await page.waitForSelector('#arrange-preview');assert.equal(await page.locator('#dialog-body').evaluate(el=>el.scrollTop),0);const b=await page.locator('#arrange-preview').boundingBox();assert.ok(b.y>=0&&b.y+b.height<=290);await screenshot(page,'arrange-policy');const groups=host.groups();await page.locator('#arrange-preview').click();await page.waitForSelector('#apply-preview');assert.equal(host.groups(),groups);assert.equal(await page.locator('#dialog-body').evaluate(el=>el.scrollTop),0);const apply=await page.locator('#apply-preview').boundingBox();assert.ok(apply.y>=0&&apply.y+apply.height<=290);assert.match(await page.locator('#dialog-body').textContent(),/Top → Bottom/);assert.match(await page.locator('#dialog-body').textContent(),/\+96 frames/);await screenshot(page,'arrange-plan');await page.locator('#close-dialog').click();});
    await check('Sequence zero gap validates its draft and applies in explicit reverse order',async()=>{await tool('arrange-menu','sequence');await page.locator('#arrange-frames').fill('-1');assert.equal(await page.locator('#arrange-preview').isEnabled(),false);await page.locator('#arrange-frames').fill('0');await page.locator('[data-arrange-order="bottom"]').click();await page.locator('[data-arrange-anchor="cursor"]').click();await page.locator('#arrange-preview').click();await page.waitForSelector('#apply-preview');await page.locator('#apply-preview').click();await page.waitForFunction(()=>document.getElementById('overlay').hidden&&document.getElementById('status').textContent.includes('Done'));assert.equal(host.comp.items[1].inPoint,4);assert.equal(host.comp.items[0].inPoint,6);});
    await page.locator('#open-settings').click();await tab('appearance');await page.locator('[data-pref="theme"][data-value="light"]').click();await screenshot(page,'settings-light');
    await check('language changes settings and main immediately and survives reopen',async()=>{await tab('data');await page.locator('[data-pref="language"][data-value="ru"]').click();assert.equal(await page.locator('#dialog-title').textContent(),'Настройки');assert.equal(await page.locator('html').getAttribute('lang'),'ru');await page.locator('#close-dialog').click();assert.match(await page.locator('#scope').textContent(),/Авто/);assert.match(await page.locator('#gap').textContent(),/Убрать паузу/);await screenshot(page,'main-russian');await page.locator('#open-settings').click();assert.equal(await page.locator('#dialog-title').textContent(),'Настройки');assert.equal(await page.locator('[data-pref="language"][data-value="ru"]').getAttribute('aria-pressed'),'true');});
    await check('large Russian text and settings fit 320x280 without horizontal overflow',async()=>{await page.setViewportSize({width:320,height:280});await tab('appearance');await page.locator('#pref-fontSize').evaluate(el=>{el.value='16';el.dispatchEvent(new Event('input',{bubbles:true}));});assert.equal(await page.evaluate(()=>{const d=document.getElementById('dialog'),b=document.getElementById('dialog-body'),r=d.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&b.scrollWidth<=b.clientWidth;}),true);await page.locator('#close-dialog').click();assert.equal(await fits(),true);await page.locator('#open-settings').click();await tab('appearance');await page.locator('#reset-appearance').click();});
    await check('Russian Arrange dialog with large text fits 320x280 and keeps keyboard focus',async()=>{await tab('appearance');await page.locator('#pref-fontSize').evaluate(el=>{el.value='16';el.dispatchEvent(new Event('input',{bubbles:true}));});await page.locator('#close-dialog').click();await tool('arrange-menu','sequence');await page.waitForSelector('#arrange-preview');assert.equal(await fits(),true);assert.equal(await page.evaluate(()=>{const b=document.getElementById('dialog-body');return b.scrollWidth<=b.clientWidth;}),true);await screenshot(page,'arrange-russian');await page.keyboard.press('Escape');assert.equal(await page.locator('#arrange-menu').evaluate(el=>document.activeElement===el),true);await page.locator('#open-settings').click();});
    await tab('data');await page.locator('[data-pref="language"][data-value="en"]').click();await page.locator('#close-dialog').click();
    await check('long mode labels and maximum frame step do not overflow',async()=>{await page.locator('#frames').fill('1000000');await page.locator('#frames').dispatchEvent('input');await mode('selectedKeys');assert.equal(await fits(),true);});
    await check('compact scope and mode buttons fit and tool groups stay in-flow',async()=>{
      const select=page.locator('[data-scope="selected"]');
      await select.click();
      assert.equal(await select.getAttribute('aria-pressed'),'true');
      await page.locator('[data-scope="auto"]').click();
      await page.locator('#time-menu').click();
      assert.equal(await page.locator('#overlay').isHidden(),true);
      assert.equal(await page.locator('#command-tools').isVisible(),true);
      assert.equal(await fits(),true);
      await page.locator('#time-menu-insert').focus();
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#command-tools').isHidden(),true);
      assert.equal(await page.locator('#time-menu').evaluate(el=>document.activeElement===el),true);
    });
    await check('theme text contrast meets 4.5 to 1',async()=>{for(const theme of ['dark','light']){await page.locator('#open-settings').click();await tab('appearance');await page.locator('[data-pref="theme"][data-value="'+theme+'"]').click();const ratio=await page.evaluate(()=>{const style=getComputedStyle(document.body);return FFModel.contrast(style.getPropertyValue('--bg').trim(),style.getPropertyValue('--muted').trim());});assert.ok(ratio>=4.5,theme+' contrast '+ratio);await page.locator('#close-dialog').click();}});
    await check('invalid frame drafts still allow a read-only gap preview',async()=>{
      await page.locator('#frames').fill('');
      await page.locator('#preview-plan').click();
      assert.equal(await page.locator('#after-plus').isEnabled(),false);
      assert.equal(await page.locator('#gap').isEnabled(),true);
      await page.locator('#preview-plan').click();
      await page.locator('#frames').fill('12');
    });
    await check('offset hierarchy and label selection fit a narrow panel and leave AE unchanged',async()=>{
      const layer=host.comp.layer(1), second=host.comp.layer(2), source=layer.source, source2=second.source, groups=host.groups();
      const child=new host.ctx.CompItem();
      Object.assign(child,{id:4001,name:'Browser fixture precomp with a long composition name',numLayers:0,duration:5,frameDuration:1/30,usedIn:[host.comp]});
      const labels=host.comp.items.map(item=>[item.property(1),item.property(1).keyLabel]);
      layer.source=child;layer.stretch=200;second.source=child;second.timeRemapEnabled=true;
      for(const [property] of labels)property.keyLabel=()=>11;
      try{
        await page.locator('#open-settings').click();
        await tab('workflow');
        await page.locator('#open-offset-options').click();
        await page.locator('.advanced-filters summary').click();
        await page.locator('#use-selected-labels').click();
        await page.waitForFunction(()=>document.getElementById('filter-hint').textContent.includes('11'));
        await page.locator('#inspect-precomps').click();
        await page.waitForSelector('#hierarchy-depth');
        assert.match(await page.locator('#dialog-body').textContent(),/Browser fixture precomp/);
        assert.match(await page.locator('#dialog-body').textContent(),/FPS mismatch/);
        assert.match(await page.locator('#dialog-body').textContent(),/Time Remap/);
        assert.equal(await page.locator('#dialog-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1),true);
        await screenshot(page,'hierarchy-conflicts');
        await page.locator('#hierarchy-depth input[value="1"]').check();
        await page.locator('#use-hierarchy-depth').click();
        assert.equal(await page.locator('[data-depth-chip="1"]').getAttribute('aria-pressed'),'true');
        await page.locator('[data-depth-chip="0"]').click(); // Preserve the original scope for the catalogue checks.
        await page.locator('#close-dialog').click();
        assert.equal(host.groups(),groups);
      }finally{
        layer.source=source;layer.stretch=100;second.source=source2;second.timeRemapEnabled=false;
        for(const [property,previous] of labels){if(previous)property.keyLabel=previous;else delete property.keyLabel;}
      }
    });
    await check('favorites and optional Layers + Keys preview stay reachable at 320 px',async()=>{
      await page.setViewportSize({width:320,height:280});
      const groups=host.groups();
      await page.locator('#frames').fill('31');
      await tool('time-menu','favorite-step');
      assert.equal(await page.locator('#presets [data-step="31"]').count(),1);
      await mode('offset');
      await preview('after-plus');
      await page.waitForSelector('#apply-preview');
      assert.equal(host.groups(),groups);
      assert.equal(await fits(),true);
      assert.equal(await page.locator('#overlay').isHidden(),true);
      await page.locator('#close-offset-plan').click();
      await page.locator('#preview-plan').click();
      await mode('offset');
    });
    await check('key-order conflicts offer a checked skip at 320 px without editing the scene',async()=>{
      const [first,second]=host.comp.items, groups=host.groups(), time=host.comp.time, out=first.outPoint, starts=[first.inPoint,second.inPoint];
      const keyTimes=host.comp.items.map(layer=>layer.keys.map(key=>key.time));
      try{
        host.comp.time=53/24;first.outPoint=6;first.inPoint=0;second.inPoint=0;
        first.keys.forEach((key,i)=>{key.time=[50,54,80][i]/24;});
        second.keys.forEach((key,i)=>{key.time=[1,20,30][i]/24;});
        await page.locator('#frames').fill('5');
        await page.locator('#before-plus').click();
        await page.waitForSelector('#preview-without-conflicts',{timeout:5000});
        assert.equal(await page.locator('#apply-preview').isEnabled(),false);
        await page.locator('#preview-without-conflicts').click();
        await page.waitForFunction(()=>!document.getElementById('apply-preview').disabled);
        assert.equal(host.groups(),groups);
        assert.equal(await fits(),true);
        assert.equal(await page.locator('#overlay').isHidden(),true);
        await page.keyboard.press('Escape');
        assert.equal(await page.locator('#offset-plan').isHidden(),true);
      }finally{
        host.comp.time=time;first.inPoint=starts[0];first.outPoint=out;second.inPoint=starts[1];
        host.comp.items.forEach((layer,i)=>layer.keys.forEach((key,j)=>{key.time=keyTimes[i][j];}));
      }
    });
    const fixtureRoot=path.join(output,'extension-with-extra-commands');fs.cpSync(path.join(root,'extension'),fixtureRoot,{recursive:true});
    const extraGroups=[{id:'tools',element:'tools-menu',title:['Tools','Инструменты']}],base={op:'arrange',form:'none',title:['Align tail','Конец к курсору'],args:{action:'alignOut',order:'top',anchor:'cursor',frames:1},context:['scope'],parameters:[],preview:'required'},extraCommands=[{...base,id:'alignTailShortcut',surface:'toolbar'},{...base,id:'tailInTools',surface:'menu',group:'tools'}];
    fs.appendFileSync(path.join(fixtureRoot,'js/commands.js'),'\nwindow.FFCommands=FFCommands.create(FFCommands.groups().concat('+JSON.stringify(extraGroups)+'),FFCommands.all().concat('+JSON.stringify(extraCommands)+'));\n');
    await page.setViewportSize({width:360,height:290});await page.goto('file://'+path.join(fixtureRoot,'index.html'));await page.waitForFunction(()=>document.getElementById('connection').textContent==='AE');
    await check('a catalogue-only toolbar command inherits theme and captured-plan application',async()=>{assert.equal(await fits(),true);assert.equal(await page.locator('#alignTailShortcut').getAttribute('class'),await page.locator('#gap').getAttribute('class'));const groups=host.groups();await page.locator('#alignTailShortcut').click();await page.waitForSelector('#apply-preview');assert.equal(host.groups(),groups);await page.locator('#apply-preview').click();await page.waitForFunction(()=>document.getElementById('overlay').hidden&&document.getElementById('status').textContent.includes('Done'));assert.deepEqual(host.comp.items.map(l=>l.outPoint),[4,4]);assert.equal(host.groups(),groups+1);});
    await check('a catalogue-only button group localizes and stays usable at narrow widths',async()=>{await page.setViewportSize({width:320,height:280});await tool('tools-menu','tailInTools');await page.waitForSelector('#apply-preview');await page.locator('#close-dialog').click();await page.locator('#open-settings').click();await tab('data');await page.locator('[data-pref="language"][data-value="ru"]').click();await page.locator('#close-dialog').click();assert.equal(await page.locator('#tools-menu').textContent(),'Инструменты');assert.equal(await fits(),true);await page.locator('#tools-menu').click();assert.equal(await page.locator('#tools-menu-actions [data-choice="tailInTools"]').textContent(),'Конец к курсору');await screenshot(page,'custom-commands-russian');await page.keyboard.press('Escape');assert.equal(await page.locator('#tools-menu').evaluate(el=>document.activeElement===el),true);});
    await check('settings show two columns on a wide panel, with neutral colors and exact values',async()=>{
      await page.setViewportSize({width:820,height:560});
      await page.locator('#open-settings').click();
      await tab('appearance');
      await page.locator('[data-pref="theme"][data-value="dark"]').click();
      await page.locator('#value-spacing').fill('0');
      assert.equal(await page.locator('#pref-spacing').inputValue(),'0');
      const review=await page.evaluate(()=>{
        const [a,b]=[...document.querySelectorAll('#settings-appearance .settings-card')].map(el=>el.getBoundingClientRect());
        const style=getComputedStyle(document.body);
        const neutral=['--bg','--surface','--raised','--hover','--border','--control-border','--text','--muted','--accent','--warning','--danger'].every(key=>{
          const hex=style.getPropertyValue(key).trim().replace(/^#([a-f0-9])([a-f0-9])([a-f0-9])$/i,'#$1$1$2$2$3$3');
          return /^#([a-f0-9]{2})\1\1$/i.test(hex);
        });
        return {columns:b.left>a.left&&b.top===a.top,neutral,gap:style.getPropertyValue('--gap').trim()};
      });
      assert.deepEqual(review,{columns:true,neutral:true,gap:'0px'});
      await screenshot(page,'settings-wide-dark');
      await tab('data');
      await page.locator('#paste-appearance').click();
      await page.locator('#appearance-json').fill(JSON.stringify({type:'FrameFlow appearance',version:1,values:{spacing:2,radius:4}}));
      await page.locator('#apply-appearance-json').click();
      assert.equal(await page.evaluate(()=>getComputedStyle(document.body).getPropertyValue('--gap').trim()),'2px');
      await page.locator('#close-dialog').click();
    });
    await check('active buttons use full text color and dialog motion keyframes apply when enabled',async()=>{
      await page.emulateMedia({reducedMotion:'no-preference'});
      const checkStyle=await page.evaluate(()=>{
        const active=document.querySelector('[data-scope="auto"]'),dialog=document.getElementById('dialog'),body=getComputedStyle(document.body);
        const hadMotion=document.body.classList.contains('motion');
        document.body.classList.add('motion');
        const anim=getComputedStyle(dialog).animationName;
        if(!hadMotion)document.body.classList.remove('motion');
        return {activeColor:getComputedStyle(active).color,textColor:body.color,anim};
      });
      await page.emulateMedia({reducedMotion:'reduce'});
      const reducedAnim=await page.evaluate(()=>{
        document.body.classList.add('motion');
        const anim=getComputedStyle(document.getElementById('dialog')).animationName;
        document.body.classList.remove('motion');
        return anim;
      });
      assert.equal(checkStyle.activeColor,checkStyle.textColor);
      assert.equal(checkStyle.anim,'appear');
      assert.equal(reducedAnim,'none');
    });
    await check('double-click slider reset, unbounded sizes, switches, accent popover and copy/paste/promote settings work in Chromium',async()=>{
      await page.setViewportSize({width:360,height:290});
      await page.locator('#frames').fill('240');
      await page.locator('#frames').dispatchEvent('input');
      assert.equal(await page.locator('#frame-slider').getAttribute('data-extended'),'true');
      await page.locator('#frame-slider').dispatchEvent('dblclick');
      assert.equal(await page.locator('#frames').inputValue(),'12');
      assert.equal(await page.locator('#frame-slider').getAttribute('data-extended'),'false');
      await page.locator('#frames').fill('18');
      await page.locator('#frames').dispatchEvent('dblclick');
      assert.equal(await page.locator('#frames').inputValue(),'18');
      await page.locator('#frame-reset').click();
      assert.equal(await page.locator('#frames').inputValue(),'12');

      await page.setViewportSize({width:820,height:560});
      await page.locator('#open-settings').click();
      await tab('appearance');
      await page.locator('#reset-appearance').click();
      assert.equal(await page.locator('[data-preset="balanced"]').getAttribute('aria-pressed'),'true');
      assert.equal(await page.locator('#density-custom').isHidden(),true);
      await page.locator('#value-fontSize').fill('22');
      assert.equal(await page.locator('#pref-fontSize').getAttribute('data-extended'),'true');
      assert.equal(await page.locator('#extended-fontSize').isHidden(),false);
      assert.equal(await page.locator('#density-custom').isHidden(),false);
      assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--font-size').trim()),'22px');
      await page.locator('#pref-fontSize').dispatchEvent('dblclick');
      assert.equal(await page.locator('#value-fontSize').inputValue(),'12');
      assert.equal(await page.locator('[data-preset="balanced"]').getAttribute('aria-pressed'),'true');

      const switchRole=await page.locator('[data-contrast]').getAttribute('role');
      assert.equal(switchRole,'switch');
      await page.locator('#accent-swatch-btn').click();
      assert.equal(await page.locator('#accent-popover').isVisible(),true);
      const popNeutral=await page.evaluate(()=>{
        const s=getComputedStyle(document.getElementById('accent-popover'));
        const isGray=c=>{const m=c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);return !!m&&m[1]===m[2]&&m[2]===m[3];};
        return isGray(s.backgroundColor)&&isGray(s.borderColor)&&!/oklch/i.test(s.backgroundColor);
      });
      assert.equal(popNeutral,true);
      await screenshot(page,'accent-popover-dark');
      await page.locator('[data-accent-swatch="#ffffff"]').click();
      assert.equal(await page.locator('#value-accent').inputValue(),'#ffffff');
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#accent-popover').isHidden(),true);
      assert.equal(await page.locator('#overlay').isVisible(),true);
      await page.locator('#pref-accent').dispatchEvent('dblclick');
      assert.equal(await page.locator('#value-accent').inputValue(),'#d7d7d7');

      await tab('data');
      await page.locator('#paste-settings').click();
      await page.locator('#settings-json').fill(JSON.stringify({type:'FrameFlow settings',version:4,values:{language:'en',theme:'dark',font:'system',fontSize:13,rowHeight:32,spacing:3,labelWidth:226,radius:6,accent:'#d7d7d7',motion:false,snap:true,autoRefresh:true,poll:1800,frames:24,mode:'offset',scope:'auto',compMarkers:false,mediaPolicy:'skip',depth:0,labelFilter:'off',labelIds:[],skipLocked:false,skipDisabled:false,skipUnsupported:false,skipProtected:false,rememberContext:false,units:'timecode',showKinds:true,contrast:'normal',quickSteps:[1,2,5,10,12,24,48]}}));
      await page.locator('#promote-settings-json').click();
      assert.equal(await page.locator('#frames').inputValue(),'24');
      await page.locator('#restore-factory-defaults').click();
      assert.equal(await page.locator('#frames').inputValue(),'12');
      await page.setViewportSize({width:320,height:280});
      for(const tName of ['workflow','steps','data']){
        await tab(tName);
        assert.equal(await page.evaluate(()=>document.getElementById('dialog-body').scrollWidth<=document.getElementById('dialog-body').clientWidth+1),true);
      }
      await page.locator('#close-dialog').click();
    });
    await check('Wave 2 Align Center, Arrange smart units, color formats, shortcuts, and extreme 320px stress test work in Chromium',async()=>{
      await page.setViewportSize({width:360,height:290});
      await tool('arrange-menu','alignCenter');
      await page.waitForSelector('#arrange-preview');
      await page.locator('#arrange-preview').click();
      await page.waitForSelector('#apply-preview');
      assert.match(await page.locator('#dialog-body').textContent(),/Align Center/);
      await page.locator('#close-dialog').click();

      await tool('arrange-menu','stagger');
      await page.locator('#arrange-frames').fill('0.5s');
      assert.match(await page.locator('#arrange-duration').textContent(),/0\.50 s/);
      await page.locator('[data-arrange-step="24"]').click();
      assert.equal(await page.locator('#arrange-frames').inputValue(),'24');
      await page.locator('#close-dialog').click();

      await page.evaluate(()=>document.activeElement&&document.activeElement.blur());
      await page.keyboard.press('6');
      assert.equal(await page.locator('#frames').inputValue(),'24');
      await page.keyboard.press(']');
      assert.equal(await page.locator('#frames').inputValue(),'25');
      await page.keyboard.press('Shift+[');
      assert.equal(await page.locator('#frames').inputValue(),'15');
      await page.keyboard.press('m');
      assert.equal(await page.locator('[data-mode="layers"]').getAttribute('aria-pressed'),'true');
      await page.keyboard.press('m');await page.keyboard.press('m');await page.keyboard.press('m');
      assert.equal(await page.locator('[data-mode="offset"]').getAttribute('aria-pressed'),'true');

      await page.locator('#open-settings').click();
      await tab('appearance');
      await page.locator('#accent-swatch-btn').click();
      await page.locator('[data-accent-format="rgb"]').click();
      assert.equal(await page.locator('#value-accent').inputValue(),'rgb(215, 215, 215)');
      await page.locator('[data-accent-format="hsl"]').click();
      assert.equal(await page.locator('#value-accent').inputValue(),'hsl(0, 0%, 84%)');
      await page.locator('[data-accent-format="tone"]').click();
      assert.equal(await page.locator('#value-accent').inputValue(),'215');
      await page.locator('[data-accent-format="hex"]').click();
      await page.locator('#value-accent').fill('#a7c7ff');
      assert.equal(await page.locator('#hint-accent').isVisible(),true);
      await page.locator('#value-accent').fill('bad-color');
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#overlay').isVisible(),true);
      assert.equal(await page.locator('#value-accent').getAttribute('aria-invalid'),'false');
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#accent-popover').isHidden(),true);
      await page.locator('#reset-accent').click();

      await page.setViewportSize({width:320,height:280});
      await page.locator('#value-fontSize').fill('48');
      await page.locator('#value-rowHeight').fill('160');
      await page.locator('#value-spacing').fill('64');
      await page.locator('#value-radius').fill('48');
      const dlgOverflow=await page.evaluate(()=>{const b=document.getElementById('dialog-body');return {sw:b.scrollWidth,cw:b.clientWidth};});
      assert.ok(dlgOverflow.sw<=dlgOverflow.cw+1,'dialog overflow '+JSON.stringify(dlgOverflow));
      await page.locator('#close-dialog').click();
      await page.locator('#frames').fill('1000000');
      await page.locator('#frames').dispatchEvent('input');
      const mainOverflow=await page.evaluate(()=>({docSw:document.documentElement.scrollWidth,iw:innerWidth,cSw:document.querySelector('.content').scrollWidth,cCw:document.querySelector('.content').clientWidth}));
      assert.ok(await fits(),'main overflow '+JSON.stringify(mainOverflow));

      await page.locator('#open-settings').click();
      await tab('appearance');
      await page.locator('#value-spacing').fill('0');
      const motionSwitch=page.locator('[data-toggle="motion"]');
      if(await motionSwitch.isChecked())await motionSwitch.click();
      await tab('data');
      await page.locator('#save-defaults').click();
      await page.locator('#close-dialog').click();
      await page.reload();
      await page.waitForFunction(()=>document.getElementById('connection').textContent==='AE');
      assert.equal(await page.evaluate(()=>getComputedStyle(document.documentElement).getPropertyValue('--gap').trim()),'0px');
      assert.equal(await page.evaluate(()=>document.body.classList.contains('motion')),false);

      await page.locator('#open-settings').click();
      await tab('data');
      await page.locator('#restore-factory-defaults').click();
      assert.equal(await page.locator('#frames').inputValue(),'12');
      await page.locator('#close-dialog').click();
      await page.setViewportSize({width:360,height:290});
    });
    await check('Wave 3 WCAG 2.2 AA contrast, 24px targets, WAI-ARIA tabs, popover focus, Help scroll and 320px reflow pass',async()=>{
      // Check >= 24px targets on interactive main buttons & range slider
      await page.setViewportSize({width:360,height:290});
      const minHeight=await page.evaluate(()=>Math.min(...[...document.querySelectorAll('#app button:not([hidden]), #frame-slider')].filter(el=>el.offsetParent!==null).map(el=>el.getBoundingClientRect().height)));
      assert.ok(minHeight>=24,'expected >=24px target height, got '+minHeight);

      // Check WCAG 1.4.11 non-text 3:1 control-border contrast + Light hover text 4.5:1 contrast
      for(const theme of ['dark','light']){
        await page.locator('#open-settings').click();
        await tab('appearance');
        await page.locator('[data-pref="theme"][data-value="'+theme+'"]').click();
        const metrics=await page.evaluate(()=>{
          const s=getComputedStyle(document.body);
          const cBorder=s.getPropertyValue('--control-border').trim();
          const surface=s.getPropertyValue('--surface').trim();
          const hover=s.getPropertyValue('--hover').trim();
          const muted=s.getPropertyValue('--muted').trim();
          return {borderContrast:FFModel.contrast(cBorder,surface),mutedOnHover:FFModel.contrast(muted,hover)};
        });
        assert.ok(metrics.borderContrast>=3,theme+' control-border contrast '+metrics.borderContrast);
        assert.ok(metrics.mutedOnHover>=4.5,theme+' muted-on-hover contrast '+metrics.mutedOnHover);
        await page.locator('#close-dialog').click();
      }

      // Check modal background isolation + WAI-ARIA tabs + popover focus + extreme 48px popover reflow at 320x280
      await page.setViewportSize({width:320,height:280});
      await page.locator('#open-settings').click();
      assert.equal(await page.locator('#app').getAttribute('aria-hidden'),'true');
      assert.equal(await page.locator('#app').evaluate(el=>'inert'in el?el.inert:true),true);
      await page.locator('#tab-appearance').focus();
      await page.keyboard.press('ArrowRight');
      assert.equal(await page.locator('#tab-workflow').getAttribute('aria-selected'),'true');
      assert.equal(await page.locator('#settings-workflow').isVisible(),true);
      await page.keyboard.press('Home');
      assert.equal(await page.locator('#tab-appearance').getAttribute('aria-selected'),'true');

      await page.locator('#value-fontSize').fill('48');
      await page.locator('#accent-swatch-btn').click();
      assert.equal(await page.evaluate(()=>{const p=document.getElementById('accent-popover');return p.contains(document.activeElement);}),true);
      const popOverflow=await page.evaluate(()=>{const p=document.getElementById('accent-popover');return {sw:p.scrollWidth,cw:p.clientWidth};});
      assert.ok(popOverflow.sw<=popOverflow.cw+1,'popover overflow '+JSON.stringify(popOverflow));
      await page.keyboard.press('Escape');
      assert.equal(await page.evaluate(()=>document.activeElement===document.getElementById('accent-swatch-btn')),true);
      await page.locator('#reset-appearance').click();
      await page.locator('#close-dialog').click();
      assert.equal(await page.locator('#app').getAttribute('aria-hidden'),'false');

      // Help body is keyboard-scrollable via Tab + PageDown at 320x280
      await page.locator('#open-help').click();
      assert.equal(await page.locator('#dialog-body').getAttribute('tabindex'),'0');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(()=>document.activeElement===document.getElementById('dialog-body')),true);
      await page.keyboard.press('PageDown');
      await page.waitForFunction(()=>document.getElementById('dialog-body').scrollTop>0);
      await page.locator('#close-dialog').click();
      await page.setViewportSize({width:360,height:290});
    });
    await check('Wave 4 RU-layout shortcuts, Command Palette (320px 48px), and live Paste Merge/Diff work in Chromium',async()=>{
      await page.setViewportSize({width:360,height:290});
      await page.evaluate(()=>{
        document.activeElement&&document.activeElement.blur();
        document.dispatchEvent(new KeyboardEvent('keydown',{key:'ь',code:'KeyM',bubbles:true}));
      });
      assert.equal(await page.locator('[data-mode="layers"]').getAttribute('aria-pressed'),'true');
      await page.evaluate(()=>{
        for(let i=0;i<3;i++)document.dispatchEvent(new KeyboardEvent('keydown',{key:'ь',code:'KeyM',bubbles:true}));
      });
      assert.equal(await page.locator('[data-mode="offset"]').getAttribute('aria-pressed'),'true');

      // Open Command Palette via Ctrl+K, search in Russian for Stagger, verify Escape focus restore
      await page.locator('#open-settings').focus();
      await page.keyboard.press('Control+k');
      await page.waitForSelector('#palette-search');
      assert.equal(await page.evaluate(()=>document.activeElement===document.getElementById('palette-search')),true);
      await page.locator('#palette-search').fill('лесен');
      assert.match(await page.locator('#palette-list').textContent(),/Stagger/);
      await page.keyboard.press('Escape');
      assert.equal(await page.locator('#overlay').isHidden(),true);
      assert.equal(await page.evaluate(()=>document.activeElement===document.getElementById('open-settings')),true);

      // Verify Command Palette 320x280 reflow under extreme 48px font size
      await page.locator('#open-settings').click();
      await tab('appearance');
      await page.locator('#value-fontSize').fill('48');
      await page.locator('#close-dialog').click();
      await page.setViewportSize({width:320,height:280});
      await page.keyboard.press('Control+k');
      await page.waitForSelector('#palette-search');
      const palOverflow=await page.evaluate(()=>{const b=document.getElementById('dialog-body');return {sw:b.scrollWidth,cw:b.clientWidth};});
      assert.ok(palOverflow.sw<=palOverflow.cw+1,'palette overflow '+JSON.stringify(palOverflow));
      await page.keyboard.press('Escape');

      // Settings -> Data: live pre-flight diff preview & Merge partial JSON preserving Light theme
      await page.locator('#open-settings').click();
      await tab('appearance');
      await page.locator('#reset-appearance').click();
      await page.locator('[data-pref="theme"][data-value="light"]').click();
      await tab('data');
      await page.locator('#paste-settings').click();
      await page.locator('#settings-json').fill(JSON.stringify({frames:24,spacing:0}));
      assert.equal(await page.locator('#settings-paste-preview').isVisible(),true);
      assert.match(await page.locator('#settings-paste-preview').textContent(),/2 changes/);
      await page.locator('#apply-settings-json').click();
      assert.equal(await page.locator('#frames').inputValue(),'24');
      assert.equal(await page.evaluate(()=>document.body.classList.contains('light')),true);
      await page.locator('#restore-factory-defaults').click();
      await page.locator('#close-dialog').click();
      await page.setViewportSize({width:360,height:290});
    });
    await check('background focus sync produces zero DOM mutations or disabled-control flicker',async()=>{
      await page.waitForTimeout(260);
      await page.evaluate(()=>{
        window.__ffSyncMutations=0;
        window.__ffSyncObserver=new MutationObserver(records=>{window.__ffSyncMutations+=records.length;});
        window.__ffSyncObserver.observe(document.documentElement,{attributes:true,childList:true,characterData:true,subtree:true});
      });
      holdReads=true;
      await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
      const deadline=Date.now()+5000;
      while(!heldRead){if(Date.now()>deadline)throw Error('No pending background read');await new Promise(resolve=>setTimeout(resolve,10));}
      const midState=await page.evaluate(()=>({
        ariaBusy:document.getElementById('app').getAttribute('aria-busy'),
        dotBusy:document.getElementById('status-icon').classList.contains('busy'),
        shiftDisabled:document.getElementById('after-plus').disabled,
        mutations:window.__ffSyncMutations
      }));
      heldRead();heldRead=null;holdReads=false;
      await page.waitForTimeout(50);
      const afterMutations=await page.evaluate(()=>{window.__ffSyncObserver.disconnect();return window.__ffSyncMutations;});
      assert.deepEqual(midState,{ariaBusy:'false',dotBusy:false,shiftDisabled:false,mutations:0});
      assert.equal(afterMutations,0);
    });
    await check('FF-5/FF-6: wheel blurs focused number input without mutating it, and focused invalid inputs keep invalid styling',async()=>{
      // FF-6: invalid #frames keeps inset bottom danger bar while focused, and invalid textarea gets danger border + outline:none
      await page.locator('#frames').focus();
      await page.locator('#frames').fill('not-a-step');
      const frameStyle=await page.locator('#frames').evaluate(el=>{const s=getComputedStyle(el);return {inv:el.getAttribute('aria-invalid'),shadow:s.boxShadow,outline:s.outlineStyle};});
      assert.equal(frameStyle.inv,'true');
      assert.match(frameStyle.shadow,/inset/);
      assert.equal(frameStyle.outline,'none');
      await page.locator('#frames').fill('12');

      // FF-5: wheel over focused #value-fontSize blurs it without changing font size
      await page.locator('#open-settings').click();
      await tab('appearance');
      const fontNum=page.locator('#value-fontSize');
      await fontNum.focus();
      const beforeVal=await fontNum.inputValue();
      const blurred=await fontNum.evaluate(el=>{
        el.dispatchEvent(new WheelEvent('wheel',{deltaY:-120,bubbles:true,cancelable:true}));
        return document.activeElement!==el;
      });
      assert.equal(blurred,true);
      assert.equal(await fontNum.inputValue(),beforeVal);

      // FF-6: invalid #settings-json textarea gets danger border and no double outline
      await tab('data');
      await page.locator('#paste-settings').click();
      const area=page.locator('#settings-json');
      await area.focus();
      await area.fill('{bad json');
      const areaStyle=await area.evaluate(el=>{const s=getComputedStyle(el);return {inv:el.getAttribute('aria-invalid'),shadow:s.boxShadow,outline:s.outlineStyle};});
      assert.equal(areaStyle.inv,'true');
      assert.notEqual(areaStyle.shadow,'none');
      assert.equal(areaStyle.outline,'none');
      await page.locator('#close-dialog').click();
    });
    // New contexts isolate preferences, network-free host state and focus from prior scenarios.
    for(const [language,theme,width,height] of [['en','dark',360,290],['ru','light',320,280],['ru','host',360,290]]){
      const ctx=await browser.newContext({viewport:{width,height},reducedMotion:'reduce'});
      const panel=await ctx.newPage(),f=fixture(),l=f.comp.layer(1),p=l.property(1),calls=[];
      const descriptor=language+' '+theme+' '+width+'x'+height;
      const ru=language==='ru',label=ru?'Умный сдвиг':'Smart Shift';
      f.comp.name='Opening sequence / Версия 12';
      l.name='Title — '+('ДлинноеНазвание'.repeat(12));
      l.source.duration=l.outPoint+2/24;
      f.comp.layer(2).source.duration=f.comp.layer(2).outPoint;
      l.keys[2].time=5;
      panel.on('pageerror',e=>pageErrors.push(e.message));
      panel.on('console',m=>{if(m.type()==='error'||/Blocked aria-hidden/i.test(m.text()))pageErrors.push(m.text());});
      await panel.exposeFunction('__runFixture',script=>{
        if(script.startsWith('$.global.'))calls.push(JSON.parse(decodeURIComponent(script.split('"')[1])).data);
        return vm.runInContext(script,f.ctx);
      });
      await panel.addInitScript(prefs=>{
        if(prefs.theme==='host')Object.defineProperty(navigator,'platform',{get:()=>'MacIntel'});
        localStorage.setItem('frameflow.preferences.v1',JSON.stringify(prefs));
        window.__adobe_cep__={getSystemPath:()=>'/FrameFlow',evalScript(script,cb){window.__runFixture(script).then(cb);},
          getHostEnvironment:()=>JSON.stringify({appSkinInfo:{panelBackgroundColor:{color:{red:215,green:210,blue:230}}}})};
      },{version:4,language,theme,autoRefresh:false,frames:5,accent:'#a7c7ff'});
      const find=selector=>panel.locator(selector);
      const neutral=async()=>assert.deepEqual(await panel.evaluate(()=>{
        const errors=[];
        for(const el of document.querySelectorAll('body *')){
          if(!el.getClientRects().length)continue;
          const style=getComputedStyle(el);
          for(const key of ['color','backgroundColor','borderLeftColor','outlineColor','fill','stroke','accentColor']){
            if(key==='backgroundColor'&&el.matches('.mini-axis i + i')){
              const color=style[key];
              if(!/^rgb\(\d+, \d+, \d+\)$/.test(color))errors.push(['Missing layer label',color]);
              continue;
            }
            const m=/^rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(style[key]);
            if(m&&(m[1]!==m[2]||m[2]!==m[3]))errors.push([el.id||el.className,key,style[key]]);
          }
        }
        return errors.slice(0,8);
      }),[]);
      try{
        await panel.goto('file://'+path.join(root,'extension/index.html'));
        await panel.waitForSelector('#smart-target[data-target="layers"]');
        const arrow=find('#after-plus'),app=find('#app');
        await check('Smart Shift pointer, Alt, key target, focus and reduced motion · '+descriptor,async()=>{
          const before=await arrow.boundingBox();
          const utility=await find('#preview-plan').boundingBox(),footer=await find('#status').boundingBox();
          assert.ok(utility.y+utility.height<=footer.y,'Preview is reachable at the minimum dock size');
          await arrow.hover();
          assert.equal(await app.getAttribute('data-smart'),'hint');
          assert.equal(await find('#smart-shift-cue').textContent(),(theme==='host'?'Option':'Alt')+': '+label);
          const motion=await panel.evaluate(()=>[
            getComputedStyle(document.getElementById('smart-shift-cue')).animationName,
            getComputedStyle(document.querySelector('#after-plus svg')).transform,
            getComputedStyle(document.querySelector('#after-plus')).transitionDuration
          ]);
          assert.deepEqual(motion,['none','none','0s']);
          await panel.keyboard.down('Alt');
          assert.equal(await app.getAttribute('data-smart'),'held');
          await panel.mouse.move(1,1);
          assert.equal(await app.getAttribute('data-smart'),'held');
          assert.deepEqual(await arrow.boundingBox(),before);
          const unclipped=()=>panel.evaluate(()=>{
            const a=document.querySelector('#smart-shift-cue'),b=a.parentElement;
            return a.scrollWidth<=b.clientWidth+1&&a.getBoundingClientRect().right<=b.getBoundingClientRect().right+1;
          });
          assert.equal(await unclipped(),true,'Shortcut must fit next to target and scope');
          await panel.keyboard.up('Alt');
          assert.equal(await find('#smart-shift-cue').isHidden(),true);
          l.selectedProperties=[p];p.selectedKeys=[2];
          await find('#refresh').click();
          await panel.waitForSelector('#smart-target[data-target="keys"]');
          await panel.keyboard.down('Alt');
          await arrow.hover();
          assert.equal(await unclipped(),true,'Shortcut must also fit with selected keys');
          await screenshot(panel,'smart-keys-'+theme);
          await neutral();
          await panel.keyboard.up('Alt');
          assert.equal(await app.getAttribute('data-smart'),'hint');
          await panel.mouse.move(1,1);
          assert.equal(await app.getAttribute('data-smart'),'off');
          assert.equal(f.groups(),0);
          assert.equal(calls.some(r=>r.op!=='read'),false);
          await panel.emulateMedia({reducedMotion:'no-preference'});
          await arrow.hover();
          assert.equal(await find('#smart-shift-cue').evaluate(el=>getComputedStyle(el).animationName),'fade-in');
          await panel.emulateMedia({reducedMotion:'reduce'});
        });
        await check('One captured, clamped change plan with accessible modal and pinned Apply · '+descriptor,async()=>{
          await panel.keyboard.up('Alt');
          l.selectedProperties=[];p.selectedKeys=[];
          await find('#preview-plan').click();
          await arrow.click();
          await panel.waitForSelector('#expand-offset-plan');
          await screenshot(panel,'limited-inline-'+theme);
          assert.match(await find('.inline-plan-heading').textContent(),ru?/1 огран/:/1 limited/);
          const sent=calls.length;
          await find('#expand-offset-plan').click();
          await panel.waitForSelector('#dialog-body #plan-media-limit');
          const banner=find('#plan-media-limit');
          assert.equal(await banner.count(),1);
          assert.match(await banner.textContent(),ru?/1 слой ограничен исходником/:/1 layer limited by source/);
          assert.match(await find('#dialog-body').textContent(),ru?/Без запаса исходника: 1/:/Insufficient source handles: 1/);
          assert.equal(await find('#apply-preview').getAttribute('aria-describedby'),'plan-media-limit');
          assert.equal(await find('#apply-preview').isEnabled(),true);
          assert.equal(await find('#apply-preview').count(),1);
          assert.equal(await find('#dialog-body').evaluate(b=>b.scrollTop===0&&b.scrollWidth<=b.clientWidth+1),true);
          const btn=await find('#apply-preview').boundingBox(),box=await banner.boundingBox();
          assert.ok(btn.y+btn.height<=height&&box.y+box.height<btn.y);
          await screenshot(panel,'limited-modal-'+theme);
          await neutral();
          assert.equal(calls.length,sent);
          assert.equal(f.groups(),0);
          await panel.keyboard.press('Escape');
          assert.equal(await panel.evaluate(()=>document.activeElement.id),'after-plus');
          await arrow.click();
          await find('#expand-offset-plan').click();
          await find('#apply-preview').click();
          await panel.waitForFunction(()=>document.querySelector('#app').getAttribute('aria-busy')==='false');
          assert.equal(f.groups(),1);
          assert.equal(f.undo(),0);
          assert.equal(Math.round(l.outPoint*24),146);
          assert.equal(Math.round(l.keys[2].time*24),122);
          assert.equal(calls.filter(r=>r.op==='applyPreview').length,1);
        });
        if(theme==='host')await check('RU Option cue with 24 selected layers in a 2,000-layer composition and keyboard-only focus',async()=>{
          const groups=f.groups();
          while(f.comp.numLayers<2000)f.addLayer(0,8).selected=f.comp.numLayers<=24;
          l.selectedProperties=[p];p.selectedKeys=[2];
          await panel.mouse.move(1,1);
          await find('#refresh').click();
          await panel.waitForSelector('#smart-target[data-target="keys"]');
          assert.equal(await find('#selection-count').textContent(),'24/2000');
          await find('#after-minus').focus();
          await panel.keyboard.press('Tab');
          assert.equal(await panel.evaluate(()=>document.activeElement.id),'after-plus');
          assert.equal(await app.getAttribute('data-smart'),'hint');
          await panel.keyboard.down('Alt');
          for(const w of [320,341,356,360,361,390,391,420,441,476]){
            await panel.setViewportSize({width:w,height:280});
            assert.equal(await find('#smart-shift-cue').evaluate(el=>{
              const parent=el.parentElement;
              return el.scrollWidth<=parent.clientWidth+1&&el.getBoundingClientRect().right<=parent.getBoundingClientRect().right+1;
            }),true,'The Option cue must fit at '+w+'px');
          }
          await panel.keyboard.up('Alt');
          await panel.keyboard.press('Tab');
          assert.equal(await app.getAttribute('data-smart'),'off');
          assert.equal(f.groups(),groups);
        });
      }finally{await ctx.close();}
    }
    await check('no unhandled browser errors',async()=>assert.deepEqual(pageErrors,[]));await context.close();
  }finally{await browser.close();}
  results.status=errors.length?'fail':'pass';results.passed=results.checks.filter(x=>x.status==='pass').length;results.failed=errors.length;
  fs.writeFileSync(path.join(output,'browser-result.json'),JSON.stringify(results,null,2)+'\n');console.log('FF_BROWSER_RESULT '+JSON.stringify(results));for(const name of results.screenshots)logScreenshot(name);if(errors.length)throw Error(errors.join('\n'));
})().catch(e=>{console.error(e);process.exitCode=1;});

