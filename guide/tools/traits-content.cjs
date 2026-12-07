/* SPDX-License-Identifier: AGPL-3.0-or-later */
// Traits and Skills, organised for a player: one Traits list grouped by what a trait does, tagged with where it comes
// from, its "Granted by" roles grouped like the class screen; and Skills as a sheet with who starts best at each.
// The groups are matched on the trait's game id and text, so a new trait lands in a group (or Other) by itself.
const GROUPS=[ // first match wins
  ['Faith, blessings & curses',/CURSE_|BLESS|SIGHT\b|NOCSIGHT|ZIZO|GRAGGAR|MATTHIOS|BAOTHA|XYLIX|EORAN|PSYD|INQUISITION|PURITAN|HERE(?:TIC|SIARCH)|CABAL|HORDE|DEPRAVED|COMMIE|CLERGY|VOTARY|CONVICTION|RITUALIST|RESONANCE|MONK_ROBE|ZURCH|SILVER_BLESSED|APRICITY|FORGEBLESSED|ROT_EATER|ORGAN_EATER|SOUL_EXAMINE|ABYSSOR_SWIM|JUSTICARSIGHT|DEATHSIGHT|WHITE_STAG|ANCESTOR/],
  ['Magic & the unnatural',/MAGIC|ARCYNE|LUX_|DREAMWALKER|VAMP|HEMOPHAGE|ROTMAN|DEATHLESS|BLOODPOOL|UNLYCKERABLE|NOWW|ZOMBIE|DEADITE|COUNTERSPELL|SILVER_WEAK|MONSTROUS|^ASSASSIN$|DNR|SKILLBLESSED/],
  ['Combat & armour',/ARMOR|ARMOUR|DODGE|FENCER|MAGEDEX|CRITICAL|BLOOD_RES|SHATTER|DISMEMBER|DECAPITATION|PAINSTUN|BITE|FANGS?|VENOM|BREADY|STEELHEART|LONGSWORD|DUALWIELD|BARBARIAN|BARBARIC|WEAPONLESS|TRAINER|THROWING|HARDSHELL|SCALEARMOR|SHARPER|BATTLE_CRY|SENTINEL|COMBAT|GUARDSMAN|TAVERN_FIGHTER|WOODSMAN|STANDARD|IGNOREDAMAGE|BIGGUY|FUSILIER|BOMBER|DECEIVING|NUMBED|PACIFISM|COMPLIANT|LOOSE_STRAPS/],
  ['Work & crafting',/SMITH|REPAIR|CHEF|SEEDKNOW|FISHER|_EXPERT|MINER|WEAVER|HUNTER|ENGINEER|CARPENTER|MASON|DYES|WRITER|CICERONE|GRAVEROBBER|METICULOUS|SUPPLY|TRACKER|SLEUTH|ALCHEMIST|BLACKBAGGER|SELF_SUSTENANCE|BATHHOUSE_DANCER/],
  ['Body & senses',/NOSE|STINK|REDOLENT|EATER|NOHUNGER|SLEEP|VISION|SHADES|CYCLOPS|EARS|BREATHING|DRINKER|TEMPERATURE|COLD_|HEAT_|HELLSPAWN|TOXIMMUNE|FALLDAMAGE|WING|LIGHT_STEP|SOFT_FOOTED|LONGSTRIDER|WOODWALKER|BOGWALKER|OVERWEIGHT|METABOLISM|LEPROSY|NORUN|SCREENSHAKE|DRUNK|EMPATH|SELF_AWARE|LIGHT_SENS|OUTDOORSMAN|WILDERNESS|EQUESTRIAN|STEPPE|SPIDERBORN|PERMAMUTE|COMICSANS|GOLD_AFFINITY|NATURALARMOR|OVIPOSITOR|PONYGIRL|CHASTITY/],
  ['Rank, law & society',/NOBLE|OUTLANDER|OUTLAW|RESIDENT|ALDERMAN|DEBTOR|AGENT_|SLAVE|CRIMINAL|ROYAL|HEARTFELT|NALEDI|TRIBAL|GANG_|WAGES|DUSTRUNNER|GOSSIP|INTELLECTUAL|AZURENATIVE|LOCAL_KNOW|BLACKOAK|WATCHFUL|HUMEN|XENO|TOLERANT|ASSASSIN_TARGET|GNOLL_HUNTED/],
  ['Mind & appearance',/MOOD|DETACHED|NIGHT_OWL|BEAUTIFUL|PRETTY|UNSETTLING|SCARRED|DISFIGURED|GOODLOVER|PHOBI|MANIAC/]
];
const RANDOM='Rolled at round start',OTHER_ROLES='Event and other-map roles',CHOICES='Virtues, vices and other traits';
const ORDER=[RANDOM,...GROUPS.map(g=>g[0]),'Other'];
const FROM={'Role granted':'Role','Character creation':'Character setup','Effect granted':'Effect','Special trait granted':'Random trait'};
const SKILL_GROUPS={combat:'Combat',craft:'Crafting',labor:'Labour',misc:'General',magic:'Magic'};
const LEVELS=['Novice','Apprentice','Journeyman','Expert','Master','Legendary'];

