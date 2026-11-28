/* SPDX-License-Identifier: AGPL-3.0-or-later */
// Player-facing cleanup, run last in the public build: plain wording, tidy names, no empty spec rows.
// Edit the tables below to change wording; every refresh passes through here.

// Sentences that tell the player nothing. Removed wherever they appear.
const DROP=new Set([
  'Gather the listed materials and keep the listed tools within reach.',
  'Meet the listed skill/trait requirements and complete the crafting action.',
  'Conditional effects and character-specific restrictions are described in the linked source; live-server deployment has not been checked.',
  'Initial contents and processing targets come from the item definition. Runtime preparation, portion size, quality and serving can change the result.',
  'Initial casting settings, before character modifiers and special cast checks. The charge system determines whether a recharge setting means time or a number of charges. Required items and restrictions can also be enforced by the spell handler.',
  'The applying ability or item can change duration and removal conditions. An effect-granted trait is not necessarily temporary.',
  'Exact granting and removal conditions depend on the role or effect that supplies this trait.',
  'The initial rotprocess is null or false. This does not prevent burning or other damage.',
]);

// Robotic sentences, rewritten in plain words.
const REWRITE=new Map([
  ['Recipe quote excludes the empty keg. An untapped finished keg adds its 15-mammon base; tapping sets the keg price to zero. Sealed bottle value is recipe quote divided by bottle count, rounded down (BYOND single-argument round). Unsealing a brewer bottle sets its sellprice to zero. Aging changes the reagent, not this price formula. These are source values, not guaranteed buyer payouts.','An untapped keg is worth the recipe price plus 15 mammons for the keg; tapping it drops its price to zero. Each sealed bottle is worth the recipe price divided by the number of bottles, rounded down, and opening it drops its price to zero. Aging changes the drink, not its price, and payouts from buyers are not guaranteed.'],
  ['Recipe quote excludes the empty keg. An untapped finished keg adds its 15-mammon base; tapping sets the keg price to zero. Sealed bottle value is recipe quote divided by bottle count, rounded down (BYOND single-argument round). Unsealing a brewer bottle sets its sellprice to zero. Aging changes the reagent, not this price formula. These are source values, not guaranteed buyer payouts. Aging thresholds are measured after brewing when pouring. The bottling code resets age_start_time before reading it, so bottled maturity has an unresolved timing discrepancy.','An untapped keg is worth the recipe price plus 15 mammons for the keg; tapping it drops its price to zero. Each sealed bottle is worth the recipe price divided by the number of bottles, rounded down, and opening it drops its price to zero. Aging changes the drink, not its price, and payouts from buyers are not guaranteed.'],
  ['Finish the forging stages and quench the finished workpiece as prompted.','Keep hammering until it is finished, then quench it in water.'],
  ['Insert the item into a lit furnace. Right-click inserts for smelting instead of using a fuel item as fuel.','Right-click a lit furnace with the item to put it in for smelting.'],
  ['Wait for smelting to finish, then retrieve the output with empty tongs. One input produces one result; declared smelt_bar_num does not increase yield because multi-bar smelting is disabled.','When it is done, take the result out with empty tongs. Each item gives one result.'],
  ['Smelting skill determines the quality roll when inserting the item.','Your smelting skill affects the quality.'],
  ['Butcher the carcass with a suitable tool, or ask a butcher to process it.','Butcher the carcass, or ask a butcher to do it.'],
  ['Collect the resulting materials. This yield corresponds to a normal butchering result.','This is the amount from a normal butchering.'],
  ['Collect the resulting materials. This yield corresponds to a perfect butchering result.','This is the amount from a perfect butchering.'],
  ['Collect the resulting materials. This yield corresponds to a botched butchering result.','This is the amount from a botched butchering.'],
  ['Base source value, not a guaranteed sale quote. Appraisal may randomize it by about 13%; crafted quality, derived recipe prices, loot status and the buyer can change the result.','Sale prices vary by about 13%, and quality changes them too.'],
  ['Initial source values. The normal furnace produces one result per item and ignores the declared recycle count. Damage, quality, enchantments and item interactions can change other values. Item size is an inventory class, not weight in kilograms.','Item size is an inventory size class, not weight.'],
  ['Coverage lists the initial protected zones, not a chance to block. Armor ratings are source tiers or ratings, not percentages. Fit, layering, open visors, damaged or removed parts, and special effects can change protection.','Armor ratings are tiers, not percentages. Damage and open visors lower protection.'],
  ['Base intent settings; runtime overrides and character effects can change timings and damage. Deciseconds are tenths of a second.','Times are in deciseconds (tenths of a second).'],
  ['Capacity and transfer amounts use the game’s source reagent units. Grid space, item footprints, size limits and type restrictions apply together. The item-count ceiling is not the number of objects that fit in the grid. Additional insertion rules can be set during play.','Capacity is in the game’s liquid units.'],
  ['Force is the starting melee damage value, not guaranteed health damage. Attack mode, grip, stats, skill, quality, armor and item condition affect the result. A zero wielded override does not mean the weapon deals zero damage.','Damage is the base value before skill, stats, quality and armor.'],
  ['Base fare before serving. A platter raises food one rank, up to Lavish; favorites and hated foods have separate effects.','Serving it on a platter raises it one rank, up to Lavish.'],
  ['A complete source-backed procedure is not yet attached.','No recipe is listed for this item yet.'],
  ['No fixed base value; recipe-derived appraisal may apply','No fixed price'],
  ['The audited poison-berry branch creates ordinary berry handpie dough, not the separately defined poisonous subtype. This recipe does not establish a poisonous result.','Poison berries here make ordinary berry handpie dough, not the poisoned version.'],
  ['The parent berry branch consumes poison berries and returns before the poison-specific branch. This route does not establish the separately defined poisonous loaf.','The poison berries are used up, but you get the ordinary loaf, not the poisoned one.'],
  ['An aspect with the following source-defined spell selections.','An aspect with these spell choices.'],
  ['Obtained by butchering animals; choose a source-backed carcass and quality route below. Yields depend on the animal and butchering result.','Obtained by butchering animals. Pick an animal and result below; the amount depends on both.'],
  ['Granted by character traits, roles or effects that explicitly supply it. This entry does not imply that it can be selected at character creation.','Granted by a role, trait or effect.'],
]);

