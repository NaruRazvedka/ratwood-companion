// SPDX-License-Identifier: AGPL-3.0-or-later
// Fixed starting gear on role pages, from current-role-gear.json.
const {revision}=require('./handler-content.cjs');
const {shortName}=require('./readability.cjs');
const base=`https://github.com/Rotwood-Vale/Ratwood-2.0/blob/${revision}/`;
const SLOT_NAMES={head:'head',mask:'mask',neck:'neck',cloak:'cloak',armor:'armor',shirt:'shirt',pants:'trousers',belt:'belt',beltl:'belt',beltr:'belt',shoes:'shoes',gloves:'gloves',wrists:'wrists',backl:'back',backr:'back',ring:'ring',id:'ring or badge',l_hand:'hands',r_hand:'hands',mouth:'mouth',backpack_contents:'bag contents'};

const LEVELS=['None','Novice','Apprentice','Journeyman','Expert','Master','Legendary'];
const level=v=>LEVELS[+v]||String(v).replace('SKILL_LEVEL_','').toLowerCase().replace(/^./,c=>c.toUpperCase());
function apply(data,rows,texts=[]){
  const skills=new Map(data.topics.filter(t=>t.kind==='skill'&&t.sourceType).map(t=>[t.sourceType.split('/').pop(),t.title]));
  const skillName=tail=>skills.get(tail)||tail.replace(/_/g,' ').replace(/^./,c=>c.toUpperCase());
  const named=new Map(texts.filter(r=>r.name).map(r=>[r.type,r.name]));
  const items=new Map();
  for(const t of data.topics)if(t.section==='items'&&t.sourceObjectType&&!items.has(t.sourceObjectType))items.set(t.sourceObjectType,t);
  const name=type=>{
    const tail=type.split('/').pop().replace(/_/g,' ');
    const plain=named.get(type);
    // runtime-filled containers share a generic name ("bottle"), so the type tells which one it is
    const text=items.get(type)?.title||(type.includes('/pouch/coins/')?`coin pouch (${tail})`:plain&&!plain.toLowerCase().includes(tail.toLowerCase())&&/^(bottle|keyring|pouch|sack|crate)$/i.test(plain)?`${plain} (${tail})`:plain)||tail;
    return text?shortName(text[0].toUpperCase()+text.slice(1)):type;
  };
  for(const t of data.topics){
    const row=t.kind==='role'&&rows[t.sourceType];
    if(!row)continue;
    const worn=[...new Set(Object.values(row.gear))],pack=Object.entries(row.pack);
    const facts=[];
    if(worn.length)facts.push({label:'Wears and carries',value:worn.map(name).join(', ')});
    if(pack.length)facts.push({label:'In the bag',value:pack.map(([type,count])=>name(type)+(count>1?` ×${count}`:'')).join(', ')});
    if(row.varies.length)facts.push({label:'Depends on your choices',value:[...new Set(row.varies.map(s=>SLOT_NAMES[s]||s))].join(', ')});
    t.sections=(t.sections||[]).filter(s=>s.title!=='Starting gear'&&s.title!=='Older characters');
    if(facts.length)t.sections.push({title:'Starting gear',facts});
    const age=Object.entries(row.age||{}).map(([when,list])=>({label:when==='middle'?'Middle-aged':'Old',value:list.map(b=>`${skillName(b.skill)} ${b.raiseTo?'to at least '+level(b.raiseTo):'+'+b.add}`).join(', ')}));
    if(age.length)t.sections.push({title:'Older characters',text:'Choosing an older age at character setup gives this role extra skill when it spawns.',facts:age});
    for(const type of [...worn,...pack.map(([type])=>type)]){
      const item=items.get(type);if(!item)continue;
      if(!t.related.includes(item.id))t.related.push(item.id);
      item.acquisition=item.acquisition||[];
      if(!item.acquisition.some(a=>a.how==='Starting gear for'&&a.topicId===t.id))item.acquisition.push({how:'Starting gear for',title:t.title,topicId:t.id});
    }
    const [file,line]=row.source.split('#L');
    if(!t.sources.some(s=>s.url.includes(file)))t.sources.push({title:'Starting outfit',url:`${base}${file}#L${line}`});
  }
  return data;
}
module.exports={apply};
