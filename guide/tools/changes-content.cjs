// SPDX-License-Identifier: AGPL-3.0-or-later
// A Recent changes guide from current-changes.json, newest day first.
const {revision}=require('./handler-content.cjs');
const ID='reference-recent-changes';
const day=date=>new Date(date+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
const facts=list=>list.map(c=>({label:c.kind,value:c.author?`${c.text} (${c.author})`:c.text}));

function apply(data,changes){
  data.topics=data.topics.filter(t=>t.id!==ID);
  const sections=[];
  if(changes.pending.length)sections.push({title:'Merged, not yet in a dated log',collapsed:true,facts:facts(changes.pending)});
  for(const d of changes.days)sections.push({title:day(d.date),collapsed:true,facts:facts(d.changes)});
  // the newest dated log, for the front page
  const latest=changes.days[0],merged=changes.pending.filter(c=>c.kind==='Merged');
  // the game's changelog bot can lag days behind: merged pull requests after it are the newest news
  if(latest&&merged.length)data.latestChanges={date:latest.date,label:`Merged since ${day(latest.date)}`,changes:merged.map(c=>({kind:c.kind,text:c.text}))};
  else if(latest)data.latestChanges={date:latest.date,label:day(latest.date),changes:latest.changes.map(c=>({kind:c.kind,text:c.text}))};
  data.topics.push({id:ID,title:'Recent changes',section:'reference',kind:'guide',category:'Game updates',publicContent:true,status:'source',sourceRevision:revision,
    summary:'What changed in the game over the last few months, from the game’s own changelog. This guide follows the same source version, so a change listed here is already reflected in its entries.',
    aliases:['changelog','patch notes','updates','what changed','news'],requirements:[],steps:[],facts:[],related:[],
    gaps:['Code, admin and server changes are left out, and so are adult changes.'],
    sources:[{title:'Ratwood 2.0 changelog',url:`https://github.com/Rotwood-Vale/Ratwood-2.0/tree/${revision}/html/changelogs`}],sections});
  return data;
}
module.exports={apply,ID};
