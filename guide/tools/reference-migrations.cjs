/* SPDX-License-Identifier: AGPL-3.0-or-later */
const key=value=>String(value||'').toLowerCase().replace(/[^a-z0-9]/g,'');
function flattenRedirects(data){
  const original={...(data.redirects||{})},ids=new Set(data.topics.map(t=>t.id)),redirects={},issues=[];
  for(const id of Object.keys(original)){
    let target=id;const visited=new Set();
    while(original[target]&&!visited.has(target)){visited.add(target);target=original[target];}
    if(visited.has(target)){issues.push({id,state:'cycle'});continue;}
    if(ids.has(target)&&id!==target)redirects[id]=target;
    else if(!ids.has(target))issues.push({id,state:'excluded-destination'});
  }
  data.redirects=redirects;data.redirectIssues=issues;
  return redirects;
}
// Names from the community workbook that stand for an item the guide now has under its game name.
const MERGED={'sheet-4-r5':'prep-bb7c3b7932be','sheet-5-r3':'item-cauldron','sheet-5-r30':'item-salt','sheet-5-r36':'prep-d18a0aa5f6a7',
  'sheet-8-r6':'prep-416e3db1bef3','sheet-8-r10':'item-rice-wine','sheet-8-r11':'r2-food-84725c348f36','sheet-8-r12':'prep-67d9b3262203','sheet-8-r35':'prep-a2df2e865b8f',
  'sheet-8-r27':'sheet-8-r30','sheet-8-r28':'sheet-8-r30','sheet-8-r29':'sheet-8-r30','sheet-8-r31':'sheet-8-r30','sheet-9-r100':'prep-2cc4dcb9b100',
  'item-iron':'item-iron-bar','item-gold':'prep-9ef6966901ed','item-dirty-water':'prep-cf57f4bc82c2','item-wheat':'item-wheat-grain','item-oat':'r2-food-5f893176ea23',
  'item-knife':'prep-7aacd888a816','item-wheat-beer':'r2-food-84725c348f36','item-apple-cider':'sheet-8-r3','item-strawberry-cider':'sheet-8-r2',
  'item-pear-cider':'sheet-8-r4','item-tangerine-wine':'sheet-8-r7'};
const MERGED_BY_TYPE={'sheet-5-r5':'/obj/item/pestle','sheet-5-r37':'/obj/item/reagent_containers/powder/sleep_powder'};
function mergeOldNames(data){
  const byId=new Map(data.topics.map(t=>[t.id,t])),gone=new Set();
  const typed=type=>data.topics.find(t=>t.sourceObjectType===type);
  for(const [id,to] of [...Object.entries(MERGED),...Object.entries(MERGED_BY_TYPE)]){
    const old=byId.get(id),target=byId.get(to)||typed(to);
    if(!old||!target||old===target||old.preparationRoutes?.length||old.recipeRoutes?.length)continue; // it has content of its own again
    target.aliases=[...new Set([...(target.aliases||[]),old.title])];
    if(old.itemProperties?.brewing&&!target.itemProperties?.brewing)target.itemProperties=old.itemProperties; // batch size and prices
    (data.redirects??={})[id]=target.id;gone.add(id);
  }
  data.topics=data.topics.filter(t=>!gone.has(t.id));
  // the workbook's "Milk" row describes salting it; plain milk has its own entry
  const salted=byId.get('item-milk'),plain=typed('/datum/reagent/consumable/milk');
  if(salted&&plain&&salted!==plain){salted.title='Salted Milk';plain.title='Milk';salted.aliases=(salted.aliases||[]).filter(a=>a.toLowerCase()!=='milk');}
  for(const t of data.topics){ // "Wine-Raspberry" reads as "Raspberry Wine"
    const m=/^(Wine|Cider)-\s*(.+)$/.exec(t.title),name=t.id==='sheet-8-r30'?'Aqua Vitae':/^Wine-\s*Umeshu/.test(t.title)?'Umeshu (Plum Wine)':m&&`${m[2]} ${m[1]}`;
    if(name&&name!==t.title){t.aliases=[...new Set([...(t.aliases||[]),t.title])];t.title=name;}
  }
  return data;
}
function apply(data){
  mergeOldNames(data);
  const current=data.topics.filter(t=>t.publicContent&&t.kind==='spell'),guide=data.topics.find(t=>t.id==='guide-magic');
  if(!guide)throw Error('The merged magic guide is required for reference migrations.');
  const migrations=new Map((data.referenceMigrations||[]).map(r=>[r.id,r]));
  const removed=new Set();data.redirects??={};
  for(const t of data.topics){
    if(t.publicContent||!['spell','miracle'].includes(t.kind)||t.facts?.length||t.steps?.length||t.sections?.length||t.itemInfo?.description?.text)continue;
    const name=t.title.split(' · ')[0].replace(/\s+miracle$/i,'').trim(),normalized=key(name);
    const matches=current.filter(s=>[s.title,...(s.aliases||[])].some(n=>key(n)===normalized));
    const destination=matches.length===1?matches[0]:guide;
    destination.aliases=[...new Set([...(destination.aliases||[]),t.title,name])];
    data.redirects[t.id]=destination.id;removed.add(t.id);
    migrations.set(t.id,{id:t.id,title:t.title,target:destination.id,reason:matches.length===1?'Matching current source ability':'No unique current ability match; retained as an alias of the magic guide.'});
  }
  data.topics=data.topics.filter(t=>!removed.has(t.id));data.referenceMigrations=[...migrations.values()];
  const redirects=flattenRedirects(data),ids=new Set(data.topics.map(t=>t.id));
  for(const t of data.topics)t.related=[...new Set((t.related||[]).map(id=>redirects[id]||id))].filter(id=>ids.has(id)&&id!==t.id);
  data.categories=[...new Set(data.topics.map(t=>t.category))];data.counts.topics=data.topics.length;
  return data;
}
module.exports={apply,mergeOldNames,flattenRedirects};
