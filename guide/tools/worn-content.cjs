// SPDX-License-Identifier: AGPL-3.0-or-later
// "While worn" on items whose equipped() code changes stats or adds traits (current-worn-effects.json).
const {revision}=require('./handler-content.cjs');
const base=`https://github.com/Rotwood-Vale/Ratwood-2.0/blob/${revision}/`;
function apply(data,rows){
  const traits=new Map(data.topics.filter(t=>/^TRAIT_/.test(t.sourceType||'')).map(t=>[t.sourceType,t]));
  for(const t of data.topics){
    const row=t.section==='items'&&rows[t.sourceObjectType];
    if(!row)continue;
    const facts=[],named=row.traits.map(x=>traits.get(x)).filter(Boolean);
    const stats=Object.entries(row.stats).filter(([,n])=>n);
    if(stats.length)facts.push({label:'Stats',value:stats.map(([k,n])=>`${k} ${n>0?'+':''}${n}`).join(', ')});
    if(!facts.length&&!named.length)continue;
    t.sections=(t.sections||[]).filter(s=>s.title!=='While worn');
    t.sections.push({title:'While worn',text:named.length?'These apply while you wear it and stop when you take it off. It also gives the traits below.':'These apply while you wear it and stop when you take it off.',facts,links:named.map(x=>x.title)});
    for(const x of named)if(!t.related.includes(x.id))t.related.push(x.id);
    const [file,line]=row.source.split('#L');t.sources=[...(t.sources||[]),{title:'Worn effect code',url:`${base}${file}#L${line}`}];
    t.publicContent=true;
  }
  return data;
}
module.exports={apply};
