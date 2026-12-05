/* SPDX-License-Identifier: AGPL-3.0-or-later */
const test=require('node:test'),assert=require('node:assert/strict');
const {apply,RANDOM}=require('../tools/traits-content.cjs');
test('traits merge into one grouped list with role-group granters, and skills get a sheet',()=>{
  const data={categories:['Role traits','Traits','Skills'],roleGroups:[{name:'Garrison',roles:[{id:'g',title:'Guard',specialties:[{id:'s',title:'Archer'}]}]}],topics:[
    {id:'a',section:'characters',category:'Role traits',title:'Plate Training (role trait)',sourceType:'TRAIT_HEAVYARMOR',traitClasses:['Role granted'],summary:'Wear plate.',facts:[{label:'Granted by',value:'Archer (specialty)'},{label:'Granted by',value:'Wanderer (role)'},{label:'Availability',value:'Granted by a role, trait or effect.'}]},
    {id:'b',section:'characters',category:'Traits',title:'Lucky',sourceType:'/datum/special_trait/lucky',facts:[{label:'In-game notice',value:'You feel lucky.'}]},
    {id:'s',kind:'role',title:'Archer (specialty)',facts:[{label:'Bows',value:'Master'}]},{id:'w',kind:'role',title:'Wanderer (role)'},
    {id:'k',section:'characters',category:'Skills',title:'Bows',sourceType:'/datum/skill/combat/bows',summary:'Shoot better. More.',facts:[{label:'Ordinary training limit',value:'Expert'}]}]};
  apply(data);
  const [a,b,,,k]=data.topics;
  assert.deepEqual(data.categories,['Traits','Skills']);
  assert.equal(a.category,'Traits');assert.equal(a.title,'Plate Training');assert.ok(a.aliases.includes('Plate Training (role trait)'));
  assert.equal(a.group,'Combat & armour');assert.deepEqual(a.traitFrom,['Role']);assert.deepEqual(a.facts,[]);
  assert.deepEqual(a.sections[0].groups,[{name:'Garrison',links:['Archer (specialty)']},{name:'Event and other-map roles',links:['Wanderer (role)']}]);
  assert.equal(b.group,RANDOM);assert.equal(b.summary,'You feel lucky.');
  assert.deepEqual(k.sheet,{group:'Combat',does:'Shoot better.',limit:'Expert',best:'Master: Archer'});
});
