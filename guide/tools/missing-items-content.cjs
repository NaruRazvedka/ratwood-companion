// SPDX-License-Identifier: AGPL-3.0-or-later
// Pages for named items that the recipe-driven catalogue never reached: loot, role gear, divine
// boons, rings, masks and the like. Each gets a bare page here; the later modules fill in its
// description, stats, worn effects, "What it does" and where to get it, all keyed by type.
const {createHash}=require('node:crypto');
const {canonical}=require('./catalogue.cjs');
// body parts, keys and mapping helpers are not things a player looks up
const SKIP=/^\/obj\/item\/(organ|bodypart|roguekey|storage\/keyring|grown\/log\/tree\/stake|natural\/bundle|reagent_containers\/food\/snacks\/rogue\/meat\/mince\/fish)\b|\/(debug|admin|test|dummy|abstract|template|mapping|placeholder|spawner|kirbyplants)\b/i;
// names that are code placeholders rather than things in the world
const JUNK=/\b(debug|abstract|generic|null reference|parent|test)\b/i;
const CATEGORY=[
  [/^\/obj\/item\/clothing\//,'Clothing & armor'],
  [/^\/obj\/item\/(rogueweapon|gun|ammo_casing|ammo_box|quiver)\b/,'Weapons'],
  [/^\/obj\/item\/reagent_containers\/food\//,'Dishes'],
  [/^\/obj\/item\/reagent_containers\//,'Drinks'],
  [/^\/obj\/item\/(natural|ingot|roguegem|carvedgem|rogueore|alch)\b/,'Materials']
];
const SMALL=new Set(['of','the','and','a','an','in','on','with','for','to','from']);
const title=name=>name.replace(/\\(improper|proper|the|a|an) ?/g,'').trim().split(/\s+/).map((w,i)=>i&&SMALL.has(w.toLowerCase())?w.toLowerCase():w[0].toUpperCase()+w.slice(1)).join(' ');

// placed: item types the map shows in the world, so they exist even when they look like a shared base;
// definedAt(type) finds a source link for those whose text record has none
function apply(data,text,filled={},unspawned=[],placed=new Set(),definedAt=()=>null){
  const taken=new Set(),types=new Set(),never=new Set(unspawned); // never: leftovers the game never creates (import-item-uses.py)
  for(const t of data.topics){if(t.section==='items')for(const n of [t.title,...(t.aliases||[])])if(n)taken.add(canonical(String(n)));for(const k of [t.sourceObjectType,t.sourceType])if(k)types.add(k);}
  // the shortest type path stands for a family that shares one name, such as colour variants
  const rows=text.filter(r=>r.type.startsWith('/obj/item/')&&r.name&&!types.has(r.type)&&!never.has(r.type)&&!SKIP.test(r.type)&&!JUNK.test(r.name)&&/[a-z]/i.test(r.name)).sort((a,b)=>a.type.length-b.type.length||a.type.localeCompare(b.type));
  // a parent type named after its own path ("ring", "gun") is the shared base of its subtypes, not an item
  const all=text.map(r=>r.type);
  const base=r=>r.name.toLowerCase().replace(/\s+/g,'')===r.type.split('/').pop().replace(/_/g,'')&&all.some(t=>t.startsWith(r.type+'/'));
  let added=0;
  for(const r of rows){
    const name=title(r.name),source=r.description?.source||r.sources?.[0]||(placed.has(r.type)?definedAt(r.type):null);
    if(name.length<3||!source||taken.has(canonical(name))||(base(r)&&!placed.has(r.type)))continue;
    taken.add(canonical(name));
    let category=(CATEGORY.find(([re])=>re.test(r.type))||[,'Tools & stations'])[1];
    if(category==='Drinks'&&/\/(medicine|buff|poison|alch)/.test(filled[r.type]||''))category='Potions';
    data.topics.push({id:'item-'+createHash('sha256').update(r.type).digest('hex').slice(0,14),title:name,kind:'item',section:'items',category,
      sourceObjectType:r.type,status:'source',publicContent:true,gapPage:true,summary:'',aliases:[],related:[],requirements:[],steps:[],facts:[],gaps:[],sources:[{title:'Ratwood 2.0 source',url:source}]});
    added++;
  }
  data.missingItemsAdded=added;
  return data;
}
// A later module that makes its own page for one of these types adopts this page under the id it
// always used; links made in between still carry the temporary id, so finish() points them over.
function adopt(data,t,id){if(!t.gapPage)return false;delete t.gapPage;(data.idSwaps||={})[t.id]=id;t.id=id;return true;}
function finish(data){
  const swaps=data.idSwaps||{};delete data.idSwaps;if(!Object.keys(swaps).length)return data;
  const walk=v=>{if(Array.isArray(v)){for(let i=0;i<v.length;i++){if(typeof v[i]==='string'&&swaps[v[i]])v[i]=swaps[v[i]];else if(v[i]&&typeof v[i]==='object')walk(v[i]);}}
    else if(v&&typeof v==='object')for(const k of Object.keys(v)){if(typeof v[k]==='string'&&swaps[v[k]]&&k!=='title')v[k]=swaps[v[k]];else if(v[k]&&typeof v[k]==='object')walk(v[k]);}};
  walk(data.topics);
  for(const t of data.topics)delete t.gapPage;
  return data;
}
module.exports={apply,adopt,finish,SKIP};
