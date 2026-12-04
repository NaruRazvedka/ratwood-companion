// SPDX-License-Identifier: AGPL-3.0-or-later
const test=require('node:test'),assert=require('node:assert');
const {apply}=require('../tools/creature-content.cjs');
const rows=require('../sources/current-creatures.json');

test('creature rows inherit parent stats and resolve named defines',()=>{
  const wolf=rows.find(r=>r.type==='/mob/living/simple_animal/hostile/retaliate/rogue/wolf');
  assert.strictEqual(wolf.maxHealth,120); // WOLF_HEALTH
  const undead=rows.find(r=>r.type.endsWith('/wolf_undead'));
  assert.strictEqual(undead.maxHealth,300); // WOLF_HEALTH_UNDEAD, set after a comment line
  assert.deepStrictEqual(undead.faction,['zombie']);
});

test('creature stats reach the topic and drops add one entry per creature family',()=>{
  const data={topics:[
    {id:'c1',title:'horse',kind:'creature',related:[],sourceObjectType:'/a/horse'},
    {id:'c2',title:'horse (male / black)',kind:'creature',related:[],sourceObjectType:'/a/horse/black'},
    {id:'i1',title:'Hide',section:'items',sourceObjectType:'/obj/item/natural/hide'}]};
  apply(data,[{type:'/a/horse',maxHealth:50,melee_damage_lower:2,melee_damage_upper:4,drops:{'/obj/item/natural/hide':2},source:'x.dm#L1'},
    {type:'/a/horse/black',maxHealth:50,drops:{'/obj/item/natural/hide':2},source:'x.dm#L9'}]);
  assert.deepStrictEqual(data.topics[0].facts.slice(0,2),[{label:'Health',value:'50'},{label:'Damage per hit',value:'2–4'}]);
  assert.deepStrictEqual(data.topics[0].sections.find(s=>s.title==='Butchering').yields,{columns:['Usually'],parts:[{name:'Hide',counts:[{n:'2'}]}]});
  assert.deepStrictEqual(data.topics[2].acquisition,[{how:'Butchered from',title:'Horse',topicId:'c1'}]);
});

test('merchant packs add a sold-by note and a price list section; hidden packs stay out',()=>{
  const trade=require('../tools/trade-content.cjs');
  const data={topics:[{id:'i1',title:'Egg',section:'items',sourceObjectType:'/obj/egg'}]};
  trade.apply(data,{packs:[{name:'Egg',seller:'Merchant',group:'Food',cost:20,contains:{'/obj/egg':4},hidden:false,source:'a.dm#L1'},
    {name:'Secret',seller:'Merchant',group:'Food',cost:5,contains:{'/obj/egg':1},hidden:true,source:'a.dm#L9'}],stockpile:[]});
  assert.deepStrictEqual(data.topics[0].acquisition,[{how:'Sold by',title:'The merchant',topicId:trade.PRICES,note:'4 for about 20 mammons'}]);
  const list=data.topics.find(t=>t.id===trade.PRICES);
  assert.deepStrictEqual(list.sections[1].facts,[{label:'Egg',value:'20 mammons · Egg ×4'}]);
});

test('adult packs leave the main price list and do not tag ordinary items',()=>{
  const trade=require('../tools/trade-content.cjs');
  const data={topics:[{id:'b',title:'Butter',section:'items',sourceObjectType:'/obj/butter'}]};
  trade.apply(data,{packs:[{name:'Lubricant (Natural)',seller:'Bathhouse',group:'',cost:5,contains:{'/obj/butter':1},hidden:false,source:'a.dm#L1'}],stockpile:[]});
  assert.strictEqual(data.topics[0].acquisition,undefined);
  assert.ok(!JSON.stringify(data.topics.find(t=>t.id===trade.PRICES)).includes('Lubricant'));
  assert.ok(data.topics.some(t=>t.id===trade.ADULT_PRICES));
});

test('role gear lists fixed gear and names slots that depend on choices',()=>{
  const {apply}=require('../tools/role-gear-content.cjs');
  const data={topics:[{id:'r',kind:'role',sourceType:'/datum/advclass/x',related:[],sources:[]},{id:'w',title:'Bronze whip',section:'items',sourceObjectType:'/obj/whip'}]};
  apply(data,{'/datum/advclass/x':{gear:{beltl:'/obj/whip'},pack:{'/obj/item/storage/belt/rogue/pouch/coins/rich':1},varies:['armor'],source:'a.dm#L1'}},[]);
  assert.deepStrictEqual(data.topics[0].sections[0].facts,[{label:'Wears and carries',value:'Bronze whip'},{label:'In the bag',value:'Coin pouch (rich)'},{label:'Depends on your choices',value:'armor'}]);
  assert.ok(data.topics[0].related.includes('w'));
});

