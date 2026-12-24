// SPDX-License-Identifier: AGPL-3.0-or-later
// "Where to get it" for items no recipe, shop, creature or loot list explains, from current-origins.json,
// and a plain sentence for those the game itself never hands out (current-unspawned-items.json).
const {shortName}=require('./readability.cjs');
const CARVED={how:'Carved from',title:'A hollowed pumpkin shell: cut it with a short blade and choose this face'};
// facts that sit in lists the importer cannot read
const HAND=[
  [/^\/obj\/structure\/table$/,{how:'Built from',title:'1 small log: pick “wooden table” in the crafting menu'}],
  [/^\/obj\/item\/flashlight\/flare\/torch\/lantern\/pumpkin(\/|$)/,CARVED],
  [/^\/obj\/item\/(artefact\/(eora_heart|dendor_hose|noc_phylactery|necra_censer)|artifact\/(ravox_lens|astrata_star)|fishingrod\/abyssoid|clothing\/gloves\/xylix|rogueweapon\/surgery\/multitool|rogueweapon\/hammer\/artefact\/malum)$/,
    {how:'Church research',title:'Malum’s craft study, then bought with church favor'}],
  [/\/water\/blessed$/,{how:'Made by prayer',title:'The Fill use of the Orison miracle: a holy caster touches a container'}],
  [/^\/datum\/reagent\/water\/salty$/,{how:'Scooped from',title:'The ocean, with any open container'}],
  [/^\/datum\/reagent\/water\/gross$/,{how:'Scooped from',title:'Swamp water, with any open container'}],
  [/^\/datum\/reagent\/water$/,{how:'Scooped from',title:'Wells, rivers and clean ponds, with a container'}],
  [/\/pumpkinshell$/,{how:'Cut from',title:'A pumpkin: cut it open with a short blade and scoop it empty with a spoon'}],
  [/\/magic\/voidstone$/,{how:'Dropped by',title:'A destroyed void obelisk'}],
  [/\/steel\/profane$/,{how:'Made at',title:'An assassin’s sigil, from a dagger and an organ'}],
  [/\/scrying\/eye$/,{how:'Made by',title:'The Zizo cult’s All-seeing Eye ritual, from a pair of eyes'}],
  [/\/obj\/item\/manuscript$/,{how:'Made with',title:'Two written papers: use one on the other'}],
  [/\/obj\/item\/skillbook$/,{how:'Written from',title:'An unfinished skillbook, once its pages are filled in'}],
  [/\/honey\/healing$/,{how:'Gathered from',title:'An apiary whose bees visited mostly poppies'}],
  [/\/roguecoin\/inqcoin$/,{how:'Paid by',title:'The Inquisition’s mail machine, for evidence and confessions'}],
  [/\/quest_writ\/(blockade|towner)$/,{how:'Issued as',title:'The scroll that comes with that contract'}],
  [/\/steward_report$/,{how:'Printed for',title:'The steward, each morning'}],
  [/\/cigbutt(\/|$)/,{how:'Left over from',title:'A smoked cigarette or cigar'}],
  [/\/obj\/item\/ramrod$/,{how:'Comes with',title:'Every ramrod-loaded firearm'}],
  [/\/organ\/appendix$/,{how:'Taken from',title:'A body, by surgery'}],
  [/\/spear\/otava$/,{how:'Starting gear for',title:'The knight who arrives with the Otavan nobles'}],
  [/\/roguetown\/nyle$/,{how:'Starting gear for',title:'The amirah who arrives with the Zybantine nobles'}],
  [/\/gilbranze\/eahasir$/,{how:'Found in',title:'The gold caravan’s handcart'}],
  [/\/matthios\/gilded\/astrata$/,{how:'Turned from',title:'The gilded amulet of Matthios: use it in hand to disguise it'}],
  [/\/ammo_box\/magazine\/internal/,{how:'Built into',title:'Its gun. You never hold this part on its own'}],
];
// farm produce the animals make themselves; first on the page even when shops also sell it
const FARM=new Map([
  ['/obj/item/reagent_containers/food/snacks/egg',{how:'Laid by',title:'Chickens, once they have been fed and have a nest'}],
  ['/datum/reagent/consumable/milk',{how:'Milked from',title:'Cows and goats: use a bucket on the animal'}],
]);
const LIMIT=6; // the guide shows this many without a fold
function apply(data,origins,{types:never=[],unnamed=[]}={},placed=new Set()){
  const items=new Map(),owners=new Map();
  for(const t of data.topics){
    const type=t.sourceObjectType||t.itemInfo?.type;
    if(t.section==='items'&&type&&!items.has(type))items.set(type,t);
    for(const type of [t.sourceObjectType,t.sourceType])if(type&&!owners.has(type))owners.set(type,t);
  }
  const role=type=>owners.get(type)||owners.get(type.replace(/\/[^/]+$/,''));
  for(const [type,rows] of Object.entries(origins)){
    const t=items.get(type);
    if(!t||t.acquisition?.length||t.preparationRoutes?.length||t.recipeRoutes?.length||t.steps?.length)continue;
    const found=[];
    const add=(how,title,topic,note)=>{if(title&&topic!==t&&!found.some(a=>a.how===how&&a.title===title))found.push({how,title,...(topic?{topicId:topic.id}:{}),...(note?{note}:{})});};
    for(const row of rows){
      if(row.roles)for(const r of row.roles){const topic=role(r);if(topic)add('Starting choice for',topic.title,topic);}
      else{const topic=owners.get(row.owner);add(row.how,topic?.title||shortName(row.title[0].toUpperCase()+row.title.slice(1)),topic);}
    }
    if(!found.length)continue;
    const more=found.length-LIMIT;
    t.acquisition=found.slice(0,LIMIT);
    if(more>0)t.acquisition[LIMIT-1].note=`and ${more} more`;
    const [file,line]=rows[0].source.split('#L'),url=`https://github.com/Rotwood-Vale/Ratwood-2.0/blob/${data.currentSource?.revision}/${file}#L${line}`;
    if(data.currentSource&&!(t.sources||=[]).some(s=>s.url===url))t.sources.push({title:'Where it comes from',url});
  }
  const bare=t=>!t.acquisition?.length&&!t.preparationRoutes?.length&&!t.recipeRoutes?.length&&!t.steps?.length&&!t.heatingRoutes?.length&&!t.potRecipes?.length;
  const unused=new Set(never),shared=new Set(unnamed);
  for(const t of data.topics){
    const type=t.sourceObjectType||t.itemInfo?.type;
    if(t.section!=='items'||!type||!bare(t)||placed.has(type))continue;
    const hand=HAND.find(([pattern])=>pattern.test(type));
    if(hand){t.acquisition=[{how:hand[1].how,title:hand[1].title}];continue;}
    const versions=[...items].filter(([other,o])=>other.startsWith(type+'/')&&!unused.has(other)&&o!==t).map(([,o])=>o);
    t.origin=versions.length?{text:'You will not find this plain version in a round. It is the pattern for these:',topicIds:versions.slice(0,12).map(o=>o.id)}
      :{text:unused.has(type)?'Nothing in the current game hands this out. It is unfinished or left over, so only staff could bring one into a round.':'The guide has not found where this comes from in the current game files.'};
  }
  for(const [type,row] of FARM){const t=items.get(type);if(t)t.acquisition=[{...row},...(t.acquisition||[])];}
  const lost=data.topics.find(t=>t.id==='cookbook-8b8466046483');
  if(lost&&bare(lost))lost.origin={text:'A name from the community cookbook. The current game has no dish called this.'};
  return data;
}
module.exports={apply};
