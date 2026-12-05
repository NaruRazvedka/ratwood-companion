// SPDX-License-Identifier: AGPL-3.0-or-later
// A Places page: general map areas by region and what the game does when you enter them.
const {revision}=require('./handler-content.cjs');
const base=`https://github.com/Rotwood-Vale/Ratwood-2.0/blob/${revision}/`;
const ID='reference-places';
const REGIONS={'town/town.dm':'Town','town/undertown.dm':'Under the town','roguetownareas.dm':'Special places','woods.dm':'The Vale woods','woodsrockhill.dm':'Rockhill woods',
  'basingrove.dm':'Basin and grove','actualcoast.dm':'Coast','northcoast.dm':'Rotwood coast','undercoast.dm':'Undercoast','terrorbog.dm':'Terrorbog','bogrockhill.dm':'Rockhill bog',
  'mountdecap.dm':'Mount Decapitation','hotsprings.dm':'Hot springs','undergrove.dm':'Undergrove','underdark.dm':'Underdark','generic_caves.dm':'Caves','miscareas.dm':'Other',
  'byos.dm':'Other maps','areas/ruins/tomb.dm':'Ruins','random_dungeons/dungeons.dm':'Dungeons','random_dungeons/wretch_areas.dm':'Dungeons','random_dungeons/gethsmane.dm':'Dungeons',
  'random_dungeons/fishman_dungeon.dm':'Dungeons','random_dungeons/his_vault.dm':'Dungeons'};
// Read from /area/rogue/Entered in code/game/area/roguetownareas.dm.
const EFFECTS={town_area:'Men-at-arms get their town buff',tavern_area:'Tavern fighters get their buff',warden_area:'Wardens get their woods buff',cell_area:'Dungeoneers get their buff',
  holy_area:'Devout clergy feel blessed; holy warriors are affected',necra_area:'Saps your will, as at death’s door',viewing_area:'You get a better view, as in an arena',hoardmaster_protected:'Entering turns you to dust'};

const TAGS={town_area:'Town buff',tavern_area:'Tavern buff',warden_area:'Warden buff',cell_area:'Dungeoneer buff',holy_area:'Holy ground',necra_area:'Necra’s pull',viewing_area:'Arena view',hoardmaster_protected:'Turns you to dust'};
function apply(data,areas){
  const regions=new Map();
  for(const a of areas){const r=REGIONS[a.file]||'Other';if(!regions.has(r))regions.set(r,[]);regions.get(r).push(a);}
  // each place is a card with short effect tags; an effect most places in a region share is said once, and only the exceptions are tagged
  const effectsOf=a=>Object.keys(EFFECTS).filter(flag=>a.effects.includes(flag)&&!(flag==='warden_area'&&a.outdoors));
  const sections=[...regions].map(([title,list])=>{
    const shared=Object.keys(EFFECTS).filter(flag=>list.length>2&&list.filter(a=>effectsOf(a).includes(flag)).length*4>=list.length*3);
    const places=list.map(a=>{const own=effectsOf(a);return {name:a.name[0].toUpperCase()+a.name.slice(1),area:a.name,tags:[...own.filter(f=>!shared.includes(f)).map(f=>TAGS[f]),...shared.filter(f=>!own.includes(f)).map(f=>'No '+TAGS[f].toLowerCase())],...(a.type?{type:a.type}:{})};});
    const all=shared.every(f=>list.every(a=>effectsOf(a).includes(f)));
    return {title,text:shared.length?(all?'Everywhere here: ':'Almost everywhere here (exceptions are marked): ')+shared.map(f=>EFFECTS[f][0].toLowerCase()+EFFECTS[f].slice(1)).join('; ')+'.':undefined,places};
  });
  data.topics=data.topics.filter(t=>t.id!==ID);
  data.topics.push({id:ID,title:'Places',section:'reference',kind:'guide',category:'World',publicContent:true,status:'source',sourceRevision:revision,
    summary:'The named areas of the map, grouped by region, and the effects the game applies when you walk into some of them. Only general areas are listed, not routes or room layouts.',
    aliases:['map','areas','locations','regions','where is','dungeons'],requirements:[],steps:[],facts:[{label:'Anywhere outdoors',value:'Wardens get their woods buff. The places below add the indoor and underground ones that also count.'},...Object.entries(TAGS).map(([flag,label])=>({label,value:EFFECTS[flag]}))],related:[],gaps:['Some areas belong to other maps or only appear when a dungeon is rolled for the round.'],
    sources:[{title:'Ratwood 2.0 source',url:`${base}code/game/area/roguetownareas.dm#L28`}],sections});
  return data;
}
module.exports={apply,ID};