function apply(data){
  const titles=new Map();for(const t of data.topics)titles.set(t.title,(titles.get(t.title)||0)+1);
  const byTitle=new Map(data.topics.map(t=>[t.title,t]));
  const groupOf=new Map(),inGroups=new Set(); // role or specialty id -> class-screen group
  for(const g of data.roleGroups||[])for(const r of g.roles){groupOf.set(r.id,g.name);inGroups.add(r.id);for(const s of r.specialties){groupOf.set(s.id,g.name);inGroups.add(s.id);}}
  for(const t of data.topics){
    if(t.section!=='characters'||!['Role traits','Traits'].includes(t.category))continue;
    t.category='Traits';
    const random=/^\/datum\/special_trait\//.test(t.sourceType||''),id=(t.sourceType||'').replace(/^TRAIT_/,'');
    t.group=random?RANDOM:(GROUPS.find(([,re])=>re.test(id))||['Other'])[0];
    t.traitFrom=random?['Random at round start']:[...new Set((t.traitClasses||[]).map(c=>FROM[c]).filter(Boolean))];
    const facts=t.facts||[];
    if(!t.summary)t.summary=facts.find(f=>f.label==='In-game notice')?.value||'';
    // the old split tagged names "(role trait)", "(trait)"; keep a plain tag only where another entry has the name
    const plain=t.title.replace(/ \((?:role trait|trait(?:, TRAIT [A-Z_ ]+)?|TRAIT [A-Z_ ]+)\)$/,'');
    if(plain!==t.title){t.aliases=[...new Set([...(t.aliases||[]),t.title])];t.title=titles.get(plain)?plain+' (trait)':plain;}
    const granted=facts.filter(f=>f.label==='Granted by').map(f=>String(f.value));
    if(granted.length){
      const groups=new Map();
      for(const name of granted){const g=groupOf.get(byTitle.get(name)?.id)||(byTitle.get(name)?.kind==='role'?OTHER_ROLES:CHOICES);groups.set(g,[...(groups.get(g)||[]),name]);}
      const order=[...(data.roleGroups||[]).map(g=>g.name),OTHER_ROLES,CHOICES];
      t.sections=[{title:'Granted by',groups:[...groups].sort((a,b)=>order.indexOf(a[0])-order.indexOf(b[0])).map(([name,links])=>({name,links}))},...(t.sections||[]).filter(s=>s.title!=='Granted by')];
    }
    t.facts=facts.filter(f=>!['Granted by','Availability','In-game notice'].includes(f.label)||(f.label==='In-game notice'&&f.value!==t.summary));
  }
  data.traitGroups=ORDER;
  data.categories=data.categories.filter(c=>c!=='Role traits');
  // Skills: what it does, its group, the ordinary training limit, and the class-screen roles that start best at it
  const roles=data.topics.filter(t=>t.kind==='role'&&inGroups.has(t.id));
  for(const t of data.topics.filter(t=>t.category==='Skills'&&t.section==='characters')){
    let best=-1,who=[];
    for(const r of roles){const v=(r.facts||[]).find(f=>f.label===t.title)?.value,lv=LEVELS.indexOf(v);if(lv>best){best=lv;who=[];}if(lv===best&&lv>=0)who.push(r.title.replace(/ \((?:role|specialty)\)$/,''));}
    who=[...new Set(who)];
    t.sheet={group:SKILL_GROUPS[(t.sourceType||'').split('/')[3]]||'General',does:(t.summary||'').split(/(?<=\.)\s/)[0],
      limit:(t.facts||[]).find(f=>f.label==='Ordinary training limit')?.value||'',best:best<0?'':`${LEVELS[best]}: ${who.slice(0,5).join(', ')}${who.length>5?` and ${who.length-5} more`:''}`};
  }
  return data;
}
module.exports={apply,GROUPS,RANDOM};
