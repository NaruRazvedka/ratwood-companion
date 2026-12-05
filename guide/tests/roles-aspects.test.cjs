// SPDX-License-Identifier: AGPL-3.0-or-later
const test=require('node:test'),assert=require('node:assert/strict');
const {roleGroups}=require('../tools/characters-content.cjs');
const {tidyAspect}=require('../tools/spell-schools.cjs');
test('roles follow the class screen: display order, splits, specialties, maps',()=>{
  const job=(id,name,order,extra={})=>({id,title:name+' (role)',aliases:[name],roleOrder:order,roleSlots:1,related:[],...extra});
  const groups=roleGroups([job('d','Grand Duke',1,{roleTitle:'Duke',related:['s']}),job('m','Court Magician',5),job('w','Wretch',30.4),job('t','Towner',30),
    job('x','Azeb',8.7,{roleOffMaps:['A','B']}),job('g','City Guard',8.7,{roleOffMaps:['A']}),job('z','Ghost',2,{roleSlots:0}),
    {id:'s',title:'Inbred Lord (specialty)',sourceType:'/datum/advclass/inbred'}]);
  assert.deepEqual(groups.map(g=>[g.name,g.roles.map(r=>r.title)]),[['Royalty',['Duke']],['Manor workers',['Court Magician','City Guard']],['Foreigners',['Towner']],['Antagonists',['Wretch']]]);
  assert.deepEqual(groups[0].roles[0].specialties,[{id:'s',title:'Inbred Lord'}]);
  assert.deepEqual(groups[1].roles[1].notOn,['A']);
});
test('aspect pages list spells and roles as sections instead of fact rows',()=>{
  const t={summary:'An aspect with the following source-defined spell selections.',facts:[{label:'Granted while bound',value:'Fire Curtain'},{label:'Choice spell',value:'Spitfire'},{label:'Selection',value:'…'},
    {label:'Role configuration permits',value:'Sorcerer (specialty) (selection subject to slots and class restrictions)'},{label:'Role configuration permits',value:'Pyre Mage (specialty) (locked aspect)'},{label:'Point-buy budget',value:'4'}]};
  tidyAspect(t);
  assert.deepEqual(t.sections.map(s=>[s.title,s.links]),[['Always known',['Fire Curtain']],['Pick one of',['Spitfire']],['Who can learn it',['Sorcerer (specialty)','Pyre Mage (specialty)']]]);
  assert.match(t.sections[2].text,/Pyre Mage always has it/);
  assert.deepEqual(t.facts.map(f=>f.label),['Point-buy budget']);
});
