// SPDX-License-Identifier: AGPL-3.0-or-later
const test=require('node:test'),assert=require('node:assert/strict');
const {apply,NOTES}=require('../tools/special-items-content.cjs');
const loot=require('../tools/loot-content.cjs');
test('special items get an In play note and keep one row per source',()=>{
  const eel='/obj/item/reagent_containers/food/snacks/fish/creepy_eel',axe='/obj/item/rogueweapon/greataxe/dreamscape';
  const data={topics:[{section:'items',sourceObjectType:eel,sections:[{title:'In play',text:'old'}]},{section:'items',sourceObjectType:axe}]};
  loot.apply(data,{items:{[axe]:['s']},spawners:{s:{source:'code/game/objects/effects/gods/unassuming_fluff.dm#L117'}}});
  apply(data);apply(data);
  assert.equal(data.topics[0].sections.length,1);
  assert.match(data.topics[0].sections[0].text,/dream realm/);
  assert.equal(data.topics[1].acquisition.filter(a=>a.title==="Abyssor's dream realm").length,1);
  assert.ok(Object.keys(NOTES).every(type=>type.startsWith('/obj/item/')));
});
