/* SPDX-License-Identifier: AGPL-3.0-or-later */
// Player-facing cleanup, run last in the public build: plain wording, tidy names, no empty spec rows.
// Edit the tables below to change wording; every refresh passes through here.

// Sentences that tell the player nothing. Removed wherever they appear.
const DROP=new Set(['Meet the listed skill/trait requirements.',
  'Gather the listed materials and keep the listed tools within reach.',
  'Meet the listed skill/trait requirements and complete the crafting action.',
  'Conditional effects and character-specific restrictions are described in the linked source; live-server deployment has not been checked.',
  'Initial contents and processing targets come from the item definition. Runtime preparation, portion size, quality and serving can change the result.',
  'Initial casting settings, before character modifiers and special cast checks. The charge system determines whether a recharge setting means time or a number of charges. Required items and restrictions can also be enforced by the spell handler.',
  'The applying ability or item can change duration and removal conditions. An effect-granted trait is not necessarily temporary.',
  'Exact granting and removal conditions depend on the role or effect that supplies this trait.',
  'The initial rotprocess is null or false. This does not prevent burning or other damage.',
  // stock summaries the importers fall back to when the game gives no description
  'A named action-family ability in the pinned source.','A spell defined by Ratwood.','A role defined by Ratwood.','A trait defined by Ratwood.',
  'A skill defined by Ratwood.','A named status shown by the game.','Choose me!','Preparation and item information.','A named vice / flaw in character setup.',
  'An arcyne discipline.','An aspect with these spell choices.','An aspect with the following source-defined spell selections.',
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
  ['Base intent settings; runtime overrides and character effects can change timings and damage. Deciseconds are tenths of a second.','Times are the base values, before your stats and skills.'],
  ['Capacity and transfer amounts use the game’s source reagent units. Grid space, item footprints, size limits and type restrictions apply together. The item-count ceiling is not the number of objects that fit in the grid. Additional insertion rules can be set during play.','Capacity is in the game’s liquid units.'],
  ['Force is the starting melee damage value, not guaranteed health damage. Attack mode, grip, stats, skill, quality, armor and item condition affect the result. A zero wielded override does not mean the weapon deals zero damage.','Damage is the base value before skill, stats, quality and armor.'],
  ['Base fare before serving. A platter raises food one rank, up to Lavish; favorites and hated foods have separate effects.','Serving it on a platter raises it one rank, up to Lavish.'],
  ['Choose one of the source preparation routes below. Inputs are alternatives; use the quantity and tools shown for that route.','Each way below works on its own. Pick the ingredient you have.'],
  ['Does not rot under the food decay system','Does not rot'],
  ['Choose one source preparation input','Any one of these'],['Raw input — choose one heating route','Raw item: any one of these'],['Pot ingredient — choose one source variant','For the pot: any one of these'],
  ['These inputs are alternatives; exact batch yields are listed only where established by the source.','Any one of them is enough.'],
  ['Its source aging transformation produces an aged cheese wheel when its freshness/aging counter completes.','When its shelf life runs out it turns into an aged wheel, not a rotten one.'],
  ['Leave a whole, unaged cheese wheel undisturbed where aging can progress.','Leave a whole cheese wheel somewhere safe and do not cut it.'],
  ['Choose one of the exact animal butchery routes below, obtain its carcass and use a suitable butchering tool.','Kill one of the animals below and butcher the carcass with a knife or cleaver.'],
  ['Choose one of the listed heating routes; they are alternatives.','Any of the cooking methods below works.'],
  ['The raw handpie is now ready for its separate baking or frying route.','The raw handpie is ready to bake or fry.'],
  ['A fixed batch yield is not established by the indexed processing fields.','The game files give no fixed amount for a batch.'],
  ['Complete the action to produce its six remaining flesh portions; this route destroys the pumpkin instead of preserving its shell.','You get its six portions of flesh, but the shell is lost.'],
  ['Water drain per source time tick','Water used per growth tick'],
  ['A complete source-backed procedure is not yet attached.','No recipe is listed for this item yet.'],
  ['Acquisition is not yet confirmed for this exact source type.','The guide does not know where to get this yet.'],
  ['This required equipment is source-identified; its acquisition remains unconfirmed.','The guide does not know where to get this yet.'],
  ['Answer as the beast’s designated listener; other speakers are ignored by this task handler.','Answer as the beast’s chosen listener; it ignores anyone else.'],
  ['No fixed base value; recipe-derived appraisal may apply','No fixed price'],
  ['An aspect with the following source-defined spell selections.','An aspect with these spell choices.'],
  ['Obtained by butchering animals; choose a source-backed carcass and quality route below. Yields depend on the animal and butchering result.','Obtained by butchering animals. Pick an animal and result below; the amount depends on both.'],
  ['Granted by character traits, roles or effects that explicitly supply it. This entry does not imply that it can be selected at character creation.','Granted by a role, trait or effect.'],
]);