// Gaps, source notes and facts with these phrases are verification notes for maintainers.
const MAINTAINER=/deployment (has not been checked|is unverified)|static source evidence|^Unresolved coverage/i;

// Spec rows hidden from players; and labels reworded.
const HIDE_PROPERTY=new Set(['smelt_bar_num','integrity_failure','implement_refund','plant_def_type','seed_identity']);
const HIDE_LABEL=new Set(['Availability evidence']);
const KEEP_NO=new Set(['can_parry','antimagic_allowed']); // "No" is useful information for these
const LABEL=new Map([
  ['Base melee force','Damage'],['Wielded melee force override','Two-handed damage'],['Base thrown force','Thrown damage'],
  ['Strength requirement value','Strength needed'],['Base parry defense','Parry defense'],['Wielded defense bonus','Two-handed defense bonus'],
  ['Time to equip yourself','Time to put on'],['Time to remove yourself','Time to take off'],['Base movement slowdown','Movement slowdown'],
  ['Reagent capacity (source units)','Capacity'],['Initial craftsmanship tier','Craftsmanship tier'],['Source effect description','Effect'],
]);

const SMALL=new Set(['a','an','and','as','at','by','de','des','du','for','in','la','le','of','on','or','the','to','with']);
const macros=s=>s.replace(/\\(improper|proper|the|a|an) ?/gi,'');
function text(s){
  s=macros(s);
  if(REWRITE.has(s))return REWRITE.get(s);
  return s.replace(/; wait for the preparation action to finish\./,'.').replace(/^The workbook specifies an empty pot on a hearth: add /,'Put an empty pot on a hearth and add ').replace(/^"([^"]*)"$/,'$1');
}
const keep=s=>!DROP.has(s)&&!MAINTAINER.test(s)&&!/^This assembly produces .*\.$/.test(s);