test('recipe text lists needs, tools and numbered steps',()=>{
  const core=require('../core.js');
  const topic={title:'Bread',recipeRoutes:[{id:'r',name:'Bread',ingredients:[{name:'Dough',amount:1}],steps:['Bake the dough.'],requirements:['Oven']}]};
  const text=core.recipeText(topic);
  assert.match(text,/^Bread\n/);assert.match(text,/1\. Bake the dough\./);
});

test('places group areas by region and name outdoor warden areas once',()=>{
  const {apply,ID}=require('../tools/areas-content.cjs');
  const data={topics:[]};
  apply(data,[{name:'tavern',file:'town/town.dm',effects:['town_area','tavern_area'],outdoors:false},{name:'The Vale',file:'woods.dm',effects:['warden_area'],outdoors:true}]);
  const page=data.topics.find(t=>t.id===ID);
  assert.deepStrictEqual(page.sections.map(s=>s.title),['Town','The Vale woods']);
  assert.deepStrictEqual(page.sections[1].places,[{name:'The Vale',area:'The Vale',tags:[]}]);  // outdoors: the warden buff is in the legend, not tagged
  assert.deepStrictEqual(page.sections[0].places,[{name:'Tavern',area:'tavern',tags:['Town buff','Tavern buff']}]);
});

test('seeds add a grown-from note with the harvest range to their produce',()=>{
  const nav=require('../tools/navigation-content.cjs');
  const plant={id:'plant',facts:[{property:'produce_type',type:'/obj/cabbage'},{property:'produce_amount_min',value:'3'},{property:'produce_amount_max',value:'4'}]};
  const data={topics:[{id:'s',title:'cabbage seeds',section:'items',sourceObjectType:'/obj/seeds/cabbage',itemProperties:{useCases:[plant]}},{id:'c',title:'Cabbage',section:'items',sourceObjectType:'/obj/cabbage'}]};
  nav.apply(data);
  assert.deepStrictEqual(data.topics[1].acquisition,[{how:'Grown from',title:'cabbage seeds',topicId:'s',note:'3–4 per harvest'}]);
});

test('surgeries list each step with its tools, skill and time, and replace the old workbook pages',()=>{
  const {apply}=require('../tools/surgery-content.cjs');
  const data={topics:[{id:'old',title:'Rib fracture repair',category:'Surgery',status:'community',section:'reference'}]};
  apply(data,{surgeries:[{type:'/datum/surgery/fix_bone',name:'Bone fixing',desc:'',steps:['/datum/surgery_step/set_bone'],locations:['r arm'],source:'a.dm#L1'}],
    steps:{'/datum/surgery_step/set_bone':{name:'Set bones',time:64,implements:{TOOL_BONESETTER:80,TOOL_HAND:40,TOOL_WIRECUTTER:60},acceptHand:true,skillMin:'Journeyman',skillMedian:'Expert',source:'a.dm#L9'}},
    tools:{TOOL_BONESETTER:['/obj/item/rogueweapon/surgery/bonesetter']}});
  const page=data.topics.find(t=>t.id==='surgery-fix-bone');
  assert.deepStrictEqual(page.sections[0].facts,[{label:'Tools (base success chance)',value:'Bone Forceps 80% · Bare hand 40%'},{label:'Time',value:'6.4 seconds'},{label:'Medicine needed',value:'Journeyman to try; the chances above assume Expert'}]);
  assert.deepStrictEqual(page.sections[0].links,['Bone Forceps']);
  assert.ok(page.facts.some(f=>f.value==='right arm'));
  assert.ok(!data.topics.some(t=>t.id==='old'));assert.strictEqual(data.redirects.old,'surgery-fix-bone');
});

test('loot spawners add one "Random loot" note per kind of place',()=>{
  const {apply}=require('../tools/loot-content.cjs');
  const data={topics:[{id:'i',title:'Bomb',section:'items',sourceObjectType:'/obj/item/bomb'}]};
  apply(data,{spawners:{'/obj/effect/spawner/lootdrop/a':{source:'x/dungeon_chest.dm#L1'},'/obj/effect/spawner/lootdrop/b':{source:'x/dungeon_chest.dm#L9'}},items:{'/obj/item/bomb':['/obj/effect/spawner/lootdrop/a','/obj/effect/spawner/lootdrop/b']}});
  assert.deepStrictEqual(data.topics[0].acquisition,[{how:'Random loot',title:'Dungeon chests'}]);
});

test('worn effects list stats and link the traits an item gives',()=>{
  const {apply}=require('../tools/worn-content.cjs');
  const data={topics:[{id:'t',title:'Strength Unbound',sourceType:'TRAIT_STRENGTH_UNCAPPED'},{id:'r',title:'Ring of Courage',section:'items',sourceObjectType:'/obj/item/clothing/ring/statrontz',related:[],sources:[]}]};
  apply(data,{'/obj/item/clothing/ring/statrontz':{stats:{Strength:1},traits:['TRAIT_STRENGTH_UNCAPPED','TRAIT_UNKNOWN'],source:'a.dm#L1'}});
  const s=data.topics[1].sections[0];
  assert.deepStrictEqual(s.facts,[{label:'Stats',value:'Strength +1'}]);assert.deepStrictEqual(s.links,['Strength Unbound']);
  assert.ok(data.topics[1].related.includes('t'));
});

