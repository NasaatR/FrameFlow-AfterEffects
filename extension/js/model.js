(function (root) {
  'use strict';
  const VERSION = '2.7.0';
  const defaults = {version:4, language:'en', theme:'dark', font:'system', fontSize:12, rowHeight:32, spacing:3, labelWidth:226, radius:6, accent:'#d7d7d7', motion:true, snap:true, autoRefresh:true, poll:1000, frames:12, mode:'offset', scope:'auto', compMarkers:false, mediaPolicy:'skip', depth:0, cascade:false, protectAudio:true, protectShy:true, labelFilter:'off', labelIds:[], skipLocked:false, skipDisabled:false, skipUnsupported:false, skipProtected:false, rememberContext:true, units:'timecode', showKinds:true, contrast:'normal', quickSteps:[1,2,5,10,12,24,48]};
  const sliderRanges = {depth:[0,10], fontSize:[11,16], rowHeight:[30,58], spacing:[0,12], labelWidth:[150,340], radius:[0,12], poll:[1000,5000], frames:[1,120]};
  const ranges = {depth:[-1,1000],fontSize:[8,48], rowHeight:[20,160], spacing:[0,64], labelWidth:[100,800], radius:[0,48], poll:[250,60000], frames:[1,1000000]};
  const choices = {labelFilter:['off','protect','only'],language:['en','ru'],theme:['dark','light','host'],font:['system','sans','mono'],mode:['offset','layers','keys','selectedKeys'],scope:['auto','selected','all'],mediaPolicy:['skip','stop'],units:['timecode','frames'],contrast:['normal','high']};
  const appearanceKeys = ['fontSize','rowHeight','spacing','radius','font','theme','accent','motion','contrast'];
  const workflowKeys = ['rememberContext','compMarkers','mediaPolicy','autoRefresh','poll','depth','cascade','protectAudio','protectShy','labelFilter','labelIds','skipLocked','skipDisabled','skipUnsupported','skipProtected'];
  const units = {fontSize:'px', rowHeight:'px', spacing:'px', radius:'px', poll:'ms', frames:'frames'};
  function luminance(hex) { const channels=[1,3,5].map(n=>parseInt(hex.slice(n,n+2),16)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)); return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722; }
  function contrast(a,b) { const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); }
  function gray(tone) { const clamped=Math.max(0,Math.min(255,Math.round(tone))); return '#' + clamped.toString(16).padStart(2,'0').repeat(3); }
  function accentTone(hex) {
    const [r,g,b]=[1,3,5].map(n=>parseInt(hex.slice(n,n+2),16));
    return Math.max(128,Math.round(r*.2126+g*.7152+b*.0722));
  }
  function accentFor(hex,light) {
    let tone=accentTone(hex),out=gray(tone);
    const surfaces=light?[244,234,255]:[23,33,41];
    while(surfaces.some(bg=>contrast(out,gray(bg))<4.5||contrast(out,gray(Math.round(bg*.87+tone*.13)))<4.5)){
      tone=light?Math.floor(tone*.8):Math.ceil(tone+(255-tone)*.08);
      out=gray(tone);
    }
    return out;
  }
  function isNeutralHex(hex) {
    const clean=String(hex||'').trim().toLowerCase();
    return /^#[0-9a-f]{6}$/.test(clean)&&clean.slice(1,3)===clean.slice(3,5)&&clean.slice(3,5)===clean.slice(5,7);
  }
  function formatAccent(hex, format) {
    const tone=accentTone(hex), normalized=gray(tone);
    if (format==='rgb') return 'rgb('+tone+', '+tone+', '+tone+')';
    if (format==='hsl') return 'hsl(0, 0%, '+Math.round(tone*100/255)+'%)';
    if (format==='tone') return String(tone);
    return normalized;
  }
  function parseAccentInput(raw) {
    const text=String(raw).trim();
    const invalid=()=>{throw Error('Enter gray 128–255, #RRGGBB, rgb(...), or hsl(...).');};
    let hex='';
    if (/^\d{1,3}$/.test(text)) {
      const tone=Number(text);
      if (tone < 0 || tone > 255) invalid();
      hex=gray(tone);
    } else if (/^(?:\d+(?:\.\d+)?|\.\d+)\s*%$/.test(text)) {
      const pct=Number(text.replace('%','').trim());
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) invalid();
      hex=gray(Math.round(pct*255/100));
    } else {
      const rgbMatch=text.match(/^rgb\(\s*([^,\s)]+)\s*(?:,|\s)\s*([^,\s)]+)\s*(?:,|\s)\s*([^,\s)]+)\s*\)$/i);
      const hslMatch=text.match(/^hsl\(\s*(-?\d+(?:\.\d+)?)\s*(?:deg)?\s*(?:,|\s)\s*(\d+(?:\.\d+)?)%\s*(?:,|\s)\s*(\d+(?:\.\d+)?)%\s*\)$/i);
      if (rgbMatch) {
        const channels=[rgbMatch[1],rgbMatch[2],rgbMatch[3]].map(part=>{
          if (part.endsWith('%')) {
            const p=Number(part.slice(0,-1));
            if (!/^(?:\d+(?:\.\d+)?|\.\d+)%$/.test(part) || p < 0 || p > 100) invalid();
            return Math.round(p*255/100);
          }
          if (!/^\d{1,3}$/.test(part)) invalid();
          const n=Number(part);
          if (n < 0 || n > 255) invalid();
          return n;
        });
        hex='#'+channels.map(n=>n.toString(16).padStart(2,'0')).join('');
      } else if (hslMatch) {
        const h=((Number(hslMatch[1])%360)+360)%360, s=Number(hslMatch[2])/100, l=Number(hslMatch[3])/100;
        if (!Number.isFinite(h) || s < 0 || s > 1 || l < 0 || l > 1) invalid();
        const c=(1-Math.abs(2*l-1))*s, x=c*(1-Math.abs((h/60)%2-1)), m=l-c/2;
        const [r1,g1,b1]=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];
        hex='#'+[r1,g1,b1].map(v=>Math.max(0,Math.min(255,Math.round((v+m)*255))).toString(16).padStart(2,'0')).join('');
      } else {
        const clean=text.startsWith('#')?text.slice(1):text;
        if (/^[0-9a-f]{3}$/i.test(clean)) hex='#'+clean.split('').map(c=>c+c).join('').toLowerCase();
        else if (/^[0-9a-f]{6}$/i.test(clean)) hex='#'+clean.toLowerCase();
        else invalid();
      }
    }
    if (contrast(hex,'#151515') < 4.5) throw Error('Choose a lighter accent color.');
    return hex;
  }
  function validate(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value) || ![1,2,3,4].includes(value.version)) throw Error('Версия настроек не поддерживается. Исходные данные сохранены.');
    const out = Object.assign({}, defaults);
    Object.keys(value).forEach(k => {
      if (!Object.prototype.hasOwnProperty.call(defaults,k)) throw Error('Неизвестный параметр: ' + k);
      const v = k==='mode'&&value[k]==='edges'?'offset':value[k];
      if(k==='labelIds') {
        if(!Array.isArray(v)||v.length>17||v.some(id=>!Number.isInteger(id)||id<0||id>16)||new Set(v).size!==v.length)throw Error('Метки ключей: выберите уникальные номера от 0 до 16.');
        out[k]=v.slice().sort((a,b)=>a-b);
        return;
      }
      if(k==='quickSteps') { out[k]=parseSteps(v); return; }
      if (k in ranges) { const r = ranges[k]; if (!Number.isInteger(v) || v < r[0] || v > r[1]) throw Error('Значение вне диапазона: ' + k); }
      else if (k in choices) { if (!choices[k].includes(v)) throw Error('Недопустимый вариант: ' + k); }
      else if (k === 'accent') { if (typeof v !== 'string' || !/^#[0-9a-f]{6}$/i.test(v) || contrast(v,'#151515') < 4.5) throw Error('Выберите более светлый акцентный цвет.'); }
      else if (typeof v !== typeof defaults[k] || (k === 'version' && ![1,2,3,4].includes(v))) throw Error('Неверный тип: ' + k);
      out[k] = v;
    });
    if(value.version<3 && value.rowHeight===38)out.rowHeight=defaults.rowHeight;
    if(value.version<3 && value.spacing===4)out.spacing=defaults.spacing;
    out.version=4; return out;
  }
  function startup(value) {const out=validate(value);if(!out.rememberContext){out.scope='auto';out.mode='offset';}return out;}
  function parseFrameStep(raw, frameDuration, options) {
    const opts=options||{}, minVal=opts.min===0?0:1, maxVal=typeof opts.max==='number'?opts.max:1000000;
    const text = String(raw).trim().replace(/−/g, '-');
    let at = 0;
    function invalid() { throw Error(minVal===0?'Enter a whole result from 0 to 1000000 frames.':'Enter a whole result from 1 to 1000000 frames.'); }
    if (!text || text.length > 96) invalid();
    const fd = typeof frameDuration === 'number' && Number.isFinite(frameDuration) && frameDuration > 0 ? frameDuration : 1 / 24;
    const fps = Math.max(1, Math.round(1 / fd));
    const tcMatch = text.match(/^(?:(\d+):)?(\d{1,2}):(\d{2}):(\d{2})$/);
    if (tcMatch) {
      const h = Number(tcMatch[1] || 0), m = Number(tcMatch[2]), s = Number(tcMatch[3]), f = Number(tcMatch[4]);
      if (m > 59 || s > 59 || f >= fps) invalid();
      const total = ((h * 3600 + m * 60 + s) * fps + f);
      if (total < minVal || total > maxVal) invalid();
      return total;
    }
    const unitMatch = text.match(/^(\d+(?:[.,]\d+)?|\.\d+)\s*(ms|мс|s|с|min|мин|m|fr|f|к|кадр(?:а|ов)?)$/i);
    if (unitMatch) {
      const num = Number(unitMatch[1].replace(',', '.')), unit = unitMatch[2].toLowerCase();
      if (!Number.isFinite(num) || num < 0 || (num === 0 && minVal > 0)) invalid();
      const converted = (unit === 'ms' || unit === 'мс')
        ? Math.round((num / 1000) / fd)
        : (unit === 's' || unit === 'с')
          ? Math.round(num / fd)
          : (unit === 'm' || unit === 'min' || unit === 'мин')
            ? Math.round((num * 60) / fd)
            : Math.round(num);
      if (unit !== 'ms' && unit !== 'мс' && unit !== 's' && unit !== 'с' && unit !== 'm' && unit !== 'min' && unit !== 'мин' && Math.abs(num - converted) > Number.EPSILON * Math.max(1, Math.abs(num)) * 2) invalid();
      if (converted < minVal || converted > maxVal) invalid();
      return converted;
    }
    function space() { while (at < text.length && /\s/.test(text[at])) at++; }
    function atom() {
      space();
      if (text[at] === '+' || text[at] === '-') { const sign = text[at++]; return (sign === '-' ? -1 : 1) * atom(); }
      if (text[at] === '(') {
        at++; const value = sum(); space();
        if (text[at++] !== ')') invalid(); return value;
      }
      const m = text.slice(at).match(/^(?:\d+(?:\.\d*)?|\.\d+)/);
      if (!m) invalid();
      at += m[0].length;
      const value = Number(m[0]); if (value > Number.MAX_SAFE_INTEGER) invalid(); return value;
    }
    function product() {
      let value = atom(); space();
      while (text[at] === '*' || text[at] === '/') {
        const op = text[at++], other = atom(); value = op === '*' ? value * other : value / other;
        if (!Number.isFinite(value) || Math.abs(value)>Number.MAX_SAFE_INTEGER) invalid(); space();
      }
      return value;
    }
    function sum() {
      let value = product(); space();
      while (text[at] === '+' || text[at] === '-') {
        const op = text[at++], other = product(); value = op === '+' ? value + other : value - other;
        if (!Number.isFinite(value) || Math.abs(value)>Number.MAX_SAFE_INTEGER) invalid(); space();
      }
      return value;
    }
    const value = sum(), rounded = Math.round(value);
    if (at !== text.length || Math.abs(value-rounded) > Number.EPSILON * Math.max(1,Math.abs(value)) * 2 || rounded < minVal || rounded > maxVal) invalid();
    return rounded;
  }
  function parseSteps(value) {
    const list=Array.isArray(value)?value:String(value).trim().split(/[,;\s]+/).map(Number);
    if(!list.length||list.length>8||list.some(n=>!Number.isInteger(n)||n<1||n>1000000))throw Error('Быстрые шаги: от 1 до 8 целых чисел, каждое от 1 до 1000000.');
    return [...new Set(list)];
  }
  function effectiveScope(s,scope) {
    if(scope!=='auto'&&scope!=='all'&&scope!=='selected')throw Error('Неизвестная область.');
    return scope==='all'||(scope==='auto'&&!selected(s).length)?'all':'selected';
  }
  function storage(store) {
    const key='frameflow.preferences.v1'; let known=null, protectedValue=false;
    function load() {
      try { known=store.getItem(key); return {value:known===null?Object.assign({},defaults):validate(JSON.parse(known)),error:null}; }
      catch(e) { protectedValue=true; return {value:Object.assign({},defaults),error:e.message}; }
    }
    function save(value) {
      const v=validate(value);
      if (protectedValue) throw Error('Сохранённые настройки не распознаны; изменения действуют в этой сессии. Экспортируйте их для сохранения.');
      if (store.getItem(key)!==known) { protectedValue=true; throw Error('Настройки изменились в другом окне. Перезапустите панель; текущие значения действуют в этой сессии.'); }
      const next=JSON.stringify(v); store.setItem(key,next);
      if(store.getItem(key)!==next) throw Error('Хранилище не подтвердило запись настроек.');
      known=next; return v;
    }
    return {load,save};
  }
  function defaultsStorage(store) {
    const key='frameflow.customDefaults.v1';
    let known=null,protectedValue=false;
    function load() {
      try {
        const raw=store.getItem(key);
        known=raw;
        protectedValue=false;
        if (raw===null||raw==='') return {value:null,error:null};
        const parsed=JSON.parse(raw);
        return {value:validate(parsed&&parsed.values?parsed.values:parsed),error:null};
      } catch(e) {
        protectedValue=true;
        return {value:null,error:e.message};
      }
    }
    function checkUnchanged() {
      if(protectedValue) throw Error('Local defaults could not be read. The stored copy is unchanged.');
      if(store.getItem(key)!==known) throw Error('Local defaults changed in another panel. Reopen this panel before saving.');
    }
    function save(value) {
      const v=validate(value);
      const next=JSON.stringify(v);
      checkUnchanged();
      store.setItem(key,next);
      if (store.getItem(key)!==next) throw Error('Хранилище не подтвердило запись настроек.');
      known=next;
      return v;
    }
    function clear() {
      checkUnchanged();
      if (typeof store.removeItem==='function') store.removeItem(key);
      else store.setItem(key,'');
      const current=store.getItem(key);
      if(current!==null&&current!=='')throw Error('Storage did not confirm removal of local defaults.');
      known=current;
    }
    return {load,save,clear};
  }
  function snapshotAppearance(prefs, meta) {
    const m=meta||{};
    const values={};
    appearanceKeys.forEach(k=>{ values[k]=k==='accent'?gray(accentTone(prefs[k])):prefs[k]; });
    return {type:'FrameFlow appearance',version:1,schemaVersion:4,appVersion:VERSION,saved:m.saved!==false,units:{fontSize:'px',rowHeight:'px',spacing:'px',radius:'px'},values};
  }
  function snapshotSettings(prefs, meta) {
    const m=meta||{};
    const values=validate(prefs);
    return {type:'FrameFlow settings',version:4,appVersion:VERSION,scope:m.scope||'local',saved:m.saved!==false,units:Object.assign({},units),values};
  }
  function exportDefaultsConfig(effective) {
    return {type:'FrameFlow defaults',version:4,appVersion:VERSION,units:Object.assign({},units),values:validate(effective||defaults)};
  }
  function sameValue(a, b, key) {
    if (Array.isArray(a) || Array.isArray(b)) {
      return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => v === b[i]);
    }
    if (key === 'accent') return String(a || '').toLowerCase() === String(b || '').toLowerCase();
    return a === b;
  }
  function diffSettings(current, next, keys) {
    const cur = current || defaults, nxt = next || defaults;
    const list = Array.isArray(keys) ? keys : Object.keys(defaults).filter(k => k !== 'version');
    const out = [];
    list.forEach(k => {
      if (!Object.prototype.hasOwnProperty.call(defaults, k) || k === 'version') return;
      if (!sameValue(cur[k], nxt[k], k)) {
        out.push({
          key: k,
          from: Array.isArray(cur[k]) ? cur[k].slice() : cur[k],
          to: Array.isArray(nxt[k]) ? nxt[k].slice() : nxt[k],
          unit: units[k] || ''
        });
      }
    });
    return out;
  }
  function parseImportedSettings(data, options) {
    const opts=options||{}, appearanceOnly=!!opts.appearanceOnly, base=opts.base||defaults;
    if (!data||typeof data!=='object'||Array.isArray(data)) throw Error(appearanceOnly?'Неподдерживаемый файл внешнего вида.':'Неверный формат настроек.');
    if (data.type==='FrameFlow appearance') {
      const values=data.values;
      if (data.version!==1||!values||Array.isArray(values)||typeof values!=='object'||Object.keys(values).some(k=>k==='language'||!appearanceKeys.includes(k))) {
        throw Error('Неподдерживаемый файл внешнего вида.');
      }
      const keys=Object.keys(values);
      return {kind:'appearance',mode:'merge',partial:true,sourceVersion:1,migratedFrom:null,keys,prefs:validate(Object.assign({},base,values))};
    }
    if (appearanceOnly) throw Error('Неподдерживаемый файл внешнего вида.');
    const validKeys=Object.keys(defaults).filter(k=>k!=='version');
    function resolveSettingsObject(rawObj, wrapperVersion) {
      const inputKeys=Object.keys(rawObj).filter(k=>k!=='version');
      // Check names before merging wrapped partial settings into a plain object.
      for(const key of inputKeys)if(!Object.prototype.hasOwnProperty.call(defaults,key))throw Error('Неизвестный параметр: '+key);
      const rawVer=rawObj.version===undefined?wrapperVersion:rawObj.version;
      const inferredPartial=wrapperVersion===undefined&&rawVer===undefined&&inputKeys.length>0&&inputKeys.every(k=>Object.prototype.hasOwnProperty.call(defaults,k));
      const versionToValidate=inferredPartial?4:rawVer;
      if (![1,2,3,4].includes(versionToValidate)) throw Error('Версия настроек не поддерживается. Исходные данные сохранены.');
      const payload=rawObj.version===undefined?Object.assign({version:versionToValidate},rawObj):rawObj;
      const validated=validate(payload);
      const partial=inferredPartial||inputKeys.length<validKeys.length;
      const mode=opts.mode==='merge'||opts.mode==='replace'?opts.mode:(partial?'merge':'replace');
      const migratedFrom=versionToValidate<4?versionToValidate:null;
      if (mode==='merge') {
        const patch={};
        inputKeys.forEach(k=>{ patch[k]=Array.isArray(validated[k])?validated[k].slice():validated[k]; });
        return {prefs:validate(Object.assign({},base,patch)),mode:'merge',partial,sourceVersion:versionToValidate,migratedFrom,keys:inputKeys};
      }
      return {prefs:validated,mode:'replace',partial,sourceVersion:versionToValidate,migratedFrom,keys:inputKeys};
    }
    if (data.type==='FrameFlow settings'||data.type==='FrameFlow defaults') {
      if (![1,2,3,4].includes(data.version)||!data.values||Array.isArray(data.values)||typeof data.values!=='object') throw Error('Версия настроек не поддерживается. Исходные данные сохранены.');
      return Object.assign({kind:data.type==='FrameFlow defaults'?'defaults':'settings'},resolveSettingsObject(data.values,data.version));
    }
    return Object.assign({kind:'settings'},resolveSettingsObject(data,undefined));
  }
  function selected(s) { return s ? s.layers.filter(l=>l.selected) : []; }
  function frame(time,fd) { return Math.round(time/fd); }
  function timecode(t,fd,displayStart) {
    const fps=Math.round(1/fd), frames=Math.round((t+(displayStart||0))/fd), a=Math.abs(frames);
    return (frames<0?'-':'') + [Math.floor(a/(fps*3600)),Math.floor(a/(fps*60))%60,Math.floor(a/fps)%60,a%fps].map(v=>String(v).padStart(2,'0')).join(':');
  }
  function parseTime(text,fd,displayStart,units) {
    const raw=String(text).trim();
    if (/^-?\d+(?:\.\d+)?$/.test(raw)) return units==='frames' ? Number(raw)*fd : Number(raw);
    const match=raw.match(/^(-?)(\d+):(\d{2}):(\d{2}):(\d{2})$/), fps=Math.round(1/fd);
    if(!match || Number(match[3])>59 || Number(match[4])>59 || Number(match[5])>=fps) throw Error('Время: HH:MM:SS:FF или число ' + (units==='frames'?'кадров':'секунд') + '.');
    return (match[1]? -1:1)*((Number(match[2])*3600+Number(match[3])*60+Number(match[4]))*fps+Number(match[5]))*fd - (displayStart||0);
  }
  function snapDelta(s, ids, delta, pps, enabled, excludeCTI) {
    const movers=s.layers.filter(l=>ids.includes(l.id)), fixed=s.layers.filter(l=>!ids.includes(l.id));
    let result=delta, best=7/pps, guide=null;
    const anchors=[0,s.duration,s.workStart,s.workStart+s.workDuration]; if(!excludeCTI) anchors.push(s.time);
    fixed.forEach(l=>anchors.push(l.inPoint,l.outPoint));
    if(enabled) movers.forEach(l=>[l.inPoint,l.outPoint].forEach(edge=>anchors.forEach(target=>{
      const d=target-(edge+delta); if(Math.abs(d)<best) {best=Math.abs(d);result=delta+d;guide=target;}
    })));
    return {delta:result,guide};
  }
  function trimLimit(l, edge, value, fd) {
    let lower=-10800,upper=10800;
    if(edge==='in') upper=l.outPoint-fd; else lower=l.inPoint+fd;
    if(l.remap || l.stretch<=0) {if(edge==='in') lower=l.inPoint;else upper=l.outPoint;}
    else if(l.sourceDuration!==null&&!l.still) {lower=Math.max(lower,Math.min(l.inPoint,l.start));upper=Math.min(upper,Math.max(l.outPoint,l.start+l.sourceDuration*l.stretch/100));}
    return Math.max(lower,Math.min(upper,value));
  }
  const api={VERSION,contrast,gray,accentTone,accentFor,isNeutralHex,formatAccent,parseAccentInput,defaults,ranges,sliderRanges,choices,appearanceKeys,workflowKeys,units,validate,startup,storage,defaultsStorage,snapshotAppearance,snapshotSettings,exportDefaultsConfig,diffSettings,parseImportedSettings,parseFrameStep,parseSteps,effectiveScope,selected,frame,timecode,parseTime,snapDelta,trimLimit};
  if(typeof module==='object'&&module.exports) module.exports=api; else root.FFModel=api;
}(typeof window==='object'?window:this));

