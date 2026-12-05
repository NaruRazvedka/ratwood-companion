/* SPDX-License-Identifier: AGPL-3.0-or-later */
// Groups for long reference lists, so a player browses by what a thing is instead of one alphabetical wall:
// status effects by what causes them, effect traits like Traits, heartbeast entries by kind, creatures by where they
// belong. Matched on the game path and name, so a new entry lands in a group (or the last one) by itself.
const GODS='astrata|noc(?!k)|eora|necra|ravox|pestra|dendor|abyssor|xylix|matthios|graggar|baotha|zizo|psy|malum';
const EFFECT_GROUPS=[ // first match wins, tested on the path after /datum/status_effect/
  ['Addictions & vices',/addiction|withdrawal|baotha_addiction/],
  ['Divine favour & miracles',new RegExp(`${GODS}|favor|bless|divine|prayer|sermon|parish|lay_hands|revival|rites|excomm|apostasy|holy|undermaiden|censer|guidinglight|guidance|heretic|ritual|churn|necras_vow|black_rot|devitalised|vitae`)],
  ['Songs, orders & rallies',/song|playing_|dirge|bardic|order\/|call_to|battle_cry|standard|phalanx|knight_prox|squire_prox|herald|mockery|stagehands|journey_end|peoplesbanner/],
  ['Magic & spells',/magic|arcyne|arcane|mishap|ward\b|barrier|conjure|attune|augury|leyline|obelisk|phase|stasis|thaumaturgy|verglas|celerity|haste|fortitude|featherfall|darkvision|nitevision|longstrider|iron_skin|crystalhide|dragonhide|enchant|cast_disrupted|mark|\bfly\b|twilight|immolation|weapon_binded|bindcd|shadow_mend|fleshmend|frost\b|firewalker|obfuscate|invigoration|potence|accel|decel|dream|soulbind|leash|vamp/],
  ['Healing & rest',/heal|regen|recuperation|massage|campfire|bed_rest|fireplace|vigor|originhealing|second_chance|psyvived|regenerative/],
  ['Food, drink & drugs',/meal|snack|drunk|drink|wine|ozium|moondust|druqks|weed|starsugar|herozium|seelie|psypowder|hungry|thirsty|fermented|peacecake|muncher|aril|sweet|metabolic|pomegranate|alch\//],
  ['Wounds, cold & sickness',/bleed|rot|plague|cold|chill|freez|frosted|scorch|overheat|frostbite|blind|parasit|infest|muscle_sore|brittle|vulnerable|exposed|hobbled|deathdoor|sleepy|sleeping|sun_blinded|lightningstruck|freon|stinky/],
  ['Combat & stuns',/cd$|clash|feint|dazed|stagger|stun|knockdown|immobilized|paralyzed|off_balanced|netted|swingdelay|parry|dagger|rage|berserk|adrenaline|empowered|sunder|strike|yeet|slip|bait|yield|surrender|exhaust|clickcd|arbalest|graggar|guard|champion|fortify|scalearmor|magearmor|gate_|clash|compliance|submissive/],
  ['Moods & feelings',/mood\/|love|goodlov|joy|grief|in_love|xylix_pratfall|bad|pacify|equalize|malaise/]
];
const CREATURE_GROUPS=[ // tested on the game path and title
  ['Orcs',/\/orc(\/|$)|\borc\b/i],
  ['Undead',/undead|deadite|skeleton|zombie|headless/],
  ['Farm animals & mounts',/chicken|\/cow|goat|swine|\/pig|piglet|truffle|horse|saiga|camel|foal|calf|\/cat\b|fogbeast|\(tame\)|\bcow\b/i],
  ['Wildlife',/volf|wolf|cabbit|venard|lynx|mole|rous|frog|mudcrab|bear|hyena|rakun|mossback|chafer|white_stag|stag|bramblesnout|antlion|spider|bauson|beespider|vernard|venard|\/rous|\brous\b/i],
  ['Monsters',/./]
];
const EFFECT_TRAIT_GROUPS=[ // tested on the name: effect traits come and go with a spell, miracle or item
  ['Faith & magic',/bless|vow|excommunicat|bewitch|bargain|serenity|leyline|barrier|magic|forbidden|research|student/i],
  ['Combat',/kick|martial|unstoppable|unbound|reckless|adrenaline|slow/i],
  ['Body & mind',/pain|breath|blood|fall|limp|ugly|speech/i]
];
const BEAST_KINDS=[['Start here',/^Heartbeasts$/],['Concepts',/\(heartbeast concept\)$/],['Archetypes',/\(heartbeast archetype\)$/],['Traits',/\(heartbeast trait\)$/],['Quirks',/\(heartbeast quirk\)$/]];

function apply(data){
  const orders={};
  const set=(category,groups,match,fallback)=>{orders[category]=[...groups.map(g=>g[0]),...(fallback?[fallback]:[])];
    for(const t of data.topics)if(t.category===category){const hit=groups.find(([,re])=>re.test(match(t)));t.group=hit?hit[0]:fallback||groups[groups.length-1][0];}};
  set('Status effects',EFFECT_GROUPS,t=>(t.sourceType||'').replace('/datum/status_effect/',''),'Other effects');
  // what is left keeps the game's own split: a lasting boon or a burden
  for(const t of data.topics)if(t.category==='Status effects'&&t.group==='Other effects')t.group=/^\/datum\/status_effect\/debuff\//.test(t.sourceType||'')?'Other afflictions':'Other boons';
  orders['Status effects']=[...orders['Status effects'].slice(0,-1),'Other boons','Other afflictions'];
  set('Effect traits',EFFECT_TRAIT_GROUPS,t=>t.title,'Other');
  set('Creatures',CREATURE_GROUPS,t=>(t.sourceObjectType||t.sourceType||'')+' '+t.title);
  // orcs are humanoid enemies: their tiles stay plain, since their art is a person rather than a creature to tell apart
  for(const t of data.topics)if(t.category==='Creatures'&&t.group==='Orcs'){delete t.sprite;delete t.spriteEvidence;}
  const beasts=data.topics.filter(t=>t.category==='Heartbeasts'),counts=new Map();
  set('Heartbeasts',BEAST_KINDS,t=>t.title,'Other');
  for(const t of beasts){const plain=t.title.replace(/ \(heartbeast (?:concept|archetype|trait|quirk)\)$/,'');counts.set(plain,(counts.get(plain)||0)+1);}
  // "Pain (heartbeast concept)" reads as "Pain" under Concepts; a name used twice (Curious) keeps its kind
  for(const t of beasts){const plain=t.title.replace(/ \(heartbeast (?:concept|archetype|trait|quirk)\)$/,'');if(plain!==t.title&&counts.get(plain)===1&&!data.topics.some(o=>o!==t&&o.title===plain)){t.aliases=[...new Set([...(t.aliases||[]),t.title])];t.title=plain;}}
  // list tags and table rows, read from the facts the entry pages already show
  const fact=(t,label)=>(t.facts||[]).filter(f=>f.label===label).map(f=>String(f.value));
  const STAT={Strength:'STR',Perception:'PER',Intelligence:'INT',Constitution:'CON',Willpower:'WIL',Speed:'SPD',Fortune:'LCK'};
  for(const t of data.topics){
    if(t.category==='Status effects'){
      const time=(fact(t,'Duration')[0]||'').replace(/^(\d+(?:\.\d+)?) seconds?$/,'$1 s').replace(/^(\d+(?:\.\d+)?) minutes?$/,'$1 min').replace(/^(\d+(?:\.\d+)?) hours?$/,'$1 h');
      const stats=fact(t,'Stat adjustment').map(v=>v.replace(/^(\w+) ([+-]?)(\d+)$/,(m,n,sign,x)=>`${STAT[n]||n} ${sign==='-'?'−':'+'}${x}`));
      t.tags=[time,...stats,...(fact(t,'If applied again')[0]||'').startsWith('Stacks')?['Stacks']:[]].filter(Boolean);
    }
    if(t.kind==='creature'&&t.category==='Creatures'){
      const butcher=(t.sections||[]).find(s=>s.yields)?.yields;
      t.sheet={group:t.group,health:fact(t,'Health')[0]||'',damage:fact(t,'Damage per hit')[0]||'',speed:(fact(t,'Stats')[0]||'').match(/Speed (\d+)/)?.[1]||'',
        dodge:fact(t,'Chance to dodge or parry')[0]||'',notices:fact(t,'Notices you from')[0]||'',
        drops:(butcher?.parts||[]).filter(p=>p.counts[0]?.n).map(p=>`${p.counts[0].n} ${p.name.toLowerCase()}`).join(', ')};
    }
  }
  data.groupOrders={...(data.groupOrders||{}),...orders,Traits:data.traitGroups};
  return data;
}
module.exports={apply,EFFECT_GROUPS,CREATURE_GROUPS,EFFECT_TRAIT_GROUPS};
