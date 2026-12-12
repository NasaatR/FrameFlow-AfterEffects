'use strict';
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const {runtimeSources} = require('./runtime-sources.cjs');
const {compileHost}=require('./command-modules.cjs');
const {version} = require('../package.json');
const menuVersion = version.slice(0, version.lastIndexOf('.'));
if (!/^(0|[1-9]\d*)\.[0-9]\.[0-9]$/.test(version)) {
  throw new Error('Invalid FrameFlow release version ' + version +
    ': minor and patch must be single digits. Carry 2.4.9 to 2.5.0.');
}
const releaseFields = [
  ['extension/CSXS/manifest.xml', /<Menu>FrameFlow ([^<]+)<\/Menu>/, menuVersion],
  ['extension/CSXS/manifest.xml', /\bExtensionBundleVersion="([^"]+)"/],
  ['extension/CSXS/manifest.xml', /<ExtensionList><Extension[^>]+\bVersion="([^"]+)"/],
  ['extension/index.html', /<title>FrameFlow ([^<]+)<\/title>/],
  ['extension/index.html', /<span class="version">([^<]+)<\/span>/],
  ['extension/js/bridge.js', /\bVERSION\s*=\s*'([^']+)'/],
  ['extension/js/model.js', /\bVERSION\s*=\s*'([^']+)'/],
  ['extension/js/demo.js', /\bversion\s*=\s*root\.FFModel&&root\.FFModel\.VERSION\|\|'([^']+)'/],
  ['src/core.jsxinc', /\bvar\s+VERSION\s*=\s*"([^"]+)"/],
  ['src/panel-host.jsxinc', /\bVERSION\s*=\s*"([^"]+)"/],
];
for (const [file, pattern, expected = version] of releaseFields) {
  const actual = fs.readFileSync(path.join(root, file), 'utf8').match(pattern)?.[1];
  if (actual !== expected) {
    throw new Error(file + ': expected release ' + expected + ', found ' + (actual || 'no version'));
  }
}
const host = compileHost(root);
// CEP already selects the host. Ship plain ES3, including the first byte:
// ScriptPath/string evaluation must not depend on preprocessing #target.
// evalFile may inherit a function scope. Register the completed API explicitly;
// a top-level `var` in the loaded file is not a cross-request export contract.
const bundle = ('$.global.FrameFlowCEP = (function () {\n' + runtimeSources(root) + '\n' + host + '\nreturn FFCEP;\n}());\n').replace(/\r\n/g, '\n');
fs.writeFileSync(path.join(root, 'extension/jsx/host.jsx'), bundle);
console.log('Built extension/jsx/host.jsx');
