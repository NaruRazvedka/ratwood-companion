// SPDX-License-Identifier: AGPL-3.0-or-later
// Surgery entries from current-surgery.json: each operation's steps, tools, success chances and skill.
const {revision}=require('./handler-content.cjs');
const base=`https://github.com/Rotwood-Vale/Ratwood-2.0/blob/${revision}/`;
const link=(title,source)=>{const [file,line]=source.split('#L');return {title,url:`${base}${file}#L${line}`};};
// tool types with no single item behind them
const GENERIC={TOOL_HAND:'Bare hand',TOOL_SHARP:'Any sharp item',TOOL_HOT:'Any hot item, such as a torch'};
const LEVELS=['None','Novice','Apprentice','Journeyman','Expert','Master','Legendary'];
// old community-workbook entries and the operation that replaces each
const REPLACES={'Rib fracture repair':'/datum/surgery/fix_bone','Tending damage':'/datum/surgery/healing','Attach Limb':'/datum/surgery/prosthetic_replacement','Lux Revival':'/datum/surgery/rogue_revival','Bloodletting':'/datum/surgery/bloodletting','Dealing with toxin damage':'/datum/surgery/bloodletting'};
const id=type=>'surgery-'+type.split('/').slice(3).join('-').replace(/_/g,'-');

// The proper surgical tools come in surgeons' kits rather than from a recipe, so the item catalogue lacks them.
const TOOLS={'/obj/item/rogueweapon/surgery/scalpel':'Scalpel','/obj/item/rogueweapon/surgery/saw':'Surgical Saw','/obj/item/rogueweapon/surgery/hemostat':'Forceps',
  '/obj/item/rogueweapon/surgery/retractor':'Speculum','/obj/item/rogueweapon/surgery/bonesetter':'Bone Forceps','/obj/item/rogueweapon/surgery/cautery':'Cautery Iron'};
function apply(data,src){
  const items=new Map();
  for(const t of data.topics)if(t.section==='items'&&t.sourceObjectType&&!items.has(t.sourceObjectType))items.set(t.sourceObjectType,t);
  for(const [type,title] of Object.entries(TOOLS))if(items.get(type)?.gapPage){const t=items.get(type);require('./missing-items-content.cjs').adopt(data,t,'item-surgery-'+type.split('/').pop());if(t.title!==title){t.aliases.push(t.title);t.title=title;}}
  for(const [type,title] of Object.entries(TOOLS))if(!items.has(type)){
    const t={id:'item-surgery-'+type.split('/').pop(),title,kind:'item',section:'items',category:'Tools & stations',status:'source',sourceRevision:revision,sourceObjectType:type,
      publicContent:true,summary:'',aliases:[],related:['guide-medicine'],requirements:[],steps:[],facts:[],gaps:[],sources:[link('Ratwood 2.0 source','code/modules/surgery/surgery_tools_rogue.dm#L1')]};
    data.topics.push(t);items.set(type,t);
  }
  const tool=key=>{
    if(key.startsWith('/obj/')){const t=items.get(key);return {names:[t?.title||key.split('/').pop().replace(/_/g,' ')],topics:t?[t]:[]};}
    const found=(src.tools[key]||[]).map(type=>items.get(type)).filter(Boolean);
    // tool types left over from the base codebase (wirecutters, screwdrivers) have no item in Ratwood
    return found.length?{names:[...new Set(found.map(t=>t.title))],topics:found}:GENERIC[key]?{names:[GENERIC[key]],topics:[]}:null;
  };
  const seconds=t=>t==null?null:`${+(t/10).toFixed(1)} seconds`;
  const created=new Map();
  for(const s of src.surgeries){
    const steps=s.steps.map(type=>src.steps[type]).filter(Boolean);
    if(!steps.length)continue;
    const topicId=id(s.type),related=new Set();
    const sections=steps.map((st,i)=>{
      const tools=Object.entries(st.implements).sort((a,b)=>b[1]-a[1]).filter(([key])=>tool(key)).map(([key,pct])=>{const t=tool(key);t.topics.forEach(x=>related.add(x.id));return {text:`${t.names.map(n=>n[0].toUpperCase()+n.slice(1)).join(' or ')} ${pct}%`,topics:t.topics};});
      if(st.acceptHand&&!st.implements.TOOL_HAND)tools.push({text:'Bare hand',topics:[]});
      const facts=[];
      if(tools.length)facts.push({label:'Tools (base success chance)',value:tools.map(t=>t.text).join(' · ')});
      if(st.time)facts.push({label:'Time',value:seconds(st.time)});
      if(st.skillMin)facts.push({label:'Medicine needed',value:`${st.skillMin} to try; the chances above assume ${st.skillMedian}`});
      return {title:`${i+1}. ${st.name}`,facts,links:[...new Set(tools.flatMap(t=>t.topics.map(x=>x.title)))]};
    });
    const hardest=steps.reduce((m,st)=>Math.max(m,LEVELS.indexOf(st.skillMin)),0);
    const total=steps.reduce((sum,st)=>sum+(st.time||0),0);
    const facts=[];
    if(s.locations.length)facts.push({label:'Where on the body',value:s.locations.map(z=>z.replace(/^r /,'right ').replace(/^l /,'left ')).join(', ')});
    if(hardest>0)facts.push({label:'Hardest step needs',value:`${LEVELS[hardest]} Medicine`});
    if(total)facts.push({label:'Total time at base speed',value:seconds(total)});
    const topic={id:topicId,title:s.name,kind:'guide',section:'reference',category:'Surgery',publicContent:true,status:'source',sourceRevision:revision,sourceType:s.type,
      summary:s.desc||`${steps.length} step${steps.length>1?'s':''}: ${steps.map(st=>st.name.toLowerCase()).join(', ')}.`,aliases:[],requirements:[],steps:[],facts,
      related:['guide-medicine',...related],gaps:[],sections,sources:[link('Ratwood 2.0 source',s.source),link('How success is worked out','code/modules/surgery/_surgery_step.dm#L390')]};
    data.topics=data.topics.filter(t=>t.id!==topicId);data.topics.push(topic);created.set(s.type,topic);
  }
  // retire the empty workbook pages, keeping old links and bookmarks working
  data.redirects=data.redirects||{};
  data.topics=data.topics.filter(t=>{
    const target=t.category==='Surgery'&&t.status==='community'&&created.get(REPLACES[t.title]);
    if(!target)return true;
    data.redirects[t.id]=target.id;target.aliases.push(t.title);return false;
  });
  return data;
}
module.exports={apply,id};
