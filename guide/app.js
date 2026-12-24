/* SPDX-License-Identifier: AGPL-3.0-or-later */
(function(){
  'use strict';
  const data=GUIDE_DATA,core=GuideCore,esc=core.escapeHTML;
  const topics=core.indexTopics(data.topics),byId=new Map(topics.map(t=>[t.id,t]));
  const resolve=id=>data.redirects?.[id]||id;
  const modes={items:'Items',guides:'Guides',reference:'Reference',characters:'Characters',...(!data.publicEdition?{sources:'Sources'}:{})};
  const categoryGroups={
    items:[['Food & drink',['Dishes','Soups & stews','Drinks','Liquids','Prepared ingredients','Ingredients']],['Plants & alchemy',['Plants & crops','Alchemy ingredients','Alchemy products','Potions']],['Gear',['Weapons','Clothing & armor','Carrying storage']],['Crafting & building',['Materials','Tools & stations','Construction']]],
    characters:[['Character creation',['Statpacks','Virtues','Vices','Quirks']],['Roles & skills',['Roles','Traits','Skills']]],
    reference:[['Magic & effects',['Spells & abilities','Status effects','Effect traits']],['Creatures',['Creatures','Heartbeasts']],['Crafting & medicine',['Surgery','Alchemy','Crafting & materials','Equipment requirements']]]
  };
  const openGroups=new Set();
  const categoryOrder=['Dishes','Soups & stews','Drinks','Liquids','Potions','Prepared ingredients','Ingredients','Plants & crops','Alchemy ingredients','Alchemy products','Tools & stations','Carrying storage','Materials','Weapons','Clothing & armor','Armor','Construction'];
  let storage;try{storage=window.localStorage;}catch{storage={getItem(){throw Error();},setItem(){throw Error();}};}
  const saved=core.readBookmarks(storage,new Set(byId.keys()),data.redirects);
  const bookmarks=saved.bookmarks,panels=new Set();let storageAvailable=saved.available;
  const route=id=>'#topic='+encodeURIComponent(id);
  const link=(id,label)=>`<a href="${route(id)}" data-topic="${esc(id)}">${esc(label||byId.get(id)?.title||id)}</a>`;
  const iconNames={wine:'Wine',tankard:'Beer, cider or mead',bottle:'Spirits',teapot:'Tea, coffee or hot brew',drop:'Liquid',flask:'Alchemy or potion',bowl:'Soup, stew or porridge',cup:'Drink',food:'Food',ingredient:'Ingredient',plant:'Plant',tool:'Tool or station',material:'Material',armor:'Clothing or armor',weapon:'Weapon',construction:'Construction',barrel:'Barrel',item:'Item'};
  function image(t){
    const sprite=t.sprite&&/^assets\/[\w./-]+\.png$/.test(t.sprite);
    const icon=!sprite&&(core.liquidIcon(t)||core.placeholderIcon(t));
    if(icon)return `<img class="item-sprite liquid-icon" src="${esc(new URL('assets/icons/'+icon+'.svg',location.href).href)}" alt="${esc(iconNames[icon])} icon" title="${esc(iconNames[icon])} · guide icon" loading="lazy">`;
    return `<img class="item-sprite" src="${esc(new URL(t.sprite,location.href).href)}" alt="" loading="lazy" data-sprite-fallback="${esc(core.placeholderIcon(t))}">`;
  }
  const adultKey='ratwood-guide-adult';let showAdult=false;
  try{showAdult=storage.getItem(adultKey)==='on';}catch{showAdult=false;}
  const visible=t=>Boolean(t)&&(showAdult||!t.adult);
  const recentKey='ratwood-guide-recent';let recent=[];
  try{recent=JSON.parse(storage.getItem(recentKey)||'[]').filter(id=>byId.has(id)).slice(0,8);}catch{recent=[];}
  function remember(id){recent=[id,...recent.filter(r=>r!==id)].slice(0,8);try{storage.setItem(recentKey,JSON.stringify(recent));}catch{}}
  const chipHTML=t=>`<a class="chip${t.section==='items'?'':' text-chip'}" href="${route(t.id)}" data-topic="${esc(t.id)}">${t.section==='items'?image(t):''}<span>${esc(t.title)}</span></a>`;
  // values that only say the guide does not know; shown as nothing rather than as a row
  const unknownValue=/^(No fixed price|Not traced|Not stated|Not specified|No fixed value recorded|No solid-food rot timer)/i;
  const writtenSteps=steps=>steps?.length?`<ol class="written-steps">${steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol>`:'';
  const factsHTML=facts=>facts?.length?`<dl class="compact-facts">${facts.map(f=>`<div><dt>${esc(f.label)}</dt><dd>${esc(f.value)}</dd></div>`).join('')}</dl>`:'';
  const statusNames={community:'Community source',historical:'Historical source',corroborated:'Sources compared',unverified:'Incomplete source',source:'Ratwood 2.0 source'};
  function itemLeadHTML(t){
    const info=t.itemInfo;if(t.section!=='items')return '';
    return info?.description?.text?gameText(info.description.text):info?.descriptionDynamic?'<p class="entry-lead">The description changes in-game.</p>':'';
  }
  // the game's own examine text, set apart from the guide's words; long lore starts folded
  const gameText=text=>`<blockquote class="entry-lead game-text${text.length>250?' folded':''}"><p>${esc(text)}</p></blockquote>${text.length>250?'<button class="read-more" data-read-more>Read the full description</button>':''}`;
  function itemInfoHTML(t){
    if(t.section!=='items')return '';
    const mechanics=t.itemInfo?.mechanics||[];
    const shared=m=>['/obj','/obj/item','/obj/item/reagent_containers','/obj/item/reagent_containers/food/snacks/rogue'].includes(m.owner);
    const hints=mechanics.filter(m=>!shared(m)); // the shared ones are the same general advice on 700 pages
    return hints.length?`<div class="more-block item-description"><h3>How it behaves</h3><ul class="mechanics-hints">${hints.map(m=>`<li>${esc(m.text)}</li>`).join('')}</ul></div>`:'';
  }
  function coverageHTML(t,groups){
    const armor=groups.find(g=>g.id==='armor'),states=armor?.coverageStates||[];
    const initial=armor?.facts.find(f=>f.property==='body_parts_covered')?.value;
    if(!initial)return '';
    const selected=states.find(s=>s.id===selectedCoverage.get(t.id))||states[0],coverage=selected?.zones||initial;
    const zones=[['Head','76,5 114,5 120,39 70,39'],['Neck','83,39 107,39 107,49 83,49'],['Chest','66,49 124,49 124,100 66,100'],['Vitals','82,72 108,72 108,93 82,93'],['Groin','68,102 122,102 114,129 76,129'],['Left arm','43,51 63,51 59,113 36,113'],['Right arm','127,51 147,51 154,113 131,113'],['Left hand','34,115 59,115 55,138 30,138'],['Right hand','131,115 156,115 160,138 135,138'],['Left leg','69,131 92,131 90,210 64,210'],['Right leg','98,131 121,131 126,210 100,210'],['Left foot','63,212 90,212 90,226 57,226'],['Right foot','100,212 127,212 133,226 100,226']];
    const active=coverage.split(', ').map(v=>v.toLowerCase());
    return `<figure class="coverage-figure"><svg viewBox="0 0 190 236" role="img" aria-label="Protected body zones: ${esc(coverage)}">${zones.map(([name,points])=>`<polygon points="${points}" class="${active.includes(name.toLowerCase())?'covered':''}"><title>${esc(name)}: ${active.includes(name.toLowerCase())?'covered':'not covered by this item'}</title></polygon>`).join('')}</svg><figcaption><strong>Body-zone coverage</strong>${states.length>1?`<label>Clothing state<select data-coverage-state="${esc(t.id)}">${states.map(s=>`<option value="${esc(s.id)}" ${selected?.id===s.id?'selected':''}>${esc(s.label)}</option>`).join('')}</select></label>`:''}<p>${esc(coverage)}</p><small>Uninjured item. Face, eyes and other precise zones are listed in the text. Coverage does not show a damage percentage.</small></figcaption></figure>`;
  }
  function storageGridHTML(groups){
    const facts=groups.find(g=>g.id==='container')?.facts||[],read=key=>Number(facts.find(f=>f.property===key)?.value),rows=read('screen_max_rows'),columns=read('screen_max_columns');
    if(!Number.isInteger(rows)||!Number.isInteger(columns)||rows<1||columns<1||rows>20||columns>20)return '';
    return `<figure class="storage-figure"><div class="storage-grid" style="grid-template-columns:repeat(${columns},1fr)" aria-hidden="true">${'<span></span>'.repeat(rows*columns)}</div><figcaption><strong>${columns} × ${rows} storage grid</strong><p>Items take different amounts of space. Size and insertion restrictions still apply.</p></figcaption></figure>`;
  }
  // Everything about an entry is on its page: the panel has the main numbers, this has the rest. Nothing to open.
  const DULL=new Set(['has_item_quality','grid','screen_max_rows','screen_max_columns','armor','body_parts_covered','description','taste_description','water_drain_rate','bitesize','bite_consumption','amount_per_transfer_from_this']);
  const dull=(f,shown)=>DULL.has(f.property)||shown.has(f.label+'|'+f.value)||f.value===''||f.property==='item_quality'&&/^Standard/.test(f.value)||/^(un)?equip_delay/.test(f.property)&&parseFloat(f.value)<=.1||f.property==='max_items'&&+f.value>=1000||f.property==='max_combined_w_class'&&+f.value>=1000;
  const factRows=rows=>rows.length?`<dl class="detail-facts">${rows.map(f=>`<div><dt>${esc(f.label)}</dt><dd>${f.topicId?link(f.topicId,f.value):esc(String(f.value).replace(/^([A-Z][a-z]+) \(-?\d\)$/,'$1'))}</dd></div>`).join('')}</dl>`:'';
  const GROUP_NAMES={'Handling & durability':'Handling','Food & contents':'As food','Container & storage':'As a container','Liquid effects & composition':'When drunk'};
  const DULL_NOTES=/^(Item size is|Capacity is in|A tool action-time|These are the initial source|Times are the base|Liquid definitions|Damage is the base)/;
  const ATTACK=[['Armor damage channel','Type'],['Damage multiplier','Damage'],['Penetration tier','Penetration'],['Reach (tiles)','Reach'],['Base click cooldown','Cooldown'],['Swing delay','Swing time'],['Base charge','Charge']];
  function attacksHTML(g){
    const read=(a,label)=>a.facts?.find(f=>f.label===label)?.value,known=g.attacks.filter(a=>a.facts?.length);
    // a column where nothing stands out ("reach 1" on every row) only adds noise
    const columns=ATTACK.filter(([label])=>known.some(a=>read(a,label)!=null&&!(label==='Damage multiplier'&&+read(a,label)===1)&&!(label==='Reach (tiles)'&&read(a,label)==='1')&&!(label==='Base charge'&&parseFloat(read(a,label))<.1)));
    const cell=(a,label)=>{const v=read(a,label);return v==null?'—':label==='Damage multiplier'?'×'+v:label==='Reach (tiles)'?v+(v==='1'?' tile':' tiles'):v;};
    return `<div class="attack-wrap" tabindex="0" role="region" aria-label="${esc(g.title)}"><table class="attacks"><thead><tr><th scope="col">Attack</th>${columns.map(([,name])=>`<th scope="col">${name}</th>`).join('')}</tr></thead><tbody>${g.attacks.map(a=>`<tr><th scope="row">${esc(a.name)}${a.gap?' <small>(numbers not known)</small>':''}</th>${columns.map(([label])=>`<td>${esc(cell(a,label))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  function detailsHTML(t,shown=new Set(),reference=[]){
    const groups=t.itemProperties?.useCases||[],blocks=[],wide=[];
    // the entry's own facts, such as what a potion heals; the recipe above already gives its skill and yield
    const own=reference.filter(f=>!dull(f,shown)&&!(core.recipeRoutes(t).length&&/ required$|^Batch yield$/.test(f.label)));
    if(own.length)wide.push(`<div class="detail-wide">${factRows(own).replace('detail-facts','detail-facts detail-said')}</div>`);
    const eaten=groups.some(g=>g.id==='food');
    for(const g of groups){
      // every food technically holds liquid and can be slapped at someone
      if(eaten&&(g.id==='weapon'||g.attacks?.length||g.id==='container'&&!g.facts.some(f=>/^(screen_max_rows|possible_transfer_amounts)$/.test(f.property))))continue;
      const rows=(g.facts||[]).filter(f=>!dull(f,shown)),note=g.note&&!DULL_NOTES.test(g.note)?`<p class="detail-note">${esc(g.note)}</p>`:'';
      if(g.attacks?.length)wide.push(`<div class="detail-wide"><h3>${esc(g.title)}</h3>${attacksHTML(g)}${factRows(rows)}</div>`);
      else if(rows.length)blocks.push(`<div class="detail-block"><h3>${g.topicId?link(g.topicId,g.title):esc(GROUP_NAMES[g.title]||g.title)}</h3>${factRows(rows)}${note}</div>`);
    }
    const value=propertiesHTML(t,shown);if(value)blocks.push(value);
    return blocks.length||wide.length?`<section class="details"><h2>Details</h2>${wide.join('')}${blocks.length?`<div class="detail-grid">${blocks.join('')}</div>`:''}</section>`:'';
  }
  function specificationsHTML(t,reference=[]){
    if(t.section!=='items'&&t.kind!=='spell')return '';
    const groups=t.itemProperties?.useCases||[];
    if(!groups.length&&t.kind==='spell')return `<section class="item-specifications"><h2>Casting at a glance</h2>${factsHTML((t.facts||[]).filter(f=>['Cost','Charge time','Cooldown','Range','How it is cast','Stamina cost'].includes(f.label)).slice(0,6))}</section>`;
    if(!groups.length&&['Weapons','Clothing & armor','Tools & stations'].includes(t.category)&&!t.origin&&!reference.length)return '<p class="preparation-gap">The guide has no statistics for this one yet.</p>';
    return detailsHTML(t,new Set(),reference);
  }
  // what the value, quality and shelf life of an item depend on, in one sentence each
  const CONDITIONS=[[/^Sale prices vary by/,''],[/^Approximate time from a newly created/,'Shelf life counts from when it is made. Tables halve the decay; chests, platters and cooling tables stop it.'],
    [/^What the game says on examine|^What a normal tongue/,''],[/^A snack and a great snack do not stack/,'Only the best snack and the best meal effect count, but one of each can be active. Nobles get nothing from food below Fine.'],
    [/^An untapped keg is worth/,'Tapping the keg or opening a bottle drops its price to zero. Aging does not change the price.'],[/^(Liquid definitions|Drink-quality rating|Brewing duration|Initial brewed reagent)/,'']];
  function propertiesHTML(t,shown=new Set()){
    if(t.section!=='items')return '';
    const p=t.itemProperties||{},b=p.brewing,rows=[],add=(label,value)=>{if(value&&!unknownValue.test(value)&&!shown.has(label+'|'+value))rows.push({label,value});};
    const outcome=p.shelfLife?.outcome;
    if(outcome?.name)add('When time runs out it becomes',outcome.name+(outcome.shelfLife?.label?' · '+outcome.shelfLife.label:''));
    if(b){
      const told=core.recipeRoutes(t).some(r=>r.method==='Brewing'); // the recipe above gives both
      if(!told)add('Batch',`${b.bottles} bottles`);
      if(!told&&b.brewSeconds!=null)add('Brewing time',b.brewSeconds%60?b.brewSeconds+' seconds':b.brewSeconds/60+(b.brewSeconds===60?' minute':' minutes'));
      for(const a of b.ageTimes||[])add('Aged '+Math.round(a.seconds/60)+' minutes',a.name||'');
      if(b.barrelValue!=null)add('Finished untapped keg',b.barrelValue+' mammons');
      if(b.bottleValue!=null)add('Sealed bottle',b.bottleValue+' mammons');
    }
    const said=[p.shelfLife,p.quality,p.portion,p.eatEffect,p.value,b].filter(Boolean).flatMap(f=>[].concat(f.conditions||[]));
    const notes=[...new Set(said.map(c=>{const short=CONDITIONS.find(([start])=>start.test(c));return short?short[1]:c;}).filter(Boolean))];
    if(!rows.length&&!notes.length)return '';
    return `<div class="detail-block item-properties"><h3>${b?'Brewing & value':p.shelfLife||p.eatEffect?'Keeping, serving & value':'Value'}</h3>${factRows(rows)}${notes.map(n=>`<p class="detail-note">${esc(n)}</p>`).join('')}</div>`;
  }
  // The side panel: what a player checks at a glance, in the same place on every entry.
  const CASTING=['Cost','Charge time','Cooldown','Range','How it is cast','Stamina cost'];
  function groupedFacts(facts,titled=new Map()){
    const rows=[];for(const f of facts){const last=rows.at(-1);if(last?.label===f.label)last.values.push(f);else rows.push({label:f.label,values:[f]});}
    const value=f=>f.html?f.html:f.topicId?link(f.topicId,f.value):titled.has(String(f.value).toLowerCase())?link(titled.get(String(f.value).toLowerCase()),f.value):esc(f.value);
    return rows.length?`<dl class="infobox-facts">${rows.map(r=>`<div><dt>${esc(r.values.length>1&&!/s$/.test(r.label)?r.label+'s':r.label)}</dt><dd>${r.values.map(value).join(' · ')}</dd></div>`).join('')}</dl>`:'';
  }
  function infoboxHTML(t,reference=[],titled=new Map(),shown=new Set()){
    if(t.section==='guides'){
      const parts=(t.sections||[]).map((s,i)=>[s.title,i]).filter(([title])=>title);
      return parts.length>2?`<nav class="item-infobox" aria-label="On this page"><h3>On this page</h3><ol class="jump-list">${parts.map(([title,i])=>`<li><button data-jump="part-${i}">${esc(title)}</button></li>`).join('')}</ol></nav>`:'';
    }
    if(t.section==='sources')return '';
    const item=t.section==='items',groups=t.itemProperties?.useCases||[],all=groups.flatMap(g=>g.facts||[]),lead=t.itemInfo?.description?.text;
    const rows=[],add=f=>{if(f&&f.value!==lead&&!rows.some(r=>r.label===f.label)){rows.push(f);shown.add(f.label+'|'+f.value);}};
    if(groups.length)core.itemSummary(t).facts.filter(f=>f.property!=='body_parts_covered'&&!/^screen_max_/.test(f.property)).forEach(add); // both are drawn below
    const armor=all.find(f=>f.property==='armor');
    if(armor){
      // most protection values are 1–5, so six pips keep every armour on the same scale; the number stays beside them
      const kinds=String(armor.value).split(';').map(x=>x.trim().split(/:\s*/)).filter(([k,v])=>k&&+v>0);
      add({label:'Protection',value:kinds.map(([k,v])=>k+' '+v).join(', '),html:`<span class="protection">${kinds.map(([k,v])=>`<span class="protection-row"><span>${esc(k[0].toUpperCase()+k.slice(1))}</span><span class="pips" aria-hidden="true">${[1,2,3,4,5,6].map(i=>`<i${i<=+v?' class="on"':''}></i>`).join('')}</span><b>${esc(v)}</b></span>`).join('')}</span>`});
    }
    add(all.find(f=>f.property==='slot_flags'));
    if(item){
      const r=core.recipeRoutes(t)[0],req=r?.requirements||[],skill=req.map(x=>x.match(/^Skill: (.+)/)?.[1]).find(Boolean),level=req.map(x=>x.match(/^Recipe difficulty: (.+)/)?.[1]).find(Boolean);
      if(skill)add({label:'Made with',value:skill+(level&&level!=='0'?` (${['','novice','apprentice','journeyman','expert','master','legendary'][level]||level})`:'')});
      const p=t.itemProperties,known=v=>v&&!unknownValue.test(v);
      if(known(p?.value?.label))add({label:'Base value',value:p.value.label.replace(/ base value$/,'')});
      if(known(p?.shelfLife?.label)&&!rows.some(r=>r.value===p.shelfLife.label))add({label:'Shelf life',value:p.shelfLife.label});
      if(known(p?.quality?.label)&&!rows.some(r=>r.value===p.quality.label))add({label:p?.brewing?'Drink quality':'Quality',value:p.quality.label});
      if(p?.portion)add({label:'Meal size',value:p.portion.label});
      if(p?.taste)add({label:'Tastes of',value:p.taste.label});
      if(p?.eatEffect)add({label:'When eaten',value:p.eatEffect.label});
    }
    // a reference entry's facts are its at-a-glance view; casting costs lead for spells
    const facts=item?[]:[...reference.filter(f=>CASTING.includes(f.label)),...reference.filter(f=>!CASTING.includes(f.label))];
    const worn=t.sections?.find(s=>s.title==='While worn'),does=t.sections?.find(s=>s.title==='What it does');
    const coverage=coverageHTML(t,groups),storage=storageGridHTML(groups);
    if(!rows.length&&!facts.length&&!worn&&!does&&!coverage&&!storage)return '';
    const block=(title,s)=>s?`<h3>${title}</h3>${groupedFacts(s.facts||[])}${guideLinks(s.links)}`:'';
    return `<aside class="item-infobox" aria-label="${esc(t.title)} at a glance">${groupedFacts(rows)}${groupedFacts(facts,titled)}${block('While worn',worn)}${block('What it does',does)}${coverage}${storage}</aside>`;
  }
  function sourceHTML(t){return `<details class="source-details"><summary>Sources, original text & version notes</summary><p>${esc(statusNames[t.status]||t.status)} · Reviewed ${esc(data.updated)}</p>${(t.gaps||[]).map(g=>`<p class="source-gap">${esc(g)}</p>`).join('')}<ul>${(t.sources||[]).map(s=>`<li><a href="${esc(core.safeURL(s.url))}" target="_blank" rel="noopener noreferrer">${esc(s.title)} ↗</a><small>${esc(s.note||'')}</small></li>`).join('')}</ul>${(t.sourceRows||[]).map(r=>`<details><summary>${esc(r.sheet)} · row ${r.row}</summary>${factsHTML(r.cells.map(c=>({label:c.cell,value:c.text})))}</details>`).join('')}${t.rows?`<details><summary>Original rows (${t.rows.length})</summary>${t.rows.map(r=>`<details><summary>Row ${r.row} · ${esc(r.cells[0]?.text.slice(0,60))}</summary>${factsHTML(r.cells.map(c=>({label:c.cell,value:c.text})))}</details>`).join('')}</details>`:''}</details>`;}
  const selectedRoutes=new Map(),openFolds=new Set(),routeFilters=new Map(),selectedChoices=new Map(),selectedCoverage=new Map(),detailLoads=new Map();
  async function loadTopic(id) {
    id=resolve(id);const bundle=data.detailBundles?.[id];
    if(!bundle||byId.get(id)?.detailLoaded)return byId.get(id);
    if(!detailLoads.has(bundle))detailLoads.set(bundle,new Promise((yes,no)=>{
      const script=document.createElement('script');script.src=new URL(bundle+(data.contentVersion?'?v='+data.contentVersion:''),location.href).href;
      script.onload=()=>{for(const [key,value] of Object.entries(globalThis.GUIDE_TOPIC_DETAILS||{})){if(byId.get(key)?.detailLoaded)continue;const merged=core.indexTopics([{...byId.get(key),...value,detailLoaded:true}])[0];byId.set(key,merged);}yes();};
      script.onerror=()=>{detailLoads.delete(bundle);script.remove();no(Error('This entry could not be opened. Keep the details folder beside the guide and try again.'));};document.head.append(script);
    }));
    await detailLoads.get(bundle);return byId.get(id);
  }
  function ingredientCard(group,key='') {
    const choice=selectedChoices.get(key),shown=choice?group.options.filter(o=>o.id===choice):group.options;
    return `<li class="diagram-group">${group.options.length>1?`<p class="diagram-label">${esc(group.label)} <span>choose one</span></p><label class="ingredient-choice">Use<select data-ingredient-choice="${esc(key)}"><option value="">Choose for totals…</option>${group.options.map(o=>`<option value="${esc(o.id||'')}" ${o.id===choice?'selected':''}>${esc(o.name||byId.get(o.id)?.title||'Unresolved input')}</option>`).join('')}</select></label>`:''}<div class="diagram-options">${shown.map(o=>{
      const t=byId.get(resolve(o.id));
      return t?`<details class="ingredient-card" data-prerequisite="${esc(t.id)}"><summary>${image(t)}<span>${esc(group.options.length===1?group.label:o.name||t.title)}${t.how?`<small>${esc(t.how)}</small>`:''}</span></summary><div class="prerequisite-content"><p>Opening preparation…</p></div></details>`:`<div class="ingredient-card unresolved">${esc(group.options.length===1?group.label:o.name||'Unresolved ingredient')}</div>`;
    }).join('')}</div></li>`;
  }
  function equipmentHTML(tools){return tools?.length?`<div class="equipment-strip"><strong>Tools (not used up)</strong><div>${tools.map(tool=>{const target=byId.get(tool.id);return target?chipHTML(target):`<span>${esc(tool.name||'Unresolved equipment')}</span>`;}).join('')}</div></div>`:'';}
  // the first workplace requirement labels the arrow; skill and difficulty lines stay in the facts
  const station=r=>(r.requirements||[]).filter(x=>!/^(Skill|Recipe difficulty):| skill$/.test(x)).slice(0,2).join(' · ');
  // "1 steel bar" twice reads as one "2 steel bar"; groups with a choice keep their own row
  function mergedGroups(groups){
    const out=[];
    groups.forEach((g,index)=>{
      if(g.tool)return;
      const m=g.options.length===1&&String(g.label).match(/^(\d+(?:\.\d+)?) (.+)$/),same=m&&out.find(([o])=>o.options.length===1&&o.options[0].id===g.options[0].id&&o.unit===m[2]);
      if(same){same[0].count+=+m[1];same[0].label=`${+same[0].count.toFixed(2)} ${m[2]}`;}
      else out.push([m?{...g,count:+m[1],unit:m[2]}:g,index]);
    });
    return out;
  }
  function recipePanelHTML(t,compact=false) {
    const routes=core.recipeRoutes(t),r=routes.find(r=>r.id===selectedRoutes.get(t.id))||routes[0];
    if(!r||!r.steps.length&&!r.groups.length&&!r.requirements.length)return '';
    const s=core.routeSummary(t,r),chips=new Set((r.tools||[]).filter(tool=>byId.get(tool.id)).map(tool=>String(tool.name||byId.get(tool.id).title).replace(/ \([^()]*\)$/,'').toLowerCase()));
    const needs=s.tools.filter(x=>(compact||!/^(Skill|Recipe difficulty):/.test(x))&&!chips.has(x.toLowerCase())).map(x=>x[0].toUpperCase()+x.slice(1)).join(' · ');
    const facts=[...(needs||!chips.size?[{label:'Tools & requirements',value:needs||'Not specified'}]:[]),...(/^(1 item\(s\)|Not stated)$/.test(s.yield)?[]:[{label:'Yield',value:s.yield}]),...(/^Not fixed/.test(s.time)?[]:[{label:'Preparation time',value:s.time}])];
    return `<section class="recipe-panel" data-recipe-panel="${esc(t.id)}" ${compact?'data-compact-prerequisite="true"':''}><div class="recipe-panel-heading"><h2>${compact?esc(t.title):'Preparation'}</h2>${routes.length<2&&r.name&&r.name!==t.title?`<span>${esc(r.name)}</span>`:''}</div>${routes.length>1?routePickerHTML(t,routes,r):''}${compact?factsHTML(facts.filter(f=>f.label==='Yield')):factsHTML(facts)}${equipmentHTML(r.tools||[])}${r.groups.filter(g=>!g.tool).length?`<div class="recipe-diagram" aria-label="Ingredients and result"><ul class="diagram-inputs">${mergedGroups(r.groups).map(([g,index])=>ingredientCard(g,t.id+':'+r.id+':'+index)).join('')}</ul><div class="diagram-step" aria-hidden="true"><span class="diagram-arrow"></span>${station(r)?`<small>${esc(station(r))}</small>`:''}</div><div class="diagram-result">${image(t)}<strong>${esc(t.title)}</strong></div></div>`:''}<div class="recipe-instructions"><h3>Steps</h3>${r.steps.length?writtenSteps(r.steps):'<p>Preparation steps are missing for this route.</p>'}</div>${r.gaps.map(g=>`<p class="preparation-gap">${esc(g)}</p>`).join('')}</section>`;
  }
  const compared=[];
  const comparable=t=>t.section==='items'&&['weapon','armor'].includes(core.itemSummary(t).primary)&&(t.itemProperties?.useCases||[]).length;
  // main routes as buttons; salvage ("Smelt ...") and long lists fold behind a filter, so 400 routes stay readable
  function routePickerHTML(t,routes,r){
    const label=(v,i)=>esc(v.name.replace(/^Smelt /,''))+(routes.filter(x=>x.name===v.name).length>1?' '+(i+1):'');
    const button=(v,i,words='')=>`<li ${words&&!v.name.toLowerCase().includes(words)?'hidden':''}><button type="button" data-route-pick="${esc(t.id)}" data-route="${esc(v.id)}" aria-pressed="${v.id===r.id}">${label(v,i)}</button></li>`;
    const salvage=v=>/^Smelt /.test(v.name),all=routes.map((v,i)=>[v,i]),main=all.filter(([v])=>!salvage(v));
    const folds=[[all.filter(([v])=>salvage(v)),'Recover from other items','salvage'],[main.slice(8),'More routes','more']].filter(([list])=>list.length);
    return `<div class="route-picker" role="group" aria-label="Recipe route">${main.length?`<ul class="route-buttons">${main.slice(0,8).map(([v,i])=>button(v,i)).join('')}</ul>`:''}${folds.map(([list,name,kind])=>{const key=t.id+':'+kind,current=list.find(([v])=>v.id===r.id),words=(routeFilters.get(key)||'').toLowerCase().trim();return `<details class="route-fold" data-route-fold="${esc(key)}" ${openFolds.has(key)?'open':''}><summary>${name} (${list.length})${current?` · <b>${esc(current[0].name.replace(/^Smelt /,''))}</b>`:''}</summary>${list.length>8?`<input type="search" data-route-filter placeholder="Filter ${list.length} routes" aria-label="Filter routes" value="${esc(routeFilters.get(key)||'')}">`:''}<ul class="route-buttons">${list.map(([v,i])=>button(v,i,words)).join('')}</ul></details>`;}).join('')}</div>`;
  }
  function actionsHTML(t,compact){
    return `<div class="entry-actions"><button data-copy-link="${esc(t.id)}">Copy link</button>${t.section==='items'&&core.recipeRoutes(t).length?`<button data-copy-recipe="${esc(t.id)}">Copy recipe</button>`:''}${comparable(t)?`<button data-compare="${esc(t.id)}" aria-pressed="${compared.includes(t.id)}">${compared.includes(t.id)?'Comparing':'Compare'}</button>`:''}</div>`;
  }
  function reportHTML(t){
    const report=`https://github.com/NaruRazvedka/ratwood-companion/issues/new?title=${encodeURIComponent('Mistake in '+t.title)}&body=${encodeURIComponent(`Entry: ${t.title} (${t.id})\n\nWhat is wrong:\n\nWhat the game does instead (a source link helps):\n`)}`;
    return `<p class="entry-foot"><a class="report-link" href="${esc(report)}" target="_blank" rel="noopener noreferrer">Report a mistake ↗</a></p>`;
  }
  function compareHTML(){
    const topics=compared.map(id=>byId.get(id)).filter(Boolean),rows=topics.map(t=>core.itemSummary(t).facts);
    const labels=[...new Set(rows.flat().map(f=>f.label))];
    return `<article class="entry compare-view" id="guide-content" tabindex="-1"><div class="entry-path"><button data-back>← Back</button><span>Compare gear</span></div><h1>Compare gear</h1>${topics.length<2?'<p class="empty">Add at least two weapons or armor pieces with their Compare button.</p>':''}<div class="compare-table" style="--columns:${topics.length}"><div class="compare-row compare-head"><span></span>${topics.map(t=>`<span>${image(t)}${link(t.id)}<button data-compare="${esc(t.id)}" aria-label="Remove ${esc(t.title)}">×</button></span>`).join('')}</div>${labels.map(label=>`<div class="compare-row"><span>${esc(label)}</span>${rows.map(r=>`<span>${esc(r.find(f=>f.label===label)?.value??'—')}</span>`).join('')}</div>`).join('')}</div></article>`;
  }
  async function copy(text,done){try{await navigator.clipboard.writeText(text);notice(done);}catch{notice('Copying is blocked here. '+text);}}
  function acquisitionHTML(t){
    const rows=(t.acquisition||[]).filter(a=>!a.topicId||visible(byId.get(a.topicId)));
    if(!rows.length)return '';
    const one=a=>{const title=a.title[0].toUpperCase()+a.title.slice(1);return (a.topicId?link(a.topicId,title):esc(title))+(a.note?` <small>${esc(a.note)}</small>`:'');};
    const groups=new Map();for(const a of rows){if(!groups.has(a.how))groups.set(a.how,[]);groups.get(a.how).push(a);}
    return [...groups].map(([how,list])=>`<div><dt>${esc(how)}</dt><dd>${list.slice(0,12).map(one).join(' · ')}${list.length>12?`<details><summary>${list.length-12} more</summary>${list.slice(12).map(one).join(' · ')}</details>`:''}</dd></div>`).join('');
  }
  function originHTML(t){
    if(t.origin)return `<div class="preparation-gap"><p>${esc(t.origin.text)}</p>${t.origin.topicIds?`<div class="chips">${t.origin.topicIds.filter(id=>visible(byId.get(id))).map(id=>chipHTML(byId.get(id))).join('')}</div>`:''}</div>`;
    const audit=t.recipeAudit;
    // where to get it, or a place on the map, already answers the question
    return !audit||audit.state==='source-procedure'||/^No recipe/.test(audit.note)&&(t.acquisition?.length||t.foundIn||t.mapFind)?'':`<p class="preparation-gap">${esc(audit.note)}</p>`;
  }
  function whereHTML(t){
    const place=p=>esc(p[0].toUpperCase()+p.slice(1));
    const found=t.foundIn?`<div><dt>Found in</dt><dd>${t.foundIn.map(place).join(', ')}${t.foundInMore?` and ${t.foundInMore} more place${t.foundInMore>1?'s':''}`:''}</dd></div>`:'';
    const rows=(t.section==='items'?acquisitionHTML(t):'')+found;
    if(!rows&&!t.mapFind)return '';
    return `<section class="where"><div class="where-head"><h2>${t.section==='items'?'Where to get it':'Where to find it'}</h2>${t.mapFind?mapButton(t.mapFind,'Show on the map'):''}</div>${rows?`<dl class="where-facts">${rows}</dl>`:''}</section>`;
  }
  function relationshipsHTML(t){
    const names={obtainedFrom:'Obtained from / prepared with',equipment:'Required equipment',usedIn:'Used in',system:'System guide'},groups=t.relationships;
    if(!groups)return '';
    const shown=new Set(core.recipeRoutes(t).flatMap(r=>[...r.groups.flatMap(g=>g.options.map(o=>o.id)),...(r.tools||[]).map(x=>x.id)]).filter(Boolean).map(resolve));
    return Object.entries(names).map(([key,label])=>{const ids=(groups[key]||[]).filter(id=>visible(byId.get(id))&&!(key!=='usedIn'&&key!=='system'&&shown.has(resolve(id))));return ids.length?`<div class="more-block"><h3>${label}</h3><div class="chips">${ids.map(id=>chipHTML(byId.get(id))).join('')}</div></div>`:'';}).join('');
  }
  // "Granted trait" ×11 becomes one "Granted traits" row of links
  function referenceHTML(facts,titled){
    const rows=[];for(const f of facts){const last=rows.at(-1);if(last?.label===f.label)last.values.push(f.value);else rows.push({label:f.label,values:[f.value]});}
    const value=v=>titled.has(String(v).toLowerCase())?link(titled.get(String(v).toLowerCase()),v):esc(v);
    return `<dl class="compact-facts">${rows.map(r=>`<div><dt>${esc(r.values.length>1&&!/s$/.test(r.label)?r.label+'s':r.label)}</dt><dd>${r.values.map(value).join(' · ')}</dd></div>`).join('')}</dl>`;
  }
  // guides name the stations, tools and ingredients they use; titles resolve to entries at render time
  const byTitle=new Map(topics.map(t=>[t.title.toLowerCase(),t.id]));
  // renamed entries keep their old name as an alias, so links written with it still resolve
  for(const t of topics)for(const a of t.aliases||[])if(!byTitle.has(String(a).toLowerCase()))byTitle.set(String(a).toLowerCase(),t.id);
  const linkIds=names=>[...new Set((names||[]).map(n=>byTitle.get(String(n).toLowerCase())).filter(id=>id&&visible(byId.get(id))))];
  const guideLinks=names=>{const ids=linkIds(names);return ids.length?`<div class="chips guide-links">${ids.map(id=>chipHTML(byId.get(id))).join('')}</div>`:'';};
  // one small button per thing the map can show; the map opens on it
  const mapButton=(name,label,onMap)=>`<a class="map-button${label?' map-button-labelled':''}" href="../map/#find/${encodeURIComponent(name)}${onMap?'/'+onMap:''}" ${label?'':'title="Show on the map" aria-label="Show on the map"'}><svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" fill-rule="evenodd" d="M1 2h5v11h-5zm1 1v9h3v-9zM6 4h5v11h-5zm1 1v9h3v-9zM11 2h4v11h-4zm1 1v9h2v-9z"/><path fill="currentColor" opacity=".45" d="M7 5h3v9h-3z"/></svg>${label?`<span>${esc(label)}</span>`:''}</a>`;
  function yieldsHTML(y){
    const part=name=>{const id=byTitle.get(name.toLowerCase()),t=id&&byId.get(id);return t&&visible(t)?`<a href="${route(t.id)}" data-topic="${esc(t.id)}">${image(t)}<span>${esc(t.title)}</span></a>`:`<span>${esc(name)}</span>`;};
    return `<table class="yields"><thead><tr><th scope="col">Part</th>${y.columns.map(c=>`<th scope="col">${esc(c)}</th>`).join('')}</tr></thead><tbody>${y.parts.map(r=>`<tr><th scope="row">${part(r.name)}</th>${r.counts.map(c=>`<td>${c.n?'×'+esc(c.n):'—'}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }
  // Places: one map at a time, since Rockhill and Dun World share region names
  let placeMap='dun_world';
  const MAP_NAMES={dun_world:'Dun World',rockhill:'Rockhill','':'Other places'};
  const onPlaceMap=p=>placeMap==='all'||(placeMap?(p.maps||[]).includes(placeMap):!(p.maps||[]).length);
  function placeSwitchHTML(sections){
    const maps=[...new Set(sections.flatMap(s=>(s.places||[]).flatMap(p=>p.maps?.length?p.maps:[''])))].sort((a,b)=>(a==='')-(b==='')||(a==='dun_world'?-1:1));
    return maps.length>1?`<div class="place-switch" role="group" aria-label="Which map">${[...maps,'all'].map(m=>`<button type="button" data-place-map="${m}" aria-pressed="${placeMap===m}">${esc(MAP_NAMES[m]||'All')}</button>`).join('')}</div>`:'';
  }
  function sectionsHTML(sections,anchors=false){
    const switcher=(sections||[]).some(s=>s.places?.some(p=>p.maps))?placeSwitchHTML(sections):'';
    if(switcher)sections=sections.map(s=>s.places?{...s,places:s.places.filter(onPlaceMap)}:s).filter(s=>!s.places||s.places.length);
    return switcher+(sections||[]).map((s,i)=>s.collapsed?`<details class="guide-section reference-notes"><summary>${esc(s.title)} (${(s.facts||[]).length})</summary>${factsHTML(s.facts)}</details>`:`<section class="guide-section"${anchors?` id="part-${i}"`:''}><h2>${esc(s.title)}</h2>${s.text&&s.steps?.length?'':s.text?`<p>${esc(s.text)}</p>`:''}${(s.paragraphs||[]).map(p=>`<p>${esc(p)}</p>`).join('')}${s.places?`<ul class="place-grid">${s.places.map(p=>`<li><span class="place-name">${esc(p.name)}</span>${p.map?mapButton(p.map,'',p.maps?.includes(placeMap)?placeMap:p.maps?.length===1?p.maps[0]:''):''}${p.tags.length?`<span class="place-tags">${p.tags.map(t=>`<span class="place-tag${t.startsWith('No ')?' place-tag-off':''}">${esc(t)}</span>`).join('')}</span>`:''}</li>`).join('')}</ul>`:''}${s.yields?yieldsHTML(s.yields):''}${writtenSteps(s.steps)}${s.text&&s.steps?.length?`<p>${esc(s.text)}</p>`:''}${(s.groups||[]).map(g=>{const n=linkIds(g.links).length;return n?`<details class="role"><summary><span>${esc(g.name)}</span><small>${n}</small></summary>${guideLinks(g.links)}</details>`:'';}).join('')}${factsHTML(s.facts)}${guideLinks(s.links)}</section>`).join('');
  }
  function articleHTML(t,compact){
    const titled=new Map((t.related||[]).filter(id=>visible(byId.get(id))).map(id=>[byId.get(id).title.toLowerCase(),id]));
    const named=new Set((t.facts||[]).map(f=>String(f.value).toLowerCase()).filter(v=>titled.has(v)));
    const linked=new Set((t.sections||[]).flatMap(s=>[...(s.links||[]),...(s.groups||[]).flatMap(g=>g.links),...(s.yields?.parts||[]).map(p=>p.name)]).map(n=>String(n).toLowerCase()));
    const related=(t.related||[]).filter(id=>visible(byId.get(id))&&byId.get(id).section!=='sources'&&!named.has(byId.get(id).title.toLowerCase())&&!linked.has(byId.get(id).title.toLowerCase()));
    const specLabels=new Set((t.itemProperties?.useCases||[]).flatMap(g=>(g.facts||[]).map(f=>f.label.toLowerCase())));
    const reference=(t.facts||[]).filter(f=>!/^Process$|^Ingredient(?: \d+)?$/.test(f.label)&&!specLabels.has(f.label.toLowerCase()));
    const item=t.section==='items',shown=new Set(),box=infoboxHTML(t,reference,titled,shown);
    // names told apart by readability.cjs carry their tags in brackets; show them under the name
    const tags=t.tagged&&t.title.match(/^(.*\S) \(([^()]+)\)$/),name=tags?tags[1]:t.title;
    const inPanel=s=>box&&(s.title==='While worn'||s.title==='What it does');
    const body=whereHTML(t)+(item
      ?recipePanelHTML(t)+sectionsHTML(t.sections?.filter(s=>s.title==='Use'))+equipmentHTML(t.stationTools)+(box?detailsHTML(t,shown,reference):specificationsHTML(t,reference))
      :(box?detailsHTML(t,shown):specificationsHTML(t))+writtenSteps(t.steps));
    const gaps=(t.gaps||[]).filter(g=>!/^No recipe is listed|^The guide does not know where/.test(g)&&!core.recipeRoutes(t).some(r=>r.gaps.includes(g)));
    const specialty=id=>t.kind==='role'&&/ \(specialty\)$/.test(byId.get(id).title),specialties=related.filter(specialty),others=related.filter(id=>!specialty(id));
    const chipRow=(title,ids)=>ids.length?`<div class="more-block"><h3>${title}</h3><div class="chips">${ids.map(id=>chipHTML(byId.get(id))).join('')}</div></div>`:'';
    const more=[
      item?itemInfoHTML(t):'',
      !item&&!box&&reference.length?`<div class="more-block"><h3>Details</h3>${referenceHTML(reference,titled)}</div>`:'',
      t.pitfalls?.length?`<div class="more-block"><h3>Important notes</h3><ul>${t.pitfalls.map(p=>`<li>${esc(p)}</li>`).join('')}</ul></div>`:'',
      gaps.length?`<div class="more-block"><h3>What is still uncertain</h3>${gaps.map(g=>`<p>${esc(g)}</p>`).join('')}</div>`:'',
      relationshipsHTML(t),
      t.relationships?'':chipRow('Specialties',specialties)+chipRow('Related',others),
      t.section==='guides'?`<div class="more-block"><h3>Further reading</h3><p><a href="https://wiki.ratwood.rip/index.php?search=${encodeURIComponent(t.title)}" target="_blank" rel="noopener noreferrer">Search the Ratwood wiki for ${esc(t.title)} ↗</a></p></div>`:''
    ].join('');
    const tome=['Spells & abilities','Potions','Alchemy','Alchemy ingredients','Alchemy products'].includes(t.category);
    return `<article class="entry ${compact&&item?'floating-recipe':''} ${box?'with-infobox':''} ${tome?'tome':''}" id="guide-content" tabindex="-1"><div class="entry-path"><button data-back>← Back to results</button><span>${esc(t.category)}</span>${t.status==='historical'?'<span class="historical-label">Historical</span>':''}</div><div class="entry-title">${item||(t.kind==='creature'||t.kind==='spell')&&t.sprite?`<button class="inspect-sprite" data-inspect-sprite="${esc(t.id)}" aria-label="Enlarge ${esc(t.title)} image">${image(t)}</button>`:''}<div class="entry-name"><h1>${esc(name)}</h1>${tags?`<p class="entry-tags">${esc(tags[2].split(/,\s*/).join(' · '))}</p>`:''}</div><button class="bookmark" data-bookmark="${esc(t.id)}" aria-label="${bookmarks.has(t.id)?'Remove bookmark':'Bookmark topic'}" aria-pressed="${bookmarks.has(t.id)}">${bookmarks.has(t.id)?'★':'☆'}</button>${actionsHTML(t,compact)}</div>${box?`<div class="infobox-rail">${box}</div>`:''}${t.reviewFlag?`<p class="review-flag"><strong>May be out of date.</strong> The game has changed since parts of this page were last checked by hand.</p>`:''}${t.kind==='creature'&&t.summary?gameText(t.summary):t.summary&&!(item&&t.itemInfo?.description?.text)?`<p class="entry-summary">${esc(t.summary)}</p>`:''}
    ${item?itemLeadHTML(t):''}
    ${t.availability?`<aside class="availability-note"><strong>${esc(t.availability.label)}</strong><p>${esc(t.availability.reason)}</p></aside>`:''}
    ${originHTML(t)}
    ${body}
    ${sectionsHTML((item?t.sections?.filter(s=>s.title!=='Use'):t.sections)?.filter(s=>!inPanel(s)),t.section==='guides')}
    ${more?`<section class="entry-more"><h2>More about this</h2><div class="more-grid">${more}</div></section>`:''}
    ${t.section==='sources'?sourceHTML(t):''}${reportHTML(t)}</article>`;
  }
  function mount(doc,host,{compact=false,initial=''}={}){
    const first=byId.get(resolve(initial));
    const state={section:first?.section||'items',scope:'',category:first?'':'Dishes',query:'',quality:'',method:'',skill:'',evidence:'',bookmarksOnly:false,id:first?.id||initial,limit:96,start:!first&&!initial,family:''};
    let catalogue=null,request=0,pendingBookmarks=null,lastResult=[],quickIndex=-1;
    const win=doc.defaultView||window;
    host.innerHTML=`<div class="menu-shell ${compact?'compact':''}"><aside class="menu-sidebar"><p class="eyebrow">FIELD GUIDE</p><div class="mode-nav">${Object.entries(modes).map(([id,name])=>`<button data-mode="${id}">${name}</button>`).join('')}</div><div class="category-list"></div><button class="saved-nav" data-saved>☆ Bookmarks <span>${bookmarks.size}</span></button><details class="bookmark-tools"><summary>Back up bookmarks</summary><button data-export-bookmarks>Export to file</button><button data-import-bookmarks>Import from file</button></details><button class="adult-toggle" data-adult-toggle aria-pressed="false">Show adult content <small>18+</small></button><a class="source-link" href="../credits.html">Credits & sources</a></aside><main class="menu-main"><div class="menu-search"><label><span aria-hidden="true">⌕</span><input type="search" aria-label="Search the whole guide" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="quick-results"><kbd>/</kbd></label><div class="quick-results" id="quick-results" role="listbox" aria-label="Top matches" hidden></div><button class="float-button" data-float>${compact?'↗ Full guide':'↗ Float guide'}</button></div><div class="mobile-modes">${Object.entries(modes).map(([id,name])=>`<button data-mode="${id}">${name}</button>`).join('')}</div><div class="mobile-bookmarks"><button data-saved>☆ Bookmarks</button><button data-export-bookmarks>Export bookmarks</button><button data-import-bookmarks>Import bookmarks</button></div><div class="mobile-categories"></div><p class="app-notice" role="status"></p><p class="search-status" role="status" aria-live="polite" aria-atomic="true"></p><div class="menu-view"></div></main></div>`;
    const q=s=>host.querySelector(s),view=q('.menu-view');
    const filterBar=doc.createElement('div');filterBar.className='recipe-filters';
    const filterLabels={quality:'Quality',method:'Preparation method',skill:'Required skill'};let filtersOpen=false;
        filterBar.innerHTML=Object.entries(filterLabels).map(([id,label])=>`<label>${label}<select data-filter="${id}" aria-label="${label}"></select></label>`).join('')+'<button data-clear-filters>Clear filters</button>';
    view.before(filterBar);
    function historyState(){return {ratwoodGuide:true,state:{...state},catalogue:catalogue&&{...catalogue,state:{...catalogue.state}},scroll:win.scrollY||0};}
    function saveHistory(push=false){if(compact)return;const h=historyState(),url=state.id?route(state.id):location.pathname+location.search;(push?history.pushState:history.replaceState)?.call(history,h,'',url);}
    function clearRoute(){saveHistory();}
    function tileHTML(t,label){return `<a class="item-tile" href="${route(t.id)}" data-topic="${esc(t.id)}" ${t.itemInfo?.description?.text?`title="${esc(t.itemInfo.description.text)}"`:''}>${t.kind==='creature'&&!t.sprite?'':image(t)}<span>${esc(label||t.title)}</span>${/poison/i.test(t.title)?'<em class="poison-mark">Poisoned</em>':''}${bookmarks.has(t.id)?'<small aria-label="Bookmarked">★</small>':''}</a>`;}
    // inside a family the shared name is the heading, so each tile shows only what differs
    const variantLabel=t=>(t.title.match(/\(([^()]+)\)$/)||t.title.match(/ with (.+)$/))?.[1]||t.title;
    function familyHTML(f){const poison=f.members.filter(t=>/poison/i.test(t.title)).length;const face=f.members.find(t=>t.sprite)||f.members[0];return `<button class="item-tile family-tile" data-family="${esc(f.family)}" aria-label="${esc(f.title)}, ${f.members.length} kinds">${face.kind==='creature'&&!face.sprite?'':image(face)}<span>${esc(f.title)}</span><small class="family-count">${f.members.length} kinds${poison?' · '+poison+' poisoned':''}</small></button>`;}
    // a category holding a single entry (Game updates, Places, most guides) opens that entry instead of a lone card
    const soleEntry=c=>{const list=c?topics.filter(t=>visible(t)&&t.section===state.section&&core.inCategory(t,c)):[];return list.length===1?list[0].id:'';};
    function listHTML(rows,section){return section==='items'||state.category==='Creatures'&&!state.query?`<div class="item-menu">${rows.map(t=>t.members?familyHTML(t):tileHTML(t,state.family&&!state.query?variantLabel(t):'')).join('')}</div>`:`<div class="guide-menu">${rows.map(t=>`<a href="${route(t.id)}" data-topic="${esc(t.id)}">${t.sprite?image(t):''}<span><strong>${esc(t.title)}</strong>${t.summary?`<small>${esc(t.summary)}</small>`:''}</span><span aria-hidden="true">↗</span></a>`).join('')}</div>`;}
    // character creation as sheets: one row per choice, sortable, with what it does in play
    const SHEETS={Vices:['Vice','Quirk points'],Quirks:['Quirk','Point cost'],Virtues:['Virtue','Triumph cost'],Statpacks:['Statpack','Group'],Skills:['Skill','Group'],Creatures:['Creature','Group']},STATS=['STR','PER','INT','CON','WIL','SPD','LCK'];
    let sheetSort={key:'',down:false};
    function sheetHTML(rows,category){
      const [name,second]=SHEETS[category],packs=category==='Statpacks',cols=packs?['title','group',...STATS]:category==='Skills'?['title','group','does','limit','best']:category==='Creatures'?['title','group','health','damage','speed','dodge','notices','drops']:['title','points','does'];
      const value=(t,c)=>c==='title'?t.title:packs?(c==='group'?t.sheet?.group:t.sheet?.stats?.[c]):t.sheet?.[c]||'';
      const num=v=>v===''&&packs?0:parseFloat(String(v).replace('−','-').replace('…',' ')); // a stat a pack leaves alone counts as 0
      const sorted=sheetSort.key&&cols.includes(sheetSort.key)?[...rows].sort((a,b)=>{const x=value(a,sheetSort.key),y=value(b,sheetSort.key),d=!isNaN(num(x))&&!isNaN(num(y))?num(x)-num(y):String(x).localeCompare(String(y));return sheetSort.down?-d:d;}):rows;
      const head=c=>`<th scope="col" aria-sort="${sheetSort.key===c?(sheetSort.down?'descending':'ascending'):'none'}"><button data-sheet-sort="${c}">${esc(c==='title'?name:c==='points'||c==='group'?second:c==='does'?'What it does':c==='limit'?'Training limit':c==='best'?'Starts best':{health:'Health',damage:'Damage per hit',speed:'Speed',dodge:'Dodge or parry',notices:'Notices you from',drops:'Butchering'}[c]||c)}</button></th>`;
      const cell=(t,c)=>c==='title'?`<th scope="row"${t.kind==='creature'?' class="with-sprite"':''}>${t.kind==='creature'&&t.sprite?image(t):''}${link(t.id)}${packs&&t.summary?`<small>${esc(t.summary)}</small>`:''}</th>`:`<td class="${STATS.includes(c)?'stat '+(String(value(t,c)).startsWith('+')?'up':String(value(t,c)).startsWith('−')?'down':''):c}">${esc(value(t,c))}</td>`;
      return `<div class="sheet-wrap"><table class="sheet ${packs?'statpacks':''}"><thead><tr>${cols.map(head).join('')}</tr></thead><tbody>${sorted.map(t=>`<tr>${cols.map(c=>cell(t,c)).join('')}</tr>`).join('')}</tbody></table></div>${packs?'<p class="section-description">Virtuous gives no stats; it lets you pick a virtue instead. Fated rolls each stat between −2 and +2.</p>':''}`;
    }
    // spells as the game offers them: a mage's aspects, a god's miracles, then role and creature abilities
    function schoolsHTML(rows){
      const kinds={'Major aspect':'Major aspects','Minor aspect':'Minor aspects','Class aspect':'Class aspects','Miracles':'Miracles','Arcane':'Other arcane spells','Other':'Other abilities'};
      const members=new Map();for(const t of rows)if(!t.groupHeading)members.set(t.group,[...(members.get(t.group)||[]),t]);
      return Object.entries(kinds).map(([kind,label])=>{const groups=(data.spellGroups||[]).filter(g=>g.kind===kind&&(members.has(g.name)||rows.some(t=>t.id===g.id)));if(!groups.length)return '';
        return `<section class="school-kind"><h2>${esc(label)}</h2>${groups.map(g=>{const list=members.get(g.name)||[];return `<details class="school" ${openGroups.has('school:'+g.name)?'open':''} data-group="school:${esc(g.name)}"><summary><strong>${esc(g.name)}</strong><small>${list.length?list.length+' '+(list.length===1?'spell':'spells'):'see its entry'}</small>${g.summary&&!/^An aspect with/.test(g.summary)?`<span>${esc(g.summary)}</span>`:''}</summary>${g.id?`<p class="school-about">${link(g.id,'About '+g.name)}</p>`:''}<ul>${list.map(t=>`<li>${t.sprite?image(t):''}<span>${link(t.id)}${t.summary?`<small>${esc(t.summary)}</small>`:''}</span></li>`).join('')}</ul></details>`;}).join('')}</section>`;}).join('');
    }
    // long lists grouped by what they are (data.groupOrders); creatures as picture tiles with their variants folded together
    const GROUPED={Traits:'trait','Effect traits':'trait','Status effects':'effect',Heartbeasts:'entry',Creatures:'creature'};
    let creatureTable=false;
    const creatureSwitch=()=>`<div class="place-switch" role="group" aria-label="Show creatures as"><button data-creature-view="" aria-pressed="${!creatureTable}">Pictures</button><button data-creature-view="table" aria-pressed="${creatureTable}">Table</button></div>`;
    function groupedHTML(rows,category){
      if(category==='Creatures'&&creatureTable)return creatureSwitch()+sheetHTML(rows,category);
      const members=new Map();for(const t of rows)members.set(t.group||'Other',[...(members.get(t.group||'Other')||[]),t]);
      const order=[...(data.groupOrders?.[category]||[]),...members.keys()].filter((g,i,a)=>members.has(g)&&a.indexOf(g)===i),noun=GROUPED[category];
      const item=t=>`<li>${t.sprite?image(t):''}<span>${link(t.id)}${[...(t.traitFrom||[]),...(t.tags||[])].map(f=>`<span class="place-tag${/ −\d/.test(f)?' place-tag-off':''}">${esc(f)}</span>`).join('')}${t.summary?`<small>${esc(t.summary)}</small>`:''}</span></li>`;
      const body=list=>category==='Creatures'?`<div class="item-menu">${(state.query?list:core.groupVariants(list)).map(t=>t.members?familyHTML(t):tileHTML(t)).join('')}</div>`:`<ul>${list.map(item).join('')}</ul>`;
      return (category==='Creatures'?creatureSwitch():'')+order.map(g=>{const list=members.get(g);return `<details class="school${category==='Creatures'?' creature-group':''}" ${openGroups.has(category+':'+g)||state.query||order.length===1?'open':''} data-group="${esc(category+':'+g)}"><summary><strong>${esc(g)}</strong><small>${list.length} ${list.length===1?noun:noun.replace(/y$/,'ie')+'s'}</small></summary>${body(list)}</details>`;}).join('');
    }
    // the game's class-select screen: groups in its order, each role's specialties in a dropdown
    function rolesHTML(rows){
      const shown=new Set(rows.map(t=>t.id)),filtered=rows.length<topics.filter(t=>visible(t)&&t.category==='Roles').length;
      const groups=(data.roleGroups||[]).map(g=>({...g,roles:g.roles.map(r=>({...r,specialties:!filtered||shown.has(r.id)?r.specialties:r.specialties.filter(s=>shown.has(s.id))})).filter(r=>shown.has(r.id)||r.specialties.length)})).filter(g=>g.roles.length);
      const placed=new Set(groups.flatMap(g=>g.roles.flatMap(r=>[r.id,...r.specialties.map(s=>s.id)]))),rest=rows.filter(t=>!placed.has(t.id));
      const role=r=>{const note=r.notOn?`<em>not on ${esc(r.notOn.join(' or '))}</em>`:'';if(!r.specialties.length)return `<div class="role-row">${link(r.id,r.title)}${note}</div>`;
        return `<details class="role" ${openGroups.has('role:'+r.id)||filtered?'open':''} data-group="role:${esc(r.id)}"><summary><span>${esc(r.title)}</span><small>${r.specialties.length}</small>${note}</summary><p>${link(r.id,'About the '+r.title)}</p><ul>${r.specialties.map(s=>`<li>${link(s.id,s.title)}</li>`).join('')}</ul></details>`;};
      return `<div class="role-columns">${groups.map(g=>`<section class="role-group"><h2>${esc(g.name)}</h2>${g.roles.map(role).join('')}</section>`).join('')}</div>${rest.length?`<details class="school role-rest"><summary><strong>Other roles and specialties</strong><small>${rest.length}</small><span>Event roles, other maps, and specialties not offered from the class screen.</span></summary><ul>${rest.map(t=>`<li>${link(t.id)}</li>`).join('')}</ul></details>`:''}`;
    }
    const doors=[
      ['Cook a meal','Dishes, soups and stews','Bread','items','Dishes','guide-cooking'],
      ['Brew & alchemy','Drinks, potions, reagents','Elixir of Health','items','Potions','guide-alchemy'],
      ['Make gear','Weapons, armour, tools','Arming Sword','items','Weapons','guide-smithing'],
      ['Gather & farm','Crops, herbs, foraging','Wheat Stalks','items','Plants & crops','guide-plants'],
      ['Treat wounds','Surgery and medicine','Bandage','reference','Surgery','guide-medicine'],
      ['Magic & faith','Spells and abilities','Jade Amulet','reference','Spells & abilities','guide-magic']
    ].map(([title,text,icon,section,category,guide])=>({title,text,icon:topics.find(t=>t.title===icon),section,category,guide}));
    const welcomeKey='ratwood-guide-welcome';
    let welcomeChoice=null;// session fallback when storage is blocked
    const welcomeHidden=()=>{if(welcomeChoice!==null)return welcomeChoice;try{return storage.getItem(welcomeKey)==='hidden';}catch{return false;}};
    // a one-time tour on the first visit: a spotlight moves over the real controls; "Take the tour" replays it
    let tourOffered=false;
    const tourSteps=[
      ['.menu-search input','Search for anything: an item, a skill, or a question like “how do I get sinew?”. Press / to jump here from anywhere.'],
      ['.doors','Or browse by what you are making. Each card’s Guide link explains the basics.'],
      ['.start-changes','The game’s newest changes appear here, straight from its changelog.'],
      ['.mode-nav','Switch between items, guides and reference pages.'],
      ['.saved-nav','Star an entry to keep it under Bookmarks.'],
      ['.float-button','Float guide opens a small copy to keep beside the game window.'],
      [null,'New to Ratwood? Start with Controls & essentials before your first round.']
    ];
    function startTour(){
      doc.querySelector('.tour')?.remove();
      const shown=el=>el&&el.getClientRects().length&&win.getComputedStyle(el).visibility!=='hidden';
      const steps=tourSteps.filter(([sel])=>!sel||shown(host.querySelector(sel)));
      const layer=doc.createElement('div');layer.className='tour';
      layer.innerHTML='<div class="tour-spot"></div><div class="tour-card" role="dialog" aria-modal="true" aria-labelledby="tour-text"><p id="tour-text"></p><div class="tour-actions"><span class="tour-count"></span><button data-tour-skip>Skip</button><button data-tour-back>Back</button><button class="tour-next" data-tour-next>Next</button></div></div>';
      host.ownerDocument.body.append(layer);
      const spot=layer.querySelector('.tour-spot'),card=layer.querySelector('.tour-card');
      let at=0;
      const end=()=>{layer.remove();win.removeEventListener('resize',place);welcomeChoice=true;try{storage.setItem(welcomeKey,'hidden');}catch{}host.querySelector('.menu-search input')?.focus({preventScroll:true});};
      function place(){
        const [sel]=steps[at],el=sel&&host.querySelector(sel),pad=6;
        if(el){
          const r=el.getBoundingClientRect();
          Object.assign(spot.style,{left:r.left-pad+'px',top:r.top-pad+'px',width:r.width+pad*2+'px',height:r.height+pad*2+'px',opacity:1});
          const below=r.bottom+pad+12+card.offsetHeight<win.innerHeight;
          card.style.top=(below?r.bottom+pad+12:Math.max(12,r.top-pad-12-card.offsetHeight))+'px';
          card.style.left=Math.max(12,Math.min(win.innerWidth-card.offsetWidth-12,r.left))+'px';
        }else{
          Object.assign(spot.style,{left:win.innerWidth/2+'px',top:win.innerHeight/2+'px',width:'0px',height:'0px',opacity:1});
          card.style.top=Math.max(12,(win.innerHeight-card.offsetHeight)/2)+'px';card.style.left=Math.max(12,(win.innerWidth-card.offsetWidth)/2)+'px';
        }
      }
      function show(n){
        at=n;const [sel,text]=steps[at],last=at===steps.length-1;
        sel&&host.querySelector(sel).scrollIntoView({block:'nearest'});
        card.querySelector('#tour-text').innerHTML=esc(text)+(last&&byId.has('guide-controls')?` <a href="${route('guide-controls')}" data-topic="guide-controls">Open Controls &amp; essentials</a>`:'');
        card.querySelector('.tour-count').textContent=`${at+1} of ${steps.length}`;
        card.querySelector('[data-tour-back]').hidden=at===0;
        card.querySelector('[data-tour-next]').textContent=last?'Done':'Next';
        card.querySelector('[data-tour-skip]').hidden=last;
        place();card.querySelector('[data-tour-next]').focus({preventScroll:true});
      }
      layer.addEventListener('click',e=>{
        if(e.target.closest('[data-tour-next]'))at===steps.length-1?end():show(at+1);
        else if(e.target.closest('[data-tour-back]'))show(at-1);
        else if(e.target.closest('[data-tour-skip]'))end();
        else if(e.target.closest('a[data-topic]')){e.preventDefault();end();navigate(e.target.closest("a").dataset.topic);}
      });
      layer.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();end();}});
      win.addEventListener('resize',place);
      show(0);
    }
    function startHTML(){
      // pages players look up mid-round
      const quick=['reference-price-list','reference-recent-changes','reference-places','reference-craftsmanship-prices','surgery-fix-bone'].map(id=>byId.get(id)).filter(visible);
      const saved=[...bookmarks].map(id=>byId.get(id)).filter(visible).slice(0,12);
      const latest=data.latestChanges,shown=latest?.changes.slice(0,6)||[];
      const changes=shown.length?`<section class="start-changes" aria-labelledby="changes-title"><div class="start-changes-head"><h2 id="changes-title">Latest changes</h2><span>${esc(latest.label)}</span></div><ul>${shown.map(c=>`<li><span class="change-kind" data-kind="${esc(c.kind.toLowerCase())}">${esc(c.kind)}</span><span>${esc(c.text)}</span></li>`).join('')}</ul><p class="start-changes-more">${link('reference-recent-changes',latest.changes.length>shown.length?`All ${latest.changes.length} of these, and earlier days →`:'Earlier changes →')}</p></section>`:'';
      const tour='<p class="welcome-reopen"><button data-tour>New here? Take the tour</button></p>';
      return `<div class="start" id="guide-content" tabindex="-1"><p class="wip-note"><strong>Work in progress.</strong> This is a quick reference built from the game's code, not a replacement for the community's own guides. For the full picture, see the <a href="https://wiki.ratwood.rip/" target="_blank" rel="noopener noreferrer">Ratwood wiki ↗</a> and the people who write it.</p><h1 class="start-title">What are you making?</h1><div class="doors">${doors.map(d=>`<div class="door"><button data-door="${esc(d.section)}|${esc(d.category)}">${d.icon?image(d.icon):''}<span><strong>${esc(d.title)}</strong><small>${esc(d.text)}</small></span></button>${byId.has(d.guide)?`<a class="door-guide" href="${route(d.guide)}" data-topic="${esc(d.guide)}">Guide</a>`:''}</div>`).join('')}</div>${changes}${quick.length?`<section class="start-saved"><h2>Quick reference</h2><div class="chips">${quick.map(chipHTML).join('')}</div></section>`:''}${recent.some(id=>visible(byId.get(id)))?`<section class="start-saved"><h2>Recently viewed</h2><div class="chips">${recent.map(id=>byId.get(id)).filter(visible).map(chipHTML).join('')}</div></section>`:''}${saved.length?`<section class="start-saved"><h2>Bookmarks</h2>${listHTML(saved,'items')}</section>`:''}${tour}</div>`;
    }
    function render(){
      const section=state.query||state.bookmarksOnly?'':state.section;
      const onStart=state.start&&!state.query&&!state.bookmarksOnly&&!state.id;
      host.querySelector('.menu-main')?.classList.toggle('is-start',onStart);
      const pool=topics.filter(t=>visible(t)&&(t.section!=='sources'||section==='sources')).map(t=>byId.get(t.id)||t);
      const context={...state,section,bookmarks};
      // filterOptions is the slowest step of a render, so it runs only while filters are in use
      const filterView=!(onStart||Boolean(state.id)||(!state.query&&state.section!=='items'));
      if(filterView&&Object.keys(filterLabels).some(k=>state[k])){
        const available=core.filterOptions(pool,{...context,quality:'',method:'',skill:'',evidence:''});
        const removedFilters=[];for(const field of Object.keys(filterLabels))if(state[field]&&!available[field].includes(state[field])){removedFilters.push(filterLabels[field]);state[field]='';}
        if(removedFilters.length)q('.app-notice').textContent='Cleared filters unavailable in this view: '+removedFilters.join(', ')+'.';
      }
      const activeFilters=Object.keys(filterLabels).filter(k=>state[k]).length;
      const choices=filterView&&(filtersOpen||activeFilters)?core.filterOptions(pool,{...context,...Object.fromEntries(Object.keys(filterLabels).map(k=>[k,state[k]]))}):null;
      const filterable=filterView&&(!choices||Object.values(choices).some(values=>values.length>1)||activeFilters>0);
      filterBar.hidden=!filterable||!choices;
      filterBar.querySelectorAll('[data-filter]').forEach(select=>{
        const field=select.dataset.filter;
        if(!choices){select.value=state[field];return;}
        const values=[...new Set([...choices[field],...(state[field]?[state[field]]:[])])];
        select.innerHTML='<option value="">Any</option>'+values.map(value=>`<option value="${esc(value)}">${esc(value)}</option>`).join('');
        select.value=state[field];
        if(select.parentElement)select.parentElement.hidden=values.length<2&&!state[field];
      });
      filterBar.querySelector('[data-clear-filters]').disabled=!Object.keys(filterLabels).some(k=>state[k]);
      const cats=[...new Set(topics.filter(t=>visible(t)&&t.section===state.section).flatMap(t=>[t.category,...(t.browseTags||[])]))].sort((a,b)=>{const i=categoryOrder.indexOf(a),j=categoryOrder.indexOf(b);return(i<0?99:i)-(j<0?99:j)||a.localeCompare(b);});
      host.querySelectorAll('[data-mode]').forEach(b=>{b.classList.toggle('active',b.dataset.mode===state.section);b.setAttribute('aria-pressed',String(b.dataset.mode===state.section));});
      const current=c=>!onStart&&!state.query&&!state.bookmarksOnly&&state.category===c;
      const catButton=c=>`<button data-category="${esc(c)}" class="${current(c)?'active':''}">${esc(c)}<span>${topics.filter(t=>visible(t)&&t.section===state.section&&core.inCategory(t,c)).length}</span></button>`;
      const defined=categoryGroups[state.section],sideGroups=defined?[...defined.map(([name,list])=>[name,list.filter(c=>cats.includes(c))]),['More',cats.filter(c=>!defined.some(([,list])=>list.includes(c)))]].filter(([,list])=>list.length):null;
      q('.category-list').innerHTML=`<button data-category="" class="${current('')?'active':''}">All ${esc(modes[state.section].toLowerCase())}<span>${topics.filter(t=>visible(t)&&t.section===state.section).length}</span></button>${sideGroups?sideGroups.map(([name,list])=>`<details class="category-group" data-group="${esc(name)}" ${openGroups.has(name)||list.some(current)?'open':''}><summary>${esc(name)}</summary>${list.map(catButton).join('')}</details>`).join(''):cats.map(catButton).join('')}`;
      q('.mobile-categories').innerHTML=`<label>Category <select aria-label="Category" data-category-select><option value="">All ${esc(modes[state.section].toLowerCase())}</option>${cats.map(c=>`<option ${c===state.category?'selected':''}>${esc(c)}</option>`).join('')}</select></label>`;
      host.querySelectorAll('[data-adult-toggle]').forEach(b=>b.setAttribute('aria-pressed',String(showAdult)));
      q('.saved-nav span').textContent=bookmarks.size;q('.saved-nav').classList.toggle('active',state.bookmarksOnly);host.querySelectorAll('[data-saved]').forEach(b=>b.setAttribute('aria-pressed',String(state.bookmarksOnly)));
      q('input').placeholder='Search items, recipes, skills, spells…';q('input').value=state.query;
      if(!storageAvailable)q('.app-notice').textContent='Bookmarks will last for this session; browser storage is unavailable.';
      if(state.id){const t=byId.get(resolve(state.id));view.innerHTML=t&&!visible(t)?'<p class="empty adult-hidden">This entry is adult content and is hidden. <button data-adult-on>Show adult content</button></p>':t?articleHTML(t,compact||Boolean(doc.body?.classList?.contains('compact-inline'))):'<p class="empty">Entry not found. Use search or choose a category.</p>';return;}
      if(onStart){view.innerHTML=startHTML();q('.search-status').textContent='';if(!compact&&!welcomeHidden()&&!tourOffered){tourOffered=true;win.setTimeout?.(startTour,500);}return;}
      const found=lastResult=core.search(pool,{...state,section,bookmarks});
      // browsing folds variants into one tile; any search lists every entry on its own
      const browsing=!state.query&&!state.bookmarksOnly&&(section==='items'||state.category==='Creatures');
      const result=browsing&&state.family?found.filter(t=>(core.variantFamily(t.title)||t.title)===state.family):found;
      const rows=browsing&&!state.family?core.groupVariants(result):result,shown=rows.slice(0,state.limit);
      q('.search-status').textContent=result.length+' '+(result.length===1?'result':'results')+(state.query?' for '+state.query:'');
      const grouped=Boolean(state.query)||state.bookmarksOnly;
      const groups=grouped?Object.entries(modes).filter(([id])=>shown.some(t=>t.section===id)).map(([id,name])=>`<section class="search-group"><h2>${esc(name)} <small>${result.filter(t=>t.section===id).length}</small></h2>${listHTML(shown.filter(t=>t.section===id),id)}</section>`).join(''):SHEETS[state.category]&&state.section==='characters'?sheetHTML(result,state.category):state.category==='Spells & abilities'?schoolsHTML(result):state.category==='Roles'&&state.section==='characters'?rolesHTML(result):GROUPED[state.category]&&!state.family?groupedHTML(result,state.category):listHTML(shown,state.section);
      const hints=!result.length&&state.query?core.suggestions(pool,state.query):[];
      view.innerHTML=`<header class="catalogue-heading"><div><p class="eyebrow">${esc(grouped?'FIELD GUIDE':modes[state.section])}</p>${browsing&&state.family?`<button class="family-back" data-family="">← ${esc(state.category||modes[state.section])}</button>`:''}<h1>${esc(state.bookmarksOnly?'Bookmarks':state.query?'Search results':browsing&&state.family?state.family:state.category||modes[state.section])}</h1></div><span>${result.length} entries${filterable?`<button class="filter-toggle" data-toggle-filters aria-expanded="${!filterBar.hidden}">Filters${activeFilters?` · ${activeFilters}`:''}</button>`:''}</span></header><div id="guide-content" tabindex="-1">${groups}${!result.length?'<p class="empty">No matching entries. Try fewer words or clear the filters.</p>':''}${hints.length?`<p class="search-suggestions">Did you mean ${hints.map(t=>`<button data-suggestion="${esc(t.title)}">${esc(t.title)}</button>`).join(' ')}?</p>`:''}</div>${rows.length>state.limit&&(grouped||!(SHEETS[state.category]||state.category==='Spells & abilities'||GROUPED[state.category]||state.category==='Roles'&&state.section==='characters'))?'<button class="load-more" data-more>Show more</button>':''}`;
    }
    function morph(update,from,toSelector){
      if(!from||!doc.startViewTransition||win.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return update();
      let to=null;from.style.viewTransitionName='guide-sprite';
      const t=doc.startViewTransition(()=>{from.style.viewTransitionName='';update();to=view.querySelector(toSelector());if(to)to.style.viewTransitionName='guide-sprite';});
      t.finished.catch(()=>{}).then(()=>{if(to)to.style.viewTransitionName='';});
    }
    // switching lists crossfades briefly; typing never does, so search stays instant
    function fade(update){if(!doc.startViewTransition||win.matchMedia?.('(prefers-reduced-motion: reduce)').matches)return update();doc.startViewTransition(update).finished.catch(()=>{});}
    function activate(id,options={}){morph(()=>activateNow(id,options),options.sprite,()=>'.entry-title .item-sprite');}
    function activateNow(id,{push=true,focus=true}={}){const t=byId.get(resolve(id));state.id=resolve(id);closeQuick();if(t&&!compact)remember(t.id);if(t)state.section=t.section;render();if(push)saveHistory(true);win.scrollTo({top:0});if(focus)view.querySelector('.entry')?.focus({preventScroll:true});if(!compact)floating.update?.(state.id);}
    function navigate(id,options={}){
      id=resolve(id);const serial=++request;
      if(!state.id)catalogue={state:{...state},scroll:win.scrollY||0,focusId:id};
      if(options.push!==false)saveHistory();
      if(!data.detailBundles?.[id]||byId.get(id)?.detailLoaded){activate(id,options);return Promise.resolve();}
      q('.app-notice').textContent='Opening entry…';
      return loadTopic(id).then(()=>{if(serial!==request)return;q('.app-notice').textContent='';activate(id,options);}).catch(error=>{if(serial===request)q('.app-notice').textContent=error.message;});
    }
    function back(){const id=state.id;morph(backNow,view.querySelector('.entry-title .item-sprite'),()=>`[data-topic="${CSS.escape(id)}"] .item-sprite`);}
    function backNow(){request++;const saved=catalogue;Object.assign(state,saved?.state||{id:'',query:'',category:'',section:state.section});state.id='';render();saveHistory(true);win.scrollTo({top:saved?.scroll||0});if(saved?.focusId)view.querySelector(`[data-topic="${saved.focusId}"]`)?.focus({preventScroll:true});else view.querySelector('#guide-content')?.focus({preventScroll:true});}
    function home({start=false}={}){request++;state.start=start;state.family='';state.id='';state.query='';state.category=state.section==='items'?'Dishes':'';state.bookmarksOnly=false;for(const key of ['quality','method','skill','evidence'])state[key]='';clearRoute();render();}
    function restore(snapshot){const serial=++request;if(!snapshot?.ratwoodGuide)return;Object.assign(state,snapshot.state);catalogue=snapshot.catalogue;const done=()=>{if(serial!==request)return;render();win.scrollTo({top:snapshot.scroll||0});const focus=state.id?'.entry':catalogue?.focusId?`[data-topic="${catalogue.focusId}"]`:'#guide-content';view.querySelector(focus)?.focus({preventScroll:true});};if(state.id&&data.detailBundles?.[state.id]&&!byId.get(state.id)?.detailLoaded)loadTopic(state.id).then(done).catch(e=>{q('.app-notice').textContent=e.message;});else done();}
    // turning it on asks once for age; every open panel (including the floating one) follows
    function setAdult(on){
      if(on&&!showAdult&&win.confirm&&!win.confirm('Adult content is for players aged 18 and over. Show it?')){render();return;}
      showAdult=on;try{storage.setItem(adultKey,on?'on':'off');}catch{}
      state.family='';panels.forEach(p=>p.refresh());
    }
    const panel={refresh:render,navigate,home,restore,query:()=>state.query};panels.add(panel);
    host.addEventListener('error',event=>{const img=event.target,icon=img.dataset?.spriteFallback;if(!icon)return;delete img.dataset.spriteFallback;img.src=new URL('assets/icons/'+icon+'.svg',location.href).href;img.alt=(iconNames[icon]||'Item')+' guide icon';img.title='Game sprite unavailable · guide icon';img.classList.add('liquid-icon');},true);
    q('input').addEventListener('input',event=>{request++;state.family='';state.query=event.target.value;state.id='';state.category='';state.limit=96;clearRoute();render();quickIndex=-1;showQuick();});
    host.addEventListener('input',event=>{const box=event.target;if(!box.matches?.('[data-route-filter]'))return;const fold=box.closest('[data-route-fold]'),words=box.value.toLowerCase().trim();routeFilters.set(fold.dataset.routeFold,box.value);for(const li of fold.querySelectorAll('li'))li.hidden=Boolean(words)&&!li.textContent.toLowerCase().includes(words);});
    const quick=q('.quick-results');
    function closeQuick(){if(!quick)return;quick.hidden=true;q('input').setAttribute('aria-expanded','false');q('input').removeAttribute?.('aria-activedescendant');}
    function showQuick(){
      const rows=state.query.trim()?lastResult.slice(0,6):[];
      if(!rows.length)return closeQuick();
      quick.innerHTML=rows.map((t,i)=>`<a role="option" id="quick-${i}" aria-selected="${i===quickIndex}" href="${route(t.id)}" data-topic="${esc(t.id)}" tabindex="-1">${image(t)}<span>${esc(t.title)}</span><small>${esc(t.category||'')}</small></a>`).join('');
      quick.hidden=false;q('input').setAttribute('aria-expanded','true');
      if(quickIndex>=0)q('input').setAttribute('aria-activedescendant','quick-'+quickIndex);else q('input').removeAttribute?.('aria-activedescendant');
    }
    q('input').addEventListener('keydown',event=>{
      const open=quick&&!quick.hidden,count=open?quick.children.length:0;
      if(event.key==='ArrowDown'||event.key==='ArrowUp'){if(!count)return;event.preventDefault();quickIndex=(quickIndex+(event.key==='ArrowDown'?1:count-1)+(quickIndex<0&&event.key==='ArrowUp'?1:0))%count;showQuick();}
      else if(event.key==='Enter'&&count){event.preventDefault();navigate(quick.children[Math.max(quickIndex,0)].dataset.topic);}
      else if(event.key==='Escape'){if(open)closeQuick();else if(state.query){event.target.value='';event.target.dispatchEvent(new Event('input'));closeQuick();}else if(state.id)back();}
    });
    q('input').addEventListener('focus',showQuick);
    q('.menu-search').addEventListener('focusout',event=>{if(!event.relatedTarget||!q('.menu-search').contains(event.relatedTarget))closeQuick();});

    host.addEventListener('toggle',event=>{const node=event.target;if(node.dataset?.routeFold){node.open?openFolds.add(node.dataset.routeFold):openFolds.delete(node.dataset.routeFold);return;}if(node.dataset?.group){node.open?openGroups.add(node.dataset.group):openGroups.delete(node.dataset.group);return;}if(!node.open||!node.dataset?.prerequisite||node.dataset.loaded)return;node.dataset.loaded='true';let ancestor=node.parentElement?.closest('[data-recipe-panel]');while(ancestor){if(ancestor.dataset.recipePanel===node.dataset.prerequisite){node.querySelector('.prerequisite-content').innerHTML='<p>This ingredient refers back to an earlier recipe. Open its full entry to choose a different route.</p>';return;}ancestor=ancestor.parentElement?.closest('[data-recipe-panel]');}loadTopic(node.dataset.prerequisite).then(t=>{const body=node.querySelector('.prerequisite-content');if(!body)return;body.innerHTML=t?recipePanelHTML(t,true)||writtenSteps(t.steps)||'<p>No preparation is recorded for this input.</p>':'<p>Entry unavailable.</p>';if(t)body.insertAdjacentHTML('beforeend',`<p>${link(t.id,'Open full entry')}</p>`);}).catch(e=>{delete node.dataset.loaded;node.querySelector('.prerequisite-content').textContent=e.message;});},true);
    host.addEventListener('change',event=>{
      if(event.target.matches('[data-ingredient-choice]')){selectedChoices.set(event.target.dataset.ingredientChoice,event.target.value);const old=event.target.closest('.recipe-panel'),id=old.dataset.recipePanel,compact=Boolean(old.dataset.compactPrerequisite);const key=event.target.dataset.ingredientChoice;old.outerHTML=recipePanelHTML(byId.get(id),compact);host.querySelector(`[data-ingredient-choice="${key}"]`)?.focus();panels.forEach(p=>{if(p!==panel)p.refresh();});}
      else if(event.target.matches('[data-coverage-state]')){selectedCoverage.set(event.target.dataset.coverageState,event.target.value);render();host.querySelector('[data-coverage-state]')?.focus();}
      else if(event.target.matches('[data-filter]')){state.start=false;state[event.target.dataset.filter]=event.target.value;state.id='';state.limit=96;clearRoute();render();}
      else if(event.target.matches('[data-category-select]')){const only=soleEntry(event.target.value);if(only){navigate(only);return;}state.start=false;state.family='';state.category=event.target.value;state.scope=state.section;state.id='';state.limit=96;clearRoute();render();q('[data-category-select]')?.focus();}
    });
    host.addEventListener('click',event=>{
      const target=event.target.closest('button,a');if(!target)return;
      if(target.hasAttribute("data-creature-view")){creatureTable=Boolean(target.dataset.creatureView);render();view.querySelector("[data-creature-view][aria-pressed=\"true\"]")?.focus();return;}
      if(target.hasAttribute("data-place-map")){placeMap=target.dataset.placeMap;render();view.querySelector(`[data-place-map="${placeMap}"]`)?.focus();return;}
      if(target.dataset.topic){if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;event.preventDefault();navigate(target.dataset.topic,{sprite:target.querySelector('.item-sprite')});}
      else if(target.dataset.sheetSort){const key=target.dataset.sheetSort;sheetSort={key,down:sheetSort.key===key&&!sheetSort.down};render();host.querySelector(`[data-sheet-sort="${key}"]`)?.focus();}
      else if(target.dataset.routePick){const id=target.dataset.routePick;selectedRoutes.set(id,target.dataset.route);const old=target.closest('.recipe-panel'),parent=old.parentElement,compactPanel=Boolean(old.dataset.compactPrerequisite);fade(()=>{parent.querySelector(`[data-recipe-panel="${CSS.escape(id)}"]`).outerHTML=recipePanelHTML(byId.get(id),compactPanel);parent.querySelector(`[data-route-pick="${CSS.escape(id)}"][aria-pressed="true"]`)?.focus({preventScroll:true});});panels.forEach(p=>{if(p!==panel)p.refresh();});}
      else if(target.dataset.inspectSprite){
        const t=byId.get(target.dataset.inspectSprite);if(!t)return;
        const dialog=doc.createElement('dialog');dialog.className='sprite-inspection';dialog.innerHTML=`<h2>${esc(t.title)}</h2>${image(t)}<p>Pixel-scaled item image. Category artwork is labeled as a guide icon.</p><button data-close-preview>Close</button>`;doc.body.append(dialog);
        dialog.querySelector('[data-close-preview]').addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{dialog.remove();target.focus();},{once:true});
        if(dialog.showModal)dialog.showModal();else{dialog.setAttribute('open','');}
      }
      else if(target.dataset.mode){fade(()=>{state.section=target.dataset.mode;state.scope='';home();});}
      else if(target.hasAttribute('data-category')){const only=soleEntry(target.dataset.category);if(only){navigate(only);return;}fade(()=>{state.start=false;state.family='';state.category=target.dataset.category;state.scope=state.section;state.id='';state.limit=96;clearRoute();render();[...host.querySelectorAll('[data-category]')].find(b=>b.dataset.category===state.category)?.focus();});}
      else if(target.hasAttribute('data-back'))back();
      else if(target.hasAttribute('data-adult-on'))setAdult(true);
      else if(target.hasAttribute('data-adult-toggle'))setAdult(!showAdult);
      else if(target.hasAttribute('data-family')){fade(()=>{const from=state.family;state.family=target.dataset.family;state.limit=96;clearRoute();saveHistory(true);render();win.scrollTo({top:0});(from?view.querySelector(`[data-family="${CSS.escape(from)}"]`):view.querySelector('.family-back'))?.focus({preventScroll:true});});}
      else if(target.hasAttribute('data-toggle-filters')){filtersOpen=filterBar.hidden;render();if(filtersOpen)filterBar.querySelector('select:not([hidden])')?.focus();else view.querySelector('[data-toggle-filters]')?.focus();}
      else if(target.dataset.door){fade(()=>{const [section,category]=target.dataset.door.split('|');Object.assign(state,{start:false,section,category,scope:section,id:'',query:'',limit:96,family:''});clearRoute();render();win.scrollTo({top:0});view.querySelector('#guide-content')?.focus({preventScroll:true});});}
      else if(target.hasAttribute('data-tour'))startTour();
      else if(target.hasAttribute('data-saved')){fade(()=>{state.start=false;state.bookmarksOnly=!state.bookmarksOnly;state.id='';state.category='';clearRoute();render();});}
      else if(target.dataset.bookmark){const id=target.dataset.bookmark;bookmarks.has(id)?bookmarks.delete(id):bookmarks.add(id);if(storageAvailable&&!core.writeBookmarks(storage,bookmarks))storageAvailable=false;panels.forEach(p=>p.refresh());host.querySelector('[data-bookmark]')?.focus({preventScroll:true});}
      else if(target.hasAttribute('data-more')){const previous=state.limit;state.limit+=96;render();const links=[...view.querySelectorAll('[data-topic]')];links[previous]?.focus({preventScroll:true});}
      else if(target.hasAttribute('data-clear-filters')){for(const key of ['quality','method','skill','evidence'])state[key]='';state.limit=96;render();filterBar.querySelector('[data-filter]')?.focus();}
      else if(target.hasAttribute('data-export-bookmarks')){
        const blob=new Blob([JSON.stringify({format:'ratwood-guide-bookmarks',version:1,bookmarks:[...bookmarks]},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=doc.createElement('a');a.href=url;a.download='ratwood-bookmarks.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      }
      else if(target.hasAttribute('data-import-bookmarks')){
        const input=doc.createElement('input');input.type='file';input.accept='.json,application/json';
        input.addEventListener('change',async()=>{try{const file=input.files?.[0];if(!file)return;if(file.size>1000000)throw Error('The bookmark file is too large.');const result=core.parseBookmarkBackup(await file.text(),new Set(byId.keys()),data.redirects);pendingBookmarks=result.ids;q('.app-notice').textContent=`Import ${result.ids.length} recognized bookmarks; ${result.unknown} unavailable entries will be skipped. Existing bookmarks will be kept. `;const button=doc.createElement('button');button.textContent='Add bookmarks';button.dataset.confirmBookmarks='';q('.app-notice').append(button);}catch(error){pendingBookmarks=null;q('.app-notice').textContent=error.message;}});input.click();
      }
      else if(target.hasAttribute('data-confirm-bookmarks')&&pendingBookmarks){
        for(const id of pendingBookmarks)bookmarks.add(id);pendingBookmarks=null;if(storageAvailable&&!core.writeBookmarks(storage,bookmarks))storageAvailable=false;panels.forEach(p=>p.refresh());q('.app-notice').textContent=storageAvailable?'Bookmarks imported.':'Bookmarks imported for this session; browser storage is unavailable.';
      }
      else if(target.dataset.suggestion){state.start=false;state.query=target.dataset.suggestion;state.id='';state.category='';state.limit=96;render();q('input').focus();}
      else if(target.dataset.jump)target.ownerDocument.getElementById(target.dataset.jump)?.scrollIntoView({behavior:'smooth',block:'start'});
      else if(target.hasAttribute('data-read-more')){target.previousElementSibling.classList.remove('folded');target.remove();}
      else if(target.hasAttribute('data-copy-link'))copy(location.href.split('#')[0]+route(target.dataset.copyLink),'Link copied.');
      else if(target.hasAttribute('data-copy-recipe'))copy(core.recipeText(byId.get(target.dataset.copyRecipe)),'Recipe copied.');
      else if(target.hasAttribute('data-compare')){const id=target.dataset.compare,at=compared.indexOf(id);if(at>=0)compared.splice(at,1);else{if(compared.length===3)compared.shift();compared.push(id);}if(view.querySelector('.compare-view'))view.innerHTML=compareHTML();else{target.setAttribute('aria-pressed',String(at<0));target.textContent=at<0?'Comparing':'Compare';q('.app-notice').innerHTML=compared.length?`Comparing ${compared.length} of 3. <button data-open-compare>Open comparison</button>`:'';}}
      else if(target.hasAttribute('data-open-compare')){q('.app-notice').textContent='';view.innerHTML=compareHTML();view.querySelector('#guide-content')?.focus();}
      else if(target.hasAttribute('data-float')){if(compact){window.focus();if(state.id)mainPanel.navigate(state.id);}else floating.open(target.dataset.float||state.id);}
    });
    doc.addEventListener('keydown',event=>{if(event.key==='/'&&!['INPUT','TEXTAREA','SELECT'].includes(doc.activeElement?.tagName)&&!doc.activeElement?.isContentEditable){event.preventDefault();q('input').focus();}});
    render();if(!compact&&!history.state?.ratwoodGuide)saveHistory();if(initial)navigate(initial,{push:false,focus:false});return panel;
  }
  let mainPanel;const floated=new WeakMap();
  function mountFloating(win,id,reused){if(reused&&floated.has(win)){if(id)floated.get(win).navigate(id);return;}const doc=win.document;doc.title='Ratwood · Reference';doc.documentElement.lang='en';const css=doc.createElement('link');css.rel='stylesheet';css.href=new URL('styles.css',location.href).href;doc.head.append(css);const host=doc.createElement('div');doc.body.replaceChildren(host);doc.body.className='floating-document';const panel=mount(doc,host,{compact:true,initial:id});floated.set(win,panel);win.addEventListener('pagehide',()=>panels.delete(panel),{once:true});}
  function notice(message){const el=document.querySelector('.app-notice');el.textContent=message;if(document.body.classList.contains('compact-inline')){const b=document.createElement('button');b.textContent='Return to full view';b.addEventListener('click',()=>{document.body.classList.remove('compact-inline');el.textContent='';mainPanel.refresh();});el.append(b);}}
  const floating=core.floatingController({pip:window.documentPictureInPicture,openPopup:()=>window.open('','ratwood-guide-reference','popup,width=460,height=720,resizable=yes,scrollbars=yes'),mount:mountFloating,status:notice,inline:id=>{document.body.classList.add('compact-inline');if(id)mainPanel.navigate(id);}});
  const hashId=()=>{try{return new URLSearchParams(location.hash.slice(1)).get('topic')||'';}catch{return '';}};
  mainPanel=mount(document,document.getElementById('app'),{initial:hashId()});
  // full-text search words arrive after the first paint; until then search matches names, aliases and summaries
  const keys=document.createElement('script');keys.src=new URL('search-keys.js'+(data.contentVersion?'?v='+data.contentVersion:''),location.href).href;
  keys.onload=()=>{const list=globalThis.GUIDE_SEARCH_KEYS||[];topics.forEach((t,i)=>{if(!list[i])return;t.searchKey=list[i];const live=byId.get(t.id);if(live)live.searchKey=list[i];});for(const p of panels)if(p.query())p.refresh();};
  document.head.append(keys);
  const version=document.querySelector('.site-footer span');if(version&&data.currentSource)version.textContent=`Source ${data.currentSource.revision.slice(0,10)} · Reviewed ${data.currentSource.reviewed}`;
  document.querySelector('.wordmark')?.addEventListener('click',event=>{if(event.ctrlKey||event.metaKey||event.shiftKey)return;event.preventDefault();history.pushState?.(null,'',location.pathname+location.search);mainPanel.home({start:true});});
  document.querySelector('.skip')?.addEventListener('click',event=>{event.preventDefault();const content=document.getElementById('guide-content');content?.focus();content?.scrollIntoView({block:'start'});});
  window.addEventListener('popstate',event=>{if(event.state?.ratwoodGuide)mainPanel.restore(event.state);else{const id=hashId();if(id)mainPanel.navigate(id,{push:false});else mainPanel.home({start:true});}});
  window.addEventListener('hashchange',()=>{const id=hashId();if(history.state?.ratwoodGuide&&(history.state.state.id||'')===id)return;if(id)mainPanel.navigate(id,{push:false});else mainPanel.home({start:true});});
})();
