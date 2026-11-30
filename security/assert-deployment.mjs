import {readFile,readdir} from 'node:fs/promises';import assert from 'node:assert/strict';
const netlify=await readFile('netlify.toml','utf8');
assert.match(netlify,/base\s*=\s*"standalone"/);
assert.match(netlify,/command\s*=\s*"npm ci && npm run build"/);
assert.match(netlify,/publish\s*=\s*"dist"/);
const headers=await readFile('standalone/dist/_headers','utf8');
assert.match(headers,/Content-Security-Policy:/);
assert.match(headers,/frame-ancestors 'none'/);
const files=(await readdir('standalone/dist',{recursive:true})).map(f=>f.replaceAll('\\','/'));
assert.deepEqual([...files].sort(),['robots.txt','sitemap.xml','404.html','social-card.png','conheca','conheca/index.html','conheca/landing.css','conheca/landing.js','_headers','apple-touch-icon.png','favicon-32.png','favicon.svg','index.html','main.js','runtime.js','style.css'].sort());
for(const f of files){assert.equal(/(^|\/)(?:\.env|node_modules|\.git|\.wrangler|\.openai)/.test(f),false);assert.equal(/\.map$/.test(f),false)}
assert.equal(files.includes('server/index.js'),false);assert.equal(files.some(f=>f.startsWith('api/')),false);
console.log('PASS: production target is static standalone only (Netlify); no legacy server, environment files, source maps or dependency tree in output.');
