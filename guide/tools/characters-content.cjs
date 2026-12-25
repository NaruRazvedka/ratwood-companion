/* SPDX-License-Identifier: AGPL-3.0-or-later */
// The Characters tab: roles, traits and skills, plus character creation split into Vices, Virtues, Quirks and Statpacks.
// NOTES say in plain words what a choice does in play, read from the game code at REVIEWED; the game's own text often
// says only how it feels. A new game version keeps them, and tools/carry-reviews.py flags the files to re-check.
const REVIEWED='0f5556eaf9bcc8e2b9aa90ed9c59cb25479a625c';
const MOVED=['Roles','Role traits','Traits','Skills'];
const CREATION=[['/datum/charflaw/','Vices'],['/datum/virtue/','Virtues'],['/datum/quirk/','Quirks']];
const STATS=['STR','PER','INT','CON','WIL','SPD','LCK'];
const craving=(minutes,sated,debuff)=>`An addiction. The first craving comes 6 to 60 minutes into the round, then every ${minutes} minutes. Until you ${sated}, you are stressed and get ${debuff}.`;
const NOTES={
  // vices
  'charflaw/addiction/alcoholic':craving(90,'get properly drunk (about two cups of strong drink)','−1 INT and −1 WIL'),
  'charflaw/addiction/kleptomaniac':craving(60,'steal something','−2 LCK'),
  'charflaw/addiction/junkie':craving(90,'take a drug (poppy milk, druqks, ozium, moondust, herozium, starsugar, vitae essence or lux)','−1 STR and −1 CON'),
  'charflaw/addiction/smoker':craving(90,'smoke something with nicotine','−1 STR and −1 CON'),
  'charflaw/addiction/caffiend':craving(40,'drink tea or coffee','−1 WIL and −1 LCK'),
  'charflaw/addiction/godfearing':craving(60,'pray and are heard by your patron','−2 WIL'),
  'charflaw/addiction/sadist':craving(60,'see someone within 7 tiles scream in pain','−1 WIL and −1 LCK'),
  'charflaw/addiction/masochist':craving(60,'scream in pain yourself','−1 CON and −1 WIL'),
  'charflaw/addiction/lovefiend':craving(90,'are sated','−1 WIL and −1 LCK'),
  'charflaw/addiction/baothamarked':craving(45,'are sated','−1 CON and −1 WIL'),
  'charflaw/addiction/corpulent':'You must keep eating. Every 50 minutes you need 12 bites of food (fine fare or better counts double). While hungry for more you have −2 SPD and recover stamina at half speed. You also pant whenever you are above half stamina.',
  'charflaw/badsight':'Without your spectacles your sight is blurred and you have −20 PER and −5 SPD. You start with spectacles in your stash and +1 Reading.',
  'charflaw/paranoid':'Stressed when more than two people of other species are within 7 tiles, and by the sight of blood.',
  'charflaw/isolationist':'Stressed when more than three people are within 7 tiles.',
  'charflaw/clingy':'Stressed when nobody is within 7 tiles. Gives no quirk points.',
  'charflaw/noeyer':'Your right eye is gone: you wear an eyepatch and see a narrower view.',
  'charflaw/noeyel':'Your left eye is gone: you wear an eyepatch and see a narrower view.',
  'charflaw/noeyeall':'You are blind. You start with a walking staff and a blindfold, and your screen is mostly dark.',
  'charflaw/colorblind':'Your screen is shown in black and white.',
  'charflaw/compliant':'You lose every struggle against a grab, thieves can rob you freely, and things are stripped from you twice as fast.',
  'charflaw/nudist':'You refuse to wear clothing.',
  'charflaw/inhumen_anatomy':'You cannot wear hats or shoes.',
  'charflaw/missing_nose':'Your nose is gone: you recover stamina at half speed.',
  'charflaw/disfigured':'Your face is unrecognisable, so others see you as "Unknown" (unless you also have Scarred).',
  'charflaw/pacifism':'You cannot bring yourself to harm others.',
  'charflaw/nude_sleeper':'You can only sleep naked in a bed, and things are taken from you faster while you sleep.',
  'charflaw/loose_armor':'Armour that breaks on you is flung off, and you are stripped twice as fast.',
  'charflaw/unintelligible':'You do not speak Common, and you lose 6 Reading.',
  'charflaw/greedy':'You see rough prices of things, but must keep coin on you: at least 70% of your starting purse, a target that rises by 25 to 35 plus 15% every 35 to 40 minutes (up to 250) and eases if you miss it for 50 minutes. Below it you are stressed and get −1 WIL and −1 LCK.',
  'charflaw/narcoleptic':'Every 7 to 15 minutes there is a 60% chance you collapse asleep for 30 to 50 seconds. Pain keeps you awake a few times, and moon dust helps. You also fall asleep quickly.',
  'charflaw/sleepless':'You can never sleep.',
  'charflaw/mute':'You cannot speak.',
  'charflaw/critweakness':'You bleed twice as fast, critical hits, fractures and mortal wounds are deadlier, and you can be beheaded while standing.',
  'charflaw/silverweakness':'Silver burns you when you hold it or are struck with it.',
  'charflaw/leprosy':'−1 to every stat, and people who look at you are stressed.',
  'charflaw/mind_broken':'You see hallucinations for the whole round.',
  'charflaw/hemophage':'Only blood feeds you: ordinary food deals toxin damage. You gain a biting attack to drink blood.',
  'charflaw/weak':'−4 STR.',
  'charflaw/weak_heart':'Once you are half worn out (a third when stressed) your chest may tighten, blurring your sight and slowing you briefly. Once you are three-quarters worn out (60% when stressed) you can collapse for a few seconds. Not available to constructs or bloodless races.',
  'charflaw/frail':'−4 CON.',
  'charflaw/slow':'−4 SPD.',
  'charflaw/dull':'−4 INT.',
  'charflaw/unlucky':'−4 LCK.',
  'charflaw/indebted':'Every 30 minutes a payment of at least 30 coins (or 20% of your bank account, whichever is more) is taken. If you cannot pay you are stressed, and once a bounty of 100 to 200 coins is put on you.',
  'charflaw/lawless':'You start with a bounty on your head. You choose who posted it, how serious the crime is, and whether the authorities know your face.',
  'charflaw/limbloss/arm_r':'Your right arm is a wooden replacement: it does not bleed or feel pain, but it is fragile and cannot grip weapons.',
  'charflaw/limbloss/arm_l':'Your left arm is a wooden replacement: it does not bleed or feel pain, but it is fragile and cannot grip weapons.',
  'charflaw/limbloss/leg_r':'Your right leg is a wooden replacement: it does not bleed or feel pain, but it is fragile.',
  'charflaw/limbloss/leg_l':'Your left leg is a wooden replacement: it does not bleed or feel pain, but it is fragile.',
  'charflaw/noflaw':'No vice. Costs 3 triumphs; if you have fewer, you get a random vice instead.',
  'charflaw/eznoflaw':'No vice and no quirk points.',
  'charflaw/randflaw':'A 50% chance of a random vice, otherwise none.',
  'charflaw/marked_by_baotha':'You carry Baotha\'s brand and must sate your urges often to avoid stress.',
  'charflaw/virgin':'Marks your character as a virgin. Gives no other effect.',
  // virtues
  'virtue/pack/brokensoul':'Gives Tolerant (no stress from certain species and origins) and Deadened (you feel no mood or stress at all).',
  'virtue/pack/travelingscholar':'Gives three virtues: Intellectual, Rich and Shrewd, and Equestrian.',
  'virtue/pack/scrappysurvivor':'Gives two virtues: Forester and Feral Appetite.',
  'virtue/pack/enchanter':'Gives two virtues: Socialite and Performer.',
  'virtue/thief/drug_runner':'You run dust for the Thieves\' Guild: Journeyman Knives, Thieves\' Cant, two satchels and a dagger in your stash, and a daily drug delivery by HERMES. You can recognise other Guild members.',
  'virtue/utility/failed_squire':'You can repair and polish arms and armour. A hammer, polishing cream, a fine brush, armour plates and a sewing kit wait in your stash.',
  'virtue/heretic/zchurch_keyholder':'You know the way to the local heretic conclave and can use its hidden passage.',
  'virtue/utility/mountable':'Others can ride you like a saiga.',
  'virtue/combat/dualwielder':'With a one-handed weapon in each hand (Journeyman or better in both), you alternate attacks between them, and every fifth strike uses both. Your parry and dodge drop by 5% while you do.',
  'virtue/utility/feral_appetite':'You can eat raw, rotten or poisonous food, organs, and drink dirty water without harm.',
  'virtue/utility/deadened':'You feel no mood and no stress, good or bad.',
  'virtue/movement/acrobatic':'You can jump further and land exactly where you aim, even at a run.',
  'virtue/utility/woodwalker':'You move through woods without snapping twigs, can stand on leaves without falling, gather twice as much from bushes, and can sleep on branches.',
  'virtue/combat/sharp':'Your Intelligence helps you defend: every 2 points of INT above 10 adds 10% to your parry and dodge chance (potion and drug boosts do not count).',
  'virtue/utility/deathless':'You do not need to eat or breathe.',
  // quirks
  'quirk/annoyingface':'Your speech shows in an odd font, and people looking at you notice it. Costs no points.',
  'quirk/selfaware':'Checking your own body shows exact damage numbers.',
  'quirk/redolent':'You have a strong body odour that others notice and that can rub off on them unless you bathe. You pick the scent.',
  'quirk/hunted':'Gnolls are drawn to hunt you, and may kill you. Costs no points.',
  'quirk/nightowl':'Night lifts your mood, and staying up late does not stress you.',
  'quirk/roughlover':'Your intimacy can injure your partner.',
  'quirk/unsettling':'People who look at you are stressed.',
  'quirk/ovipositor':'An adult body option.',
  'quirk/fabledlover':'Your partners are pleased by your company.',
  'quirk/empath':'You notice when people around you are in pain.',
  'quirk/assassintarget':'Assassins are told you are a target and may kill you for good. Costs no points.',
  'quirk/scarred':'Facial scars make you hard to recognise. Costs no points.',
  'quirk/pretty':'People who look at you get a small mood boost.',
  'quirk/ugly':'People who look at you are stressed (unless they are ugly too). Costs no points.',
  'quirk/deadnose':'You do not smell rot or the sewers, so they do not bother you.',
  'quirk/resident':'You live here: you have a home in the city and a treasury account, and you are not an outlander. As an Adventurer, Mercenary or Court Agent, the townsfolk also know you.',
  'quirk/disgracednoble':'You were once noble; people who look closely can tell your family is disgraced.'
};
// The game's class-select screen: roles in display order, split before these titles (SetChoices in preferences.dm).
const ROLE_GROUPS=[['Royalty',''],['Manor workers','Court Magician'],['Garrison','Knight Captain'],['Church','Bishop'],['Merchants','Merchant'],['Citizens','Archivist'],['Foreigners','Towner']];
const VILLAINS=['Bandit','Wretch','Gnoll','Assassin','Cultist']; // GLOB.villain_positions: picked as antagonists, not on that screen
function roleGroups(topics){
  const byId=new Map(topics.map(t=>[t.id,t])),maps=Math.max(0,...topics.map(t=>t.roleOffMaps?.length||0));
  const jobs=topics.filter(t=>t.roleOrder!==undefined&&t.roleSlots>0&&!(maps&&t.roleOffMaps?.length===maps)).sort((a,b)=>a.roleOrder-b.roleOrder||a.title.localeCompare(b.title));
  const groups=[...ROLE_GROUPS.map(([name])=>({name,roles:[]})),{name:'Antagonists',roles:[]}];let at=0;
  for(const t of jobs){
    const name=t.aliases?.[0]||t.title.replace(/ \(role\)$/,'');
    const split=ROLE_GROUPS.findIndex(([,first],i)=>i>at&&first===name);if(split>0)at=split; // a missing split role must not merge the groups after it
    const specialties=(t.related||[]).map(id=>byId.get(id)).filter(s=>s&&/^\/datum\/advclass\//.test(s.sourceType||'')).map(s=>({id:s.id,title:s.title.replace(/ \(specialty\)$/,'')}));
    (VILLAINS.includes(name)?groups.at(-1):groups[at]).roles.push({id:t.id,title:t.roleTitle||name,specialties,...(t.roleOffMaps?{notOn:t.roleOffMaps}:{})});
  }
  return groups.filter(g=>g.roles.length);
}
function apply(data,statpacks){
  const titles=new Set(data.topics.map(t=>t.title));
  for(const t of data.topics){
    if(t.section!=='reference')continue;
    if(MOVED.includes(t.category)){t.section='characters';continue;}
    if(t.category!=='Character creation')continue;
    const kind=CREATION.find(([p])=>(t.sourceType||'').startsWith(p));if(!kind)continue;
    t.section='characters';t.category=kind[1];
    // "(setup)" told it apart from the trait of the same name; in its own sheet the plain name is clearer
    const plain=t.title.replace(/ \((?:setup|-\d+ TRI)\)$/,'');if(plain!==t.title&&!titles.has(plain)){titles.add(plain);t.aliases=[...new Set([...(t.aliases||[]),t.title])];t.title=plain;}
    const fact=label=>(t.facts||[]).find(f=>f.label===label)?.value;
    const note=NOTES[(t.sourceType||'').replace('/datum/','')];
    if(note){t.sections=[{title:'In play',text:note},...(t.sections||[]).filter(s=>s.title!=='In play')];t.reviewedNote={revision:REVIEWED};}
    const cost=kind[1]==='Vices'?fact('Quirk points granted'):kind[1]==='Quirks'?fact('Quirk-point cost'):fact('Triumph cost');
    t.sheet={points:String(cost??0),does:note||fact('Effect')||fact('Skill adjustment')||t.summary||''};
  }
  for(const p of statpacks?.statpacks||[]){
    const stats=STATS.filter(s=>p.stats[s]!==undefined).map(s=>{const v=p.stats[s];return Array.isArray(v)?`${v[0]} to +${v[1]} ${s}`:`${v>0?'+':'−'}${Math.abs(v)} ${s}`;});
    data.topics.push({id:'statpack-'+p.type.split('/').pop(),title:p.name,kind:'guide',section:'characters',category:'Statpacks',publicContent:true,status:'source',sourceRevision:statpacks.revision,sourceType:p.type,
      summary:p.desc,aliases:[],related:[],requirements:[],steps:[],gaps:[],
      facts:[{label:'Group',value:p.group},{label:'Stat changes',value:stats.join(', ')||(p.name==='Virtuous'?'None: you pick a virtue instead':'None')}],
      sheet:{group:p.group,stats:Object.fromEntries(STATS.map(s=>[s,p.stats[s]===undefined?'':Array.isArray(p.stats[s])?`${p.stats[s][0]}…+${p.stats[s][1]}`:(p.stats[s]>0?'+':'−')+Math.abs(p.stats[s])]))},
      sources:[{title:'Ratwood 2.0 source',url:`https://github.com/Rotwood-Vale/Ratwood-2.0/blob/${statpacks.revision}/${p.source}#L${p.line}`}]});
  }
  data.roleGroups=roleGroups(data.topics);
  for(const c of ['Vices','Virtues','Quirks','Statpacks'])if(!data.categories.includes(c))data.categories.push(c);
  return data;
}
module.exports={apply,NOTES,REVIEWED,roleGroups};
