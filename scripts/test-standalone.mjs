import {existsSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const unitTests=[
 'tests/access-notice.mjs',
 'tests/account-navigation.mjs',
 'tests/action-feedback.mjs',
 'tests/batch-records.mjs',
 'tests/build-environment.mjs',
 'tests/calc-reimburse.mjs',
 'tests/clinic-alerts.mjs',
 'tests/clinical-document.mjs',
 'tests/clinical-model.mjs',
 'tests/clinical-recovery-stream.mjs',
 'tests/cloud-error.mjs',
 'tests/database-backup.mjs',
 'tests/panel-renderer.mjs',
 'tests/password-recovery.mjs',
 'tests/phone.mjs',
 'tests/portable-backup-key.mjs',
 'tests/products-ui.mjs',
 'tests/public-seo.mjs',
 'tests/runtime-guide.mjs',
 'tests/security-actions.mjs',
 'tests/team-model.mjs',
 'security/assert-deployment.mjs'
];
const includeClinical=process.argv.includes('--all')||existsSync(path.join(root,'tests/clinical/node_modules/@electric-sql/pglite'));
const allTests=readdirSync(path.join(root,'tests')).filter(f=>f.endsWith('.mjs')).sort().map(f=>'tests/'+f);
const files=includeClinical?[...new Set([...allTests,'security/assert-deployment.mjs'])]:unitTests;
const skipped=includeClinical?0:allTests.length-(unitTests.length-1);
let failures=0;
for(const file of files){
 const result=spawnSync(process.execPath,[file],{cwd:root,encoding:'utf8'});
 console.log((result.status===0?'PASS ':'FAIL ')+file);
 if(result.status!==0){failures++;console.error(result.stderr||result.stdout||String(result.error));}
}
console.log(files.length+' scripts executados; '+failures+' falhas'+(skipped?' ('+skipped+' testes pglite/playwright pulados: rode npm ci --prefix tests/clinical para incluí-los)':'')+'.');
process.exitCode=failures?1:0;
