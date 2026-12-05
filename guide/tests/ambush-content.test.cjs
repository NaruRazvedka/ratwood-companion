/* SPDX-License-Identifier: AGPL-3.0-or-later */
const test=require('node:test'),assert=require('node:assert/strict');
const {apply,ambushLists}=require('../tools/ambush-content.cjs');
test('ambush lists are read, inherited by sub-areas, and become places on the creature page',()=>{
  const file=`/area/rogue/outdoors/woods
\tname = "woods"
\tambush_mobs = list(
\t\t/mob/living/simple_animal/hostile/retaliate/rogue/wolf = 30, // volves
\t\tnew /datum/ambush_config/bandits = 10,
\t\t/mob/living/carbon/human/species/goblin/npc/ambush = 60
\t)
/area/rogue/outdoors/woods/safe
\tambush_mobs = null
/area/rogue/outdoors/bog
\tambush_mobs = list(/mob/living/simple_animal/hostile/retaliate/rogue/wolf = 10, /mob/living/simple_animal/hostile/retaliate/rogue/spider = 10)
`;
  const lists=ambushLists([file]);
  assert.deepEqual(lists.get('/area/rogue/outdoors/woods').map(x=>x[1]),[30,60]);
  assert.deepEqual(lists.get('/area/rogue/outdoors/woods/safe'),[]);
  const volf={id:'v',kind:'creature',title:'Volf',sourceObjectType:'/mob/living/simple_animal/hostile/retaliate/rogue/wolf'};
  const data={topics:[volf,{id:'a',kind:'creature',title:'Volf (angry)',sourceObjectType:'/mob/living/simple_animal/hostile/retaliate/rogue/wolf/angry'}]};
  const index={maps:{dun_world:{areas:[{type:'/area/rogue/outdoors/woods/north',name:'Northern Woods'},{type:'/area/rogue/outdoors/woods/safe',name:'Safe Woods'},{type:'/area/rogue/outdoors/bog',name:'bog'}]}}};
  assert.equal(apply(data,[file],index),1);
  const s=volf.sections.find(x=>x.title==='Where it can ambush you');
  assert.deepEqual(s.places.map(p=>[p.name,p.tags[0],p.maps[0]]),[['Bog','50% of ambushes','dun_world'],['Northern Woods','33% of ambushes','dun_world']]);
});
