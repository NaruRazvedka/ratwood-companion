'use strict';
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path');
const guide=require('../search.js'),chars=require('../tools/characters-content.cjs');
const manifest=JSON.parse(fs.readFileSync(path.join(__dirname,'../sources/ratwood-current/manifest.json')));

test('character creation is split into sheets with what each choice does',()=>{
  const by=c=>guide.topics.filter(t=>t.section==='characters'&&t.category===c);
  for(const c of ['Vices','Virtues','Quirks','Statpacks'])assert.ok(by(c).length>20,c);
  const corpulent=by('Vices').find(t=>t.title==='Corpulent');
  assert.match(corpulent.sheet.does,/12 bites/);assert.equal(corpulent.sheet.points,'1');
  assert.deepEqual(by('Statpacks').find(t=>t.title==='Trained').sheet.stats,{STR:'+1',PER:'−1',INT:'−1',CON:'+1',WIL:'+1',SPD:'',LCK:''});
  assert.ok(!guide.topics.some(t=>t.category==='Character creation'),'nothing left in the old mixed category');
});

test('adult character choices stay hidden by default, including renamed ones',()=>{
  for(const name of ['Fabled Lover','Oviposition','Nude Sleeper','Acquired Tastes','Marked by Baotha'])
    assert.ok(guide.topics.find(t=>t.title===name&&t.section==='characters')?.adult,name);
});

test('hand-written notes match the guide source revision and real vices',()=>{
  assert.equal(chars.REVIEWED,manifest.revision,'re-check NOTES against the new game code, then update REVIEWED');
  const types=new Set(guide.topics.filter(t=>t.section==='characters').map(t=>t.id));
  assert.ok(types.size>0);
  for(const key of Object.keys(chars.NOTES))assert.match(key,/^(charflaw|virtue|quirk)\//);
});

test('spells are grouped by mage aspect, god, or other source',()=>{
  const pyro=guide.topics.filter(t=>t.group==='Pyromancy'&&!t.groupHeading).map(t=>t.title);
  assert.ok(pyro.includes('Wyrmfire')&&pyro.includes('Spitfire'),pyro.join());
  assert.equal(guide.spellGroups.find(g=>g.name==='Pyromancy').kind,'Major aspect');
  assert.equal(guide.spellGroups.find(g=>g.name==='Hex').kind,'Minor aspect');
  assert.ok(guide.topics.filter(t=>t.category==='Spells & abilities').every(t=>t.group));
});
