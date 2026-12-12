'use strict';
// Generates a self-contained, explicitly demo-only browser preview from the actual UI.
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),extension=path.join(root,'extension');
let html=fs.readFileSync(path.join(extension,'index.html'),'utf8');
// The generated document identifies itself independently of the panel's startup code.
html=html.replace(/<html\b/i,'<html data-frameflow-demo="true"');
if (!html.includes('<html data-frameflow-demo="true"')) throw Error('Missing demo document marker.');
html=html.replace(/<title>FrameFlow[^<]*<\/title>/,'<title>FrameFlow '+require('../package.json').version+' — Demo without AE</title>')
  .replace("script-src 'self';","script-src 'self' 'unsafe-inline';")
  .replace('<link rel="stylesheet" href="css/panel.css">','<style>'+fs.readFileSync(path.join(extension,'css/panel.css'),'utf8')+'</style>');
html=html.replace(/<script src="(js\/[a-z0-9-]+\.js)"><\/script>/g,(_,file)=>{
  const code=fs.readFileSync(path.join(extension,file),'utf8');
  return '<script>'+code.replace(/<\/script/gi,'<\\/script')+'</script>';
});
fs.writeFileSync(path.join(root,'PREVIEW.html'),html.replace(/\r\n/g,'\n'));
console.log('Built PREVIEW.html (demo-only, no AE connection)');
