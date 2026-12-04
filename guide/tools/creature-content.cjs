// SPDX-License-Identifier: AGPL-3.0-or-later
// Creature stats from current-creatures.json, plus "Butchered from" acquisition notes on the items they drop.
const {revision}=require('./handler-content.cjs');
const {shortName}=require('./readability.cjs');
const base=`https://github.com/Rotwood-Vale/Ratwood-2.0/blob/${revision}/`;
// read from simple_animal/proc/butcher
const BUTCHERY='Each part is cut separately. Below Journeyman Butchering a cut can botch: 70% with no skill, 50% at Novice, 30% at Apprentice. A cut gives the perfect amount 10% of the time at Journeyman, half the time at Expert and always at Master. A cut takes 3 seconds with no skill and half a second less per level; a meat hook makes it a quarter faster.';
const link=source=>{const [file,line]=source.split('#L');return `${base}${file}#L${line}`;};

function facts(row,itemTitle){
  const out=[],add=(label,value)=>{if(value!==undefined&&value!==null&&value!=='')out.push({label,value:String(value)});};
  add('Health',row.maxHealth);
  if(row.melee_damage_upper)add('Damage per hit',row.melee_damage_lower===row.melee_damage_upper?row.melee_damage_upper:`${row.melee_damage_lower ?? 0}–${row.melee_damage_upper}`);
  const stats=[['Strength',row.STASTR],['Constitution',row.STACON],['Speed',row.STASPD],['Perception',row.STAPER],['Endurance',row.STAEND]].filter(([,v])=>v!==undefined);
  if(stats.length)add('Stats',stats.map(([k,v])=>`${k} ${v}`).join(', '));
  if(row.defprob)add('Chance to dodge or parry',`${row.defprob}%`);
  if(row.retreat_health)add('Runs away at',`${Math.round(row.retreat_health*100)}% health`);
  if(row.aggro_vision_range)add('Notices you from',`${row.aggro_vision_range} tiles`);
  return out;
}
// one row per part: the usual, perfect and botched amounts side by side (each count in an object: the text cleaner dedupes bare strings in arrays)
function yields(row,itemTitle){
  const sets=[row.drops,row.perfectDrops,row.botchedDrops].map(d=>d||{}),types=[...new Set(sets.flatMap(Object.keys))];
  const columns=['Usually','Perfect cut','Botched'].filter((_,i)=>i===0||Object.keys(sets[i]).length);
  const pick=sets.filter((_,i)=>i===0||Object.keys(sets[i]).length);
  return types.length?{columns,parts:types.map(type=>({name:shortName(itemTitle(type)||type.split('/').pop().replace(/_/g,' ')),counts:pick.map(d=>({n:d[type]?String(d[type]):''}))}))}:null;
}

function apply(data,rows){
  const byType=new Map(rows.map(r=>[r.type,r])),items=new Map();
  for(const t of data.topics)if(t.section==='items'&&t.sourceObjectType&&!items.has(t.sourceObjectType))items.set(t.sourceObjectType,t);
  const itemTitle=type=>items.get(type)?.title;
  for(const t of data.topics){
    if(t.kind!=='creature')continue;
    const row=byType.get(t.sourceObjectType);
    if(!row)continue;
    t.facts=facts(row,itemTitle);
    const parts=yields(row,itemTitle);
    t.sections=(t.sections||[]).filter(s=>s.title!=='Butchering');
    if(parts)t.sections.push({title:'Butchering',text:BUTCHERY,yields:parts});
    t.summary=row.desc||''; // the seed's placeholder summary says details are unconfirmed, which no longer holds
    t.sources=[{title:'Ratwood 2.0 source',url:link(row.source)}];
    t.status='source';t.sourceRevision=revision;t.publicContent=true;
    for(const type of Object.keys(row.drops||{})){
      const item=items.get(type);
      if(!item)continue;
      if(!t.related.includes(item.id))t.related.push(item.id);
      item.acquisition=item.acquisition||[];
      // variants such as "horse (male / black)" collapse to the first entry of their family
      const family=t.title.replace(/ \(.*\)$/,''),title=family[0].toUpperCase()+family.slice(1);
      if(!item.acquisition.some(o=>o.how==='Butchered from'&&o.title===title))item.acquisition.push({how:'Butchered from',title,topicId:t.id});
    }
  }
  return data;
}
module.exports={apply,facts,yields};
