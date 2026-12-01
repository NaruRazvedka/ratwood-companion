// SPDX-License-Identifier: AGPL-3.0-or-later
// Creature stats from current-creatures.json, plus "Butchered from" acquisition notes on the items they drop.
const {revision}=require('./handler-content.cjs');
const {shortName}=require('./readability.cjs');
const base=`https://github.com/Rotwood-Vale/Ratwood-2.0/blob/${revision}/`;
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
  const drops=Object.entries(row.drops||{}).map(([type,count])=>`${shortName(itemTitle(type)||type.split('/').pop().replace(/_/g,' '))} ×${count}`);
  if(drops.length)add('Butchering yields',drops.join(', '));
  return out;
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
module.exports={apply,facts};
