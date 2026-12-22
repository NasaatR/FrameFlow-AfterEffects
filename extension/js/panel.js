(function(){
  'use strict';
  const M=FFModel,C=FFCommands,U=FFUI,$=id=>document.getElementById(id),icons=U.icon;
  const commandList=C.all(),commandGroups=C.groups(),shiftCommands=commandList.filter(c=>c.surface==='shift'),toolbarCommands=commandList.filter(c=>c.surface==='toolbar'),previewCommands=commandList.filter(c=>c.preview==='optional'&&c.form==='none');
  const groupedCommands=new Map(commandGroups.map(g=>[g.id,commandList.filter(c=>c.group===g.id)]));
  const appearanceKeys=new Set([...M.appearanceKeys,'language']);
  const workflowKeys=new Set(M.workflowKeys);
  const FOCUS_COOLDOWN_MS=180;
  const modes=['offset','layers','keys','selectedKeys'];
  const demoOnly=document.documentElement.getAttribute('data-frameflow-demo')==='true';
  const cepHost=demoOnly?null:window.__adobe_cep__;
  const hasCEP=()=>!!cepHost&&typeof cepHost.evalScript==='function'&&!isDemo;
  const recovering=()=>inactive||readFailures>0||!!(bridge&&(bridge.needsReconnect||bridge.uncertain));
  let prefs,preferenceStore,defaultsStore=null,customDefaults=null,saveTimer=null,saveGeneration=0,saveError='',state=null,bridge=null,isDemo=false,disposed=false,pollTimer=null,busy=false,toolGroup=null,previewArmed=false,settingsPage='appearance',settingsSaving=false,dialogFocus=null,lastReport='',history=[],readFailures=0,lastSync=0,inactive=false,frameDraft=false,quickDraft=null,activePreview=null,inlineFocus=null,statusRaw='',dialogRevision=0,renderedLanguage=null,renderedStatusKey=null,lastFocusRefresh=0,activePopover=null,accentFormat='hex',paletteTick=0;
  const dom={},revokeTimers=new Map(),paletteUsage=new Map();
  const smartModifier=/Mac/i.test(navigator.platform||'')?'Option':'Alt';
  let smartHeld=false,smartHover=null,smartFocus=null;
  let i18nTextNodes=[],i18nLabelNodes=[],scopeButtons=[],modeButtons=[],shiftControls=[],toolbarControls=[],groupControls=[],presetButtons=[];
  const t=(en,ru)=>prefs.language==='ru'?ru:en,D=text=>FFText.message(text,prefs.language);
  const compFd=()=>state?state.frameDuration:1/24;
  function countSelected(s){if(!s)return 0;let n=0;for(let i=0;i<s.layers.length;i++)if(s.layers[i].selected)n++;return n;}
  const effectiveDefaults=()=>customDefaults||M.defaults;
  const effectiveDefault=key=>effectiveDefaults()[key];
  const modeNames=()=>({offset:t('Layers + Keys','Слои + ключи'),layers:t('Layers','Слои'),keys:t('Keys','Ключи'),selectedKeys:t('Selected Keys','Выделенные ключи')});
  const modeNotes=()=>({
    offset:t('Before moves In and earlier keys. After moves Out and later keys. Whole layers move with their keys and markers.','До курсора сдвигаются In и ранние ключи, после — Out и поздние. Целые слои переносятся с ключами и маркерами.'),
    layers:t('Move whole layers by their In point, including all keys.','Сдвигайте слои целиком со всеми ключами. Сторону определяет In.'),
    keys:t('Move keys on the chosen side without trimming layers.','Сдвигайте ключи с выбранной стороны без обрезки слоёв.'),
    selectedKeys:t('Move only selected AE keys on the chosen side.','Сдвигайте только выделенные в AE ключи с выбранной стороны.')
  });
  const scopeNames=()=>({auto:t('Auto','Авто'),selected:t('Selected','Выделенные'),all:t('All Layers','Все слои')});
  const arrangeNames=()=>Object.fromEntries(C.inGroup('arrange').filter(c=>c.form==='arrange').map(c=>[c.args.action,C.title(c,prefs.language)]));
  const orderNames=()=>({top:t('Top → Bottom','Сверху вниз'),bottom:t('Bottom → Top','Снизу вверх'),time:t('Start Time','По началу')});
  let arrangeOrder='top',arrangeAnchor='cursor',sequenceGap=0;
  function word(n,one,many,ruOne,ruFew,ruMany){if(prefs.language!=='ru')return n===1?one:many;const a=Math.abs(n)%100,b=a%10;return a>10&&a<20?ruMany:b===1?ruOne:b>=2&&b<=4?ruFew:ruMany;}
  function frameWord(n){return word(n,'frame','frames','кадр','кадра','кадров');}
  const esc=U.escape;
  function setTitle(node,value){if(node.title!==value)node.title=value;}
  function syncStatusText(){
    const key=prefs.language+'\0'+statusRaw;
    if(renderedStatusKey===key)return;
    renderedStatusKey=key;
    const localized=D(statusRaw);
    U.text(dom.status,localized);
    setTitle(dom.status,localized);
  }
  function status(text,error,warning){statusRaw=text;syncStatusText();U.toggleClass(dom.statusIcon,'error',!!error);U.toggleClass(dom.statusIcon,'warning',!!warning&&!error);}
  function log(op,detail){history.push(new Date().toISOString()+' '+op+' '+String(detail||'').slice(0,350));if(history.length>40)history.shift();}
  function reportText(){const d=bridge&&bridge.diagnostics,env=state?state.environment:d&&d.environment,selCount=countSelected(state);return 'FrameFlow '+M.VERSION+' · Astra r3\n'+(isDemo?t('DEMO · AE disconnected\n','ДЕМО · AE не подключён\n'):'')+(env?'AE '+env.ae+' / build '+env.build+'\nOS '+env.os+'\n'+(env.engine?'ExtendScript '+env.engine+'\n':''):t('AE: no confirmed connection\n','AE: нет подтверждённого соединения\n'))+(state?'Comp ID '+state.compId+' / FPS '+Number((1/compFd()).toFixed(3))+' / CTI '+state.time+'\n'+t('Layers: ','Слоёв: ')+state.layers.length+' ('+selCount+' '+t('selected','выделено')+')\n':'')+t('Scope: ','Область: ')+prefs.scope+' / '+t('mode: ','режим: ')+prefs.mode+' / '+t('step: ','шаг: ')+prefs.frames+' / '+t('media: ','исходник: ')+prefs.mediaPolicy+'\n'+t('Defaults: ','Умолчания: ')+(customDefaults?t('custom','пользовательские'):t('factory','заводские'))+(prefs.depth?' / '+t('depth: ','глубина: ')+prefs.depth:'')+(prefs.labelFilter!=='off'?' / '+t('labels: ','метки: ')+prefs.labelFilter+' ['+prefs.labelIds.join(',')+']':'')+(state&&state.markerReference?' / '+t('markers: ','маркеры: ')+state.markerReference.name:'')+'\n'+(d?t('Loader: ','Загрузчик: ')+d.stage+t(' / core: ',' / ядро: ')+(d.hostVersion||t('unconfirmed','не подтверждено'))+'\n':'')+(saveError?t('Storage warning: ','Предупреждение хранилища: ')+D(saveError)+'\n':'')+(recovering()?t('Sync pending. Showing the last confirmed state.\n','Ожидаем AE. Показаны последние подтверждённые данные.\n'):'')+'\n'+D(lastReport)+'\n\n'+t('Recent events:\n','Последние события:\n')+D(history.join('\n'));}
  function preferenceError(message){saveError=message;status(message,true);const node=$('settings-status');if(node)node.textContent=D(message);}
  function settingsStatus(){
    return D(saveError)||(settingsSaving?t('Saving…','Сохраняем…'):t('Changes save automatically','Изменения сохраняются автоматически'));
  }
  function persist(){
    clearTimeout(saveTimer);settingsSaving=true;const gen=++saveGeneration;
    if($('settings-status'))U.text($('settings-status'),settingsStatus());
    saveTimer=setTimeout(()=>{
      if(gen!==saveGeneration)return;
      settingsSaving=false;
      try{preferenceStore.save(prefs);saveError='';if($('settings-status'))U.text($('settings-status'),t('Saved','Сохранено'));}
      catch(error){preferenceError(error.message);}
    },220);
  }
  function bindSliderReset(slider,getDefault,onReset,onValue){
    let guardUntil=0;
    const clearGuard=()=>{guardUntil=0;};
    slider.addEventListener('pointerdown',clearGuard);
    slider.addEventListener('keydown',clearGuard);
    slider.addEventListener('dblclick',e=>{
      if(slider.disabled)return;
      e.preventDefault();
      guardUntil=Date.now()+180;
      const def=getDefault();
      onReset(def);
    });
    const handle=e=>{
      if(Date.now()<guardUntil){
        slider.value=String(getDefault());
        return;
      }
      onValue(Number(slider.value),e);
    };
    slider.addEventListener('input',handle);
    slider.addEventListener('change',e=>{
      if(Date.now()<guardUntil){
        slider.value=String(getDefault());
        return;
      }
      if(onValue)onValue(Number(slider.value),e);
    });
  }
  function syncSliderRange(slider,key,value,allowRestack){
    const [railMin,railMax]=M.sliderRanges[key];
    const extended=value<railMin||value>railMax;
    if(extended){
      slider.min=String(Math.min(railMin,value));
      slider.max=String(Math.max(railMax,value));
      U.attribute(slider,'data-extended',true);
    }else{
      if(allowRestack){
        slider.min=String(railMin);
        slider.max=String(railMax);
      }
      U.attribute(slider,'data-extended',false);
    }
    const next=String(value);
    if(String(slider.value)!==next)slider.value=next;
    const badge=$('extended-'+key);
    if(badge){badge.hidden=!extended;setTitle(badge,t('Beyond standard slider range (','Вне стандартного диапазона ползунка (')+railMin+'–'+railMax+')');}
  }
  async function copyToClipboard(text,field,feedback,successText,focusTarget){
    if(field){field.readOnly=true;field.value=text;field.hidden=false;field.focus();field.select();}
    let copied=false;
    try{copied=document.execCommand('copy');}catch(ignored){}
    if(!copied){
      try{if(navigator.clipboard&&typeof navigator.clipboard.writeText==='function'){await navigator.clipboard.writeText(text);copied=true;}}catch(ignored){}
    }
    if(feedback&&!document.contains(feedback))return copied;
    // Clipboard permission may resolve after Paste has reused this same text area.
    if(field&&(!document.contains(field)||!field.readOnly||field.value!==text))return copied;
    const restoreFocus=!field||document.activeElement===field;
    if(copied&&field&&field.id!=='report-text')field.hidden=true;
    if(copied&&restoreFocus&&focusTarget&&document.contains(focusTarget))focusTarget.focus();
    if(feedback)U.text(feedback,copied?successText:t('Copy blocked. Text selected: Ctrl/Cmd+C.','Копирование заблокировано. Текст выделен: Ctrl/Cmd+C.'));
    return copied;
  }
  function change(key,value){try{const next=M.validate(Object.assign({},prefs,{[key]:value})),a=prefs[key],b=next[key],same=Array.isArray(a)&&Array.isArray(b)?a.length===b.length&&a.every((v,i)=>v===b[i]):a===b;if(same){render();return true;}prefs=next;if(appearanceKeys.has(key))applyAppearance();persist();if(key==='quickSteps'||key==='language')renderPresets();render();if(key==='autoRefresh'||key==='poll')schedulePoll();return true;}catch(e){status(e.message,true);return false;}}
  function applyAppearance(){const style=document.documentElement.style;
    style.setProperty('--guard-bg','#ffcf77');style.setProperty('--guard-fg','#372000');
    for(const [key,css,unit]of[['fontSize','font-size','px'],['rowHeight','row','px'],['spacing','gap','px'],['radius','radius','px']])style.setProperty('--'+css,prefs[key]+unit);style.setProperty('--font',prefs.font==='mono'?'"SFMono-Regular",Consolas,monospace':prefs.font==='sans'?'Arial,"Helvetica Neue",sans-serif':'system-ui,-apple-system,"Segoe UI",sans-serif');let light=prefs.theme==='light';if(prefs.theme==='host'&&cepHost){try{const c=JSON.parse(cepHost.getHostEnvironment()).appSkinInfo.panelBackgroundColor.color;light=c.red+c.green+c.blue>420;}catch(e){}}const accent=M.accentFor(prefs.accent,light);style.setProperty('--accent',accent);style.setProperty('--selected','rgba('+[1,3,5].map(n=>parseInt(accent.slice(n,n+2),16)).join(',')+',.13)');document.body.classList.toggle('light',light);document.body.classList.toggle('motion',prefs.motion);document.body.classList.toggle('high-contrast',prefs.contrast==='high');document.documentElement.setAttribute('lang',prefs.language);}
  function ready(){return !!state&&!busy&&!recovering();}
  function validateState(s){if(!s||s.version!==M.VERSION||typeof s.token!=='string'||!s.environment||!Array.isArray(s.layers)||s.layers.length>2000||!Number.isFinite(s.duration)||s.duration<=0||!Number.isFinite(s.frameDuration)||s.frameDuration<=0||!Number.isFinite(s.time))throw Error(t('Invalid composition state from AE.','Некорректное состояние композиции от AE.'));const ids=new Set();s.layers.forEach(l=>{if(!Number.isInteger(l.id)||ids.has(l.id)||typeof l.name!=='string'||![l.start,l.inPoint,l.outPoint,l.stretch].every(Number.isFinite))throw Error(t('Invalid layer data.','Некорректные данные слоя.'));ids.add(l.id);});}
  function accept(s){
    validateState(s);state=s;lastSync=Date.now();inactive=false;readFailures=0;
  }
  function acceptRead(reply){
    if(reply&&reply.inactive){
      inactive=true;readFailures=0;
      const message=t('Activate a composition in AE.','Сделайте композицию активной в AE.');
      U.text(dom.emptyText,message);status(message,false,true);
      return false;
    }
    accept(reply.state);return true;
  }
  function renderPresets(){dom.presets.innerHTML=prefs.quickSteps.map((n,i)=>'<button type="button" data-step="'+n+'" title="'+n+' '+frameWord(n)+' · '+t('Key ','Клавиша ')+(i+1)+'">'+n+'</button>').join('');presetButtons=[...dom.presets.querySelectorAll('[data-step]')];presetButtons.forEach(b=>b.onclick=()=>setFrames(Number(b.dataset.step)));}
  function validFrames(){const raw=String(dom.frames.value).trim(),n=Number(raw);return /^\d+$/.test(raw)&&Number.isInteger(n)&&n>=1&&n<=1000000;}
  function readFrames(){if(!validFrames())throw Error(t('Enter 1–1000000 whole frames.','Введите от 1 до 1000000 целых кадров.'));return Number(dom.frames.value);}
  function setFrames(n){n=Math.max(1,Math.min(1000000,n));frameDraft=false;dom.frames.value=String(n);U.attribute(dom.frames,'aria-invalid',false);change('frames',n);}
  function directionLabel(region,direction){return (region==='before'?t('Before cursor','До курсора'):t('After cursor','После курсора'))+' · '+(direction>0?'+':'−')+prefs.frames+' '+frameWord(prefs.frames);}
  // The cue only describes the shortcut. It never arms a command or changes preferences.
  function syncSmartCue(){
    const show=!disposed&&!document.hidden&&dom.overlay.hidden&&!busy&&
      (smartHeld||smartHover||smartFocus)&&shiftControls.some(({button})=>!button.disabled);
    U.hidden(dom.smartCue,!show);
    U.attribute(dom.app,'data-smart',show?(smartHeld?'held':'hint'):'off');
  }
  function clearSmartCue(){
    smartHeld=false;smartHover=smartFocus=null;syncSmartCue();
  }
  function altGraph(e){return e.key==='AltGraph'||(typeof e.getModifierState==='function'&&e.getModifierState('AltGraph'));}
  function trackSmartKey(e,down){
    if(disposed||document.hidden||!dom.overlay.hidden)return;
    const altKey=matchKey(e,'AltLeft','Alt')||matchKey(e,'AltRight','Alt');
    const held=!!(altKey?down:e.altKey)&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!altGraph(e)&&!e.isComposing;
    if(held!==smartHeld){smartHeld=held;syncSmartCue();}
  }
  function bindSmartCue(){
    U.text(dom.smartModifier,smartModifier);
    const bindings=[];
    for(const {button} of shiftControls){
      const listen=(name,fn)=>{button.addEventListener(name,fn);bindings.push([button,name,fn]);};
      listen('pointerenter',e=>{
        if(e.pointerType==='touch'||!dom.overlay.hidden||disposed)return;
        smartHover=button;
        if(typeof e.altKey==='boolean')smartHeld=e.altKey&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!altGraph(e);
        syncSmartCue();
      });
      listen('pointerleave',()=>{if(smartHover===button){smartHover=null;syncSmartCue();}});
      listen('focus',()=>{
        if(smartHover)return;
        try{if(!button.matches(':focus-visible'))return;}catch(olderCEF){}
        smartFocus=button;syncSmartCue();
      });
      listen('blur',()=>{if(smartFocus===button){smartFocus=null;syncSmartCue();}});
    }
    return ()=>{for(const [el,name,fn] of bindings)if(el.removeEventListener)el.removeEventListener(name,fn);};
  }
  function renderSmartTarget(selected,any,names){
    let keys;
    if(any&&!recovering()){
      const limited=selected>0&&selected<state.layers.length&&prefs.scope!=='all';
      keys=limited?state.hasSelectedKeysInSelection:state.hasSelectedKeys;
    }
    const known=typeof keys==='boolean',target=dom.smartTarget;
    const label=known?t('Smart Shift','Умный сдвиг')+' · '+(keys?names.selectedKeys:names.offset):'';
    U.hidden(target,!known);
    U.attribute(target,'data-target',known?(keys?'keys':'layers'):'unknown');
    U.attribute(target,'aria-label',label);
    setTitle(target,label);
    U.text(dom.smartTargetText,known?(keys?t('Keys','Ключи'):names.offset):'');
    return label;
  }
  function render(){
    const r=ready(),selected=countSelected(state),any=!!state&&(prefs.scope!=='selected'?state.layers.length>0:selected>0),valid=validFrames(),eligibility={ready:r,any,valid};
    const loading=busy||(!state&&!!bgRefresh);
    U.attribute(dom.app,'aria-busy',loading);
    U.toggleClass(dom.statusIcon,'busy',loading);
    if(renderedLanguage!==prefs.language){
      renderedLanguage=prefs.language;
      const isRu=prefs.language==='ru';
      const textAttr=isRu?'data-ru':'data-en',labelAttr=isRu?'data-label-ru':'data-label-en';
      for(let i=0;i<i18nTextNodes.length;i++)U.text(i18nTextNodes[i],i18nTextNodes[i].getAttribute(textAttr));
      for(let i=0;i<i18nLabelNodes.length;i++){
        const el=i18nLabelNodes[i],label=el.getAttribute(labelAttr);
        U.attribute(el,'aria-label',label);
        if(el!==dom.frames&&el!==dom.frameSlider&&el!==dom.frameReset)setTitle(el,label);
      }
      setTitle(dom.frames,t('Frames, calculation, or time (e.g. 24/2, 0.5s, 250ms, 1m). Enter or blur applies.','Кадры, выражение или время (напр. 24/2, 0.5s, 250ms, 1m). Enter или выход применяют.'));
      setTitle(dom.previewPlan,t('Preview shifts and Close Gap before applying · P','Проверять сдвиг и удаление паузы перед применением · P'));
      setTitle(dom.offsetContext,t('Offset options','Параметры сдвига'));
    }
    if(!frameDraft&&document.activeElement!==dom.frames){
      const nextFrames=String(prefs.frames);
      if(String(dom.frames.value)!==nextFrames)dom.frames.value=nextFrames;
    }
    const defaultFrames=effectiveDefault('frames');
    const sliderValue=String(Math.min(120,prefs.frames));
    if(String(dom.frameSlider.value)!==sliderValue)dom.frameSlider.value=sliderValue;
    U.attribute(dom.frameSlider,'data-extended',prefs.frames>120);
    setTitle(dom.frameSlider,t('Quick range: 1–120 frames · Double-click to reset (default ','Быстрый диапазон: 1–120 кадров · Двойной щелчок сбрасывает (по умолч. ')+defaultFrames+'). '+t('Current: ','Сейчас: ')+prefs.frames);
    if(dom.frameReset){
      U.disabled(dom.frameReset,busy||prefs.frames===defaultFrames);
      const resetLabel=t('Reset step to default (','Сбросить шаг на ')+defaultFrames+(prefs.language==='ru'?'':' '+frameWord(defaultFrames))+')';
      setTitle(dom.frameReset,resetLabel);U.attribute(dom.frameReset,'aria-label',resetLabel);
    }
    if(dom.stepDuration){
      const fd=compFd(),sec=prefs.frames*fd,fps=Number((1/fd).toFixed(3));
      const formatted=sec>=10?sec.toFixed(1):sec.toFixed(2);
      U.text(dom.stepDuration,formatted+' '+(prefs.language==='ru'?'с':'s'));
      setTitle(dom.stepDuration,prefs.frames+' '+frameWord(prefs.frames)+' = '+Number(sec.toFixed(3))+' s @ '+fps+' fps'+(state?'':t(' (24 fps reference)',' (ориентир 24 fps)')));
    }
    for(let i=0;i<presetButtons.length;i++){
      const b=presetButtons[i],active=Number(b.dataset.step)===prefs.frames;
      U.toggleClass(b,'active',active);
      U.attribute(b,'aria-pressed',active);
    }
    const scopes=scopeNames();
    for(let i=0;i<scopeButtons.length;i++){
      const b=scopeButtons[i],key=b.dataset.scope;
      setTitle(b,key==='auto'
        ?t('Selected layers, or all layers when none are selected.','Выделенные слои или все, если выделения нет.')
        :key==='selected'&&!selected?t('No selected layers in AE.','Нет выделенных слоёв в AE.'):scopes[key]);
      U.attribute(b,'aria-pressed',prefs.scope===key);
      U.disabled(b,busy);
    }
    const notes=modeNotes(),names=modeNames();
    for(let i=0;i<modeButtons.length;i++){
      const b=modeButtons[i],key=b.dataset.mode;
      setTitle(b,notes[key]);U.attribute(b,'aria-label',names[key]);U.attribute(b,'aria-pressed',prefs.mode===key);U.disabled(b,busy);
    }
    const smartLabel=renderSmartTarget(selected,any,names);
    const shiftEarlier=t('Move earlier','Сдвинуть раньше'),shiftLater=t('Move later','Сдвинуть позже');
    const shiftHint=t(' · Shift-click for a one-time step · ',' · Shift + щелчок — разовый шаг · ')+smartModifier+
      t('-click for ',' + щелчок — ')+(smartLabel||t('Smart Shift','Умный сдвиг'));
    for(let i=0;i<shiftControls.length;i++){
      const {command:c,button:b,step}=shiftControls[i];
      U.disabled(b,!available(c,eligibility));
      U.text(step,prefs.frames);
      const nextTitle=commandLabel(c)+' · '+(c.args.direction<0?shiftEarlier:shiftLater)+shiftHint;
      setTitle(b,nextTitle);U.attribute(b,'aria-label',nextTitle);
    }
    syncSmartCue();
    for(let i=0;i<toolbarControls.length;i++){
      const {command:c,button:b}=toolbarControls[i];
      U.disabled(b,!available(c,eligibility));U.label(b,C.title(c,prefs.language));setTitle(b,commandLabel(c));
    }
    for(let i=0;i<groupControls.length;i++){
      const {group:g,button:b,actionsNode,actionMap}=groupControls[i],actions=groupActions(g,eligibility);
      U.disabled(b,g.id==='time'?!(r||hasCEP()&&!busy):actions.every(action=>action.disabled));
      U.label(b,C.title(g,prefs.language));
      U.attribute(b,'aria-expanded',toolGroup===g);
      U.hidden(actionsNode,toolGroup!==g);
      for(let j=0;j<actions.length;j++){
        const action=actions[j],control=actionMap.get(action.id);
        if(control){U.disabled(control,action.disabled);U.label(control,action.label);}
      }
    }
    U.disabled(dom.previewPlan,!previewCommands.some(c=>available(c,eligibility)));
    U.attribute(dom.previewPlan,'aria-pressed',previewArmed);
    U.disabled(dom.refresh,busy);
    if(!dom.overlay.hidden){
      const arrangeBtn=$('arrange-preview'),arrangeFrames=$('arrange-frames');
      if(arrangeBtn)U.disabled(arrangeBtn,busy||!!(arrangeFrames&&arrangeFrames.getAttribute('aria-invalid')==='true'));
      const intervalBtn=$('interval-preview');if(intervalBtn)U.disabled(intervalBtn,busy);
      const resetCounter=$('reset-counter');if(resetCounter)U.disabled(resetCounter,busy||!(state&&state.offsetCounter));
      const applyZone=$('apply-zone'),zoneEnd=$('zone-end');
      if(applyZone&&zoneEnd)U.disabled(applyZone,busy||zoneEnd.getAttribute('aria-invalid')==='true'||zoneEnd.dataset.spanValid==='false');
    }
    if(!dom.overlay.hidden||!dom.offsetPlan.hidden){
      const skipBtn=$('preview-without-conflicts');if(skipBtn)U.disabled(skipBtn,!r);
      const applyBtn=$('apply-preview');if(applyBtn)U.disabled(applyBtn,!r||isDemo||!activePreview||activePreview.blocked||activePreview.counts.changes===0);
    }
    U.disabled(dom.frameMinus,busy||prefs.frames<=1);U.disabled(dom.framePlus,busy||prefs.frames>=1000000);U.disabled(dom.frameSlider,busy);U.disabled(dom.frames,busy);
    U.disabled(dom.halfSecond,busy);U.disabled(dom.oneSecond,busy);
    const live=!!state&&!recovering();
    U.text(dom.connection,isDemo?t('Demo','Демо'):inactive?t('Idle','Пауза'):recovering()?t('Retry','Связь…'):live?'AE':t('No AE','Нет AE'));
    const counter=dom.selectionCount;
    U.hidden(counter,!state);
    U.text(counter,state?selected+'/'+state.layers.length:'');
    setTitle(counter,t('Selected / total layers','Выделено / всего слоёв'));
    U.attribute(counter,'data-stale',recovering());
    const context=state?state.name+' · '+Number((1/compFd()).toFixed(3))+' fps · '+selected+'/'+state.layers.length:'';
    setTitle(dom.connection,context);
    U.attribute(dom.compName,'data-stale',recovering());
    const connClass='connection '+(isDemo?'demo':live?'live':'');
    if(dom.connection.className!==connClass)dom.connection.className=connClass;
    U.text(dom.compName,state?state.name:t('No composition','Нет композиции'));
    setTitle(dom.compName,context);
    const options=offsetContext();
    U.hidden(dom.offsetContext,!options.length);
    U.text(dom.offsetContext,options.join(' · '));
    U.disabled(dom.offsetContext,busy);
    U.hidden(dom.emptyText,!!state);
    syncStatusText();
  }
  function normalizeError(cause){return cause&&cause.message?cause:new Error(typeof cause==='string'&&cause!=='undefined'?cause:t('AE returned no error description.','AE не передал описание ошибки.'));}
  // A metadata refresh cannot tell us whether an unacknowledged edit committed.
  let editUnconfirmed=false;
  const checkTimeline=()=>t('Edit unconfirmed. Check the timeline before repeating.','Результат не подтверждён. Перед повтором проверьте таймлайн.');
  function recordRequestError(op,cause,readCompleted){
    const e=normalizeError(cause);
    const pending=!readCompleted||bridge.needsReconnect||bridge.uncertain;
    if(pending)readFailures++;
    const hint=t('Waiting for AE. Retrying automatically…','Ожидаем AE. Повторяем подключение…');
    if(!state)U.text(dom.emptyText,pending?hint:D(e.message));
    if(editUnconfirmed)status(checkTimeline(),true);
    else if(pending&&op==='read')status(hint,false,true);
    else status(e.message,true);
    log(op,(e.code?e.code+' / '+e.stage+' · ':'')+e.message);
    if(op==='read'&&lastReport)return; // A heartbeat must not erase a write diagnostic.
    lastReport=D(e.message)+(e.code?'\nCode: '+e.code+'\nStage: '+e.stage+'\nRequest: '+op:'')+(e.host?'\n'+JSON.stringify(e.host,null,2):'');
  }
  let bgRefresh=null;
  function backgroundRead(){
    if(disposed||busy||document.hidden)return Promise.resolve(null);
    if(bgRefresh)return bgRefresh;
    clearTimeout(pollTimer);
    const needsStatus=!state||recovering();
    bgRefresh=(async()=>{
      try{
        const fresh=await bridge.call({op:'read'});
        if(disposed||!acceptRead(fresh))return null;
        if(needsStatus&&!busy){
          if(editUnconfirmed)status(checkTimeline(),true);
          else status(t('Synced with AE','Синхронизировано с AE'));
        }
        return fresh;
      }catch(cause){
        if(!disposed)recordRequestError('read',cause,false);
        return null;
      }
    })().finally(()=>{
      bgRefresh=null;
      if(!disposed&&!busy){render();schedulePoll();}
    });
    return bgRefresh;
  }
  async function request(data,quiet=false,expectedComp=null,expectedToken=null){
    if(disposed||busy)return null;
    if(data.op!=='read'&&!data.skipKeyConflicts)closeInlinePlan(false);
    const previewRevision=dialogRevision,previewTrigger=document.activeElement;
    if(data.op!=='read')closeTools();
    busy=true;clearTimeout(pollTimer);render();
    if(!quiet)status(data.op==='read'?t('Reading AE…','Читаем AE…'):t('Checking AE…','Проверяем AE…'));
    const edit=!data.preview&&['offset','applyPreview','gap','trim','split','labelSelectedKeys','setZone','select','seek'].includes(data.op);
    let readCompleted=false;
    try{
      // One foreground action may join an in-flight metadata read. Never queue behind another edit.
      const joinedBg=!!bgRefresh;
      let fresh=bgRefresh?await bgRefresh:null;
      if(disposed)return null;
      const live=!isDemo&&data.op==='offset'&&expectedToken===null&&expectedComp===null;
      const captured=!isDemo&&expectedToken!==null;
      const stale=!state||recovering()||Date.now()-lastSync>Math.min(1500,prefs.poll)||
        !state.layers.length||(data.scope==='selected'||data.scope==='auto')&&!countSelected(state);
      if((!fresh&&(!live&&!captured||stale))||(joinedBg&&data.scope==='selected'&&fresh&&!countSelected(state))){
        fresh=await bridge.call({op:'read'});
        if(disposed||!acceptRead(fresh))return null;
      }
      readCompleted=true;
      if(expectedComp!==null&&state.compId!==expectedComp)throw Error(t('Composition changed. Reopen this action in the intended composition.','Композиция сменилась. Откройте действие заново в нужной композиции.'));
      if(captured&&expectedToken!==state.token)throw Error(t('The plan expired. Preview again.','План устарел. Повторите проверку.'));
      if(data.scope==='selected'&&fresh&&!countSelected(state)){
        status(t('Select a layer in AE.','Выделите слой в AE.'),false,true);return null;
      }
      // A live offset resolves AE selection and CTI atomically in the host, even after a fresh read.
      const context=live?{live:true}:{token:captured?expectedToken:state.token};
      const result=data.op==='read'?fresh:await bridge.call(Object.assign({},data,context));
      if(disposed)return null;
      if(result.inactive){acceptRead(result);return null;}
      if(result.state){
        try{accept(result.state);}
        catch(error){error.code='RPC_DATA';error.stage='rpc';throw error;}
      }
      if(edit)editUnconfirmed=false;
      if(result.report)lastReport=result.report;
      if(result.failure){
        const failure=result.failure, context=failure.failure||{};
        const message=[result.message,failure.error&&failure.error.message].find(value=>typeof value==='string'&&value.trim()&&!/^(undefined|null)$/i.test(value.trim()))||t('AE rejected the operation.','AE отклонил операцию.');
        const detail=[message,context.phase,context.target].filter(Boolean).join(' · ');
        lastReport=result.report||JSON.stringify(failure,null,2);log(data.op,detail);status(detail,true);
      }
      else if(data.op==='read'&&editUnconfirmed)status(checkTimeline(),true);
      else if(!quiet){status(result.message||(isDemo?t('Demo · AE disconnected','Демо · AE не подключён'):t('Synced with AE','Синхронизировано с AE')),false,result.warning);log(data.op,result.message||t('confirmed','подтверждено'));}
      if((data.preview||result.preview)&&previewRevision===dialogRevision){
        const retry=data.op==='offset'&&!data.skipKeyConflicts
          ? {request:Object.assign({},data,{preview:true,skipKeyConflicts:true,cursorToken:state.cursorToken}),compId:state.compId,token:state.token}
          : null;
        showPreview(result,retry,!!data.skipKeyConflicts&&!dom.overlay.hidden,previewTrigger);
      }
      return result;
    }catch(cause){
      if(disposed)return null;
      if(edit&&readCompleted&&cause&&/^RPC_/.test(cause.code))editUnconfirmed=true;
      recordRequestError(data.op,cause,readCompleted);return null;
    }
    finally{busy=false;if(!disposed){render();schedulePoll();}}
  }
  function refresh(quiet=false){
    if(bgRefresh)return bgRefresh;
    return quiet?backgroundRead():request({op:'read'});
  }
  function available(c,s){
    // Empty or old metadata is a reason to read, never to discard the first click.
    const valid=s?s.valid:validFrames();
    if(c.context.includes('frames')&&!valid)return false;
    if(hasCEP())return !disposed&&!busy;
    return s?s.ready&&s.any:ready()&&!!state.layers.length&&(prefs.scope!=='selected'||!!countSelected(state));
  }
  function commandLabel(c){return c.surface==='shift'?directionLabel(c.args.region,c.args.direction):C.title(c,prefs.language);}
  function runCommand(id,preview,overrides={}){
    const c=C.get(id);
    if(!available(c))return null;
    if(c.form==='interval')return showInterval(c.args.action,id);
    if(c.form==='arrange')return showArrange(c.args.action,id);
    const context=Object.assign({},prefs,overrides);
    const payload=C.build(id,context,{},preview===undefined&&previewArmed&&c.preview==='optional'?true:preview);
    if(c.op==='offset'){
      if(overrides.smart)payload.smart=true;
      for(const key of ['depth','cascade','protectAudio','protectShy','labelFilter','labelIds','skipLocked','skipDisabled','skipUnsupported','skipProtected'])payload[key]=context[key];
      if(context.depth!==0||context.cascade)payload.preview=true;
      if(context.labelFilter!=='off'&&!context.labelIds.length){showOffsetOptions();return null;}
    }
    return request(payload);
  }
  function promptShift(command,depth){
    const side=command.args.region==='before'?t('Before cursor','До курсора'):t('After cursor','После курсора');
    const direction=command.args.direction<0?t('earlier','раньше'):t('later','позже');
    openDialog(side+' · '+direction,'<label class="setting-row" for="shift-step"><span>'+t('Frames for this shift','Кадры для этого сдвига')+'</span><input class="arrange-number" id="shift-step" type="text" value="'+prefs.frames+'" aria-describedby="shift-step-error"></label><p class="settings-status" id="shift-step-error" role="status"></p><div class="operation-actions"><button class="primary-button" id="shift-step-go">'+t('Preview Changes','Показать план')+'</button></div>');
    const field=$('shift-step'),button=$('shift-step-go'),feedback=$('shift-step-error');
    function getStep(){
      try{
        const frames=M.parseFrameStep(field.value,compFd());
        field.setAttribute('aria-invalid','false');feedback.textContent='';button.disabled=false;
        return frames;
      }catch(error){
        field.setAttribute('aria-invalid','true');feedback.textContent=D(error.message);button.disabled=true;
        return null;
      }
    }
    field.oninput=getStep;
    button.onclick=safe(()=>{
      const frames=getStep();
      if(frames===null)return;
      return runCommand(command.id,true,{frames,depth});
    });
    field.onkeydown=e=>{
      if(composing(e))return;
      if(e.key==='Escape'&&field.getAttribute('aria-invalid')==='true'){e.preventDefault();if(e.stopPropagation)e.stopPropagation();field.value=String(prefs.frames);getStep();return;}
      if(e.key==='Enter'){e.preventDefault();button.click();}
    };
    field.focus();field.select();
  }
  function listenKBar(){
    const cep=cepHost,eventName='com.frameflow.ae.panel.kbar';
    if(!cep||typeof cep.addEventListener!=='function')return;
    const receive=safe(async event=>{
      if(disposed||isDemo||!event||!event.data)return;
      const match=typeof event.data==='string'&&/^Offset(Next|Before)(Plus|Moins)(Comp)?(\?)?$/.exec(event.data.trim());
      if(!match){status(t('Unknown FrameFlow KBar argument.','Неизвестный аргумент KBar для FrameFlow.'),true);return;}
      if(busy||!dom.overlay.hidden||!dom.offsetPlan.hidden){
        status(t('Close the dialog or wait for the current edit.','Закройте диалог или дождитесь окончания операции.'),true);
        return;
      }
      const command=C.get((match[1]==='Next'?'after':'before')+(match[2]==='Plus'?'-plus':'-minus'));
      if(!available(command)){status(t('Check the frame step and layer scope.','Проверьте шаг и область слоёв.'),true);return;}
      const depth=match[3]?(prefs.depth||1):0;
      if(match[4])return promptShift(command,depth);
      return runCommand(command.id,depth!==0,{depth});
    });
    cep.addEventListener(eventName,receive);
    return ()=>{if(typeof cep.removeEventListener==='function')cep.removeEventListener(eventName,receive);};
  }
  function setupCommandSurfaces(){
    toolbarCommands.forEach(c=>{const b=U.actionButton({id:c.id,text:C.title(c,prefs.language),symbol:c.icon,onClick:safe(()=>runCommand(c.id))});b.setAttribute('data-command',c.id);if(c.id==='gap')b.setAttribute('aria-keyshortcuts','G');$('command-actions').append(b);});
    commandGroups.forEach(g=>{
      const button=U.actionButton({id:g.element,text:C.title(g,prefs.language),onClick:()=>{
        toolGroup=toolGroup===g?null:g;
        dom.commandTools.hidden=!toolGroup;
        render();
      }});
      button.setAttribute('aria-controls',g.element+'-actions');
      if(g.id==='time')button.setAttribute('aria-keyshortcuts','T');
      else if(g.id==='arrange')button.setAttribute('aria-keyshortcuts','A');
      $('command-groups').append(button);
      const actions=document.createElement('div');
      actions.setAttribute('id',g.element+'-actions');actions.className='tool-actions';
      groupActions(g,{ready:false,any:false,valid:true}).forEach(action=>{
        const control=U.actionButton({id:g.element+'-'+action.id,text:action.label,onClick:safe(()=>{
          closeTools(true);
          return action.onClick();
        })});
        control.setAttribute('data-choice',action.id);actions.append(control);
      });
      dom.commandTools.append(actions);
    });
    shiftCommands.forEach(c=>{
      const button=$(c.id);
      button.setAttribute('data-command',c.id);
      button.onclick=safe(e=>{
        if(e&&e.shiftKey)return promptShift(c,prefs.depth||0);
        if(e&&e.altKey&&(e.ctrlKey||e.metaKey||altGraph(e)))return;
        return runCommand(c.id,undefined,{smart:!!(e&&e.altKey)});
      });
    });
  }
  function groupActions(group,eligibility,includeAdvanced=false){
    const actions=groupedCommands.get(group.id).map(c=>({id:c.choice||c.id,label:commandLabel(c),disabled:!available(c,eligibility),onClick:()=>runCommand(c.id)}));
    if(group.id==='time'){
      actions.push(...timeToolItems(includeAdvanced));
    }
    return actions;
  }
  function schedulePoll(){
    clearTimeout(pollTimer);
    if(disposed||busy||bgRefresh||document.hidden||!hasCEP()||!dom.offsetPlan.hidden)return;
    if(!prefs.autoRefresh&&!recovering())return;
    const delay=inactive?750:recovering()?[350,700,1400,2400][Math.min(3,Math.max(0,readFailures-1))]:
      (document.hasFocus()?prefs.poll:Math.max(1200,prefs.poll));
    pollTimer=setTimeout(()=>{
      if(!document.hidden&&!busy&&!bgRefresh&&dom.overlay.hidden&&dom.offsetPlan.hidden)refresh(true);
      else schedulePoll();
    },delay);
  }
  function safe(fn){return (...args)=>{try{return Promise.resolve(fn(...args)).catch(e=>status(e.message,true));}catch(e){status(e.message,true);}};}
  function closeTools(restoreFocus=false){
    if(!toolGroup)return;
    const owner=$(toolGroup.element);
    $(toolGroup.element+'-actions').hidden=true;
    U.attribute(owner,'aria-expanded',false);
    toolGroup=null;dom.commandTools.hidden=true;
    if(restoreFocus)owner.focus();
  }
  function closeInlinePlan(restoreFocus=true){
    const plan=dom.offsetPlan;if(plan.hidden)return;
    dialogRevision++;plan.hidden=true;plan.innerHTML='';activePreview=null;
    if(restoreFocus&&inlineFocus&&document.contains(inlineFocus))inlineFocus.focus();
    inlineFocus=null;
  }
  function closePopover(restoreFocus=false){
    if(!activePopover)return;
    const {popover,trigger}=activePopover;
    activePopover=null;
    if(popover&&document.contains(popover))popover.hidden=true;
    if(trigger&&document.contains(trigger)){
      U.attribute(trigger,'aria-expanded',false);
      if(restoreFocus)trigger.focus();
    }
  }
  function openDialog(title,html){
    closePopover(false);clearSmartCue();
    if(dom.overlay.hidden){
      dialogFocus=dom.offsetPlan.contains(document.activeElement)?inlineFocus:document.activeElement;
    }
    dom.dialog.classList.remove('settings-screen');
    dom.dialog.classList.remove('palette-screen');
    dom.settingsNav.hidden=true;closeInlinePlan(false);dialogRevision++;closeTools();activePreview=null;
    dom.dialogTitle.textContent=title;dom.dialogBody.innerHTML=html;
    const footer=dom.dialogFooter,actions=dom.dialogBody.querySelector('.plan-actions,.operation-actions');
    footer.innerHTML='';footer.hidden=!actions;if(actions)footer.append(actions);
    const bodyFocusable=dom.dialogBody.querySelector('button,input,select,textarea,summary,a[href]');
    if(!bodyFocusable){
      U.attribute(dom.dialogBody,'tabindex','0');U.attribute(dom.dialogBody,'role','region');U.attribute(dom.dialogBody,'aria-labelledby','dialog-title');
    }else{
      U.attribute(dom.dialogBody,'tabindex','-1');
      if(dom.dialogBody.removeAttribute){dom.dialogBody.removeAttribute('role');dom.dialogBody.removeAttribute('aria-labelledby');}
    }
    // Move focus out of the panel before hiding it from assistive technology.
    dom.overlay.hidden=false;dom.dialog.focus();
    if('inert' in dom.app)dom.app.inert=true;
    U.attribute(dom.app,'aria-hidden',true);
    dom.dialogBody.scrollTop=0;dom.dialogBody.scrollLeft=0;
  }
  function closeDialog(){closePopover(false);dialogRevision++;if(!dom.overlay.hidden){dom.overlay.hidden=true;dom.dialogBody.innerHTML='';dom.dialogFooter.innerHTML='';dom.dialogFooter.hidden=true;dom.settingsNav.innerHTML='';dom.settingsNav.hidden=true;}U.attribute(dom.app,'aria-hidden',false);if('inert' in dom.app)dom.app.inert=false;activePreview=null;const target=dialogFocus;dialogFocus=null;if(target&&document.contains(target))target.focus();schedulePoll();}
  function download(name,text,type,feedbackEl){
    const cepFs=!demoOnly&&window.cep&&window.cep.fs;
    if(cepFs&&typeof cepFs.showSaveDialogEx==='function'&&typeof cepFs.writeFile==='function'){
      try{
        const isTxt=/\.txt$/i.test(name);
        const ext=isTxt?'txt':'json';
        const title=isTxt?t('Save Report','Сохранить отчёт'):t('Save JSON','Сохранить JSON');
        const dialog=cepFs.showSaveDialogEx(title,'',[ext],name,isTxt?'TXT':'JSON');
        if(!dialog||dialog.err!==0){
          const msg=t('Could not open the Save dialog.','Не удалось открыть диалог сохранения.');
          if(feedbackEl)U.text(feedbackEl,msg);
          status(msg,true);
          return false;
        }
        const target=typeof dialog.data==='string'?dialog.data.trim():'';
        if(!target)return false;
        const written=cepFs.writeFile(target,String(text));
        if(!written||written.err!==0){
          const msg=t('Could not write file (CEP error '+(written?written.err:'?')+').','Не удалось записать файл (ошибка CEP '+(written?written.err:'?')+').');
          if(feedbackEl)U.text(feedbackEl,msg);
          status(msg,true);
          return false;
        }
        const okMsg=t('Saved','Сохранено');
        if(feedbackEl)U.text(feedbackEl,okMsg);
        status(okMsg);
        return true;
      }catch(err){
        const msg=err&&err.message?err.message:t('Could not save file.','Не удалось сохранить файл.');
        if(feedbackEl)U.text(feedbackEl,msg);
        status(msg,true);
        return false;
      }
    }
    const mime=type||(/\.txt$/i.test(name)?'text/plain;charset=utf-8':'application/json;charset=utf-8');
    const a=document.createElement('a'),url=URL.createObjectURL(new Blob([text],{type:mime}));
    a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
    const timer=setTimeout(()=>{revokeTimers.delete(timer);URL.revokeObjectURL(url);},2000);
    revokeTimers.set(timer,url);
    return true;
  }
  function choice(key,choices,labelledBy,ariaLabel){const groupAttr=labelledBy?' aria-labelledby="'+esc(labelledBy)+'"':ariaLabel?' aria-label="'+esc(ariaLabel)+'"':'';return '<div class="settings-choice" role="group"'+groupAttr+'>'+choices.map(([v,label])=>'<button type="button" data-pref="'+key+'" data-value="'+v+'" aria-pressed="'+(prefs[key]===v)+'">'+esc(label)+'</button>').join('')+'</div>';}
  function sliderTitle(label,def,unit){return label+' · '+t('Double-click slider to reset (default ','Двойной щелчок по ползунку сбрасывает (по умолч. ')+def+unit+')';}
  function resetButtonHtml(id,label,disabled){return '<button id="'+id+'" type="button" class="icon-button compact-reset" aria-label="'+esc(label)+'" title="'+esc(label)+'"'+(disabled?' disabled':'')+'>'+icons('reset')+'</button>';}
  function range(key,label,unit='px'){
    const [railMin,railMax]=M.sliderRanges[key],[physMin,physMax]=M.ranges[key],val=prefs[key],def=effectiveDefault(key),extended=val<railMin||val>railMax;
    const curMin=Math.min(railMin,val),curMax=Math.max(railMax,val);
    const resetLabel=t('Reset ','Сбросить ')+label+' ('+def+unit+')';
    return '<div class="setting-slider" data-slider-wrap="'+key+'">'+
      '<div class="setting-slider-head"><label for="pref-'+key+'">'+label+'</label>'+
      '<span class="setting-slider-meta"><span id="extended-'+key+'" class="range-badge"'+(extended?'':' hidden')+' title="'+esc(t('Beyond standard slider range (','Вне стандартного диапазона ползунка (')+railMin+'–'+railMax+')')+'">+</span>'+
      resetButtonHtml('reset-'+key,resetLabel,val===def)+'</span></div>'+
      '<div class="range-wrap"><input id="pref-'+key+'" data-range="'+key+'" type="range" min="'+curMin+'" max="'+curMax+'" step="1" value="'+val+'"'+(extended?' data-extended="true"':'')+' title="'+esc(sliderTitle(label,def,unit))+'">'+
      '<input id="value-'+key+'" type="number" data-number="'+key+'" min="'+physMin+'" max="'+physMax+'" step="1" value="'+val+'" aria-label="'+label+' ('+unit+')" aria-describedby="error-'+key+'"><span>'+unit+'</span></div>'+
      '<p id="error-'+key+'" class="setting-error" role="status"></p></div>';
  }
  function toggle(key,label,isSwitch=true){return '<label class="setting-row"><span>'+label+'</span><input type="checkbox"'+(isSwitch?' role="switch"':'')+' data-toggle="'+key+'" '+(prefs[key]?'checked':'')+(isSwitch?' aria-checked="'+Boolean(prefs[key])+'"':'')+'></label>';}
  function showReport(autoCopy=false){
    openDialog(t('FrameFlow Report','Отчёт FrameFlow'),'<p class="note">'+t('The report stays on your computer. Review it before sharing.','Отчёт остаётся на вашем компьютере. Просмотрите его перед отправкой.')+'</p><textarea id="report-text" class="report-text" readonly aria-label="'+t('Report text','Текст отчёта')+'"></textarea><div class="settings-actions"><button id="copy-report" class="primary-button">'+t('Copy','Скопировать')+'</button><button id="export-report" class="secondary-button">'+t('Save TXT','Сохранить TXT')+'</button><span id="report-copy-state" class="note" role="status" aria-live="polite"></span></div>');
    const field=$('report-text'),copyState=$('report-copy-state');field.value=reportText();
    const copy=()=>copyToClipboard(field.value,field,copyState,t('Copied','Скопировано'));
    $('copy-report').onclick=copy;$('export-report').onclick=()=>download('FrameFlow-'+M.VERSION+'-report.txt',field.value,null,copyState);if(autoCopy)copy();
  }
  // AE's standard label IDs. Never use a chrome tone to recolor a layer.
  const aeLabels=['#929292','#b53838','#e4d84c','#77c1c6','#c895b5','#a9a9ca','#e5b7a3','#b2ca94','#677ed7','#54a76b','#a977d2','#e89238','#876249','#d66ac2','#39b9d1','#bba487','#599879'];
  function guardPills(p){
    const g=p.guard,parts=[];
    if(p.cascade)parts.push(t('Cascade','Каскад'));
    if(g){
      if(g.locked)parts.push(t('Locked','Заблокировано')+' '+g.locked);
      if(g.shy)parts.push('Shy '+g.shy+' · '+(g.protectShy?t('protected','защита'):t('included','в плане')));
      if(g.audio)parts.push(t('Audio ','Звук ')+g.audio+' · '+(g.protectAudio?t('protected','защита'):t('included','в плане')));
    }
    return parts.length?'<div class="guard-pills" role="note">'+parts.map(s=>'<span>'+esc(s)+'</span>').join('')+'</div>':'';
  }
  function timeline(p,expanded){
    // Each source has its own clock. Draw before/after in local seconds on the same axis per row.
    const tracks=p.targets.filter(x=>x.before&&x.after||x.keySpan).slice(0,expanded?8:1);
    if(!tracks.length)return '';
    const legend=t('Top: original. Bottom: planned. Tick: cursor.','Сверху было, снизу станет. Риска — курсор.');
    return '<div class="mini-timeline" role="img" aria-label="'+legend+'" title="'+legend+'">'+tracks.map(x=>{
      const a=x.before?[x.before.inPoint,x.before.outPoint,x.after.inPoint,x.after.outPoint]:x.keySpan;
      const cursor=Number.isFinite(x.cursor)?x.cursor:p.cti;
      if(![...a,cursor].every(Number.isFinite))return '';
      const low=Math.min(...a,cursor),span=Math.max(...a,cursor)-low||1;
      const pos=t=>2+96*(t-low)/span,bar=i=>'<i style="left:'+pos(a[i])+'%;width:'+Math.max(.7,pos(a[i+1])-pos(a[i]))+'%"></i>';
      const label=x.layerLabel||0,extra=!expanded&&p.counts.changes>1?' +'+(p.counts.changes-1):'';
      return '<div class="mini-track"><span>'+esc((x.index?'#'+x.index:'CTI')+extra)+'</span><div class="mini-axis" style="--label:'+aeLabels[Number.isInteger(label)&&label>=0&&label<=16?label:0]+'">'+bar(0)+bar(2)+'<b style="left:'+pos(cursor)+'%"></b></div></div>';
    }).join('')+'</div>';
  }
  function showPreview(result,retry=null,expanded=false,trigger=null){
    const p=result.preview;
    if(!p){
      status(isDemo
        ?t('Connect After Effects to calculate a plan.','Подключите After Effects для расчёта плана.')
        :t('AE returned no plan. Try again.','AE не вернул план. Повторите проверку.'),!isDemo);
      return;
    }
    const time=v=>M.timecode(v,p.frameDuration,p.displayStart),delta=(p.delta>0?'+':'−')+Number(Math.abs(p.delta/p.frameDuration).toFixed(3))+' '+frameWord(p.frames),kind={layer:t('Whole layer','Слой целиком'),edge:t('Edge + keys','Край и ключи'),property:t('Keys','Ключи')};
    const operation=p.arrangement?arrangeNames()[p.arrangement.action]:p.operation==='gap'?t('Close Gap','Убрать паузу'):p.operation==='insertTime'?t('Insert Time','Вставить время'):p.operation==='removeTime'?t('Remove Time','Удалить время'):(p.region==='before'?t('Before cursor','До курсора'):t('After cursor','После курсора'))+' · '+delta;
    const canSkip=retry&&p.blocked&&p.counts.conflictLayers&&p.counts.changes;
    const skipAction=canSkip?'<button id="preview-without-conflicts" class="primary-button">'+
      t('Preview without conflicting layers','План без конфликтующих слоёв')+'</button>':'';
    const skippedConflicts=!retry&&p.counts.conflictLayers
      ?'<p class="plan-message warning">'+t('Conflicting layers kept: ','Конфликтующих слоёв сохранено: ')+p.counts.conflictLayers+'</p>':'';
    const renderRows=()=>p.targets.map(target=>{
      const fd=target.frameDuration||p.frameDuration,localTime=v=>M.timecode(v,fd,target.displayStart===undefined?p.displayStart:target.displayStart);
      const targetDelta=typeof target.delta==='number'?target.delta:p.delta;
      const signedFrames=value=>(value>0?'+':value<0?'−':'')+Number(Math.abs(value/fd).toFixed(6));
      const keyRange=Number.isFinite(target.minKeyDelta)&&Number.isFinite(target.maxKeyDelta)
        ? signedFrames(target.minKeyDelta)+(Math.abs(target.maxKeyDelta-target.minKeyDelta)>fd*.000001?' … '+signedFrames(target.maxKeyDelta):'')
        : '';
      const shift=(keyRange||signedFrames(targetDelta))+' '+frameWord(Math.round(Math.abs((keyRange?target.maxKeyDelta:targetDelta)/fd)));
      const rootLayer=!target.layerName&&state&&state.layers.find(l=>l.id===target.layerId);
      let title=target.layerName||(rootLayer&&rootLayer.name)||t('Composition markers','Маркеры композиции');
      if(target.compName&&p.nestedSources&&p.nestedSources.length)title=target.compName+' / '+title;
      let description=(Number.isInteger(target.axis)?'XYZ'[target.axis]+' · ':'')+kind[target.kind]+' · '+shift;
      if(target.kind==='edge'){
        description=[['inPoint','In'],['outPoint','Out']].filter(([k])=>Math.abs(target.before[k]-target.after[k])>fd*.000001).map(([k,label])=>label+' '+localTime(target.before[k])+' → '+localTime(target.after[k])).join(' · ')+(target.keys?' · '+t('Keys','Ключи')+' '+shift:'')+(target.clamped?t(' · source limit',' · предел исходника'):'');
        if(target.axes&&target.axes.length)description+=' · '+[...new Set(target.axes)].map(axis=>'XYZ'[axis]).join(' / ');
      }else if(target.kind==='layer')description+=' · In '+localTime(target.before.inPoint)+' → '+localTime(target.after.inPoint);
      return '<div class="plan-target"><div class="plan-target-title"><strong>'+(target.position?target.position+'. ':'')+esc(title)+'</strong><span>'+(target.index?'#'+target.index+' · ':'')+target.keys+' '+t('keys','кл.')+'</span></div><p>'+esc(description)+'</p></div>';
    }).join('');
    const nested=p.nestedSources&&p.nestedSources.length?'<p class="plan-message">'+t('Nested sources','Вложенные композиции')+' ('+p.nestedSources.length+'): '+p.nestedSources.map(s=>esc(s.name)).join(', ')+'</p>':'';
    const marker=p.markerReference?'<p class="plan-message">'+t('Marker reference · ','Опорный слой · ')+esc(p.markerReference.name)+' ('+p.markerReference.count+')</p>':'';
    const arrangement=p.arrangement?'<p class="plan-message">'+esc(orderNames()[p.arrangement.order])+' · '+(p.arrangement.anchor==='cursor'?t('AE Cursor','Курсор AE'):t('First Layer','Первый слой'))+(p.arrangement.action==='sequence'||p.arrangement.action==='stagger'?' · '+p.arrangement.frames+' '+frameWord(p.arrangement.frames):'')+'</p>':'';
    const interval=p.interval?'<p class="plan-message">'+esc((p.operation==='removeTime'?'['+time(p.interval.start)+' → '+time(p.interval.end)+')':time(p.interval.start)+' · '+delta)+' · '+(p.interval.crossing==='keep'?t('Keep crossing layers','Оставить пересекающие слои'):t('Retime crossing animation','Изменить тайминг анимации')))+'. '+t('Composition duration unchanged. No layers or keys are deleted.','Длительность композиции не меняется. Слои и ключи не удаляются.')+'</p>':'';
    const inline=!expanded&&(p.operation==='offset'||p.operation==='gap');
    const limited=Number.isSafeInteger(p.counts.mediaClamped)&&p.counts.mediaClamped>0?p.counts.mediaClamped:0;
    const limitedSummary=limited?limited+' '+t('limited','огран.'):'';
    const skippedWord=word(p.counts.skipped,'skipped','skipped','пропуск','пропуска','пропусков');
    const limitBanner=limited?'<p class="plan-media-limit" id="plan-media-limit" role="note"><strong>'+
      limited+' '+word(limited,'layer limited by source','layers limited by source','слой ограничен исходником','слоя ограничены исходником','слоёв ограничено исходником')+
      '</strong><span>'+t('Edges and keys use the same available frames.','Край и ключи сдвигаются на одинаковое число доступных кадров.')+'</span></p>':'';
    const intro='<p class="plan-context"><strong>'+esc(operation)+'</strong><br>'+esc(time(p.cti))+' · '+esc(scopeNames()[p.scope])+'</p>'+
      limitBanner+arrangement+interval+nested+marker+skippedConflicts+
      '<div class="plan-summary"><span><strong>'+p.counts.layers+'</strong> '+word(p.counts.layers,'layer','layers','слой','слоя','слоёв')+'</span>'+
      '<span><strong>'+p.counts.keys+'</strong> '+word(p.counts.keys,'key','keys','ключ','ключа','ключей')+'</span>'+
      '<span><strong>'+p.counts.skipped+'</strong> '+skippedWord+'</span>'+
      (p.counts.keptCrossing?'<span><strong>'+p.counts.keptCrossing+'</strong> '+t('kept','оставлено')+'</span>':'')+'</div>'+
      (p.blocked?'<p class="plan-message error">'+t('Writing blocked. See the reasons below.','Запись заблокирована. Причины ниже.')+'</p>':'<p class="plan-message">'+(p.counts.changes?t('Nothing changed yet.','Пока ничего не изменено.'):t('No matching changes. Scene stays unchanged.','Подходящих изменений нет. Сцена останется прежней.'))+'</p>')+
      (p.counts.mediaSkipped?'<p class="plan-message warning">'+t('Insufficient source handles: ','Без запаса исходника: ')+p.counts.mediaSkipped+'. '+t('These layers and their keys stay in place.','Эти слои и все их ключи останутся на месте.')+'</p>':'')+
      (p.counts.protectedSkipped?'<p class="plan-message warning">'+t('Layers kept to protect their regions: ','Слоёв сохранено для защиты зон: ')+p.counts.protectedSkipped+'</p>':'')+
      (p.counts.outsideComposition?'<p class="plan-message warning">'+p.counts.outsideComposition+' '+word(p.counts.outsideComposition,'layer extends beyond the composition. Duration stays unchanged.','layers extend beyond the composition. Duration stays unchanged.','слой выходит за границы композиции. Длительность не меняется.','слоя выходят за границы композиции. Длительность не меняется.','слоёв выходят за границы композиции. Длительность не меняется.')+'</p>':'');
    const details=()=>'<div class="plan-targets">'+renderRows()+'</div>'+(p.targetsOmitted?'<p class="note">'+t('More targets: ','Ещё целей: ')+p.targetsOmitted+'. '+t('See the report.','Подробности — в отчёте.')+'</p>':'')+(p.errors.length||p.skips.length?'<h3>'+t('Reasons & skipped targets','Причины и пропуски')+'</h3><ul class="plan-reasons">'+p.errors.concat(p.skips).map(reason=>'<li>'+esc(D(reason))+'</li>').join('')+'</ul>':'')+(p.skipsOmitted?'<p class="note">'+t('More skipped: ','Ещё пропусков: ')+p.skipsOmitted+'.</p>':'');
    const actions='<div class="plan-actions">'+skipAction+'<button id="apply-preview" class="primary-button" '+(p.blocked||!p.counts.changes||isDemo?'disabled':'')+'>'+t('Apply Plan','Применить план')+'</button><button id="plan-report" class="quiet-button">'+t('Technical Report','Технический отчёт')+'</button></div>';
    const footnote='<p class="plan-footnote">'+t('Valid for 2 minutes. AE rechecks the same targets before writing. Changes require a new preview.','План действует 2 минуты. AE повторно проверит те же цели перед записью. При изменениях потребуется новая проверка.')+'</p>';

    if(inline){
      if(!dom.overlay.hidden)closeDialog();
      const pane=dom.offsetPlan;
      if(pane.hidden)inlineFocus=trigger&&document.contains(trigger)?trigger:document.activeElement;
      const expandLabel=t('Open full change plan','Открыть полный план изменений');
      const summary=p.counts.changes+' '+word(p.counts.changes,'change','changes','изменение','изменения','изменений')+' · '+p.counts.keys+' '+word(p.counts.keys,'key','keys','кл.','кл.','кл.')+
        (limited?' · '+limitedSummary:'')+(p.counts.skipped?' · '+p.counts.skipped+' '+skippedWord:'');
      pane.innerHTML='<header class="inline-plan-heading"><strong>'+esc(operation)+'</strong><span>'+esc(summary)+'</span>'+
        '<div class="plan-controls"><button type="button" id="expand-offset-plan" class="icon-button" aria-haspopup="dialog" aria-label="'+expandLabel+'" title="'+expandLabel+'">'+icons('expand')+'</button>'+
        '<button type="button" id="close-offset-plan" class="icon-button" aria-label="'+t('Close plan','Закрыть план')+'">'+icons('close')+'</button></div></header>'+
        guardPills(p)+timeline(p,false)+
        (p.blocked?'<p class="inline-plan-notice error">'+esc(p.errors[0]||t('Writing blocked','Запись заблокирована'))+'</p>':
          !p.counts.changes?'<p class="inline-plan-notice">'+t('No matching changes','Подходящих изменений нет')+'</p>':'')+
        actions+'<details id="offset-plan-details"><summary>'+t('Details','Подробности')+'</summary><div id="offset-plan-details-body"></div></details>';
      pane.hidden=false;
      pane.scrollTop=0;
      $('expand-offset-plan').onclick=()=>{
        // Reuse the captured ID, token, retry context and expiry. No second preview RPC.
        if(!busy&&activePreview===p)showPreview(result,retry,true,inlineFocus);
      };
      $('close-offset-plan').onclick=()=>{closeInlinePlan();schedulePoll();};
      const body=$('offset-plan-details-body');
      $('offset-plan-details').addEventListener('toggle',event=>{
        if(event.target.open&&pane.contains(body)&&!body.innerHTML)body.innerHTML=intro+details()+footnote;
      });
    }else{
      openDialog(t('Change Plan','План изменений'),guardPills(p)+intro+timeline(p,true)+details()+actions+footnote);
      if(expanded&&trigger&&document.contains(trigger))dialogFocus=trigger;
      if(limited)U.attribute($('apply-preview'),'aria-describedby','plan-media-limit');
    }
    if(canSkip)$('preview-without-conflicts').onclick=safe(async()=>{
      const revision=dialogRevision;
      const result=await request(retry.request,false,retry.compId,retry.token);
      if(!result&&revision===dialogRevision){if(inline)closeInlinePlan();else closeDialog();schedulePoll();}
    });
    const planState=result.state||state;
    const planToken=planState.token,compId=planState.compId;
    activePreview=p;
    $('apply-preview').onclick=safe(()=>{
      if(busy||activePreview!==p||p.blocked||!p.counts.changes||isDemo)return;
      if(inline)closeInlinePlan();else closeDialog();
      return request({op:'applyPreview',previewId:p.id},false,compId,planToken);
    });
    $('plan-report').onclick=()=>showReport(true);
  }
  function showArrange(action,commandId){
    const align=action==='alignIn'||action==='alignCenter'||action==='alignOut',minFrames=action==='sequence'?0:1;
    const chips=(name,choices,value,labelledBy)=>'<div class="settings-choice" role="group" aria-labelledby="'+labelledBy+'">'+Object.keys(choices).map(k=>'<button type="button" data-arrange-'+name+'="'+k+'" class="'+(k===value?'active':'')+'" aria-pressed="'+(k===value)+'">'+esc(choices[k])+'</button>').join('')+'</div>';
    const quickList=action==='sequence'?[0,...prefs.quickSteps.filter(n=>n!==0)].slice(0,8):prefs.quickSteps;
    const initialVal=action==='sequence'?sequenceGap:prefs.frames;
    const alignNote=action==='alignCenter'?t('Moves each whole layer to align its center with the AE cursor.','Переносит каждый слой целиком, совмещая центр с курсором AE.'):t('Moves each whole layer to align its '+(action==='alignIn'?'In':'Out')+' point with the AE cursor.','Переносит каждый слой целиком, совмещая '+(action==='alignIn'?'начало':'конец')+' с курсором AE.');
    openDialog(arrangeNames()[action],'<p class="plan-context">'+esc(scopeNames()[prefs.scope])+' · '+t('Whole layers + all keys','Целые слои и все ключи')+'</p>'+(align?'':'<p id="arrange-order-label" class="setting-label">'+t('Order','Порядок')+'</p>'+chips('order',orderNames(),arrangeOrder,'arrange-order-label')+'<p id="arrange-anchor-label" class="setting-label">'+t('Start at','Начать от')+'</p>'+chips('anchor',{cursor:t('AE Cursor','Курсор AE'),first:t('First Layer','Первый слой')},arrangeAnchor,'arrange-anchor-label')+'<label class="setting-row" for="arrange-frames"><span>'+(action==='sequence'?t('Gap · frames','Зазор · кадры'):t('Step · frames','Шаг · кадры'))+'</span><span class="arrange-step-wrap"><span id="arrange-duration" class="step-duration"></span><input id="arrange-frames" class="arrange-number" type="text" inputmode="text" maxlength="96" value="'+initialVal+'" aria-invalid="false" aria-describedby="arrange-error" title="'+esc(t('Frames, math, or time (e.g. 0.5s, 250ms, 12/2)','Кадры, выражение или время (напр. 0.5s, 250ms, 12/2)'))+'"></span></label><div id="arrange-steps" class="presets arrange-presets" role="group" aria-label="'+t('Quick frame steps','Быстрые шаги в кадрах')+'">'+quickList.map(n=>'<button type="button" data-arrange-step="'+n+'" aria-pressed="'+(n===initialVal)+'">'+n+'</button>').join('')+'</div>')+'<p class="note">'+(action==='sequence'?t('Each layer starts after the previous one ends. A zero gap joins them end to end.','Каждый слой начинается после конца предыдущего. Нулевой зазор соединяет их встык.'):action==='stagger'?t('Spaces layer starts evenly. Existing durations stay intact.','Равномерный шаг между началами слоёв. Длительности сохраняются.'):alignNote)+'</p><p class="note">'+t('Composition duration and composition markers stay unchanged.','Длительность и маркеры композиции не меняются.')+'</p><p id="arrange-error" class="settings-status" role="status"></p><div class="operation-actions"><button id="arrange-preview" class="primary-button">'+t('Preview Changes','Показать план')+'</button></div>');
    ['order','anchor'].forEach(key=>$('dialog-body').querySelectorAll('[data-arrange-'+key+']').forEach(b=>b.onclick=()=>{if(key==='order')arrangeOrder=b.dataset.arrangeOrder;else arrangeAnchor=b.dataset.arrangeAnchor;$('dialog-body').querySelectorAll('[data-arrange-'+key+']').forEach(el=>{const on=el===b;el.classList.toggle('active',on);el.setAttribute('aria-pressed',String(on));});}));
    const field=$('arrange-frames'),dur=$('arrange-duration'),stepChips=[...$('dialog-body').querySelectorAll('[data-arrange-step]')];
    let lastValid=initialVal;
    const parseArrange=()=>{if(!field)return 1;return M.parseFrameStep(field.value,compFd(),{min:minFrames});};
    const syncArrange=()=>{
      let n=null,ok=false;
      try{n=parseArrange();ok=true;lastValid=n;}catch(ignored){}
      if(field)field.setAttribute('aria-invalid',String(!ok));
      $('arrange-preview').disabled=!ok||busy;
      $('arrange-error').textContent=ok?'':t('Enter a whole frame count in the shown range.','Введите целое число кадров в указанном диапазоне.');
      if(dur){
        if(ok){const sec=n*compFd();U.text(dur,(sec>=10?sec.toFixed(1):sec.toFixed(2))+' '+(prefs.language==='ru'?'с':'s'));}
        else U.text(dur,'');
      }
      stepChips.forEach(b=>{const on=ok&&Number(b.dataset.arrangeStep)===n;b.classList.toggle('active',on);b.setAttribute('aria-pressed',String(on));});
      return ok?n:null;
    };
    if(field){
      field.oninput=syncArrange;
      field.onblur=()=>{const n=syncArrange();if(n!==null)field.value=String(n);};
      field.onkeydown=e=>{
      if(composing(e))return;
        if(e.key==='Escape'&&field.getAttribute('aria-invalid')==='true'){e.preventDefault();if(e.stopPropagation)e.stopPropagation();field.value=String(lastValid);syncArrange();return;}
        if(!busy&&(e.key==='ArrowUp'||e.key==='ArrowDown')){e.preventDefault();let cur=lastValid;try{cur=parseArrange();}catch(ignored){}const next=Math.max(minFrames,Math.min(1000000,cur+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?10:1)));field.value=String(next);syncArrange();return;}
        if(e.key==='Enter'){e.preventDefault();const n=syncArrange();if(n!==null){field.value=String(n);$('arrange-preview').click();}}
      };
      stepChips.forEach(b=>b.onclick=()=>{field.value=b.dataset.arrangeStep;syncArrange();});
      syncArrange();
    }
    $('arrange-preview').onclick=safe(()=>{const n=syncArrange();if(n===null)return;const frames=align?1:n;if(action==='sequence')sequenceGap=frames;return request(C.build(commandId,prefs,{order:arrangeOrder,anchor:align?'cursor':arrangeAnchor,frames},true));});
  }
  function timeToolItems(advanced){
    const disabled=!ready()||isDemo;
    const items=[
      {id:'measure-time',label:t('Measure selection','Измерить выделение'),disabled,onClick:measureSelection},
      {id:'work-step',label:t('Use work area length','Шаг по рабочей области'),disabled:busy||(!hasCEP()&&!state),onClick:useWorkArea},
      {id:'favorite-step',label:t('Save step','Сохранить шаг'),disabled:busy||!validFrames()||prefs.quickSteps.includes(prefs.frames),onClick:saveCurrentStep}
    ];
    // These are discoverable in the command palette without filling the small Time tray.
    if(advanced)items.push(
      {id:'inspect-precomps',label:t('Inspect precomps','Вложения'),disabled,onClick:()=>showPrecompHierarchy(state?state.compId:null,false)},
      {id:'markerReference',label:t('Marker reference','Опорные маркеры'),disabled,onClick:showMarkerReference},
      {id:'time-zone',label:t('Range from cursor','Интервал от курсора'),disabled,onClick:showTimeZone},
      {id:'offset-counter',label:t('Offset counter','Счётчик сдвига'),disabled,onClick:showOffsetCounter}
    );
    return items;
  }
  async function useWorkArea(){
    const reply=await request({op:'read'},true);
    if(!reply||disposed)return;
    const n=Math.round(reply.state.workDuration/compFd());
    if(!Number.isInteger(n)||n<1||n>1000000){status(t('Work area is outside the step range.','Длина рабочей области вне диапазона шага.'),true);return;}
    setFrames(n);status(t('Work area','Рабочая область')+' · '+n+' '+frameWord(n));
  }
  async function measureSelection(){
    if(disposed||busy||!ready()||isDemo)return;
    closeInlinePlan(false);
    const revision=dialogRevision;
    const result=await request({op:'measureTime'},false,state.compId);
    if(!result||!result.measurement||revision!==dialogRevision)return;
    const m=result.measurement, rounded=Math.round(m.frames);
    const title=m.kind==='keys'?t('Selected key span','Размах выделенных ключей'):m.kind==='cursorKey'?t('Cursor to selected key','От курсора до ключа'):t('Selected layer span','Размах выделенных слоёв');
    const display=n=>M.timecode(n,result.state.frameDuration,result.state.displayStart);
    openDialog(title,'<p class="plan-context">'+Number(m.frames.toFixed(4))+' '+frameWord(m.frames)+'</p><p>'+display(m.start)+' → '+display(m.end)+'</p>'+(m.seam?'<p class="note">'+(m.seam.kind==='gap'?t('Gap','Зазор'):t('Overlap','Перекрытие'))+' · '+Number(m.seam.frames.toFixed(4))+' '+frameWord(m.seam.frames)+'</p>':'')+'<div class="operation-actions"><button id="use-measure" class="primary-button">'+t('Use step','Использовать шаг')+' · '+rounded+'</button>'+(m.seam?'<button id="use-seam" class="secondary-button">'+(m.seam.kind==='gap'?t('Use gap','Взять зазор'):t('Use overlap','Взять перекрытие'))+'</button>':'')+'</div>');
    if(m.seam){const step=Math.round(m.seam.frames);$('use-seam').disabled=step<1||step>1000000;$('use-seam').onclick=()=>{setFrames(step);closeDialog();};}
    $('use-measure').disabled=rounded<1||rounded>1000000;
    $('use-measure').onclick=()=>{setFrames(rounded);closeDialog();};
  }
  function showOffsetCounter(){
    const value=state.offsetCounter||0, compId=state.compId, baseToken=state.token;
    openDialog(t('Offset counter','Счётчик сдвига'),'<p class="plan-context">'+(value>0?'+':'')+value+' '+frameWord(value)+'</p><p class="note">'+t('Signed frame step, counted once per successful shift in this composition during this session. Undo and Redo do not change the counter.','Шаг со знаком для каждого успешного сдвига в этой композиции за сеанс. Undo и Redo не меняют счётчик.')+'</p><div class="operation-actions"><button id="use-counter" class="primary-button">'+t('Use as step','Использовать как шаг')+'</button><button id="reset-counter" class="secondary-button">'+t('Reset counter','Обнулить счётчик')+'</button></div>');
    $('use-counter').disabled=!value||Math.abs(value)>1000000;
    $('use-counter').onclick=()=>{setFrames(Math.abs(value));closeDialog();};
    $('reset-counter').disabled=!value;
    $('reset-counter').onclick=safe(async()=>{const revision=dialogRevision;const result=await request({op:'resetCounter',baseToken},false,compId);if(result&&!result.failure&&revision===dialogRevision)showOffsetCounter();});
  }
  function showTimeZone(){
    const comp=state, fd=comp.frameDuration, max=Math.floor(comp.duration/fd+0.000001), origin=Math.round(comp.time/fd);
    const initial=Math.min(max,origin+prefs.frames)>origin?Math.min(max,origin+prefs.frames):Math.max(0,origin-prefs.frames);
    const display=n=>M.timecode(n,fd,comp.displayStart);
    openDialog(t('Range from cursor','Интервал от курсора'),'<p class="plan-context">'+t('Cursor','Курсор')+' · '+display(comp.time)+'</p><label class="setting-row" for="zone-end"><span>'+t('Other endpoint · frame from comp start','Вторая граница · кадр от начала композиции')+'</span><input class="arrange-number" id="zone-end" type="number" min="0" max="'+max+'" step="1" value="'+initial+'" aria-describedby="zone-description"></label><div class="range-row-plain"><input id="zone-slider" type="range" min="0" max="'+max+'" step="1" value="'+initial+'" aria-label="'+t('Range endpoint','Граница интервала')+'" title="'+esc(sliderTitle(t('Range endpoint','Граница интервала'),initial,' '+frameWord(initial)))+'">'+resetButtonHtml('reset-zone',t('Reset range endpoint (','Сбросить границу (')+initial+')',true)+'</div><p id="zone-description" role="status"></p><div class="operation-actions"><button id="use-zone" class="primary-button">'+t('Use as step','Использовать как шаг')+'</button><button id="apply-zone" class="secondary-button">'+t('Set AE work area','Задать рабочую область AE')+'</button></div>');
    const field=$('zone-end'),slider=$('zone-slider'),resetBtn=$('reset-zone'),apply=$('apply-zone'),use=$('use-zone');
    function update(){
      const end=Number(field.value), valid=String(field.value).trim()!==''&&Number.isInteger(end)&&end>=0&&end<=max;
      const span=Math.abs(end-comp.time/fd), rounded=Math.round(span);
      const spanValid=valid&&span>=1-0.000001;
      field.setAttribute('aria-invalid',String(!valid));field.dataset.spanValid=String(spanValid);apply.disabled=!spanValid;
      use.disabled=!valid||rounded<1||rounded>1000000;
      if(valid)slider.value=end;
      if(resetBtn)resetBtn.disabled=valid&&end===initial;
      $('zone-description').textContent=valid?display(Math.min(comp.time,end*fd))+' → '+display(Math.max(comp.time,end*fd))+' · '+Number(span.toFixed(4))+' '+frameWord(span):t('Choose an endpoint inside the composition.','Выберите границу внутри композиции.');
    }
    const resetZone=()=>{field.value=String(initial);slider.value=String(initial);update();};
    field.oninput=update;
    field.onkeydown=e=>{
      if(composing(e))return;
      if(e.key==='Escape'&&field.getAttribute('aria-invalid')==='true'){e.preventDefault();if(e.stopPropagation)e.stopPropagation();resetZone();}
    };
    bindSliderReset(slider,()=>initial,resetZone,v=>{field.value=String(v);update();});
    if(resetBtn)resetBtn.onclick=resetZone;
    use.onclick=()=>{setFrames(Math.round(Math.abs(Number(field.value)-comp.time/fd)));closeDialog();};
    apply.onclick=safe(async()=>{const revision=dialogRevision;const result=await request({op:'setZone',baseToken:comp.cursorToken,endFrame:Number(field.value)},false,comp.compId);if(result&&!result.failure&&revision===dialogRevision)closeDialog();});
    update();
  }
  function showInterval(action,commandId){
    openDialog(action==='insert'?t('Insert Time','Вставить время'):t('Remove Time','Удалить время'),'<p class="plan-context">'+readFrames()+' '+frameWord(readFrames())+' '+t('at the AE cursor','от курсора AE')+' · '+esc(scopeNames()[prefs.scope])+'</p><p id="interval-crossing-label" class="setting-label">'+t('Layers crossing the interval','Слои на пересечении интервала')+'</p><div class="settings-choice" role="group" aria-labelledby="interval-crossing-label"><button type="button" data-crossing="keep" class="active" aria-pressed="true">'+t('Keep','Оставить')+'</button><button type="button" data-crossing="retime" aria-pressed="false">'+t('Retime Animation','Изменить анимацию')+'</button></div><p id="crossing-note" class="note"></p><p class="note">'+t('Later layers move with all their keys. Composition duration stays unchanged. No layers or keys are deleted.','Слои после интервала сдвигаются со всеми ключами. Длительность композиции не меняется. Слои и ключи не удаляются.')+'</p><div class="operation-actions"><button id="interval-preview" class="primary-button">'+t('Preview Changes','Показать план')+'</button></div>');
    let crossing='keep';const note=()=>{$('crossing-note').textContent=crossing==='keep'?t('Crossing layers and their keys remain entirely in place.','Пересекающие слои и все их ключи остаются на месте.'):t('Extends or shortens crossing animation. Video, audio, precomps and Time Remap need a manual split in AE. Keys inside a removed interval block writing.','Удлиняет или сокращает пересекающую анимацию. Видео, аудио, прекомпозиции и Time Remap требуют ручного разделения в AE. Ключи внутри удаляемого интервала блокируют запись.');};note();
    $('dialog-body').querySelectorAll('[data-crossing]').forEach(b=>b.onclick=()=>{crossing=b.dataset.crossing;$('dialog-body').querySelectorAll('[data-crossing]').forEach(el=>{el.classList.toggle('active',el.dataset.crossing===crossing);el.setAttribute('aria-pressed',String(el.dataset.crossing===crossing));});note();});
    $('interval-preview').onclick=safe(()=>request(C.build(commandId,Object.assign({},prefs,{frames:readFrames()}),{crossing},true)));
  }
  function offsetContext(){
    const active=[];
    if(prefs.cascade)active.push(t('Cascade','Каскад'));
    if(state&&!inactive){
      const selected=state.layers.filter(l=>l.selected);
      const scope=prefs.scope==='all'||(prefs.scope==='auto'&&!selected.length)?state.layers:selected;
      const guarded=scope.filter(l=>l.locked||l.audio||l.shy);
      if(guarded.length)active.unshift(t('Guard · ','Защита · ')+guarded.length);
      dom.offsetContext.classList.toggle('has-guard',!!guarded.length);
    }else{
      dom.offsetContext.classList.remove('has-guard');
    }
    if(prefs.depth!==0)active.push(prefs.depth===-1?t('All precomp levels','Все уровни прекомпозиций'):t('Precomp depth ','Глубина прекомпозиций ')+prefs.depth);
    if(prefs.labelFilter!=='off')active.push((prefs.labelFilter==='only'?t('Only labels ','Только метки '):t('Protect labels ','Защита меток '))+(prefs.labelIds.join(', ')||'—'));
    if(prefs.skipLocked||prefs.skipDisabled||prefs.skipUnsupported||prefs.skipProtected)active.push(t('Skip rules on','Правила пропуска'));
    if(state&&!inactive&&state.markerReference)active.push(t('Markers · ','Маркеры · ')+state.markerReference.name);
    return active;
  }
  function safetyOptions(){
    return toggle('cascade',t('Precomp cascade shift','Каскадный сдвиг прекомпозиций'))+
      '<p class="hint">'+t('Moves nested content once. Current uses all levels for Cascade. Preview required.','Содержимое сдвигается один раз. При выборе «Текущая» каскад охватит все уровни. Сначала откроется план.')+'</p>'+
      toggle('protectAudio',t('Protect layers with audio','Защитить слои со звуком'))+
      toggle('protectShy',t('Protect shy layers','Защитить скрытые слои (Shy)'))+
      '<p class="hint">'+t('Locks are never changed. Check skipped layers before applying.','Блокировки остаются на месте. Перед применением проверьте пропущенные слои.')+'</p>';
  }
  function showOffsetOptions(){
    const compId=state?state.compId:null;
    const levels=[[0,t('Current','Текущая')],[1,t('Direct','Прямые')],[-1,t('All levels','Все уровни')]];
    if(prefs.depth>1)levels.push([prefs.depth,t('Level ','Уровень ')+prefs.depth]);
    const depthChips=levels.map(([v,text])=>'<button type="button" data-depth-chip="'+v+'" aria-pressed="'+(prefs.depth===v)+'">'+esc(text)+'</button>').join('');
    openDialog(t('Shift options','Параметры сдвига'),
      '<h3>'+t('Compositions','Композиции')+'</h3>'+
      '<div class="settings-choice depth-chips" role="group" aria-label="'+t('Include precomps','Включая прекомпозиции')+'">'+depthChips+'</div>'+
      '<button id="inspect-precomps" class="quiet-button">'+t('Inspect hierarchy…','Посмотреть вложения…')+'</button>'+
      '<p class="note">'+t('Editing nested sources always opens a preview.','Изменения во вложениях всегда открываются в плане.')+'</p>'+
      '<h3>'+t('Cascade & safeguards','Каскад и защита')+'</h3>'+safetyOptions()+
      '<h3>'+t('Skip during offset','Пропускать при сдвиге')+'</h3><div class="settings-grid">'+
      toggle('skipLocked',t('Locked layers','Заблокированные слои'),false)+
      toggle('skipDisabled',t('Disabled layers and properties','Выключенные слои и свойства'),false)+
      toggle('skipUnsupported',t('Unsupported properties','Неподдерживаемые свойства'),false)+
      toggle('skipProtected',t('Layers whose trims would cut a protected region','Слои, где обрезка затронет защищённую зону'),false)+'</div>'+
      '<details class="advanced-filters"'+(prefs.labelFilter!=='off'||state&&state.markerReference?' open':'')+'><summary>'+t('Label filters and marker reference','Фильтры меток и опорные маркеры')+'</summary>'+
      '<p id="offset-labels-heading" class="note">'+t('Select keys in AE to sample their labels.','Выделите ключи в AE, чтобы взять их метки.')+'</p>'+
      '<div class="settings-actions-row"><button id="use-selected-labels" class="secondary-button">'+t('Read selected labels','Взять метки')+'</button>'+
      '<button id="clear-labels" type="button" class="quiet-button">'+t('Clear','Сбросить')+'</button></div>'+
      '<p id="filter-hint" class="note"></p><div id="ae-labels" class="label-swatches"></div>'+choice('labelFilter',[['off',t('Off','Выкл.')],['protect',t('Protect','Защитить')],['only',t('Only these','Только эти')]],'offset-labels-heading')+
      '<button id="offset-markers" class="quiet-button">'+t('Marker reference…','Опорные маркеры…')+'</button></details>'+
      '<p id="offset-options-status" class="settings-status" role="status"></p>');
    const body=$('dialog-body'),clearLabels=$('clear-labels');
    function sync(){
      const hasLabels=!!prefs.labelIds.length;
      $('ae-labels').innerHTML=prefs.labelIds.map(id=>'<span style="background:'+aeLabels[id]+';color:'+(M.contrast(aeLabels[id],'#000000')>4.5?'#000000':'#ffffff')+'">'+id+'</span>').join('');
      $('filter-hint').textContent=hasLabels?t('AE labels · ','Метки AE · ')+prefs.labelIds.join(', '):t('No labels sampled','Метки не выбраны');
      body.querySelectorAll('[data-pref]').forEach(b=>{
        const active=b.dataset.value===prefs.labelFilter;
        b.disabled=!hasLabels&&b.dataset.value!=='off';
        b.setAttribute('aria-pressed',String(active));b.classList.toggle('active',active);
      });
      body.querySelectorAll('[data-depth-chip]').forEach(b=>{
        const active=Number(b.dataset.depthChip)===prefs.depth;
        b.setAttribute('aria-pressed',String(active));b.classList.toggle('active',active);
      });
      clearLabels.disabled=!hasLabels&&prefs.labelFilter==='off';
      for(const id of ['offset-markers','inspect-precomps','use-selected-labels'])$(id).disabled=!ready()||isDemo;
    }
    body.querySelectorAll('[data-depth-chip]').forEach(b=>b.onclick=()=>{change('depth',Number(b.dataset.depthChip));sync();});
    clearLabels.onclick=()=>{change('labelFilter','off');change('labelIds',[]);sync();};
    body.querySelectorAll('[data-pref]').forEach(b=>b.onclick=()=>{change('labelFilter',b.dataset.value);sync();});
    body.querySelectorAll('[data-toggle]').forEach(el=>el.onchange=()=>{if(el.hasAttribute('aria-checked'))el.setAttribute('aria-checked',String(el.checked));change(el.dataset.toggle,el.checked);});
    $('inspect-precomps').onclick=safe(()=>showPrecompHierarchy(compId,true));
    $('use-selected-labels').onclick=safe(async()=>{
      const revision=dialogRevision;
      const result=await request({op:'readSelectedKeyLabels'},false,compId);
      if(revision!==dialogRevision)return;
      if(result&&Array.isArray(result.labelIds)){
        change('labelIds',result.labelIds);
        $('offset-options-status').textContent=t('Labels loaded from AE keys.','Метки загружены из ключей AE.');
      }else $('offset-options-status').textContent=D(statusRaw);
      sync();
    });
    $('offset-markers').onclick=safe(showMarkerReference);
    sync();
  }
  function picker(id,legend,options,selected){
    return '<fieldset id="'+id+'" class="pick-list"><legend>'+legend+'</legend>'+options.map(({value,label})=>
      '<label'+(value===selected?' class="is-selected"':'')+'><input type="radio" name="'+id+'" value="'+value+'"'+(value===selected?' checked':'')+'><span>'+esc(label)+'</span></label>').join('')+'</fieldset>';
  }
  function bindPickList(id){
    const container=$(id);if(!container)return;
    const inputs=[...container.querySelectorAll('input[type="radio"]')];
    inputs.forEach(input=>input.addEventListener('change',()=>{
      inputs.forEach(item=>{if(item.parentElement)item.parentElement.classList.toggle('is-selected',item.checked);});
    }));
  }
  function pickerValue(id){
    const container=$(id),checked=container&&[...container.querySelectorAll('input')].find(input=>input.checked);
    if(!checked)throw Error(t('Choose an option first.','Сначала выберите вариант.'));
    return Number(checked.value);
  }
  function hierarchyIssueLabel(code,row){
    if(code==='remap')return t('Time Remap','Time Remap');
    if(code==='reverseStretch')return t('Reverse Stretch','Обратный Stretch');
    if(code==='proxy')return t('Proxy active','Активен прокси');
    if(code==='locked')return t('Locked','Заблокирован');
    if(code==='sharedConflict')return t('Shared timing conflict','Конфликт общего источника');
    if(code==='externalUse'){
      const parents=row.externalParents&&row.externalParents.length?' ('+row.externalParents.join(', ')+')':'';
      return t('Used outside scope','Используется вне области')+' ×'+row.externalUses+parents;
    }
    if(code==='protectedRegion'){
      const parts=[];
      if(row.protectedSource)parts.push(t('source','исходник')+': '+row.protectedSource);
      if(row.protectedInstance)parts.push(t('layer','слой')+': '+row.protectedInstance);
      return t('Protected region','Защищённая зона')+(parts.length?' ('+parts.join(', ')+')':'');
    }
    if(code==='fpsMismatch')return t('FPS mismatch','Разные FPS')+(row.fps&&row.parentFps?' ('+row.fps+' vs '+row.parentFps+')':'');
    if(code==='stretched')return 'Stretch '+row.stretch+'%';
    return code;
  }
  async function showPrecompHierarchy(compId,returnToOptions=true){
    if(disposed||busy||!ready()||isDemo)return;
    closeInlinePlan(false);
    const revision=dialogRevision;
    const result=await request({op:'inspectPrecomps',scope:prefs.scope},false,compId);
    if(!result||!result.hierarchy||revision!==dialogRevision)return;
    const {rows,limited,summary}=result.hierarchy;
    const levels=[0,...new Set(rows.map(row=>row.depth))];
    if(rows.length)levels.push(-1);
    const defaultLevel=levels.includes(prefs.depth)?prefs.depth:0;
    const options=levels.map(level=>({value:level,label:level<0?t('All levels','Все уровни'):level===0?t('Current comp','Текущая композиция'):t('Depth ','Глубина ')+level}));
    const conflictsSet=new Set(['remap','reverseStretch','proxy','locked','sharedConflict','externalUse','protectedRegion']);
    const stats=summary&&rows.length?'<div class="plan-summary"><span><strong>'+summary.sources+'</strong> '+word(summary.sources,'source','sources','источник','источника','источников')+'</span><span><strong>'+summary.instances+'</strong> '+word(summary.instances,'instance','instances','экземпляр','экземпляра','экземпляров')+'</span>'+(summary.sharedSources?'<span><strong>'+summary.sharedSources+'</strong> '+t('shared','общих')+'</span>':'')+(summary.conflicts?'<span><strong>'+summary.conflicts+'</strong> '+word(summary.conflicts,'conflict','conflicts','конфликт','конфликта','конфликтов')+'</span>':'')+'</div>':'';
    const items=rows.map(row=>{
      const meta=[row.parent+' / '+row.instance+(row.instanceIndex?' (#'+row.instanceIndex+')':'')];
      if(row.fps)meta.push(row.fps+' fps');
      if(row.sharedCount>1)meta.push(t('Shared','Общий')+' ×'+row.sharedCount);
      else if(row.shared)meta.push(t('Shared source','Общий источник'));
      const tags=(row.issues||[]).map(code=>'<span class="issue-tag'+(conflictsSet.has(code)?' conflict':'')+'">'+esc(hierarchyIssueLabel(code,row))+'</span>').join('');
      return '<div class="plan-target"><div class="plan-target-title"><strong>'+esc(row.source)+'</strong><span>'+
        t('Level ','Уровень ')+row.depth+'</span></div><p>'+esc(meta.join(' · '))+'</p>'+(tags?'<div class="issue-list">'+tags+'</div>':'')+'</div>';
    }).join('');
    openDialog(t('Precomp hierarchy','Вложенные композиции'),'<p class="plan-context">'+esc(result.state.name)+' · '+esc(scopeNames()[prefs.scope])+'</p>'+stats+
      picker('hierarchy-depth',t('Offset depth','Глубина сдвига'),options,defaultLevel)+'<div class="operation-actions"><button id="use-hierarchy-depth" class="primary-button">'+t('Use this depth','Выбрать глубину')+'</button></div>'+
      (rows.length?'<div class="plan-targets">'+items+'</div>':'<p class="note">'+t('No precomps in this scope.','В этой области нет прекомпозиций.')+'</p>')+
      (limited?'<p class="note">'+t('The list is capped. Narrow the layer scope to inspect more detail.','Список ограничен. Сузьте область слоёв для подробного просмотра.')+'</p>':'')+
      '<p class="plan-footnote">'+t('Read-only analysis. Nothing in AE was changed.','Анализ без записи. В AE ничего не изменено.')+'</p>');
    bindPickList('hierarchy-depth');
    $('use-hierarchy-depth').onclick=()=>{
      const chosen=pickerValue('hierarchy-depth');
      change('depth',chosen);
      if(returnToOptions)showOffsetOptions();
      else{closeDialog();status(chosen===-1?t('Precomp depth: all levels','Глубина прекомпозиций: все уровни'):chosen===0?t('Precomp depth: current comp','Глубина прекомпозиций: текущая композиция'):t('Precomp depth: ','Глубина прекомпозиций: ')+chosen);}
    };
  }
  async function showMarkerReference(){
    if(disposed||busy||!ready()||isDemo)return;
    closeInlinePlan(false);
    const compId=state.compId,revision=dialogRevision;
    const result=await request({op:'readMarkerGuides'},false,compId);
    if(!result||!Array.isArray(result.guides)||revision!==dialogRevision)return;
    const reference=result.state.markerReference, guides=result.guides;
    const preferred=guides.find(l=>reference&&l.id===reference.layerId)||guides.find(l=>l.selected)||guides[0];
    const activeId=preferred?preferred.id:null;
    const options=guides.map(layer=>({value:layer.id,label:'#'+layer.index+' · '+layer.name+' ('+layer.count+')'}));
    openDialog(t('Marker reference','Опорные маркеры'),
      '<p class="plan-context">'+esc(state.name)+'</p><p class="note">'+t('Choose a layer with markers. Each marker defines a Before/After boundary and contributes one step. The reference layer stays in place.','Выберите слой с маркерами. Каждый маркер задаёт границу «До/После» и добавляет один шаг сдвига. Опорный слой остаётся на месте.')+'</p>'+
      (reference?'<p>'+t('Current reference · ','Опорный слой · ')+esc(reference.name)+' ('+reference.count+')</p>':'')+
      (options.length?picker('marker-layer',t('Reference layer','Слой с маркерами'),options,activeId):'<p class="note">'+t('Add at least one layer marker in AE to pick a reference.','Добавьте хотя бы один маркер на слой в AE.')+'</p>')+
      '<p id="marker-status" class="settings-status" role="status"></p><div class="operation-actions"><button id="set-marker-reference" class="primary-button" '+(options.length?'':'disabled')+'>'+t('Use layer markers','Использовать маркеры')+'</button>'+
      '<button id="clear-marker-reference" class="secondary-button" '+(reference?'':'disabled')+'>'+t('Clear reference','Убрать привязку')+'</button></div>');
    bindPickList('marker-layer');
    async function update(payload){
      const revision=dialogRevision;
      const result=await request(payload,false,compId);
      if(revision!==dialogRevision)return;
      if(result&&!result.failure){closeDialog();return;}
      $('marker-status').textContent=D(statusRaw);
    }
    $('set-marker-reference').onclick=safe(()=>update({op:'setMarkerReference',layerId:pickerValue('marker-layer')}));
    $('clear-marker-reference').onclick=safe(()=>update({op:'clearMarkerReference'}));
  }
  function saveCurrentStep(){
    const step=readFrames();
    if(prefs.quickSteps.includes(step))return;
    const edit=$('quick-step-values'), feedback=$('steps-feedback');
    if(edit&&edit.getAttribute('aria-invalid')==='true'){
      feedback.textContent=t('Correct the Quick Steps list before adding to it.','Исправьте список быстрых шагов перед добавлением.');
      edit.focus();
      return;
    }
    if(prefs.quickSteps.length===8){
      const message=t('Quick Steps already has 8 values. Remove one in Settings to add another.','В быстрых шагах уже 8 значений. Уберите одно в настройках.');
      if(feedback)feedback.textContent=message;
      else status(message,false,true);
      return;
    }
    if(!change('quickSteps',prefs.quickSteps.concat(step)))return;
    quickDraft=null;
    if(edit){
      edit.value=prefs.quickSteps.join(', ');
      $('save-quick-step').disabled=true;
    }
    status(t('Added to Quick Steps: ','Добавлено в быстрые шаги: ')+step);
  }
  function formatPrefVal(key,val){
    if(Array.isArray(val))return val.join(', ');
    if(typeof val==='boolean')return val?t('On','Вкл'):t('Off','Выкл');
    const unit=M.units[key];
    if(unit==='frames')return String(val)+' '+frameWord(Number(val));
    return String(val)+(unit?' '+unit:'');
  }
  function prefDiffSummary(current,next,maxItems=4){
    const diffs=M.diffSettings(current,next);
    if(!diffs.length)return {count:0,diffs,text:t('Matches current settings (0 changes).','Совпадает с текущими настройками (0 изменений).')};
    const items=diffs.slice(0,maxItems).map(d=>d.key+' '+formatPrefVal(d.key,d.from)+' → '+formatPrefVal(d.key,d.to));
    const tail=diffs.length>maxItems?' (+'+(diffs.length-maxItems)+')':'';
    return {count:diffs.length,diffs,text:diffs.length+' '+word(diffs.length,'change','changes','изменение','изменения','изменений')+': '+items.join(' · ')+tail};
  }
  function showSettings(page=settingsPage,focusId){
    const tabs={appearance:t('Appearance','Вид'),workflow:t('Workflow','Работа'),steps:t('Quick Steps','Шаги'),data:t('Data','Данные')};
    const section=(title,html)=>'<section class="settings-card"><h3>'+title+'</h3>'+html+'</section>';
    const panel=(key,html)=>'<section id="settings-'+key+'" data-settings-page="'+key+'" role="tabpanel" aria-labelledby="tab-'+key+'" class="settings-layout">'+html+'</section>';
    const label=(text,html,id)=>'<p'+(id?' id="'+id+'"':'')+' class="setting-label">'+text+'</p>'+html;
    const accentHex=M.gray(M.accentTone(prefs.accent)),accentDefault=effectiveDefault('accent'),accentDefaultTone=M.accentTone(accentDefault),accentDisplay=M.formatAccent(prefs.accent,accentFormat);
    const accentSwatches=['#888888','#a3a3a3','#bdbdbd','#d7d7d7','#eaeaea','#ffffff'];
    const accentSwatchButtons=accentSwatches.map(hex=>'<button type="button" class="swatch-option" data-accent-swatch="'+hex+'" aria-pressed="'+(accentHex===hex)+'" aria-label="'+esc(hex.toUpperCase())+'" title="'+esc(hex.toUpperCase())+'"><span style="background:'+hex+'"></span></button>').join('');
    const accentFormatButtons=[['hex','HEX'],['rgb','RGB'],['hsl','HSL'],['tone',t('Tone','Тон')]].map(([fmt,lbl])=>'<button type="button" data-accent-format="'+fmt+'" aria-pressed="'+(accentFormat===fmt)+'">'+lbl+'</button>').join('');
    const customFactoryCount=customDefaults?M.diffSettings(M.defaults,customDefaults).length:0;
    const defaultsStatusText=customDefaults
      ?(customFactoryCount
        ?t('Custom local defaults are active · ','Активны пользовательские умолчания · ')+customFactoryCount+' '+word(customFactoryCount,'override from factory.','overrides from factory.','отличие от заводских.','отличия от заводских.','отличий от заводских.')
        :t('Custom local defaults are active.','Активны пользовательские умолчания.'))
      :t('Using built-in factory defaults.','Используются заводские значения по умолчанию.');
    const appearance=
      section(t('Theme & text','Тема и текст'),
        label(t('Theme','Тема'),choice('theme',[['dark',t('Dark','Тёмная')],['light',t('Light','Светлая')],['host',t('Follow AE','Как в AE')]],'lbl-theme'),'lbl-theme')+
        label(t('Font','Шрифт'),choice('font',[['system',t('System','Системный')],['sans','Arial'],['mono',t('Mono','Моно')]],'lbl-font'),'lbl-font')+
        range('fontSize',t('Text size','Размер текста'))+
        '<div class="setting-slider" data-slider-wrap="accent">'+
          '<div class="setting-slider-head"><label for="pref-accent">'+t('Accent tone','Тон акцента')+'</label>'+
          '<span class="setting-slider-meta">'+resetButtonHtml('reset-accent',t('Reset accent tone (','Сбросить тон акцента (')+accentDefault+')',prefs.accent===accentDefault)+'</span></div>'+
          '<div class="range-wrap color-control">'+
            '<button id="accent-swatch-btn" type="button" class="swatch-button" aria-haspopup="dialog" aria-expanded="false" aria-controls="accent-popover" aria-label="'+t('Open neutral accent tone picker','Открыть палитру оттенка акцента')+'" title="'+t('Open neutral accent tone picker','Открыть палитру оттенка акцента')+'"><span class="swatch-fill"></span></button>'+
            '<input id="pref-accent" type="range" min="128" max="255" step="1" value="'+M.accentTone(prefs.accent)+'" title="'+esc(sliderTitle(t('Accent tone','Тон акцента'),accentDefaultTone,''))+'">'+
            '<input id="value-accent" class="accent-input" type="text" maxlength="32" value="'+esc(accentDisplay)+'" aria-label="'+t('Accent color value','Значение цвета акцента')+'" aria-describedby="error-accent">'+
            '<div id="accent-popover" class="popover-picker" role="dialog" aria-label="'+t('Neutral accent presets','Нейтральные оттенки акцента')+'" hidden>'+
              '<div class="popover-head"><span>'+t('Neutral monochrome (R=G=B)','Монохром (R=G=B)')+'</span><strong id="accent-popover-readout"></strong></div>'+
              '<div class="settings-choice accent-formats" role="group" aria-label="'+t('Color format','Формат цвета')+'">'+accentFormatButtons+'</div>'+
              '<div class="swatch-grid" role="group" aria-label="'+t('Accent tone presets','Пресеты тона акцента')+'">'+accentSwatchButtons+'</div>'+
              '<div class="range-row-plain"><input id="accent-popover-slider" type="range" min="128" max="255" step="1" value="'+M.accentTone(prefs.accent)+'" aria-label="'+t('Accent tone slider','Ползунок тона акцента')+'" title="'+esc(sliderTitle(t('Accent tone','Тон акцента'),accentDefaultTone,''))+'"><button id="close-accent-popover" type="button" class="small-button">'+t('Done','Готово')+'</button></div>'+
            '</div>'+
          '</div>'+
          '<p id="error-accent" class="setting-error" role="status"></p><p id="hint-accent" class="hint" hidden></p></div>'+
        '<label class="setting-row"><span>'+t('High contrast','Повышенный контраст')+'</span><input type="checkbox" role="switch" data-contrast="true" '+(prefs.contrast==='high'?'checked':'')+' aria-checked="'+(prefs.contrast==='high')+'"></label>')+
      section(t('Controls','Элементы управления'),
        '<div class="density-head"><p id="density-label" class="setting-label">'+t('Density','Плотность')+'</p><span id="density-custom" class="custom-pill" hidden>'+t('Custom','Свой')+'</span></div>'+
        '<div class="settings-choice" role="group" aria-labelledby="density-label"><button type="button" data-preset="compact" aria-pressed="false">'+t('Compact','Компактно')+'</button><button type="button" data-preset="balanced" aria-pressed="false">'+t('Balanced','Обычно')+'</button><button type="button" data-preset="large" aria-pressed="false">'+t('Large','Крупно')+'</button></div>'+
        range('rowHeight',t('Shift button height','Высота кнопок сдвига'))+
        range('spacing',t('Button spacing','Интервал кнопок'))+
        range('radius',t('Corner radius','Скругление'))+
        toggle('motion',t('Panel animation','Анимация панели'))+
        '<div id="appearance-sample" class="action-pair" role="img" aria-label="'+t('Shift button preview','Пример кнопок сдвига')+'"><span class="shift-button shift-value">'+icons('left')+prefs.frames+'</span><span class="shift-button shift-value">'+prefs.frames+icons('right')+'</span></div>'+
        '<p class="hint">'+t('Tip: double-click any slider to reset to default.','Подсказка: двойной щелчок по ползунку сбрасывает значение.')+'</p>'+
        '<button id="reset-appearance" class="quiet-button">'+t('Reset appearance','Сбросить внешний вид')+'</button>');
    const workflow=
      section(t('Offset behavior','Поведение сдвига'),
        toggle('rememberContext',t('Remember scope and mode','Запоминать область и режим'))+
        toggle('compMarkers',t('Move composition markers','Переносить маркеры композиции'))+
        label(t('When source handles run out','Если закончились кадры исходника'),choice('mediaPolicy',[['skip',t('Use available frames','Взять доступные кадры')],['stop',t('Cancel all','Отменить всё')]],'lbl-media-policy'),'lbl-media-policy')+
        '<button id="open-offset-options" class="secondary-button">'+t('Shift filters and precomps…','Фильтры и прекомпозиции…')+'</button>')+
      section(t('Cascade & safeguards','Каскад и защита'),safetyOptions())+
      section(t('After Effects sync','Связь с After Effects'),
        toggle('autoRefresh',t('Check while idle','Проверять в фоне'))+
        range('poll',t('Idle check interval','Интервал проверки'),'ms')+
        '<button id="reset-workflow" class="quiet-button">'+t('Reset workflow','Сбросить настройки работы')+'</button>');
    const steps=section(t('Quick Steps','Быстрые шаги'),
      '<label for="quick-step-values">'+t('Up to 8 frame values, separated by commas','До 8 значений в кадрах через запятую')+'</label>'+
      '<input id="quick-step-values" type="text" class="quick-step-setting" value="'+esc(quickDraft===null?prefs.quickSteps.join(', '):quickDraft)+'" aria-describedby="steps-feedback">'+
      '<div class="settings-actions-row"><button id="save-quick-step" class="secondary-button">'+t('Add current step','Добавить текущий шаг')+'</button><button id="reset-steps" type="button" class="quiet-button">'+t('Reset steps','Сбросить шаги')+'</button></div><p id="steps-feedback" class="settings-status" role="status"></p>');
    const data=section(t('Language','Язык'),choice('language',[['en','English'],['ru','Русский']],null,t('Language','Язык')))+
      section(t('Appearance snapshot','Снимок оформления'),
        '<div class="settings-choice"><button id="copy-appearance">'+t('Copy appearance','Скопировать вид')+'</button><button id="paste-appearance">'+t('Paste appearance','Вставить вид')+'</button></div>'+
        '<textarea id="appearance-json" class="appearance-json" aria-label="'+t('Appearance JSON','Внешний вид в JSON')+'" aria-describedby="copy-appearance-status" placeholder="'+t('Paste copied appearance JSON here','Вставьте скопированный JSON внешнего вида')+'" readonly hidden></textarea>'+
        '<p id="appearance-paste-preview" class="settings-status paste-preview" role="status" hidden></p>'+
        '<button id="apply-appearance-json" class="secondary-button" hidden>'+t('Apply pasted appearance','Применить вставленный вид')+'</button><p id="copy-appearance-status" class="settings-status" role="status"></p>')+
      section(t('Settings backup & defaults','Снимок настроек и сброс'),
        '<button id="import-clipboard" class="secondary-button">'+t('Import snapshot from clipboard','Применить снимок из буфера')+'</button>'+
        '<p class="hint">'+t('Applies a copied settings snapshot. Your saved defaults stay unchanged.','Применяет скопированные настройки. Сохранённые значения по умолчанию не изменятся.')+'</p>'+
        '<div class="settings-choice"><button id="copy-settings">'+t('Copy settings','Скопировать всё')+'</button><button id="paste-settings">'+t('Paste settings','Вставить всё')+'</button><button id="export-settings">'+t('Export JSON','Экспорт JSON')+'</button><button id="import-settings">'+t('Import JSON','Импорт JSON')+'</button></div>'+
        '<div id="paste-settings-mode" class="settings-choice paste-mode" role="group" aria-label="'+t('Paste import mode','Режим применения снимка')+'" hidden><button type="button" data-paste-mode="merge" aria-pressed="false">'+t('Merge changed','Дополнить (Merge)')+'</button><button type="button" data-paste-mode="replace" aria-pressed="true">'+t('Replace all','Заменить всё')+'</button></div>'+
        '<textarea id="settings-json" class="appearance-json" aria-label="'+t('Settings JSON','Настройки в JSON')+'" aria-describedby="copy-settings-status" placeholder="'+t('Paste copied FrameFlow settings JSON here','Вставьте скопированный JSON настроек FrameFlow')+'" readonly hidden></textarea>'+
        '<p id="settings-paste-preview" class="settings-status paste-preview" role="status" hidden></p>'+
        '<div class="settings-actions-row"><button id="apply-settings-json" class="secondary-button" hidden>'+t('Apply pasted settings','Применить настройки')+'</button><button id="promote-settings-json" class="secondary-button" hidden>'+t('Save pasted as defaults','Сделать умолчаниями')+'</button></div>'+
        '<p id="copy-settings-status" class="settings-status" role="status"></p>'+
        '<div class="settings-actions-row"><button id="save-defaults" class="secondary-button">'+t('Save current as defaults','Сохранить как умолчания')+'</button><button id="export-defaults" class="secondary-button">'+t('Export defaults','Экспорт умолчаний')+'</button><button id="restore-factory-defaults" class="quiet-button">'+t('Factory defaults','Заводские умолчания')+'</button></div>'+
        '<p id="defaults-status" class="settings-status" role="status">'+esc(defaultsStatusText)+'</p>'+
        '<p class="note">FrameFlow '+M.VERSION+' · Made by Nasaat</p>');
    openDialog(t('Settings','Настройки'),panel('appearance',appearance)+panel('workflow',workflow)+panel('steps',steps)+panel('data',data));
    $('dialog').classList.add('settings-screen');
    const footer=$('dialog-footer');
    footer.innerHTML='<p id="settings-status" class="settings-status" role="status">'+esc(settingsStatus())+'</p>';footer.hidden=false;
    const nav=$('settings-nav');
    nav.innerHTML=Object.entries(tabs).map(([key,title])=>'<button id="tab-'+key+'" type="button" role="tab" data-settings-tab="'+key+'" aria-controls="settings-'+key+'" aria-selected="false" tabindex="-1">'+title+'</button>').join('');
    nav.setAttribute('aria-label',t('Settings categories','Категории настроек'));
    nav.hidden=false;
    const body=$('dialog-body');
    function selectPage(key){
      closePopover(false);
      settingsPage=key;
      body.querySelectorAll('[data-settings-page]').forEach(group=>group.hidden=group.dataset.settingsPage!==key);
      nav.querySelectorAll('[data-settings-tab]').forEach(b=>{const on=b.dataset.settingsTab===key;U.attribute(b,'aria-selected',on);U.attribute(b,'tabindex',on?'0':'-1');});
      body.scrollTop=0;
    }
    nav.querySelectorAll('[data-settings-tab]').forEach(b=>b.onclick=()=>selectPage(b.dataset.settingsTab));
    selectPage(page);
    const openOptions=$('open-offset-options');
    openOptions.onclick=showOffsetOptions;
    const saveStep=$('save-quick-step'),stepsInput=$('quick-step-values');
    function syncSaveStep(){saveStep.disabled=!validFrames()||prefs.quickSteps.includes(prefs.frames)||stepsInput.getAttribute('aria-invalid')==='true';}
    saveStep.onclick=safe(saveCurrentStep);
    stepsInput.oninput=()=>{
      quickDraft=stepsInput.value;
      try{change('quickSteps',M.parseSteps(quickDraft));stepsInput.setAttribute('aria-invalid','false');$('steps-feedback').textContent='';}
      catch(error){stepsInput.setAttribute('aria-invalid','true');$('steps-feedback').textContent=D(error.message);}
      syncSaveStep();syncModifiedBadges();
    };
    stepsInput.onkeydown=e=>{
      if(composing(e))return;
      if(e.key==='Escape'&&stepsInput.getAttribute('aria-invalid')==='true'){
        e.preventDefault();if(e.stopPropagation)e.stopPropagation();
        quickDraft=null;stepsInput.value=prefs.quickSteps.join(', ');
        stepsInput.setAttribute('aria-invalid','false');$('steps-feedback').textContent='';syncSaveStep();
      }
    };
    if(quickDraft!==null){
      try{M.parseSteps(quickDraft);}
      catch(error){stepsInput.setAttribute('aria-invalid','true');$('steps-feedback').textContent=D(error.message);}
    }
    syncSaveStep();
    const presets={compact:{rowHeight:30,fontSize:11,spacing:2},balanced:{rowHeight:32,fontSize:12,spacing:3},large:{rowHeight:48,fontSize:15,spacing:6}};
    function syncModifiedBadges(){
      const base=effectiveDefaults();
      const modApp=M.diffSettings(base,prefs,M.appearanceKeys).length;
      const modWork=M.diffSettings(base,prefs,M.workflowKeys).length;
      const modSteps=M.diffSettings(base,prefs,['quickSteps']).length;
      const ra=$('reset-appearance'),rw=$('reset-workflow'),rs=$('reset-steps');
      if(ra)U.text(ra,t('Reset appearance','Сбросить внешний вид')+(modApp?' ('+modApp+')':''));
      if(rw)U.text(rw,t('Reset workflow','Сбросить настройки работы')+(modWork?' ('+modWork+')':''));
      if(rs)U.text(rs,t('Reset steps','Сбросить шаги')+(modSteps?' ('+modSteps+')':''));
    }
    function syncDensityUI(){
      let matched='';
      for(const [name,p]of Object.entries(presets))if(prefs.rowHeight===p.rowHeight&&prefs.fontSize===p.fontSize&&prefs.spacing===p.spacing)matched=name;
      body.querySelectorAll('[data-preset]').forEach(b=>{const on=b.dataset.preset===matched;b.classList.toggle('active',on);U.attribute(b,'aria-pressed',on);});
      const customBadge=$('density-custom');if(customBadge)customBadge.hidden=!!matched;
      syncModifiedBadges();
    }
    function syncSliderControl(key,allowRestack=true){
      const slider=$('pref-'+key),field=$('value-'+key),resetBtn=$('reset-'+key),err=$('error-'+key);
      if(!slider||!field)return;
      syncSliderRange(slider,key,prefs[key],allowRestack);
      if(document.activeElement!==field)field.value=String(prefs[key]);
      field.setAttribute('aria-invalid','false');
      if(err)err.textContent='';
      if(resetBtn)resetBtn.disabled=prefs[key]===effectiveDefault(key);
    }
    function syncAccentUI(fromInput=false){
      const hex=M.gray(M.accentTone(prefs.accent)),tone=M.accentTone(prefs.accent),def=effectiveDefault('accent');
      const light=document.body.classList.contains('light');
      const effective=M.accentFor(prefs.accent,light),ratio=M.contrast(effective,light?'#f4f4f4':'#171717');
      const slider=$('pref-accent'),popSlider=$('accent-popover-slider'),input=$('value-accent'),resetBtn=$('reset-accent'),readout=$('accent-popover-readout'),err=$('error-accent'),hint=$('hint-accent');
      if(slider&&String(slider.value)!==String(tone))slider.value=String(tone);
      if(popSlider&&String(popSlider.value)!==String(tone))popSlider.value=String(tone);
      if(input&&!fromInput&&document.activeElement!==input){input.value=M.formatAccent(prefs.accent,accentFormat);input.setAttribute('aria-invalid','false');if(err)err.textContent='';}
      if(resetBtn)resetBtn.disabled=prefs.accent===def&&(!input||input.getAttribute('aria-invalid')!=='true');
      if(readout)readout.textContent=effective.toUpperCase()+' · '+ratio.toFixed(1)+':1';
      if(hint){const nonGray=!M.isNeutralHex(prefs.accent);hint.hidden=!nonGray;if(nonGray)U.text(hint,t('Monochrome R=G=B applied: ','Применён монохром R=G=B: ')+hex);}
      body.querySelectorAll('[data-accent-swatch]').forEach(sw=>U.attribute(sw,'aria-pressed',sw.dataset.accentSwatch===hex));
      body.querySelectorAll('[data-accent-format]').forEach(btn=>U.attribute(btn,'aria-pressed',btn.dataset.accentFormat===accentFormat));
    }
    const choices=body.querySelectorAll('[data-pref]');
    choices.forEach(b=>b.onclick=()=>{
      const key=b.dataset.pref;
      if(!change(key,b.dataset.value))return;
      if(key==='language'){
        showSettings('data');
        [...$('dialog-body').querySelectorAll('[data-pref]')].find(el=>el.dataset.pref===key&&el.dataset.value===prefs[key]).focus();
        return;
      }
      choices.forEach(el=>U.attribute(el,'aria-pressed',prefs[el.dataset.pref]===el.dataset.value));
      if(key==='theme')syncAccentUI();
      syncModifiedBadges();
    });
    body.querySelectorAll('[data-range]').forEach(slider=>{
      const key=slider.dataset.range,field=$('value-'+key),resetBtn=$('reset-'+key),err=$('error-'+key);
      const [physMin,physMax]=M.ranges[key];
      const setSliderValue=(v,allowRestack)=>{
        if(change(key,v)){
          field.value=String(v);field.setAttribute('aria-invalid','false');if(err)err.textContent='';
          syncSliderRange(slider,key,v,allowRestack);
          if(resetBtn)resetBtn.disabled=prefs[key]===effectiveDefault(key);
          syncDensityUI();
        }
      };
      bindSliderReset(slider,()=>effectiveDefault(key),def=>setSliderValue(def,true),(v,e)=>setSliderValue(v,e&&e.type==='change'));
      field.oninput=()=>{
        const raw=String(field.value).trim(),value=Number(raw),valid=/^\d+$/.test(raw)&&value>=physMin&&value<=physMax;
        field.setAttribute('aria-invalid',String(!valid));
        if(err)err.textContent=valid?'':t('Range: ','Диапазон: ')+physMin+'–'+physMax;
        if(resetBtn)resetBtn.disabled=prefs[key]===effectiveDefault(key)&&valid;
        if(valid&&change(key,value)){
          syncSliderRange(slider,key,value,true);
          if(resetBtn)resetBtn.disabled=prefs[key]===effectiveDefault(key);
          syncDensityUI();
        }
      };
      field.onkeydown=e=>{
      if(composing(e))return;
        if(e.key==='Escape'&&field.getAttribute('aria-invalid')==='true'){
          e.preventDefault();if(e.stopPropagation)e.stopPropagation();
          field.value=String(prefs[key]);field.setAttribute('aria-invalid','false');
          if(err)err.textContent='';
          if(resetBtn)resetBtn.disabled=prefs[key]===effectiveDefault(key);
        }
      };
      if(resetBtn)resetBtn.onclick=()=>{const def=effectiveDefault(key);setSliderValue(def,true);};
    });
    body.querySelectorAll('[data-toggle]').forEach(el=>el.onchange=()=>{el.setAttribute('aria-checked',String(el.checked));change(el.dataset.toggle,el.checked);syncModifiedBadges();});
    const contrastSwitch=body.querySelector('[data-contrast]');
    contrastSwitch.onchange=e=>{contrastSwitch.setAttribute('aria-checked',String(e.target.checked));change('contrast',e.target.checked?'high':'normal');syncModifiedBadges();};
    const setAccentValue=(hex,fromInput=false)=>{
      if(change('accent',hex)){
        if(!fromInput&&$('value-accent')){$('value-accent').setAttribute('aria-invalid','false');if($('error-accent'))$('error-accent').textContent='';}
        syncAccentUI(fromInput);syncModifiedBadges();
      }
    };
    const accentSlider=$('pref-accent'),popSlider=$('accent-popover-slider'),accentInput=$('value-accent'),accentReset=$('reset-accent'),swatchBtn=$('accent-swatch-btn'),popover=$('accent-popover');
    bindSliderReset(accentSlider,()=>M.accentTone(effectiveDefault('accent')),()=>setAccentValue(effectiveDefault('accent')),tone=>setAccentValue(M.gray(tone)));
    bindSliderReset(popSlider,()=>M.accentTone(effectiveDefault('accent')),()=>setAccentValue(effectiveDefault('accent')),tone=>setAccentValue(M.gray(tone)));
    accentInput.oninput=()=>{
      const err=$('error-accent');
      try{
        const hex=M.parseAccentInput(accentInput.value);
        accentInput.setAttribute('aria-invalid','false');
        if(err)err.textContent='';
        setAccentValue(hex,true);
      }catch(e){
        accentInput.setAttribute('aria-invalid','true');
        if(err)err.textContent=D(e.message);
        if(accentReset)accentReset.disabled=false;
      }
    };
    accentInput.onblur=()=>{
      if(accentInput.getAttribute('aria-invalid')!=='true'){
        accentInput.value=M.formatAccent(prefs.accent,accentFormat);
      }
    };
    accentInput.onkeydown=e=>{
      if(composing(e))return;
      if(e.key==='Escape'&&accentInput.getAttribute('aria-invalid')==='true'){
        e.preventDefault();if(e.stopPropagation)e.stopPropagation();
        accentInput.value=M.formatAccent(prefs.accent,accentFormat);
        accentInput.setAttribute('aria-invalid','false');
        if($('error-accent'))$('error-accent').textContent='';
        syncAccentUI(true);
        return;
      }
      if(e.key==='Enter'&&accentInput.getAttribute('aria-invalid')!=='true'){
        e.preventDefault();
        accentInput.value=M.formatAccent(prefs.accent,accentFormat);
      }
    };
    accentReset.onclick=()=>{
      accentInput.setAttribute('aria-invalid','false');
      if($('error-accent'))$('error-accent').textContent='';
      setAccentValue(effectiveDefault('accent'));
    };
    body.querySelectorAll('[data-accent-swatch]').forEach(sw=>sw.onclick=()=>setAccentValue(sw.dataset.accentSwatch));
    body.querySelectorAll('[data-accent-format]').forEach(btn=>btn.onclick=()=>{
      accentFormat=btn.dataset.accentFormat;
      if(accentInput.getAttribute('aria-invalid')!=='true')accentInput.value=M.formatAccent(prefs.accent,accentFormat);
      syncAccentUI(false);
    });
    swatchBtn.onclick=()=>{
      if(activePopover&&activePopover.popover===popover){closePopover(true);return;}
      closePopover(false);
      popover.hidden=false;
      const rect=swatchBtn.getBoundingClientRect(),hostRect=body.getBoundingClientRect();
      const limitBottom=Math.min(window.innerHeight,hostRect.bottom||window.innerHeight);
      popover.classList.toggle('flip-up',rect.bottom+185>limitBottom&&rect.top>185);
      U.attribute(swatchBtn,'aria-expanded',true);
      activePopover={popover,trigger:swatchBtn};
      syncAccentUI();
      const popFocus=popover.querySelector('[data-accent-format][aria-pressed="true"]')||$('close-accent-popover');
      if(popFocus)popFocus.focus();
    };
    $('close-accent-popover').onclick=()=>closePopover(true);
    popover.onfftheme=()=>syncAccentUI();
    body.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>{
      prefs=M.validate(Object.assign({},prefs,presets[b.dataset.preset]));
      applyAppearance();persist();render();
      for(const k of ['rowHeight','fontSize','spacing'])syncSliderControl(k,true);
      syncDensityUI();
    });
    $('reset-appearance').onclick=()=>{
      const base=effectiveDefaults(),patch={};
      for(const key of appearanceKeys)if(key!=='language')patch[key]=base[key];
      prefs=M.validate(Object.assign({},prefs,patch));
      applyAppearance();persist();render();showSettings('appearance','reset-appearance');
    };
    $('reset-workflow').onclick=()=>{
      const base=effectiveDefaults(),patch={};
      for(const key of workflowKeys)patch[key]=Array.isArray(base[key])?base[key].slice():base[key];
      prefs=M.validate(Object.assign({},prefs,patch));
      persist();render();schedulePoll();showSettings('workflow','reset-workflow');
    };
    $('reset-steps').onclick=()=>{
      quickDraft=null;
      change('quickSteps',effectiveDefault('quickSteps').slice());
      showSettings('steps','reset-steps');
    };
    $('export-settings').onclick=()=>download('FrameFlow-settings-v4.json',JSON.stringify(M.snapshotSettings(prefs,{saved:!settingsSaving&&!saveError}),null,2),null,$('copy-settings-status'));
    $('import-settings').onclick=()=>$('import-file').click();
    let pasteSettingsMode='replace',pasteModePinned=false;
    const syncPasteModeUI=()=>{
      const box=$('paste-settings-mode');if(!box)return;
      box.querySelectorAll('[data-paste-mode]').forEach(b=>{const on=b.dataset.pasteMode===pasteSettingsMode;U.attribute(b,'aria-pressed',on);b.classList.toggle('active',on);});
    };
    const updatePastePreview=(kind)=>{
      const isApp=kind==='appearance';
      const field=$(isApp?'appearance-json':'settings-json'),previewEl=$(isApp?'appearance-paste-preview':'settings-paste-preview'),feedback=$(isApp?'copy-appearance-status':'copy-settings-status');
      if(!field||!previewEl)return;
      const raw=field.value;
      if(!raw||!raw.trim()){
        field.setAttribute('aria-invalid','false');
        previewEl.hidden=true;previewEl.textContent='';
        if(feedback&&!field.readOnly)feedback.textContent='';
        return;
      }
      try{
        if(raw.length>20000)throw Error(t('Settings file exceeds 20 KB.','Файл настроек превышает 20 КБ.'));
        const parsed=M.parseImportedSettings(JSON.parse(raw),{appearanceOnly:isApp,base:prefs,mode:isApp?'merge':(pasteModePinned?pasteSettingsMode:undefined)});
        if(!isApp&&!pasteModePinned){pasteSettingsMode=parsed.mode;syncPasteModeUI();}
        field.setAttribute('aria-invalid','false');
        if(feedback)feedback.textContent='';
        const summary=prefDiffSummary(prefs,parsed.prefs);
        const notes=[];
        if(parsed.migratedFrom)notes.push(t('Migrated v'+parsed.migratedFrom+' → v4','Миграция v'+parsed.migratedFrom+' → v4'));
        if(!isApp)notes.push(parsed.mode==='merge'?t('Merge','Дополнить'):t('Replace','Заменить'));
        U.text(previewEl,(notes.length?notes.join(' · ')+' · ':'')+summary.text);
        previewEl.hidden=false;
      }catch(error){
        field.setAttribute('aria-invalid','true');
        previewEl.hidden=true;previewEl.textContent='';
        if(feedback)U.text(feedback,D(error.message));
      }
    };
    $('copy-appearance').onclick=safe(copyAppearance);
    $('paste-appearance').onclick=()=>{
      const field=$('appearance-json'),apply=$('apply-appearance-json'),prev=$('appearance-paste-preview');
      const open=field.hidden||field.readOnly;
      field.hidden=!open;apply.hidden=!open;field.readOnly=!open;
      if(prev){prev.hidden=true;prev.textContent='';}
      field.setAttribute('aria-invalid','false');
      if(open){field.value='';$('copy-appearance-status').textContent='';field.focus();}
    };
    $('appearance-json').oninput=()=>{if(!$('appearance-json').readOnly)updatePastePreview('appearance');};
    $('appearance-json').onkeydown=e=>{
      if(composing(e))return;
      const field=$('appearance-json');
      if(e.key==='Escape'&&field.getAttribute('aria-invalid')==='true'){
        e.preventDefault();if(e.stopPropagation)e.stopPropagation();
        field.value='';updatePastePreview('appearance');
      }
    };
    $('apply-appearance-json').onclick=()=>{
      try{
        const raw=$('appearance-json').value;
        if(!raw||!raw.trim())throw Error(t('Paste an appearance JSON snippet first.','Сначала вставьте JSON внешнего вида.'));
        if(raw.length>20000)throw Error(t('Settings file exceeds 20 KB.','Файл настроек превышает 20 КБ.'));
        const parsed=M.parseImportedSettings(JSON.parse(raw),{appearanceOnly:true,base:prefs});
        const count=M.diffSettings(prefs,parsed.prefs).length;
        commitImportedParsed(parsed);
        showSettings('data','paste-appearance');
        U.text($('copy-appearance-status'),t('Appearance applied','Внешний вид применён')+(count?' · '+count+' '+word(count,'change','changes','изменение','изменения','изменений'):''));
      }catch(error){
        $('appearance-json').setAttribute('aria-invalid','true');
        U.text($('copy-appearance-status'),D(error.message));
        status(error.message,true);
      }
    };
    $('copy-settings').onclick=safe(copySettings);
    $('paste-settings').onclick=()=>{
      const field=$('settings-json'),apply=$('apply-settings-json'),promote=$('promote-settings-json'),modeBox=$('paste-settings-mode'),prev=$('settings-paste-preview');
      const open=field.hidden||field.readOnly;
      field.hidden=!open;apply.hidden=!open;promote.hidden=!open;if(modeBox)modeBox.hidden=!open;field.readOnly=!open;
      if(prev){prev.hidden=true;prev.textContent='';}
      field.setAttribute('aria-invalid','false');
      if(open){pasteModePinned=false;pasteSettingsMode='replace';syncPasteModeUI();field.value='';$('copy-settings-status').textContent='';field.focus();}
    };
    body.querySelectorAll('[data-paste-mode]').forEach(b=>b.onclick=()=>{
      pasteSettingsMode=b.dataset.pasteMode;pasteModePinned=true;syncPasteModeUI();updatePastePreview('settings');
    });
    $('settings-json').oninput=()=>{if(!$('settings-json').readOnly)updatePastePreview('settings');};
    $('settings-json').onkeydown=e=>{
      if(composing(e))return;
      const field=$('settings-json');
      if(e.key==='Escape'&&field.getAttribute('aria-invalid')==='true'){
        e.preventDefault();if(e.stopPropagation)e.stopPropagation();
        field.value='';updatePastePreview('settings');
      }
    };
    const readPastedSettings=()=>{
      const raw=$('settings-json').value;
      if(!raw||!raw.trim())throw Error(t('Paste a settings JSON snippet first.','Сначала вставьте JSON настроек.'));
      if(raw.length>20000)throw Error(t('Settings file exceeds 20 KB.','Файл настроек превышает 20 КБ.'));
      return M.parseImportedSettings(JSON.parse(raw),{appearanceOnly:false,base:prefs,mode:pasteModePinned?pasteSettingsMode:undefined});
    };
    $('import-clipboard').onclick=safe(async()=>{
      const rev=dialogRevision,base=prefs,button=$('import-clipboard');
      button.disabled=true;
      try{
        const raw=await navigator.clipboard.readText();
        if(rev!==dialogRevision)return;
        if(base!==prefs)throw Error(t('Settings changed. Retry import.','Настройки изменились. Повторите импорт.'));
        if(raw.length>20000)throw Error(t('Settings file exceeds 20 KB.','Файл настроек превышает 20 КБ.'));
        const value=JSON.parse(raw);
        if(!value||value.type!=='FrameFlow settings'||value.version!==4)throw Error(t('Copy a FrameFlow settings snapshot first.','Сначала скопируйте снимок настроек FrameFlow.'));
        const parsed=M.parseImportedSettings(value,{base:prefs});
        commitImportedParsed(parsed);
        showSettings('data','import-clipboard');
        U.text($('copy-settings-status'),t('Snapshot applied','Снимок применён'));
      }catch(error){
        if(rev!==dialogRevision)return;
        const field=$('settings-json');
        if(field.hidden||field.readOnly)$('paste-settings').click();
        U.text($('copy-settings-status'),t('Paste a valid settings snapshot below.','Вставьте корректный снимок настроек ниже.'));
        field.focus();
      }finally{button.disabled=false;}
    });
    $('apply-settings-json').onclick=()=>{
      try{
        const parsed=readPastedSettings();
        const count=M.diffSettings(prefs,parsed.prefs).length;
        commitImportedParsed(parsed);
        showSettings('data','paste-settings');
        U.text($('copy-settings-status'),t('Settings applied','Настройки применены')+(count?' · '+count+' '+word(count,'change','changes','изменение','изменения','изменений'):''));
      }catch(error){
        $('settings-json').setAttribute('aria-invalid','true');
        U.text($('copy-settings-status'),D(error.message));
        status(error.message,true);
      }
    };
    $('promote-settings-json').onclick=()=>{
      try{
        const parsed=readPastedSettings();
        if(!defaultsStore)throw Error(t('Defaults storage unavailable.','Хранилище умолчаний недоступно.'));
        const count=M.diffSettings(prefs,parsed.prefs).length;
        customDefaults=defaultsStore.save(parsed.prefs);
        commitImportedParsed({kind:'defaults',prefs:customDefaults});
        showSettings('data','paste-settings');
        U.text($('copy-settings-status'),t('Pasted settings saved as local defaults','Вставленные настройки сохранены как умолчания')+(count?' · '+count+' '+word(count,'change','changes','изменение','изменения','изменений'):''));
      }catch(error){
        $('settings-json').setAttribute('aria-invalid','true');
        U.text($('copy-settings-status'),D(error.message));
        status(error.message,true);
      }
    };
    $('save-defaults').onclick=()=>{
      try{
        if(!defaultsStore)throw Error(t('Defaults storage unavailable.','Хранилище умолчаний недоступно.'));
        customDefaults=defaultsStore.save(prefs);
        render();
        showSettings('data','save-defaults');
        U.text($('defaults-status'),t('Current settings saved as your local defaults.','Текущие настройки сохранены как ваши умолчания.'));
      }catch(error){
        U.text($('defaults-status'),D(error.message));
        status(error.message,true);
      }
    };
    $('export-defaults').onclick=()=>download('FrameFlow-defaults-v4.json',JSON.stringify(M.exportDefaultsConfig(effectiveDefaults()),null,2),null,$('defaults-status'));
    $('restore-factory-defaults').onclick=()=>{
      try{
        if(!defaultsStore)throw Error(t('Defaults storage unavailable.','Хранилище умолчаний недоступно.'));
        defaultsStore.clear();
      }catch(error){
        U.text($('defaults-status'),D(error.message));
        status(error.message,true);
        return;
      }
      customDefaults=null;
      quickDraft=null;frameDraft=false;
      prefs=M.validate(M.defaults);
      dom.frames.value=String(prefs.frames);
      U.attribute(dom.frames,'aria-invalid',false);
      applyAppearance();persist();renderPresets();render();schedulePoll();
      showSettings('data','restore-factory-defaults');
      U.text($('defaults-status'),t('Restored built-in factory defaults.','Восстановлены заводские значения по умолчанию.'));
    };
    syncDensityUI();syncAccentUI();
    if(focusId)$(focusId).focus();
  }
  function commitImportedParsed(parsed){
    prefs=parsed.prefs;
    if(parsed.kind!=='appearance'){quickDraft=null;frameDraft=false;dom.frames.value=String(prefs.frames);U.attribute(dom.frames,'aria-invalid',false);}
    applyAppearance();persist();renderPresets();render();schedulePoll();
  }
  function applyImportedData(data,appearanceOnly=false){
    commitImportedParsed(M.parseImportedSettings(data,{appearanceOnly,base:prefs}));
  }
  async function importSettings(event){
    const file=event.target.files[0],revision=dialogRevision;
    if(!file)return;
    try{
      if(file.size>20000)throw Error(t('Settings file exceeds 20 KB.','Файл настроек превышает 20 КБ.'));
      const data=JSON.parse(await file.text());
      if(revision!==dialogRevision||$('overlay').hidden||!$('dialog').classList.contains('settings-screen'))return;
      const parsed=M.parseImportedSettings(data,{appearanceOnly:false,base:prefs});
      const count=M.diffSettings(prefs,parsed.prefs).length;
      commitImportedParsed(parsed);
      showSettings('data','import-settings');
      if($('copy-settings-status'))U.text($('copy-settings-status'),t('Settings applied','Настройки применены')+(count?' · '+count+' '+word(count,'change','changes','изменение','изменения','изменений'):''));
    }catch(error){if(revision===dialogRevision)preferenceError(error.message);}
    finally{event.target.value='';}
  }
  async function copyAppearance(){
    const field=$('appearance-json'),apply=$('apply-appearance-json'),prev=$('appearance-paste-preview'),feedback=$('copy-appearance-status'),button=$('copy-appearance');
    const text=JSON.stringify(M.snapshotAppearance(prefs,{saved:!settingsSaving&&!saveError}),null,2);
    if(apply)apply.hidden=true;
    if(prev)prev.hidden=true;
    await copyToClipboard(text,field,feedback,t('Appearance copied','Внешний вид скопирован'),button);
  }
  async function copySettings(){
    const field=$('settings-json'),apply=$('apply-settings-json'),promote=$('promote-settings-json'),modeBox=$('paste-settings-mode'),prev=$('settings-paste-preview'),feedback=$('copy-settings-status'),button=$('copy-settings');
    const text=JSON.stringify(M.snapshotSettings(prefs,{saved:!settingsSaving&&!saveError}),null,2);
    if(apply)apply.hidden=true;
    if(promote)promote.hidden=true;
    if(modeBox)modeBox.hidden=true;
    if(prev)prev.hidden=true;
    await copyToClipboard(text,field,feedback,t('Settings copied','Настройки скопированы'),button);
  }
  function showHelp(){
    const help=[
      [t('Scope','Область'),t('Auto uses selected layers, or all layers if nothing is selected. Selected never expands to all layers.','Авто работает с выделением, а без него — со всеми слоями. Выбор требует выделения.')],
      [modeNames().offset,modeNotes().offset+' '+t('A key on the cursor belongs to After. Use Keys to leave edges alone.','Ключ под курсором относится к «После». Режим «Ключи» сохраняет края.')],
      [t('Smart Shift','Умный сдвиг'),t('Alt/Option-click an arrow to move selected keys. With no keys selected, it uses Layers + Keys for that click. Shift-click sets a one-time step in Preview.','Alt/Option + щелчок по стрелке сдвигает выделенные ключи. Без выделенных ключей срабатывает «Слои + ключи». Shift + щелчок задаёт разовый шаг в плане.')],
      [t('Source limits','Предел исходника'),t('Edges and keys use the same available frames. If none are available, the layer stays put. Choose Cancel all in Workflow to stop instead.','Край и ключи сдвигаются на одинаковое доступное число кадров. Без запаса слой остаётся на месте. Чтобы остановить всю операцию, выберите «Отменить всё».')],
      [t('Time and Arrange','Время и раскладка'),t('Insert or remove time, measure a selection, use work area length as the step, align, stagger or sequence layers. Preview checks edits before Apply. Undo in AE.','Вставляйте или удаляйте время, измеряйте выделение, берите шаг из рабочей области, выравнивайте слои, стройте лесенку или последовательность. Отмена — в AE.')],
      [t('Shortcuts','Клавиши'),t('Ctrl/Cmd+K or / opens the Command Palette, including marker, range and counter tools. 1–8 quick steps, [ ] adjust, M mode, S scope, P Preview, G Close Gap, T Time, A Arrange, R refresh, comma for Settings. Double-click a slider to reset.','Ctrl/Cmd+K или / — палитра команд с маркерами, интервалом и счётчиком. 1–8 — быстрый шаг, [ ] — изменить шаг, M — режим, S — область, P — план, G — убрать паузу, T — время, A — раскладка, R — обновить, запятая — настройки. Двойной щелчок сбрасывает ползунок.')]
    ];
    openDialog(t('How FrameFlow Works','Как работает FrameFlow'),help.map(([name,body])=>'<p class="help-text"><strong>'+name+'</strong> '+body+'</p>').join('')+'<p class="note">FrameFlow '+M.VERSION+' · Made by Nasaat</p>');
  }
  function matchKey(e,code,...keys){
    if(e.code&&e.code!=='Unidentified')return e.code===code;
    const k=String(e.key||'').toLowerCase();
    return keys.some(v=>v.toLowerCase()===k);
  }
  function digitSlot(e){
    if(e.code&&e.code!=='Unidentified'){
      const m=/^(?:Digit|Numpad)([1-8])$/.exec(e.code);
      return m&&!e.shiftKey?Number(m[1]):0;
    }
    return !e.shiftKey&&/^[1-8]$/.test(e.key)?Number(e.key):0;
  }
  function bumpPaletteUsage(id){
    const prev=paletteUsage.get(id);
    paletteUsage.set(id,{count:(prev?prev.count:0)+1,last:++paletteTick});
  }
  function buildPaletteItems(){
    const r=ready(),selected=countSelected(state),any=!!state&&(prefs.scope!=='selected'?state.layers.length>0:selected>0),valid=validFrames(),eligibility={ready:r,any,valid};
    const items=[];
    const curStep=prefs.frames+' '+frameWord(prefs.frames);
    shiftCommands.forEach(c=>{
      const sideEn=c.args.region==='before'?'Before cursor':'After cursor';
      const sideRu=c.args.region==='before'?'До курсора':'После курсора';
      const sign=c.args.direction>0?'+':'−';
      items.push({
        id:'cmd:'+c.id,
        titleEn:sideEn+' · '+sign+prefs.frames+' fr',
        titleRu:sideRu+' · '+sign+prefs.frames+' к.',
        categoryEn:'Shift',categoryRu:'Сдвиг',
        shortcut:'Shift+↵',
        keywords:'shift offset move '+c.args.region+' '+(c.args.direction>0?'later right plus':'earlier left minus')+' сдвиг '+(c.args.region==='before'?'до раньше влево':'после позже вправо'),
        previewable:true,
        disabled:!available(c,eligibility),
        run:previewOverride=>{closeDialog();return runCommand(c.id,previewOverride?true:undefined);}
      });
      items.push({
        id:'smart:'+c.id,searchOnly:true,
        titleEn:'Smart Shift · '+sideEn+' · '+sign+prefs.frames+' fr',
        titleRu:'Умный сдвиг · '+sideRu+' · '+sign+prefs.frames+' к.',
        categoryEn:'Shift',categoryRu:'Сдвиг',shortcut:smartModifier,
        keywords:c.args.direction>0?'plus later плюс позже':'minus earlier минус раньше',
        previewable:true,disabled:!available(c,eligibility),
        run:previewOverride=>{closeDialog();return runCommand(c.id,previewOverride?true:undefined,{smart:true});}
      });
    });
    toolbarCommands.forEach(c=>{
      items.push({
        id:'cmd:'+c.id,
        titleEn:c.title[0],titleRu:c.title[1],
        categoryEn:'Timeline',categoryRu:'Таймлайн',
        shortcut:c.id==='gap'?'G':'',
        keywords:(c.id==='gap'?'close gap remove empty space пауза промежуток ':'')+c.op+' '+c.id,
        previewable:c.preview==='optional'&&c.form==='none',
        disabled:!available(c,eligibility),
        run:previewOverride=>{closeDialog();return runCommand(c.id,previewOverride&&c.preview==='optional'?true:undefined);}
      });
    });
    items.push({
      id:'action:preview',
      titleEn:previewArmed?'Turn Preview Off':'Turn Preview On',
      titleRu:previewArmed?'Выключить План':'Включить План',
      categoryEn:'Mode',categoryRu:'Режим',
      shortcut:'P',
      keywords:'preview plan check dry run план предпросмотр проверка',
      disabled:dom.previewPlan.disabled,
      run:()=>{closeDialog();dom.previewPlan.click();}
    });
    const toolKeywords={
      markerReference:'marker reference guides опорные маркеры слой привязка',
      'work-step':'work area length step рабочая область шаг',
      'favorite-step':'save favorite quick step добавить быстрый шаг',
      'inspect-precomps':'inspect precomps nested hierarchy depth вложения прекомпы глубина иерархия',
      'measure-time':'measure selection span gap overlap измерить выделение размах зазор перекрытие',
      'time-zone':'range cursor work area zone интервал курсор рабочая область',
      'offset-counter':'offset counter session reset счётчик счетчик сдвига'
    };
    commandGroups.forEach(g=>{
      const actions=groupActions(g,eligibility,true);
      actions.forEach(action=>{
        const cmd=groupedCommands.get(g.id).find(c=>(c.choice||c.id)===action.id);
        const titleEn=cmd?cmd.title[0]:action.label;
        const titleRu=cmd?cmd.title[1]:action.label;
        items.push({
          id:'group:'+g.id+':'+action.id,
          titleEn,titleRu,
          categoryEn:g.title[0],categoryRu:g.title[1],
          shortcut:'',
          keywords:(cmd?cmd.op+' '+cmd.id+' ':'')+(toolKeywords[action.id]||'')+' '+g.title[0]+' '+g.title[1]+' '+action.label,
          disabled:action.disabled,
          run:()=>{closeDialog();return action.onClick();}
        });
      });
    });
    {
      const halfFr=Math.max(1,Math.round(.5/compFd())),oneFr=Math.max(1,Math.round(1/compFd()));
      items.push({
        id:'step:half',
        titleEn:'Step: ½ s ('+halfFr+' fr)',titleRu:'Шаг: ½ с ('+halfFr+' к.)',
        categoryEn:'Step',categoryRu:'Шаг',
        shortcut:'',
        keywords:'half second step 0.5s полсекунды шаг',
        disabled:busy,
        run:()=>{setFrames(halfFr);closeDialog();}
      });
      items.push({
        id:'step:one',
        titleEn:'Step: 1 s ('+oneFr+' fr)',titleRu:'Шаг: 1 с ('+oneFr+' к.)',
        categoryEn:'Step',categoryRu:'Шаг',
        shortcut:'',
        keywords:'one second step 1s секунда шаг',
        disabled:busy,
        run:()=>{setFrames(oneFr);closeDialog();}
      });
    }
    prefs.quickSteps.forEach((n,i)=>{
      items.push({
        id:'quick:'+n,
        titleEn:'Quick Step: '+n+' frames',titleRu:'Быстрый шаг: '+n+' к.',
        categoryEn:'Step',categoryRu:'Шаг',
        shortcut:String(i+1),
        keywords:'quick step preset '+n+' быстрый шаг пресет',
        disabled:busy,
        run:()=>{setFrames(n);closeDialog();}
      });
    });
    items.push({
      id:'action:mode',
      titleEn:'Cycle Shift Mode · '+modeNames()[prefs.mode],
      titleRu:'Сменить режим · '+modeNames()[prefs.mode],
      categoryEn:'Context',categoryRu:'Контекст',
      shortcut:'M',
      keywords:'mode layers keys selected режим слои ключи',
      disabled:busy,
      run:()=>{change('mode',modes[(modes.indexOf(prefs.mode)+1)%modes.length]);closeDialog();}
    });
    items.push({
      id:'action:scope',
      titleEn:'Cycle Layer Scope · '+scopeNames()[prefs.scope],
      titleRu:'Сменить область · '+scopeNames()[prefs.scope],
      categoryEn:'Context',categoryRu:'Контекст',
      shortcut:'S',
      keywords:'scope auto selected all область слои авто выбор все',
      disabled:busy,
      run:()=>{const scopes=['auto','selected','all'];change('scope',scopes[(scopes.indexOf(prefs.scope)+1)%scopes.length]);closeDialog();}
    });
    items.push({
      id:'action:offset-options',
      titleEn:'Offset Options (Filters, Labels & Precomps)',
      titleRu:'Параметры сдвига (Фильтры, метки и прекомпы)',
      categoryEn:'Options',categoryRu:'Опции',
      shortcut:'',
      keywords:'offset options filter label precomp depth skip locked параметры фильтр метка глубина пропуск',
      disabled:false,
      run:()=>{closeDialog();showOffsetOptions();}
    });
    [['appearance','Appearance','Вид'],['workflow','Workflow','Работа'],['steps','Quick Steps','Шаги'],['data','Data & Snapshots','Данные и снимки']].forEach(([tabKey,en,ru])=>{
      items.push({
        id:'settings:'+tabKey,
        titleEn:'Settings → '+en,titleRu:'Настройки → '+ru,
        categoryEn:'Settings',categoryRu:'Настройки',
        shortcut:tabKey==='appearance'?',':'',
        keywords:'settings preferences theme font accent language json backup defaults настройки тема шрифт акцент язык копия умолчания '+en+' '+ru,
        disabled:false,
        run:()=>{closeDialog();showSettings(tabKey);}
      });
    });
    items.push({
      id:'action:refresh',
      titleEn:'Refresh from After Effects',titleRu:'Обновить из After Effects',
      categoryEn:'AE',categoryRu:'AE',
      shortcut:'R',
      keywords:'refresh sync reconnect read ae обновить связь чтение',
      disabled:dom.refresh.disabled,
      run:()=>{closeDialog();return refresh();}
    });
    items.push({
      id:'action:report',
      titleEn:'Open & Copy Technical Report',titleRu:'Открыть и скопировать отчёт',
      categoryEn:'Diagnostics',categoryRu:'Диагностика',
      shortcut:'',
      keywords:'report diagnostics copy log txt отчёт отчет диагностика копировать',
      disabled:false,
      run:()=>{closeDialog();showReport(true);}
    });
    items.push({
      id:'action:help',
      titleEn:'How FrameFlow Works (Help)',titleRu:'Как работает FrameFlow (Справка)',
      categoryEn:'Help',categoryRu:'Справка',
      shortcut:'?',
      keywords:'help shortcuts guide справка клавиши помощь '+curStep,
      disabled:false,
      run:()=>{closeDialog();showHelp();}
    });
    return items;
  }
  function scorePaletteItem(item,query){
    const title=(prefs.language==='ru'?item.titleRu:item.titleEn).toLowerCase();
    const haystack=(item.titleEn+' '+item.titleRu+' '+item.categoryEn+' '+item.categoryRu+' '+item.keywords).toLowerCase();
    const q=String(query||'').trim().toLowerCase();
    const usage=paletteUsage.get(item.id);
    const freqScore=usage?(usage.count*20+usage.last*.01):0;
    if(item.searchOnly&&!/(?:smart|умн)/.test(q))return null;
    if(!q)return 100+freqScore+(item.disabled?-200:0);
    const tokens=q.split(/\s+/).filter(Boolean);
    let score=freqScore+(item.disabled?-150:0);
    for(let i=0;i<tokens.length;i++){
      const tok=tokens[i];
      if(title.startsWith(tok))score+=120;
      else if((' '+title).includes(' '+tok))score+=85;
      else if(title.includes(tok))score+=60;
      else if(haystack.includes(tok))score+=40;
      else{
        let pos=-1,matched=true;
        for(let j=0;j<tok.length;j++){pos=haystack.indexOf(tok[j],pos+1);if(pos<0){matched=false;break;}}
        if(!matched)return null;
        score+=12;
      }
    }
    return score;
  }
  function showCommandPalette(){
    const allItems=buildPaletteItems();
    openDialog(t('Command Palette','Палитра команд'),
      '<div class="palette-search-wrap"><input id="palette-search" type="text" class="palette-search" role="combobox" aria-autocomplete="list" aria-expanded="true" aria-controls="palette-list" aria-label="'+t('Search commands','Поиск команд')+'" placeholder="'+t('Type a command, tool, step, or setting…','Введите команду, инструмент, шаг или настройку…')+'"></div>'+
      '<div id="palette-list" class="palette-list" role="listbox" aria-label="'+t('Available commands','Доступные команды')+'"></div>'+
      '<p class="palette-hint note">'+t('Enter runs · Shift+Enter previews shift/gap · Esc closes','Enter запускает · Shift+Enter показывает план · Esc закрывает')+'</p>');
    dom.dialog.classList.add('palette-screen');
    const search=$('palette-search'),list=$('palette-list');
    let visible=[],activeIndex=-1;
    function syncSelection(){
      const options=[...list.querySelectorAll('[role="option"]')];
      options.forEach((btn,idx)=>{
        const on=idx===activeIndex;
        btn.classList.toggle('is-active',on);
        U.attribute(btn,'aria-selected',on);
      });
      if(activeIndex>=0&&options[activeIndex]){
        U.attribute(search,'aria-activedescendant',options[activeIndex].id);
        if(typeof options[activeIndex].scrollIntoView==='function')options[activeIndex].scrollIntoView({block:'nearest'});
      }else if(typeof search.removeAttribute==='function')search.removeAttribute('aria-activedescendant');
    }
    function runItem(item,shift){
      if(!item||item.disabled)return;
      bumpPaletteUsage(item.id);
      return item.run(!!shift);
    }
    function renderList(){
      const scored=[];
      allItems.forEach((item,order)=>{
        const score=scorePaletteItem(item,search.value);
        if(score!==null)scored.push({item,score,order});
      });
      scored.sort((a,b)=>(b.score-a.score)||(a.order-b.order));
      visible=scored.slice(0,40).map(entry=>entry.item);
      activeIndex=visible.findIndex(item=>!item.disabled);
      if(!visible.length){
        list.innerHTML='<p class="palette-empty note">'+t('No matching commands.','Подходящих команд нет.')+'</p>';
        syncSelection();
        return;
      }
      list.innerHTML=visible.map((item,idx)=>{
        const title=prefs.language==='ru'?item.titleRu:item.titleEn;
        const category=prefs.language==='ru'?item.categoryRu:item.categoryEn;
        const badge=item.shortcut?'<kbd class="palette-kbd">'+esc(item.shortcut)+'</kbd>':'';
        return '<button type="button" id="palette-opt-'+idx+'" role="option" tabindex="-1" class="palette-item'+(idx===activeIndex?' is-active':'')+'" data-palette-idx="'+idx+'" aria-selected="'+(idx===activeIndex)+'"'+(item.disabled?' disabled aria-disabled="true"':'')+'><span class="palette-item-main"><strong>'+esc(title)+'</strong><small>'+esc(category)+'</small></span>'+badge+'</button>';
      }).join('');
      list.querySelectorAll('[data-palette-idx]').forEach(btn=>{
        btn.onclick=safe(e=>runItem(visible[Number(btn.dataset.paletteIdx)],e&&e.shiftKey));
      });
      syncSelection();
    }
    function moveSelection(delta){
      if(!visible.length)return;
      const enabled=visible.map((item,idx)=>item.disabled?-1:idx).filter(idx=>idx>=0);
      if(!enabled.length)return;
      const curPos=enabled.indexOf(activeIndex);
      if(curPos<0)activeIndex=enabled[0];
      else activeIndex=enabled[(curPos+delta+enabled.length)%enabled.length];
      syncSelection();
    }
    search.oninput=renderList;
    search.onkeydown=safe(e=>{
      if(composing(e)||e.repeat&&e.key==='Enter')return;
      if(e.key==='ArrowDown'){e.preventDefault();moveSelection(1);}
      else if(e.key==='ArrowUp'){e.preventDefault();moveSelection(-1);}
      else if(e.key==='Home'){e.preventDefault();const first=visible.findIndex(item=>!item.disabled);if(first>=0){activeIndex=first;syncSelection();}}
      else if(e.key==='End'){e.preventDefault();for(let i=visible.length-1;i>=0;i--)if(!visible[i].disabled){activeIndex=i;syncSelection();break;}}
      else if(e.key==='Enter'){e.preventDefault();if(activeIndex>=0)return runItem(visible[activeIndex],e.shiftKey);}
    });
    renderList();
    search.focus();
  }
  function toggleCommandPalette(){
    if(!dom.overlay.hidden&&$('palette-search')){closeDialog();return;}
    showCommandPalette();
  }
  function navigateGroup(e){
    if(e.ctrlKey||e.metaKey||e.altKey||!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return false;
    const target=e.target;if(!target||target.tagName!=='BUTTON')return false;
    const group=target.closest('.segment')||target.closest('.settings-nav')||target.closest('.settings-choice')||target.closest('.swatch-grid')||target.closest('.presets');if(!group)return false;
    const items=[...group.querySelectorAll('button')].filter(el=>!el.disabled&&!el.closest('[hidden]'));
    const idx=items.indexOf(target);if(idx<0||items.length<2)return false;
    const next=e.key==='Home'?0:e.key==='End'?items.length-1:(idx+(e.key==='ArrowRight'?1:-1)+items.length)%items.length;
    e.preventDefault();items[next].focus();if(items[next].getAttribute('role')==='tab')items[next].click();return true;
  }
  function isEditableTarget(el){
    if(!el||!el.tagName)return false;
    if(el.isContentEditable)return true;
    const tag=el.tagName;
    if(tag==='TEXTAREA'||tag==='SELECT')return true;
    if(tag==='INPUT'){
      const kind=String((el.getAttribute&&el.getAttribute('type'))||el.type||'text').toLowerCase();
      return !['range','checkbox','radio','button','submit','reset'].includes(kind);
    }
    return false;
  }
  function composing(e){return e.isComposing||e.keyCode===229;}
  function keydown(e){
    if(composing(e)||e.defaultPrevented)return;
    trackSmartKey(e,true);
    if(altGraph(e))return;
    if(e.repeat&&e.key==='Enter'&&e.target&&e.target.tagName==='BUTTON'){e.preventDefault();return;}
    const mod=(e.ctrlKey||e.metaKey)&&!e.altKey;
    if(mod&&!e.shiftKey&&matchKey(e,'KeyK','k','л')){
      if(isEditableTarget(e.target)&&e.target!==$('palette-search'))return;
      e.preventDefault();if(!e.repeat)toggleCommandPalette();return;
    }
    if(navigateGroup(e))return;
    if(!dom.overlay.hidden){
      if(e.key==='Escape'){
        e.preventDefault();
        if(activePopover){closePopover(true);return;}
        closeDialog();return;
      }
      if(e.key==='Tab'){
        const scopeRoot=activePopover?activePopover.popover:dom.dialog;
        const a=[...scopeRoot.querySelectorAll('button,input,select,textarea,summary,a[href],[tabindex="0"]')].filter(el=>!el.disabled&&el.getAttribute('tabindex')!=='-1'&&!el.closest('[hidden]')&&(el.getAttribute('type')!=='radio'||el.checked)&&(!el.closest('details')||el.closest('details').open||el.tagName==='SUMMARY'));
        if(a.length){const i=a.indexOf(document.activeElement),next=e.shiftKey?(i<=0?a.length-1:i-1):(i+1)%a.length;e.preventDefault();a[next].focus();}
      }
      return;
    }
    if(e.key==='Escape'&&toolGroup){e.preventDefault();closeTools(true);return;}
    if(e.key==='Escape'&&!dom.offsetPlan.hidden){e.preventDefault();closeInlinePlan();schedulePoll();return;}
    if(e.ctrlKey||e.metaKey||e.altKey||isEditableTarget(e.target))return;
    if(e.repeat&&!matchKey(e,'BracketLeft','[','{','х')&&!matchKey(e,'BracketRight',']','}','ъ'))return;
    if((e.shiftKey&&matchKey(e,'Slash','?'))||(!e.code&&e.key==='?')||e.key==='F1'){e.preventDefault();showHelp();return;}
    if(!e.shiftKey&&matchKey(e,'Slash','/','.')){e.preventDefault();showCommandPalette();return;}
    if(!e.shiftKey&&matchKey(e,'KeyR','r','к')){e.preventDefault();refresh();}
    else if(!e.shiftKey&&matchKey(e,'Comma',',','б')){e.preventDefault();showSettings();}
    else if(!e.shiftKey&&matchKey(e,'KeyP','p','з')&&!dom.previewPlan.disabled){e.preventDefault();dom.previewPlan.click();}
    else if(!e.shiftKey&&matchKey(e,'KeyG','g','п')&&$('gap')&&!$('gap').disabled){e.preventDefault();$('gap').click();}
    else if(!e.shiftKey&&matchKey(e,'KeyT','t','е')&&$('time-menu')&&!$('time-menu').disabled){e.preventDefault();$('time-menu').click();}
    else if(!e.shiftKey&&matchKey(e,'KeyA','a','ф')&&$('arrange-menu')&&!$('arrange-menu').disabled){e.preventDefault();$('arrange-menu').click();}
    else{
      const slot=digitSlot(e);
      if(!busy&&slot&&prefs.quickSteps[slot-1]!==undefined){e.preventDefault();setFrames(prefs.quickSteps[slot-1]);}
      else if(!busy&&(matchKey(e,'BracketLeft','[','{','х')||matchKey(e,'BracketRight',']','}','ъ'))){e.preventDefault();const delta=(matchKey(e,'BracketLeft','[','{','х')?-1:1)*(e.shiftKey?10:1);setFrames(prefs.frames+delta);}
      else if(!busy&&!e.shiftKey&&matchKey(e,'KeyM','m','ь')){e.preventDefault();change('mode',modes[(modes.indexOf(prefs.mode)+1)%modes.length]);}
      else if(!busy&&!e.shiftKey&&matchKey(e,'KeyS','s','ы')){e.preventDefault();const scopes=['auto','selected','all'];change('scope',scopes[(scopes.indexOf(prefs.scope)+1)%scopes.length]);}
    }
  }
  function cacheDom(){
    const ids={app:'app',statusIcon:'status-icon',status:'status',frames:'frames',frameSlider:'frame-slider',frameReset:'frame-reset',stepDuration:'step-duration',scope:'scope',mode:'mode',previewPlan:'preview-plan',refresh:'refresh',frameMinus:'frame-minus',framePlus:'frame-plus',halfSecond:'half-second',oneSecond:'one-second',connection:'connection',compName:'comp-name',selectionCount:'selection-count',smartTarget:'smart-target',smartTargetText:'smart-target-text',smartCue:'smart-shift-cue',smartModifier:'smart-modifier',offsetContext:'offset-context',emptyText:'empty-text',overlay:'overlay',dialog:'dialog',dialogTitle:'dialog-title',dialogBody:'dialog-body',dialogFooter:'dialog-footer',settingsNav:'settings-nav',offsetPlan:'offset-plan',commandTools:'command-tools',presets:'presets',demo:'demo',importFile:'import-file'};
    for(const [k,id] of Object.entries(ids))dom[k]=$(id);
    i18nTextNodes=[...document.querySelectorAll('[data-en]')];
    i18nLabelNodes=[...document.querySelectorAll('[data-label-en]')];
    scopeButtons=[...dom.scope.querySelectorAll('[data-scope]')];
    modeButtons=[...dom.mode.querySelectorAll('[data-mode]')];
  }
  function cacheCommandControls(){
    shiftControls=shiftCommands.map(c=>{const button=$(c.id);return {command:c,button,step:button.querySelector('.step-value')};});
    toolbarControls=toolbarCommands.map(c=>({command:c,button:$(c.id)}));
    groupControls=commandGroups.map(g=>{
      const actionsNode=$(g.element+'-actions'),actionMap=new Map();
      for(const el of actionsNode.querySelectorAll('[data-choice]'))actionMap.set(el.getAttribute('data-choice'),el);
      return {group:g,button:$(g.element),actionsNode,actionMap};
    });
  }
  function setup(){
    try{preferenceStore=M.storage(localStorage);const loaded=preferenceStore.load();prefs=M.startup(loaded.value);if(loaded.error)saveError=loaded.error;}catch(e){prefs=M.validate(M.defaults);saveError=t('Storage unavailable. Settings apply to this session.','Хранилище недоступно. Настройки действуют в этой сессии.');preferenceStore={save(){throw Error(saveError);}};}
    try{defaultsStore=M.defaultsStorage(localStorage);const loadedDef=defaultsStore.load();if(loadedDef.value)customDefaults=loadedDef.value;}catch(ignored){defaultsStore=null;}
    cacheDom();setupCommandSurfaces();cacheCommandControls();dom.frames.value=prefs.frames;applyAppearance();renderPresets();
    if(hasCEP()){
      bridge=FFBridge.createCEP(cepHost,{language:()=>prefs.language});
      // Let a first click join the initial read, even while the kernel is loading.
      status(t('Reading AE…','Читаем AE…'));refresh(true);
    }else{bridge=FFBridge.create(()=>{throw Error(t('Open FrameFlow via Window → Extensions in After Effects.','Откройте FrameFlow через Window → Extensions в After Effects.'));});dom.demo.hidden=false;status(t('Open the panel in After Effects','Откройте панель в After Effects'));render();}
    const unlistenKBar=listenKBar();
    let unlistenTheme=null;
    if(cepHost&&typeof cepHost.addEventListener==='function'){
      const onThemeChanged=()=>{if(!disposed&&prefs.theme==='host'){applyAppearance();const pop=$('accent-popover');if(pop&&pop.onfftheme)pop.onfftheme();}};
      cepHost.addEventListener('com.adobe.csxs.events.ThemeColorChanged',onThemeChanged);
      unlistenTheme=()=>{if(typeof cepHost.removeEventListener==='function')cepHost.removeEventListener('com.adobe.csxs.events.ThemeColorChanged',onThemeChanged);};
    }
    dom.demo.onclick=()=>{bridge.dispose();bridge=FFDemo.create();isDemo=true;inactive=false;readFailures=0;dom.demo.hidden=true;refresh();};if(demoOnly||(!cepHost&&new URLSearchParams(location.search).get('demo')==='1'))dom.demo.click();
    dom.offsetContext.onclick=showOffsetOptions;
    dom.refresh.onclick=()=>refresh();$('open-settings').onclick=()=>showSettings();$('open-help').onclick=showHelp;$('open-report').onclick=()=>showReport(true);
    scopeButtons.forEach(b=>b.onclick=()=>change('scope',b.dataset.scope));
    modeButtons.forEach(b=>b.onclick=()=>change('mode',b.dataset.mode));
    const frameInput=dom.frames;
    frameInput.oninput=()=>{
      const plain=validFrames();frameDraft=!plain;
      if(plain){U.attribute(frameInput,'aria-invalid',false);change('frames',readFrames());return;}
      let computable=false;try{M.parseFrameStep(frameInput.value,compFd());computable=true;}catch(ignored){}
      U.attribute(frameInput,'aria-invalid',!computable);
      status(computable?t('Press Enter to use the calculated step.','Нажмите Enter, чтобы задать рассчитанный шаг.'):t('Enter 1–1000000 whole frames, math, or time (e.g. 0.5s).','Введите от 1 до 1000000 кадров, выражение или время (напр. 0.5s).'),!computable);render();
    };
    frameInput.addEventListener('blur',()=>{
      if(!frameDraft)return;
      try{const value=M.parseFrameStep(frameInput.value,compFd());setFrames(value);status(value+' '+frameWord(value));}catch(ignored){}
    });
    frameInput.addEventListener('keydown',e=>{
      if(composing(e))return;
      if(e.key==='Escape'&&frameDraft){e.preventDefault();if(e.stopPropagation)e.stopPropagation();frameDraft=false;frameInput.value=String(prefs.frames);U.attribute(frameInput,'aria-invalid',false);status(prefs.frames+' '+frameWord(prefs.frames));render();return;}
      if(!busy&&(e.key==='ArrowUp'||e.key==='ArrowDown')){e.preventDefault();setFrames(prefs.frames+(e.key==='ArrowUp'?1:-1)*(e.shiftKey?10:1));return;}
      if(e.key!=='Enter')return;e.preventDefault();try{const value=M.parseFrameStep(frameInput.value,compFd());setFrames(value);status(value+' '+frameWord(value));}catch(error){U.attribute(frameInput,'aria-invalid',true);status(t('The calculation must give 1–1000000 whole frames.','Результат должен быть целым числом от 1 до 1000000 кадров.'),true);}
    });
    dom.frameMinus.onclick=e=>setFrames(prefs.frames-(e.shiftKey?10:1));
    dom.framePlus.onclick=e=>setFrames(prefs.frames+(e.shiftKey?10:1));
    bindSliderReset(dom.frameSlider,()=>effectiveDefault('frames'),def=>{setFrames(def);status(t('Reset step to default: ','Сброшен шаг по умолчанию: ')+def+' '+frameWord(def));},v=>setFrames(v));
    if(dom.frameReset)dom.frameReset.onclick=()=>{const def=effectiveDefault('frames');setFrames(def);status(t('Reset step to default: ','Сброшен шаг по умолчанию: ')+def+' '+frameWord(def));};
    frameInput.addEventListener('wheel',e=>{if(document.activeElement!==frameInput||busy)return;e.preventDefault();setFrames(prefs.frames+(e.deltaY<0?1:-1)*(e.shiftKey?10:1));},{passive:false});dom.halfSecond.onclick=()=>setFrames(Math.max(1,Math.round(.5/compFd())));dom.oneSecond.onclick=()=>setFrames(Math.max(1,Math.round(1/compFd())));
    dom.previewPlan.onclick=()=>{
      previewArmed=!previewArmed;closeInlinePlan(false);render();schedulePoll();
    };
    $('close-dialog').onclick=closeDialog;dom.overlay.onclick=e=>{if(e.target===dom.overlay)closeDialog();};dom.importFile.onchange=importSettings;
    const onKeydown=safe(keydown),onKeyup=e=>trackSmartKey(e,false),unbindSmart=bindSmartCue();
    const onPointerDown=e=>{if(activePopover&&!activePopover.popover.contains(e.target)&&!activePopover.trigger.contains(e.target))closePopover(false);};
    const onWheel=e=>{
      const active=document.activeElement;
      if(active&&e.target===active&&active.tagName==='INPUT'){
        const kind=String((active.getAttribute&&active.getAttribute('type'))||active.type||'').toLowerCase();
        if(kind==='number'&&typeof active.blur==='function')active.blur();
      }
    };
    const onFocus=()=>{
      if(disposed||document.hidden||!hasCEP())return;
      const now=Date.now();
      if(!recovering()&&now-lastFocusRefresh<FOCUS_COOLDOWN_MS)return;
      if(!busy&&!bgRefresh&&dom.overlay.hidden&&dom.offsetPlan.hidden){lastFocusRefresh=now;refresh(true);}
    };
    const onVisible=()=>{
      if(document.hidden){clearSmartCue();clearTimeout(pollTimer);return;}
      lastFocusRefresh=0;onFocus();schedulePoll();
    };
    const onUnload=()=>{
      if(disposed)return;
      disposed=true;clearSmartCue();unbindSmart();clearTimeout(pollTimer);clearTimeout(saveTimer);
      for(const [timer,url] of revokeTimers){clearTimeout(timer);URL.revokeObjectURL(url);}
      revokeTimers.clear();
      if(typeof unlistenKBar==='function')unlistenKBar();
      if(typeof unlistenTheme==='function')unlistenTheme();
      if(typeof document.removeEventListener==='function'){document.removeEventListener('keyup',onKeyup);document.removeEventListener('keydown',onKeydown);document.removeEventListener('pointerdown',onPointerDown);document.removeEventListener('wheel',onWheel);document.removeEventListener('visibilitychange',onVisible);document.removeEventListener('pointerenter',onFocus);}
      if(typeof window.removeEventListener==='function'){window.removeEventListener('blur',clearSmartCue);window.removeEventListener('focus',onFocus);window.removeEventListener('beforeunload',onUnload);window.removeEventListener('pagehide',onUnload);}
      try{preferenceStore.save(prefs);}catch(e){}
      bridge.dispose();
    };
    document.addEventListener('keyup',onKeyup);window.addEventListener('blur',clearSmartCue);
    document.addEventListener('keydown',onKeydown);document.addEventListener('pointerdown',onPointerDown);document.addEventListener('wheel',onWheel,{passive:true});window.addEventListener('focus',onFocus);document.addEventListener('visibilitychange',onVisible);document.addEventListener('pointerenter',onFocus);
    window.addEventListener('beforeunload',onUnload);window.addEventListener('pagehide',onUnload);render();schedulePoll();if(saveError)status(saveError,true);
  }
  setup();
}());