// Gaps, source notes and facts with these phrases are verification notes for maintainers.
const MAINTAINER=/^Display names are not resolved|^The initial counter uses SHELFLIFE|^Skill: null|^(source )?item null$|deployment|live[- ]server|static source evidence|^Unresolved coverage|pinned (source|repository|revision|scoring)|not been (tested|checked|verified)|^Source handler values/i;

// Spec rows hidden from players; and labels reworded.
const HIDE_PROPERTY=new Set(['mag_type','smelt_bar_num','integrity_failure','implement_refund','plant_def_type','seed_identity']);
const HIDE_LABEL=new Set(['Availability evidence']);
const KEEP_NO=new Set(['can_parry','antimagic_allowed']); // "No" is useful information for these
const LABEL=new Map([
  ['Base melee force','Damage'],['Wielded melee force override','Two-handed damage'],['Base thrown force','Thrown damage'],
  ['Strength requirement value','Strength needed'],['Base parry defense','Parry defense'],['Wielded defense bonus','Two-handed defense bonus'],
  ['Time to equip yourself','Time to put on'],['Time to remove yourself','Time to take off'],['Base movement slowdown','Movement slowdown'],
  ['Reagent capacity (source units)','Capacity'],['Initial craftsmanship tier','Craftsmanship tier'],['Source effect description','Effect'],
  ['Initial reagent contents','Contains'],['Metabolism per processing cycle (units)','Digested per tick (units)'],['Hard strength requirement','Unusable below that strength'],
  ['Minimum base harvest','Smallest harvest'],['Maximum base harvest','Largest harvest'],['Base maturation time','Time to grow'],['Base produce time','Time between harvests'],
  ['Nutrition for maturation','Soil nutrition to grow'],['Nutrition for production','Soil nutrition per harvest'],
  ['Reagent capacity (units)','Holds (3 units make an ounce)'],['Release fatigue cost','Stamina cost'],
]);

