import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const env = { PATH: process.env.PATH, HOME: process.env.HOME || '/tmp', CI: 'true', LANG:'C.UTF-8', NO_COLOR:'1', npm_config_registry: 'https://registry.npmjs.org/' };
if (process.env.TMPDIR) env.TMPDIR = process.env.TMPDIR;
function run(label, args) {
  console.log('COMBINED_START '+label);
  const r=spawnSync('npm', args, { env, stdio:'inherit', timeout: 240000 });
  console.log('COMBINED_EXIT '+label+' '+String(r.status));
  if(r.error) throw r.error;
  assert.equal(r.status,0,label);
}
assert.equal(process.versions.node.split('.')[0],'24');
const files=['package.json','package-lock.json','src/app/app.ts','src/app/app.spec.ts','src/app/app.html','src/app/survey/survey-draft.ts','src/app/survey/survey-draft.spec.ts','src/app/survey/survey-modal.component.html','src/app/survey/survey-modal.component.ts','src/app/survey/survey.contract.ts','server/survey-contract.ts','qa/survey-contract.test.ts'];
for(const name of files){const content=fs.readFileSync(name);const hash=createHash('sha1').update('blob '+content.length+String.fromCharCode(0)).update(content).digest('hex');console.log('COMBINED_BLOB '+name+' '+hash)}
assert.match(fs.readFileSync('src/app/survey/survey.contract.ts','utf8'),/SURVEY_ENABLED = false;/);
if(process.argv[2]==='install'){
 run('clean-install',['ci','--no-audit','--no-fund']);
 run('installed-dependency-tree',['ls','cross-spawn','websocket-driver','fast-xml-parser','--all']);
 const audit=spawnSync('npm',['audit','--omit=dev','--json'],{env,encoding:'utf8',timeout:240000,maxBuffer:16*1024*1024});
 if(audit.error)throw audit.error;
 const report=JSON.parse(audit.stdout);
 assert.ok(report.metadata?.vulnerabilities && !report.error);
 console.log('COMBINED_PRODUCTION_AUDIT '+JSON.stringify(report.metadata.vulnerabilities));
 console.log('COMBINED_EXIT production-audit '+audit.status);
 assert.equal(audit.status,0,'production-audit');
 assert.equal(report.metadata.vulnerabilities.total,0);

}else if(process.argv[2]==='verify'){
 run('lint',['run','lint']);run('client-typecheck',['run','typecheck']);run('server-typecheck',['run','typecheck:server']);
 run('client-tests',['test','--','--watch=false']);run('server-tests',['run','test:server']);
 run('production-build',['run','build']);
 const lock=JSON.parse(fs.readFileSync('package-lock.json','utf8'));
 const expected={'cross-spawn':'7.1.2','websocket-driver':'0.8.3','fast-xml-parser':'5.12.1'};
 for(const [name,version] of Object.entries(expected)){
   const entries=Object.entries(lock.packages).filter(([p])=>p==='node_modules/'+name||p.endsWith('/node_modules/'+name));
   assert.ok(entries.length>0,name);
   for(const [p,v] of entries)assert.equal(v.version,version,p);
 }
 assert.match(JSON.parse(fs.readFileSync('package.json','utf8')).scripts['test:server'],/qa\/survey-contract\.test\.ts/);
 console.log('COMBINED_ALL_REQUIRED_AUTOMATED_CHECKS_PASSED');
 console.log('QA_ONLY_STOP: intentional exit to prevent serving the QA deployment');process.exit(42);
}else throw new Error('Invalid QA phase');
