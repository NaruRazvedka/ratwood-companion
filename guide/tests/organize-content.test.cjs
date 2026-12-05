/* SPDX-License-Identifier: AGPL-3.0-or-later */
const test=require('node:test'),assert=require('node:assert/strict');
const {apply}=require('../tools/organize-content.cjs');
const core=require('../core.js');
test('reference lists get groups; orcs lose art; heartbeast names drop their kind; base names join their family',()=>{
  const data={topics:[
    {id:'k',category:'Status effects',title:'Knocked Down',sourceType:'/datum/status_effect/incapacitating/knockdown'},
    {id:'n',category:'Status effects',title:'Noc-Shine',sourceType:'/datum/status_effect/buff/nocshine'},
    {id:'x',category:'Status effects',title:'Lost Mask',sourceType:'/datum/status_effect/debuff/lost_naledi_mask'},
    {id:'o',category:'Creatures',kind:'creature',title:'Savage Orc',sourceObjectType:'/mob/living/simple_animal/hostile/retaliate/rogue/orc',sprite:'assets/a.png'},
    {id:'h',category:'Creatures',kind:'creature',title:'Horse (white)',sourceObjectType:'/mob/living/simple_animal/hostile/retaliate/rogue/horse',sprite:'assets/b.png'},
    {id:'p',category:'Heartbeasts',title:'Pain (heartbeast concept)'},{id:'c1',category:'Heartbeasts',title:'Curious (heartbeast trait)'},{id:'c2',category:'Heartbeasts',title:'Curious (heartbeast quirk)'}]};
  apply(data);
  const by=Object.fromEntries(data.topics.map(t=>[t.id,t]));
  assert.equal(by.k.group,'Combat & stuns');assert.equal(by.n.group,'Divine favour & miracles');assert.equal(by.x.group,'Other afflictions');
  assert.equal(by.o.group,'Orcs');assert.equal(by.o.sprite,undefined);assert.equal(by.h.group,'Farm animals & mounts');assert.ok(by.h.sprite);
  assert.equal(by.p.title,'Pain');assert.equal(by.p.group,'Concepts');assert.equal(by.c1.title,'Curious (heartbeast trait)');
  const rows=core.groupVariants([{title:'Horse'},{title:'Horse (white)'},{title:'Horse (black)'}]);
  assert.equal(rows.length,1);assert.equal(rows[0].members.length,3);
});