const SMALL=new Set(['a','an','and','as','at','by','de','des','du','for','in','la','le','of','on','or','the','to','with']);
const macros=s=>s.replace(/\\(improper|proper|the|a|an) ?/gi,'');
const oz=n=>+(n/3).toFixed(1);
function text(s){
  s=macros(s);
  if(REWRITE.has(s))return REWRITE.get(s);
  // the game counts liquids in units, 3 to an ounce; players think in ounces
  s=s.replace(/(\d+(?:\.\d+)?) ounces \(\d+ source units\)/g,'$1 ounces').replace(/(\d+) source units of (\w+)/g,(_,n,what)=>`${+(n/3).toFixed(1)} ounces of ${what}`).replace(/\bsource units?\b/g,m=>m.endsWith('s')?'units':'unit');
  s=s.replace(/^(\d+) internal reagent units \(3 units per ounce\)$/,'$1 units (3 units make an ounce)').replace(/ +, +/g,', ').replace(/(\S) {2,}/g,'$1 ');
  s=s.replace(/(\d+) (?:source )?reagent units of (\w+)/g,(_,n,what)=>`${oz(n)} ounces of ${what}`)
    .replace(/^The source creates (\d+) [×x] (.+)\.$/,'You get $1 × $2.')
    .replace(/,? ?Additional source flags: \d+$/,'')
    .replace(/Unresolved source input/g,'an item the game does not name')
    .replace(/ using its linked tenderizing route\.$/,' first; it has its own page.')
    .replace(/ from its linked recipe\.$/,'; it has its own page.')
    .replace(/processed with clamp\((.+?), 20, 100\)% chance\./,'threshed too, with a chance of $1 (at least 20%, at most 100%).')
    .replace(/^crop contribution target \(potency-dependent\)$/,'× crop value');
  // a lone code identifier ("improvised_hemostat") reads as words
  if(/^[a-z]+(?:_[a-z]+)+$/.test(s))s=s.replace(/_/g,' ');
  // recipe steps: the numbered list already says "then", and every use of an item in the game is a timed action
  s=s.replace(/^Use the appropriate cutting\/chopping tool and complete the cutting action\.$/,'Cut it with a cutting or chopping tool.')
    .replace(/,? (?:and )?(?:complete|completing|finish|finishing) (?:the|each) (?:[\w-]+ )?(?:action|recipe step)(?: in that order)?(?=[.,;]| to )/g,'')
    .replace(/ or supported cutting surface\b/g,' or other cutting surface').replace(/^This consumes the filling and pie dough and creates one /,'This makes one ');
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
      if(k==='url'||k==='id'||k==='type'||k==='property'||k==='code')continue; // keys the app matches on, not words a player reads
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
  if(/ \(deciseconds\)$/.test(o.label)&&/^[\d.]+$/.test(o.value)){o.label=o.label.replace(' (deciseconds)','');o.value=+(o.value/10).toFixed(2)+' s';}
  if(o.skill==='null')delete o.skill;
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
const tidy=title=>macros(title).replace(/\s*\(Secret!\)/i,'').replace(/^(\w+)-stuffed butterdough\s*(\(Poisoned\))?\s*\(BookBread\)$/i,'$1 bookbread $2').replace(/_/g,' ').replace(/\s*\(\s*/g,' (').replace(/\s*\)/g,')').trim();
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
  // a bare "Item" says nothing; "Booth02" is a numbered variant
  for(const t of items){
    let next=t.title;
    if(/^item$/i.test(next)&&t.sourceObjectType)next=titleCase(t.sourceObjectType.split('/').pop().replace(/_/g,' '));
    next=next.replace(/([A-Za-z])0(\d)$/,'$1 $2');
    if(next!==t.title&&!items.some(o=>o!==t&&canonical(o.title)===canonical(next))){t.aliases=[...new Set([...(t.aliases||[]),t.title])];t.title=next;}
  }
  // "Bottle (Rogue Water)" -> "Bottle (Water)", "Scarf (Scarf)" -> "Scarf": drop code words and words the name already has, if it stays unique
  const used=new Map();for(const t of items){const k=canonical(t.title);used.set(k,(used.get(k)||0)+1);}
  const CODE=new Set(['rogue','roguetown','consumable','base','variant','basic','item','obj']);
  for(const t of items){
    const m=t.title.match(/^(.*?) \((.*)\)$/);if(!m)continue;
    const base=new Set(m[1].toLowerCase().split(/[^a-z0-9']+/));
    const kept=m[2].split(' ').filter(w=>!CODE.has(w.toLowerCase())&&!base.has(w.toLowerCase()));
    const next=kept.length?`${m[1]} (${kept.join(' ')})`:m[1];
    if(next===t.title||used.has(canonical(next)))continue;
    used.set(canonical(next),1);used.set(canonical(t.title),(used.get(canonical(t.title))||1)-1);
    t.aliases=[...new Set([...(t.aliases||[]),t.title])];t.title=next;
  }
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
  creatureNames(data.topics.filter(t=>t.category==='Creatures'));
  distinct(data.topics.filter(t=>t.section==='reference'));
  codePaths(data);
  dropEmpty(data);
  for(const t of data.topics)if(t.acquisition?.length&&t.gaps)t.gaps=t.gaps.filter(g=>g!=='No recipe is listed for this item yet.'); // "Where to get it" already answers
  return data;
}
// Same-named reference entries ("High" for each drug) get a short tag so search results can be told apart.
const KIND={'Spells & abilities':'spell','Status effects':'effect','Traits':'trait','Character creation':'setup','Role traits':'role trait','Effect traits':'effect trait','Skills':'skill','Roles':'role','Creatures':'creature'};
function distinct(topics){
  const groups=new Map();for(const t of topics){const k=t.title.toLowerCase();if(!groups.has(k))groups.set(k,[]);groups.get(k).push(t);}
  for(const list of groups.values()){
    if(list.length<2)continue;
    const kinds=new Set(list.map(t=>t.category));
    for(const t of list){
      const tail=(t.sourceType||t.sourceObjectType||'').split('/').pop().replace(/_/g,' ');
      const sameKind=list.filter(o=>o.category===t.category).length>1;
      const tag=[kinds.size>1?KIND[t.category]||t.category.toLowerCase():'',sameKind&&tail&&!t.title.toLowerCase().includes(tail.toLowerCase())?tail:''].filter(Boolean).join(', ');
      if(tag)retitle(t,tag);
    }
    // still alike (two systems with the same name): use the first part of the code path where they differ
    const path=t=>(t.sourceType||t.sourceObjectType||'').split('/');
    const tags=list.filter(t=>list.some(o=>o!==t&&o.title===t.title)).map(t=>{
      const mine=path(t),other=path(list.find(o=>o!==t&&o.title===t.title));
      const at=[...mine].reverse().findIndex((seg,i)=>seg!==[...other].reverse()[i]);
      return [t,at>=0?mine[mine.length-1-at].replace(/_/g,' '):''];
    });
    for(const [t,tag] of tags)if(tag&&!t.title.toLowerCase().includes(tag.toLowerCase()))retitle(t,tag);
  }
}
// "Hunter (specialty)" + "spear" -> "Hunter (specialty, spear)"
function retitle(t,tag){
  t.aliases=[...new Set([...(t.aliases||[]),t.title])];
  t.title=t.title.endsWith(')')?t.title.slice(0,-1)+', '+tag+')':`${t.title} (${tag})`;
  t.tagged=true; // the app shows the bracketed tags under the name
}
// Creature variants are named from their code path: "horse/male/black/tame" -> "Horse (male, black, tame)".
function creatureNames(topics){
  for(const t of topics){
    if(!t.title.includes('(')||!t.sourceObjectType)continue;
    const base=t.title.split(' (')[0],segs=t.sourceObjectType.split('/'),at=segs.map(x=>x.toLowerCase()).lastIndexOf(base.toLowerCase().split(' ')[0]);
    if(at<0)continue;
    const tail=segs.slice(at+1).map(x=>x.replace(/_/g,' '));
    t.title=tail.length?`${base} (${tail.join(', ')})`:base;
    if(tail.length)t.tagged=true;
  }
}
// Names captured before renaming keep code-style variants: "Surgeon's bag (surgery_bag / full)" -> "Surgeon's bag (full)".
const shortName=n=>n.replace(/\s*\(([^()]*)\/([^()]*)\)/,(_,a,b)=>' ('+b.trim().replace(/_/g,' ')+')');
// "/obj/item/clothing/neck/roguetown/psicross/naledi" inside text becomes the item's name.
function codePaths(data){
  const byType=new Map(data.topics.filter(t=>t.sourceObjectType).map(t=>[t.sourceObjectType,t.title]));
  const name=type=>byType.get(type)||type.split('/').pop().replace(/_/g,' ');
  const fix=v=>v.replace(/^Variable or unresolved: list \((.*)\)$/,'$1').replace(/\/(?:obj|datum|mob)\/[\w/]+/g,name);
  // only text a reader sees; type fields stay code paths because recipes and links use them
  const TEXT=new Set(['value','text','summary','note']),LISTS=new Set(['steps','gaps','requirements','paragraphs']);
  const walk=o=>{if(Array.isArray(o))return o.forEach(walk);if(!o||typeof o!=='object')return;for(const [k,v] of Object.entries(o)){if(typeof v==='string'&&TEXT.has(k))o[k]=fix(v);else if(Array.isArray(v)&&LISTS.has(k))o[k]=v.map(x=>typeof x==='string'?fix(x):(walk(x),x));else if(typeof v==='object')walk(v);}};
  for(const t of data.topics)walk(t);
}
// Workbook leftovers with nothing to show that no recipe, guide or connection points to.
function dropEmpty(data){
  const has=t=>t.summary||t.facts?.length||t.sections?.length||t.steps?.length||t.itemProperties?.useCases?.length||t.recipeRoutes?.length||t.preparationRoutes?.length||t.sourceRecipeVariants?.length||t.potRecipes?.length||t.heatingRoutes?.length||t.itemInfo?.description||t.acquisition?.length;
  const linked=new Set();
  for(const t of data.topics){
    for(const g of Object.values(t.relationships||{}))for(const id of g)linked.add(id);
    JSON.stringify([t.recipeRoutes,t.preparationRoutes,t.ingredients,t.stationTools]).replace(/"id":"([^"]+)"/g,(_,id)=>linked.add(id));
  }
  const named=new Set();for(const t of data.topics)for(const s of t.sections||[])for(const l of s.links||[])named.add(String(l).toLowerCase()); // guides link by name
  for(const t of data.topics)if(named.has(t.title.toLowerCase()))linked.add(t.id);
  // only the old community-workbook rows; empty game definitions still mark that the game has them
  for(const row of [...(data.cookbookCoverage||[]),...(data.currentCoverage||[])])if(row.topicId)linked.add(row.topicId); // imported records keep their page
  // also name-only stubs from the workbook import: no game type behind them and nothing pointing at them
  const stub=t=>t.status==='community'||(t.section==='items'&&!t.sourceObjectType&&!t.sourceType);
  data.topics=data.topics.filter(t=>!stub(t)||has(t)||linked.has(t.id));
  const ids=new Set(data.topics.map(t=>t.id));for(const t of data.topics)t.related=(t.related||[]).filter(id=>ids.has(id));
}
module.exports={apply,text,titleCase,shortName};
