const test=require('node:test');const assert=require('node:assert/strict');const {report}=require('../tools/propose-update.cjs');
const {snapshot,compare}=require('../tools/content-diff.cjs');
const fs=require('node:fs'),vm=require('node:vm');
const {sameRevision,sourceChanges}=require('../tools/refresh-guide.cjs');
test('update report accounts for source changes without claiming live verification',()=>{
  const text=report({revision:'abc',changes:{added:['one.dm'],changed:['two.dm'],removed:['old.dm']}});
  for(const value of ['abc','Added source files: 1','Changed source files: 1','Removed source files: 1','old.dm','does not verify'])assert.ok(text.includes(value),value);
});
test('a partially refreshed source snapshot does not suppress a content rebuild',()=>{
  assert.equal(sameRevision({revision:'new'},{currentSource:{revision:'old'}},'new'),false);
  assert.equal(sameRevision({revision:'new'},{currentSource:{revision:'new'}},'new'),true);
  assert.deepEqual(sourceChanges('M\0recipe.dm\0A\0new-system.dm\0',new Set(['recipe.dm'])),[{state:'M',path:'recipe.dm',inSnapshot:true},{state:'A',path:'new-system.dm',inSnapshot:false}]);
});
test('restricted GitHub policy keeps the prepared branch and returns a manual review link',async()=>{
  const source=fs.readFileSync(require.resolve('../tools/propose-update.cjs'),'utf8'),messages=[],calls=[];
  const module={exports:{}};
  const fakeFS={readFileSync(){return JSON.stringify({revision:'a'.repeat(40),changes:{added:[],changed:['recipe.dm'],removed:[]}});},existsSync(){return false;},appendFileSync(_file,text){messages.push(text);}};
  const context={module,require:name=>name==='node:fs'?fakeFS:{execFileSync(_cmd,args){calls.push(args);return args[0]==='status'?' M guide/data.js':'';}},process:{env:{GITHUB_ACTIONS:'true',GITHUB_REPOSITORY:'Owner/guide',GH_TOKEN:'test-only',GITHUB_STEP_SUMMARY:'summary',CHECKS_FAILED:'true'}},console:{log:text=>messages.push(text)}};
  context.fetch=async(url,options)=>({ok:!url.endsWith('/pulls')||options.method!=='POST',status:403,json:async()=>url.includes('matching-refs')||url.includes('/pulls?')?[]:{message:'GitHub Actions is not permitted to create or approve pull requests.'}});
  vm.runInNewContext(source,context);await module.exports.propose();
  assert.ok(calls.some(args=>args[0]==='push'));
  assert.ok(messages.some(text=>text.includes('compare/main...codex/ratwood-source-update')));
  assert.ok(messages.some(text=>text.includes('permissions were not changed')));
});
test('topic diff detects recipe changes and ignores citation-only revision changes',()=>{
  const before=snapshot({topics:[{id:'a',title:'Wine',steps:['Brew'],sources:[{url:'old'}],sprite:'a.png'}]});
  const unchanged=snapshot({topics:[{id:'a',title:'Wine',steps:['Brew'],sources:[{url:'new'}],sprite:'a.png'}]});
  assert.equal(compare(before,unchanged).changed.length,0);
  const after=snapshot({topics:[{id:'a',title:'New wine',steps:['Distill'],sprite:'b.png'},{id:'b',title:'Potion'}]});
  const diff=compare(before,after);assert.equal(diff.changed.length,1);assert.equal(diff.renamed.length,1);assert.equal(diff.sprites.length,1);assert.equal(diff.added.length,1);
});
test('failed checks still open the update, titled and labelled for review, with the failing checks listed',async()=>{
  const source=fs.readFileSync(require.resolve('../tools/propose-update.cjs'),'utf8'),requests=[];
  const module={exports:{}};
  const fakeFS={readFileSync(file){return file==='failed-checks.txt'?'not ok 24 - wheat acquisition\nFAIL: test_native':JSON.stringify({revision:'b'.repeat(40),changes:{added:[],changed:['cauldron.dm'],removed:[]}});},existsSync:file=>file==='failed-checks.txt',appendFileSync(){}};
  const context={module,require:name=>name==='node:fs'?fakeFS:{execFileSync(_cmd,args){return args[0]==='status'?' M guide/sources/x.json':'';}},process:{env:{GITHUB_ACTIONS:'true',GITHUB_REPOSITORY:'Owner/guide',GH_TOKEN:'test-only',CHECKS_FAILED:'true'},exitCode:0},console:{log(){}}};
  context.fetch=async(url,options={})=>{requests.push({url,method:options.method||'GET',body:options.body&&JSON.parse(options.body)});return {ok:true,status:200,json:async()=>url.includes('matching-refs')||url.includes('/pulls?')?[]:{number:7,html_url:'https://example.invalid/pull/7'}};};
  vm.runInNewContext(source,context);await module.exports.propose();
  const created=requests.find(r=>r.method==='POST'&&r.url.endsWith('/pulls'));
  assert.match(created.body.title,/^Needs review: /);assert.match(created.body.body,/not ok 24 - wheat acquisition/);
  assert.deepEqual(requests.find(r=>r.url.endsWith('/issues/7/labels')).body,{labels:['needs-review']});
});
test('passing checks publish to main, start the deploy, close the old update and list notes to recheck',async()=>{
  const source=fs.readFileSync(require.resolve('../tools/propose-update.cjs'),'utf8'),requests=[],pushes=[];
  const module={exports:{}};
  const queue={modules:{'guide/tools/handler-content.cjs':{reviewedAt:'c'.repeat(40),files:['code/game/objects/items.dm']}}};
  const fakeFS={readFileSync(file){return JSON.stringify(file.endsWith('review-queue.json')?queue:{revision:'b'.repeat(40),changes:{}});},existsSync:file=>file.endsWith('review-queue.json'),appendFileSync(){}};
  const context={module,require:name=>name==='node:fs'?fakeFS:{execFileSync(_cmd,args){if(args[0]==='push')pushes.push(args);return args[0]==='status'?' M guide/sources/x.json':'';}},process:{env:{GITHUB_ACTIONS:'true',GITHUB_REPOSITORY:'Owner/guide',GH_TOKEN:'test-only'},exitCode:0},console:{log(){}}};
  context.fetch=async(url,options={})=>{requests.push({url,method:options.method||'GET',body:options.body&&JSON.parse(options.body)});const list=url.includes('/pulls?')?[{number:5}]:url.includes('/issues?')?[]:{};return {ok:true,status:url.includes('dispatches')?204:200,json:async()=>list};};
  vm.runInNewContext(source,context);await module.exports.propose();
  assert.equal(JSON.stringify(pushes),JSON.stringify([['push','origin','HEAD:refs/heads/main']]));
  assert.ok(requests.some(r=>r.url.endsWith('/actions/workflows/pages.yml/dispatches')&&r.body.ref==='main'));
  assert.deepEqual(requests.find(r=>r.url.endsWith('/pulls/5')).body,{state:'closed'});
  const issue=requests.find(r=>r.method==='POST'&&r.url.endsWith('/issues'));
  assert.match(issue.body.body,/handler-content\.cjs[\s\S]*code\/game\/objects\/items\.dm/);
  assert.ok(!requests.some(r=>r.method==='POST'&&r.url.endsWith('/pulls')));
});
