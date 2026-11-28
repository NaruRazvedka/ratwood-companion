const test=require('node:test'),assert=require('node:assert');
const {apply}=require('../tools/readability.cjs');
const data=require('../data.js');

test('cleanup drops filler, rewrites code wording, tidies names and hides empty rows',()=>{
  const t={id:'x',section:'items',category:'Dishes',title:'lemon-stuffed butterdough(BookBread)',aliases:[],
    sources:[{url:'u',note:'Pinned source recipe; source presence does not establish live deployment.'},{url:'u'}],
    steps:['Gather the listed materials and keep the listed tools within reach.','Obtain a \\improper chicken carcass.','This assembly produces apple cake.'],
    itemProperties:{useCases:[{facts:[{label:'Base melee force',property:'force',value:'25'},{label:'Base armor penetration',property:'armor_penetration',value:'0'},{label:'Can parry',property:'can_parry',value:'No'},{label:'Declared recycle count (unused by normal furnace)',property:'smelt_bar_num',value:'2'}]}]},
    relationships:{usedIn:['item-ash','item-bread']}};
  const f={id:'y',section:'items',category:'Construction',title:'floor (rogue / darkpath)',sourceObjectType:'/obj/floor',aliases:[],sources:[]};
  const stub={id:'s',section:'items',category:'Construction',title:'Floor (darkpath)',aliases:[],sources:[{url:'sheet'}]};
  const out={topics:[t,f,stub],redirects:{}};apply(out);
  assert.equal(out.redirects.s,'y');assert.ok(!out.topics.includes(stub));assert.deepEqual(f.sources.map(s=>s.url),['sheet']);
  assert.equal(t.title,'Lemon Bookbread');
  assert.ok(t.aliases.includes('lemon-stuffed butterdough(BookBread)'),'old name stays searchable');
  assert.equal(f.title,'Floor (Darkpath)');
  assert.deepEqual(t.steps,['Obtain a chicken carcass.']);
  assert.equal(t.sources.length,1);assert.equal(t.sources[0].note,undefined);
  assert.deepEqual(t.itemProperties.useCases[0].facts.map(x=>x.label),['Damage','Can parry']);
  assert.deepEqual(t.relationships.usedIn,['item-bread']);
});

test('published guide has no code macros, duplicate names in a category or maintainer notes',()=>{
  const text=JSON.stringify(data.topics.map(t=>[t.title,t.steps,t.requirements,t.gaps,t.facts]));
  assert.doesNotMatch(text,/\\\\improper|smelt_bar_num|deployment (is unverified|has not been checked)/);
  const seen=new Set();
  for(const t of data.topics.filter(t=>t.section==='items')){const k=t.category+'|'+t.title.toLowerCase();assert.ok(!seen.has(k),'duplicate name: '+t.title);seen.add(k);}
});