// Walk every string in a topic; drop filler from lists, delete filler fields, rewrite the rest.
function clean(o){
  if(Array.isArray(o)){
    const out=[];
    for(const v of o){
      if(typeof v==='string'){const s=text(v);if(keep(s)&&!out.includes(s))out.push(s);}
      else if(v&&typeof v==='object'&&!hiddenFact(v))out.push(clean(v));
    }
    return out;
  }
  if(o&&typeof o==='object'){
    for(const [k,v] of Object.entries(o)){
      if(k==='url'||k==='id'||k==='type')continue;
      if(typeof v==='string'){const s=text(v);if(keep(s))o[k]=s;else delete o[k];}
      else o[k]=clean(v);
    }
  }
  return o;
}
function hiddenFact(f){
  if(!('label' in f)||!('value' in f))return false;
  if(HIDE_PROPERTY.has(f.property)||HIDE_LABEL.has(f.label)||MAINTAINER.test(String(f.value)))return true;
  const v=String(f.value);
  if(/^(0|0%|None)$/.test(v)||/^([a-z]+: 0; )*[a-z]+: 0$/.test(v))return true;
  return v==='No'&&!KEEP_NO.has(f.property);
}
function relabel(o){
  if(Array.isArray(o))return o.forEach(relabel);
  if(!o||typeof o!=='object')return;
  if(typeof o.label==='string'&&LABEL.has(o.label))o.label=LABEL.get(o.label);
  Object.values(o).forEach(relabel);
}

