import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const env = { PATH: process.env.PATH, HOME: process.env.HOME || '/tmp', CI: 'true', LANG:'C.UTF-8', NO_COLOR:'1', npm_config_registry: 'https://registry.npmjs.org/' };
if (process.env.TMPDIR) env.TMPDIR = process.env.TMPDIR;
function run(label, args) {
  console.log('PR9_START '+label);
  const r=spawnSync('npm', args, { env, stdio:'inherit', timeout: 240000 });
  console.log('PR9_EXIT '+label+' '+String(r.status));
  if(r.error) throw r.error;
  assert.equal(r.status,0,label);
}
assert.equal(process.versions.node.split('.')[0],'24');
const files=['package.json','package-lock.json','src/app/app.ts','src/app/app.spec.ts','src/app/app.html','src/app/survey/survey-draft.ts','src/app/survey/survey-draft.spec.ts','src/app/survey/survey-modal.component.html','src/app/survey/survey-modal.component.ts','src/app/survey/survey.contract.ts','server/survey-contract.ts','qa/survey-contract.test.ts'];
for(const name of files){const content=fs.readFileSync(name);const hash=createHash('sha1').update('blob '+content.length+String.fromCharCode(0)).update(content).digest('hex');console.log('PR9_BLOB '+name+' '+hash)}
assert.match(fs.readFileSync('src/app/survey/survey.contract.ts','utf8'),/SURVEY_ENABLED = false;/);
if(process.argv[2]==='install'){
 run('clean-install',['ci','--no-audit','--no-fund']);
}else if(process.argv[2]==='verify'){
 run('lint',['run','lint']);run('client-typecheck',['run','typecheck']);run('server-typecheck',['run','typecheck:server']);
 run('client-tests',['test','--','--watch=false']);run('server-tests',['run','test:server']);
 run('production-build',['run','build']);
 console.log('PR9_ALL_REQUIRED_AUTOMATED_CHECKS_PASSED');
 console.log('QA_ONLY_STOP: intentional exit to prevent serving the QA deployment');process.exit(42);
}else throw new Error('Invalid QA phase');
