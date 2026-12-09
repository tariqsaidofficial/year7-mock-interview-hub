// QA-only runner. Does not access school or provider credentials; never deploys the QA candidate.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
const expected = { 'cross-spawn': '7.1.2', 'websocket-driver': '0.8.3', 'fast-xml-parser': '5.12.1' };
const permitted = new Set([...Object.keys(expected), 'websocket-extensions', 'fast-xml-builder', 'xml-naming']);
const env = { PATH: process.env.PATH, HOME: process.env.HOME || '/tmp', CI: 'true', LANG: 'C.UTF-8', NO_COLOR: '1', npm_config_registry: 'https://registry.npmjs.org/' };
if (process.env.TMPDIR) env.TMPDIR = process.env.TMPDIR;
function run(label, command, args, capture = false) {
  console.log('QA_START '+label);
  const r=spawnSync(command,args,{env,encoding:'utf8',stdio:capture?['ignore','pipe','pipe']:'inherit',timeout:240000,maxBuffer:16*1024*1024});
  console.log('QA_EXIT '+label+' '+String(r.status));
  if(r.error) throw r.error;
  return r;
}
function must(label,command,args) { const r=run(label,command,args); assert.equal(r.status,0,label); }
function npm(label,args){must(label,'npm',args)}
const blob = content => createHash('sha1').update('blob '+Buffer.byteLength(content)+String.fromCharCode(0)).update(content).digest('hex');
function audit(label, args) {
  const r=run(label,'npm',['audit',...args,'--json'],true);
  let a; try { a=JSON.parse(r.stdout); } catch { throw new Error(label+' did not return JSON'); }
  assert.ok(a.metadata?.vulnerabilities && !a.error,label+' unavailable');
  console.log('QA_AUDIT '+JSON.stringify({label,exit:r.status,counts:a.metadata.vulnerabilities,findings:Object.entries(a.vulnerabilities||{}).map(([name,v])=>({name,severity:v.severity,range:v.range,nodes:v.nodes,fixAvailable:v.fixAvailable,advisories:v.via.filter(x=>typeof x==='object').map(x=>({source:x.source,url:x.url,severity:x.severity,range:x.range}))}))}));
  return r.status;
}
if(process.argv[2]==='install'){
  assert.equal(process.versions.node.split('.')[0],'24','Node 24 required');
  const nv=run('npm-version','npm',['--version'],true);
  assert.equal(nv.status,0);
  console.log('QA_RUNTIME '+process.version+' npm '+nv.stdout.trim());
  const [major,minor,patch] = nv.stdout.trim().split('.').map(Number);
  assert.ok((major===11 && (minor>19 || minor===19 && patch>=1)) || (major===12 && (minor>2 || minor===2 && patch>=3)), 'npm engine requirement');
  const oldP=fs.readFileSync('package.json','utf8'),oldL=fs.readFileSync('package-lock.json','utf8');
  audit('baseline-production',['--omit=dev']);
  console.log('QA_BASELINE_READY');
  const p=JSON.parse(oldP);
  Object.assign(p.overrides,expected);
  fs.writeFileSync('package.json',JSON.stringify(p,null,2)+'\n');
  npm('resolve-lock',['install','--package-lock-only','--ignore-scripts','--no-audit','--no-fund']);
  const before=JSON.parse(oldL),after=JSON.parse(fs.readFileSync('package-lock.json','utf8'));
  assert.deepEqual({...before,packages:{}},{...after,packages:{}},'Lockfile top-level metadata changed');
  for(const key of new Set([...Object.keys(before.packages),...Object.keys(after.packages)])){
    if(JSON.stringify(before.packages[key])===JSON.stringify(after.packages[key]))continue;
    console.log('QA_LOCK_ENTRY '+JSON.stringify({key,entry:after.packages[key]??null}));
    assert.ok(key===''||permitted.has(key.split('node_modules/').pop()),'Unexpected lock delta '+key);
  }
  for(const [name,version] of Object.entries(expected)){
    const e=Object.entries(after.packages).filter(([k])=>k==='node_modules/'+name||k.endsWith('/node_modules/'+name));
    assert.ok(e.length,name);for(const [k,v] of e)assert.equal(v.version,version,k);
  }
  for(const f of ['package.json','package-lock.json']){
    const content=fs.readFileSync(f);console.log('QA_BLOB '+f+' '+blob(content)+' SHA256 '+createHash('sha256').update(content).digest('hex'));
  }
  npm('clean-install',['ci','--no-audit','--no-fund']);
  npm('installed-dependency-tree',['ls','cross-spawn','websocket-driver','fast-xml-parser','--all']);
  const prod=audit('candidate-production',['--omit=dev']);
  const full=audit('candidate-full',[]);
  fs.writeFileSync('/tmp/year7-dependency-qa-status.json',JSON.stringify({prod,full,lock:blob(fs.readFileSync('package-lock.json')),pkg:blob(fs.readFileSync('package.json'))}));
}else if(process.argv[2]==='verify'){
  const status=JSON.parse(fs.readFileSync('/tmp/year7-dependency-qa-status.json','utf8'));
  npm('lint',['run','lint']);
  npm('client-typecheck',['run','typecheck']);
  npm('server-typecheck',['run','typecheck:server']);
  npm('client-tests',['test','--','--watch=false']);
  npm('server-tests',['run','test:server']);
  npm('production-build',['run','build']);
  assert.equal(blob(fs.readFileSync('package-lock.json')),status.lock);
  assert.equal(blob(fs.readFileSync('package.json')),status.pkg);
  assert.equal(status.prod,0,'Production audit remains nonzero');
  console.log('QA_ALL_REQUIRED_CHECKS_PASSED');
  console.log('QA_ONLY_STOP: intentional exit prevents serving a QA deployment; source patch must be committed and independently checked separately.');
  process.exit(42);
}else throw new Error('Expected install or verify');
