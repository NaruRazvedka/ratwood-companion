// SPDX-License-Identifier: AGPL-3.0-or-later
const test=require('node:test'),assert=require('node:assert');
const {apply}=require('../tools/review-flags.cjs');
const url=f=>`https://github.com/Rotwood-Vale/Ratwood-2.0/blob/${'a'.repeat(40)}/${f}#L1`;
test('only pages written from a changed file are flagged',()=>{
  const topics=[
    {id:'h1',sources:[{title:'Ratwood 2.0 handler',url:url('code/modules/farming/chaff.dm')}]},
    {id:'h2',sources:[{title:'Ratwood 2.0 handler',url:url('code/modules/farming/other.dm')}]},
    {id:'gen',sources:[{title:'Ratwood 2.0 source',url:url('code/modules/farming/chaff.dm')}]}, // generated: always current
    {id:'v',section:'characters',reviewedNote:{},sourceType:'/datum/virtue/utility/amphibian'},
    {id:'pie',preparationRoutes:[{recheck:'code/pies.dm'}]},{id:'bun',preparationRoutes:[{}]},
    {id:'q',section:'characters',reviewedNote:{},sourceType:'/datum/quirk/resident'}];
  const n=apply({topics},{modules:{'guide/tools/handler-content.cjs':{reviewedAt:'b'.repeat(40),files:['code/modules/farming/chaff.dm']},
    'guide/tools/characters-content.cjs':{reviewedAt:'c'.repeat(40),files:['modular_azurepeak/virtues/utility.dm']}}});
  assert.deepEqual(topics.filter(t=>t.reviewFlag).map(t=>t.id),['h1','v','pie']);
  assert.equal(n,3);
});
