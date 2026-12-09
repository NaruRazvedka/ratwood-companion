// SPDX-License-Identifier: AGPL-3.0-or-later
const test=require('node:test'),assert=require('node:assert');
const {apply}=require('../tools/changes-content.cjs');
const days=[{date:'2026-12-02',changes:[{kind:'Fixed',text:'Old fix'}]}];
test('front page shows merged pull requests when the dated log lags behind',()=>{
  const data={topics:[]};apply(data,{pending:[{kind:'Merged',text:'New thing',author:'dev'}],days});
  assert.deepEqual(data.latestChanges,{date:'2026-12-02',label:'Merged since 2 December 2026',changes:[{kind:'Merged',text:'New thing'}]});
  const plain={topics:[]};apply(plain,{pending:[],days});
  assert.equal(plain.latestChanges.label,'2 December 2026');
});
