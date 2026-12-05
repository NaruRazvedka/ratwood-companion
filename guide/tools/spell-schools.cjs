/* SPDX-License-Identifier: AGPL-3.0-or-later */
// Groups Spells & abilities the way a player meets them: a mage picks aspects (Pyromancy, Hex...), a cleric's miracles
// come from their god, and the rest belong to a role or creature. Sets t.group and data.spellGroups (heading order).
const GODS=['astrata','noc','dendor','abyssor','necra','pestra','eora','malum','ravox','xylix'];
const RULES=[ // first match on the spell's source file
  [/acolyte\/(\w+)\.dm/,m=>GODS.includes(m[1])?'Miracles of '+m[1][0].toUpperCase()+m[1].slice(1):'Shared miracles','Miracles'],
  [/pantheon\/divine\/|spell_types\/divine\/|churchloop|church\//,()=>'Shared miracles','Miracles'],
  [/pantheon\/inhumen\/|oldgod/,()=>'Inhumen and old gods','Miracles'],
  [/spell_types\/bardic\//,()=>'Bardic','Class aspect'],
  [/classunique\/(spellblade|spellfist|hierophant)\//,m=>m[1][0].toUpperCase()+m[1].slice(1),'Class aspect'],
  [/spell_types\/wizard\//,()=>'Other arcane spells','Arcane'],
  [/necromancer|undead\//,()=>'Necromancy','Other'],
  [/vampire|bloodcrawl/,()=>'Vampire','Other'],
  [/\/jobs\/|modular_deserttown\/jobs|virtues\//,()=>'Role abilities','Other']
];
const KIND_ORDER=['Major aspect','Minor aspect','Class aspect','Miracles','Arcane','Other'];
// An aspect page read as a spellbook entry: its spells and who may learn it as linked lists, not long fact rows.
const SPELL_LISTS=[['Granted while bound','Always known'],['Choice spell','Pick one of'],['Mastery-only choice','Pick one at mastery'],['Point-buy choice','Buy with points']];
function tidyAspect(t){
  const facts=t.facts||[],values=label=>facts.filter(f=>f.label===label).map(f=>String(f.value));
  const roles=values('Role configuration permits').map(v=>[v.replace(/ \((?:locked aspect|selection subject to[^)]*)\)$/,''),/\(locked aspect\)$/.test(v)]);
  const sections=SPELL_LISTS.map(([label,title])=>({title,links:values(label)})).filter(s=>s.links.length);
  if(roles.length){
    const always=roles.filter(r=>r[1]).map(r=>r[0].replace(/ \((?:specialty|role)\)$/,''));
    sections.push({title:'Who can learn it',text:'These roles can choose it when they pick their aspects'+(always.length?`; ${always.join(', ')} always ${always.length===1?'has':'have'} it`:'')+'.',links:[...new Set(roles.map(r=>r[0]))]});
  }
  if(!sections.length)sections.push({title:'Spells',text:'The game lists no spells for this aspect itself; what it does is in its description.'});
  t.sections=[...sections,...(t.sections||[]).filter(s=>!sections.some(n=>n.title===s.title))];
  t.facts=facts.filter(f=>!['Selection','Role configuration permits',...SPELL_LISTS.map(l=>l[0])].includes(f.label));
  if(/^An aspect with/.test(t.summary||''))t.summary='Bind this aspect to learn its spells.';
}
function apply(data){
  const spells=data.topics.filter(t=>t.category==='Spells & abilities'&&t.section==='reference');
  const groups=new Map(),add=(name,kind,topic)=>{if(!groups.has(name))groups.set(name,{name,kind,id:topic?.id,summary:topic?.summary});return name;};
  const aspects=new Map();
  for(const t of spells.filter(t=>/^\/datum\/magic_aspect\//.test(t.sourceType||''))){
    const file=(t.sources||[])[0]?.url||'',name=t.title.replace(/ \(aspect\)$/,'');
    aspects.set(t.title,add(name,/major_aspects/.test(file)?'Major aspect':/minor_aspects/.test(file)?'Minor aspect':'Class aspect',t));
    t.group=name;t.groupHeading=true;
  }
  for(const t of spells){
    if(t.groupHeading)continue;
    const aspect=(t.facts||[]).map(f=>/ from aspect$/.test(f.label)?f.value:f.label==='Aspect variant reference'?f.value.split(':')[0]:'').find(v=>aspects.has(v));
    if(aspect){t.group=aspects.get(aspect);continue;}
    const file=(t.sources||[]).map(s=>s.url||'').find(u=>/\/blob\//.test(u))||'';
    const rule=RULES.map(([re,name,kind])=>{const m=file.match(re);return m&&[name(m),kind];}).find(Boolean)||['Other abilities','Other'];
    t.group=add(rule[0],rule[1]);
  }
  for(const t of spells.filter(t=>t.groupHeading))tidyAspect(t);
  data.spellGroups=[...groups.values()].sort((a,b)=>KIND_ORDER.indexOf(a.kind)-KIND_ORDER.indexOf(b.kind)||(a.name==='Other abilities')-(b.name==='Other abilities')||a.name.localeCompare(b.name));
  return data;
}
module.exports={apply,tidyAspect};
