// SPDX-License-Identifier: AGPL-3.0-or-later
// Merchant packs and stockpile goods from current-trade.json: "Where to get it" notes and a price list page.
const {revision}=require('./handler-content.cjs');
const {shortName}=require('./readability.cjs');
const base=`https://github.com/Rotwood-Vale/Ratwood-2.0/blob/${revision}/`;
const link=source=>{const [file,line]=source.split('#L');return {title:'Ratwood 2.0 source',url:`${base}${file}#L${line}`};};
const PRICES='reference-price-list',ADULT_PRICES='reference-price-list-adult';
// Packs with adult items go to their own list, which the guide hides unless adult content is on.
const lewd=t=>(t?.sources||[]).some(x=>/\/lewd\/|\/lewd\.dm/.test(x.url||''));
const adultPack=(p,items)=>/chastity|dildo|leash|collar|lubricant/i.test(p.name)||Object.keys(p.contains).some(type=>lewd(items.get(type)));
const rank=key=>['Merchant','Black market','Bathhouse','Bandit hideout'].findIndex(s=>key.startsWith(s));

function apply(data,trade){
  const items=new Map();
  for(const t of data.topics)if(t.section==='items'&&t.sourceObjectType&&!items.has(t.sourceObjectType))items.set(t.sourceObjectType,t);
  const note=(t,entry)=>{t.acquisition=t.acquisition||[];if(!t.acquisition.some(a=>a.how===entry.how&&a.title===entry.title))t.acquisition.push(entry);}; // first pack per seller wins
  const sections=new Map(),adult=[];
  for(const p of trade.packs){
    if(p.hidden)continue;
    const isAdult=adultPack(p,items);
    const names=Object.entries(p.contains).map(([type,count])=>{const t=items.get(type);if(t&&(!isAdult||lewd(t)))note(t,{how:'Sold by',title:p.seller==='Merchant'?'The merchant':p.seller,topicId:PRICES,note:`${count} for about ${p.cost} mammons${p.private?', on the merchant’s own machine only':''}`+(shortName(p.name).toLowerCase()===shortName(t.title).toLowerCase()?'':` (${p.name})`)});const n=shortName(t?.title||type.split('/').pop().replace(/_/g,' '))||type;return n[0].toUpperCase()+n.slice(1)+(count>1?` ×${count}`:'');});
    if(isAdult){adult.push({label:p.name,value:`${p.cost} mammons · ${names.join(', ')}`});continue;}
    const key=p.seller+(p.group?' · '+p.group:'');
    if(!sections.has(key))sections.set(key,[]);
    sections.get(key).push({label:p.name,value:`${p.cost} mammons · ${names.join(', ')}`});
  }
  for(const s of trade.stockpile){
    const t=items.get(s.item);
    if(t)note(t,{how:'Town stockpile',title:'Buy it there, or sell yours for coin',topicId:PRICES});
  }
  const stockFacts=trade.stockpile.filter(s=>s.basePrice!=null).map(s=>({label:s.name,value:`${s.basePrice} mammons reference price`}));
  data.topics=data.topics.filter(t=>t.id!==PRICES&&t.id!==ADULT_PRICES);
  if(adult.length)data.topics.push({id:ADULT_PRICES,title:'Price list (adult)',section:'reference',kind:'guide',category:'Crafting & materials',publicContent:true,status:'source',sourceRevision:revision,
    summary:'Adult items sold at the bathhouse. Each pack price is rolled within 10% of the listed cost when the round starts.',aliases:['bathhouse prices'],requirements:[],steps:[],facts:[],gaps:[],related:[PRICES],
    sources:[link('code/modules/cargo/packsrogue/bathmatron/bath_toys.dm#L1')],sections:[{title:'Bathhouse',collapsed:true,facts:adult.sort((a,b)=>a.label.localeCompare(b.label))}]});
  data.topics.push({id:PRICES,title:'Price list',section:'reference',kind:'guide',category:'Crafting & materials',publicContent:true,status:'source',sourceRevision:revision,
    summary:'What the merchant, black market, bandit hideout and bathhouse machines sell, and the stockpile reference prices. Each pack price is rolled within 10% of the listed cost when the round starts.',
    aliases:['prices','merchant','goldface','shop','buy','stockpile','black market','cost'],requirements:[],steps:[],facts:[],gaps:['Stockpile deposit and withdraw prices move with the market during a round; the reference price is only a starting point.'],
    related:['reference-craftsmanship-prices'],sources:[link('code/modules/cargo/packsrogue/_pack.dm#L1'),link('code/modules/roguetown/roguestock/_roguestock.dm#L95')],
    sections:[{title:'Town stockpile',collapsed:true,facts:stockFacts},...[...sections].sort(([a],[b])=>rank(a)-rank(b)||a.localeCompare(b)).map(([title,facts])=>({title,collapsed:true,facts:facts.sort((a,b)=>a.label.localeCompare(b.label))}))]});
  return data;
}
module.exports={apply,PRICES,ADULT_PRICES};