test('natural sources come first in Where to get it',()=>{
  const {apply}=require('../tools/natural-content.cjs');
  const data={topics:[{id:'l',title:'Log',section:'items',sourceObjectType:'/obj/item/grown/log/tree',acquisition:[{how:'Sold by',title:'Bandit hideout'}]}]};
  apply(data,{'/obj/item/grown/log/tree':[{from:'pine tree',how:'Gathered from'}]});
  assert.deepStrictEqual(data.topics[0].acquisition[0],{how:'Gathered from',title:'Pine tree'});
});

test('effects and missing item pages come from the game source',()=>{
  const effects=require('../tools/effects-content.cjs'),missing=require('../tools/missing-items-content.cjs');
  const data={topics:[
    {id:'p',title:'Potion',section:'items',sourceObjectType:'/obj/item/bottle/str',sections:[],sources:[]},
    {id:'s',title:'Mighty',sourceType:'/datum/status_effect/buff/str'},
    {id:'tr',title:'Fireproof',sourceType:'TRAIT_NOFIRE'},
    {id:'sp',title:'Heal',sourceType:'/obj/effect/proc_holder/spell/heal',sources:[]},
    {id:'bolt',title:'Bolt',sourceType:'/datum/action/cooldown/spell/projectile/bolt',projectileType:'/obj/projectile/magic/bolt/big',sources:[]}]};
  const row=(o={})=>({status:[],traits:[],damage:[],energy:[],stamina:[],stats:[],source:'code/x.dm#L1',...o});
  effects.apply(data,{filled:{'/obj/item/bottle/str':'/datum/reagent/str'},statuses:{'/datum/status_effect/buff/str':{stats:{STR:3},duration:'3 SECONDS'}},effects:{
    '/datum/reagent/str':{on_mob_life:row({status:[{type:'/datum/status_effect/buff/str'}],damage:[{kind:'poison',amount:2,cond:true}]})},
    '/datum/status_effect/buff/str':{on_apply:row({traits:[{trait:'TRAIT_NOFIRE'}]})},
    '/obj/effect/proc_holder/spell/heal':{cast:row({damage:[{kind:'burns',amount:-10}]})},
    '/obj/projectile/magic/bolt':{on_hit:row({status:[{type:'/datum/status_effect/buff/str',duration:'(5 SECONDS)'},{type:'/datum/status_effect/buff/str',duration:'user',cond:true}]})}}});
  const facts=id=>data.topics.find(t=>t.id===id).sections.find(s=>s.title==='What it does').facts;
  assert.equal(facts('p')[0].value,'Mighty: Strength +3; gives Fireproof. Deals 2 poison each tick (sometimes).');
  assert.equal(facts('sp')[0].value,'Heals 10 burns.'); // a cast acts once, not per tick
  // the hit comes from the projectile's nearest parent with on_hit; a passed time beats the default, a passed source does not
  assert.deepEqual(facts('bolt'),[{label:'On hit',value:'Mighty: Strength +3; gives Fireproof for 5 seconds. Mighty: Strength +3; gives Fireproof for 3 seconds (sometimes).'}]);
  const cat={topics:[{id:'a',title:'Iron Ring',section:'items',sourceObjectType:'/obj/item/clothing/ring/iron'}]};
  missing.apply(cat,[
    {type:'/obj/item/clothing/ring',name:'ring',description:{source:'https://x'}},
    {type:'/obj/item/clothing/ring/iron',name:'iron ring',description:{source:'https://x'}},
    {type:'/obj/item/clothing/ring/rosa',name:'ring of the rose',description:{source:'https://x'}},
    {type:'/obj/item/clothing/ring/rosa/red',name:'ring of the rose',description:{source:'https://x'}},
    {type:'/obj/item/organ/heart',name:'heart',description:{source:'https://x'}},
    {type:'/obj/item/clothing/neck/cloak/cmo',name:"chief medical officer's cloak",description:{source:'https://x'}},
    {type:'/obj/item/shaft',name:'debug shaft',description:{source:'https://x'}}],{},['/obj/item/clothing/neck/cloak/cmo']);
  assert.deepEqual(cat.topics.slice(1).map(t=>[t.title,t.category]),[['Ring of the Rose','Clothing & armor']]); // base type, variant, organ, a leftover the game never creates and a code placeholder skipped
  cat.topics[0].related=[cat.topics[1].id];missing.adopt(cat,cat.topics[1],'handler-x');missing.finish(cat);
  assert.deepEqual([cat.topics[1].id,cat.topics[0].related],['handler-x',['handler-x']]); // links made before the adoption follow it
});