const titleCase=s=>s.split(' ').map((w,i)=>i&&(SMALL.has(w)||w.startsWith('w/'))?w:w.replace(/^(\(?)(.)/,(_,p,c)=>p+c.toUpperCase())).join(' ');
// "floor (rogue / darkpath)" -> "floor (darkpath)". Words already in the name are dropped from the short form.
const suffix=(title,level)=>title.replace(/\s*\(([^()]*\/[^()]*)\)/,(_,inner)=>{
  const parts=inner.split('/').map(p=>p.trim()).filter(Boolean),base=new Set(title.toLowerCase().split(/[\s(]+/));
  const words=(level?parts.join(' '):parts.at(-1)).replace(/_/g,' ').replace(/([a-z])(\d+)\b/gi,'$1 $2').split(' ').filter(w=>w&&w.toLowerCase()!=='roguetown'&&(level||!base.has(w.toLowerCase()))).map(w=>({r:'right',l:'left'})[w.toLowerCase()]||w);
  return words.length?' ('+words.join(' ')+')':'';
});
// The spreadsheet calls baked bookbread "pear-stuffed butterdough (BookBread)"; the game calls it pear bookbread.
const tidy=title=>macros(title).replace(/^(\w+)-stuffed butterdough\s*(\(Poisoned\))?\s*\(BookBread\)$/i,'$1 bookbread $2').replace(/_/g,' ').replace(/\s*\(\s*/g,' (').replace(/\s*\)/g,')').trim();
function names(items){
  const canonical=require('./catalogue.cjs').canonical;
  // Try the short name, then the full path, then the original title (already unique) for anything that clashes.
  // The game's own crafting-recipe name ("left eye patch", "couch (right)") beats a code path; material counts are dropped.
  const recipeName=t=>{
    const named=[...new Set((t.preparationRoutes||[]).map(r=>r.recipeName).filter(Boolean).map(n=>tidy(n).replace(/\s*\((?:[+\d][^()]*)\)$/,'').replace(/^(\w+) - (.+)$/,'$2 $1').trim()))];
    return named.length===1&&canonical(named[0])!==canonical(suffix(tidy(t.title),0))?named[0]:null;
  };
  const fromPath=t=>/\([^()]*\/[^()]*\)/.test(t.title);
  const levels=[t=>fromPath(t)&&recipeName(t)||suffix(tidy(t.title),0),t=>recipeName(t)||suffix(tidy(t.title),1),t=>suffix(tidy(t.title),1),t=>macros(t.title)];
  const level=new Map(items.map(t=>[t,0]));
  // Items all get title case; reference names keep deliberate styling like "Servant (role)" unless lowercase or rewritten.
  const name=t=>{const raw=levels[level.get(t)](t);return t.section==='items'||/^[a-z\\]/.test(t.title)||raw!==tidy(t.title)?titleCase(raw):raw;};
  for(let round=0;round<levels.length;round++){
    const count=new Map();for(const t of items){const k=canonical(name(t));count.set(k,(count.get(k)||0)+1);}
    const clash=items.filter(t=>count.get(canonical(name(t)))>1&&level.get(t)<levels.length-1);
    if(!clash.length)break;clash.forEach(t=>level.set(t,level.get(t)+1));
  }
  // "Shell Statue (Shell Statue)" only says its name twice; drop the echo when the short name is free
  const taken=new Set(items.map(t=>canonical(name(t))));
  const echo=t=>{const n=name(t),m=n.match(/^(.+) \((.+)\)$/);return m&&canonical(m[1])===canonical(m[2])&&!taken.has(canonical(m[1]))?m[1]:n;};
  for(const t of items){const n=echo(t);if(n!==t.title){t.aliases=[...new Set([...(t.aliases||[]),t.title])];t.title=n;}}
}

function mergeStubs(data){
  const stub=t=>!t.sourceObjectType&&!t.steps?.length&&!t.preparationRoutes?.length&&!t.recipeRoutes?.length;
  const canonical=require('./catalogue.cjs').canonical,key=t=>t.category+'|'+canonical(suffix(tidy(t.title),0));
  const real=new Map(data.topics.filter(t=>t.section==='items'&&!stub(t)).map(t=>[key(t),t]));
  data.topics=data.topics.filter(t=>{
    const match=t.section==='items'&&stub(t)&&real.get(key(t));
    if(!match)return true;
    match.sources=[...match.sources,...t.sources.filter(s=>!match.sources.some(m=>m.url===s.url))];
    data.redirects[t.id]=match.id;
    return false;
  });
}

function sources(t){
  const seen=new Set();
  t.sources=(t.sources||[]).filter(s=>!seen.has(s.url)&&seen.add(s.url));
  for(const s of t.sources)if(/does not establish/.test(s.note))delete s.note;
}

// Weapons usually list the same attacks for both grips; show the table once.
function mergeGrips(t){
  const cases=t.itemProperties?.useCases;if(!cases)return;
  const plain=g=>JSON.stringify(g.attacks,(k,v)=>k==='source'?undefined:v);
  const standard=cases.find(g=>g.id==='possible_item_intents'),wielded=cases.find(g=>g.id==='gripped_intents');
  if(!standard||!wielded||plain(standard)!==plain(wielded))return;
  standard.title='Attacks — either grip';t.itemProperties.useCases=cases.filter(g=>g!==wielded);
}
function apply(data){
  for(const t of data.topics){
    sources(t);mergeGrips(t);
    clean(t);
    relabel(t.itemProperties);
    // a readable "Cooldown" already covers the raw recharge setting
    if((t.facts||[]).some(f=>f.label==='Cooldown'))for(const g of t.itemProperties?.useCases||[])g.facts=(g.facts||[]).filter(f=>!/^Base recharge setting/.test(f.label)&&!(f.label==='Charge system'&&f.value==='recharge'));
    if(t.section!=='items'&&t.gaps)t.gaps=t.gaps.filter(g=>g!=='No recipe is listed for this item yet.'); // item wording, wrong on creatures and guides
    if(t.relationships?.usedIn)t.relationships.usedIn=t.relationships.usedIn.filter(id=>id!=='item-ash');
  }
  mergeStubs(data);
  for(const section of ['items','reference'])names(data.topics.filter(t=>t.section===section));
  return data;
}
module.exports={apply,text,titleCase};
