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

function apply(data,areas){
  const regions=new Map();
  for(const a of areas){const r=REGIONS[a.file]||'Other';if(!regions.has(r))regions.set(r,[]);regions.get(r).push(a);}
  const sections=[...regions].map(([title,list])=>{
    const facts=Object.entries(EFFECTS).map(([flag,label])=>({label,value:list.filter(a=>a.effects.includes(flag)&&!(flag==='warden_area'&&a.outdoors)).map(a=>a.name).join(', ')})).filter(f=>f.value);
    return {title,paragraphs:[list.map(a=>a.name[0].toUpperCase()+a.name.slice(1)).join(' · ')],facts};
  });
  data.topics=data.topics.filter(t=>t.id!==ID);
  data.topics.push({id:ID,title:'Places',section:'reference',kind:'guide',category:'World',publicContent:true,status:'source',sourceRevision:revision,
    summary:'The named areas of the map, grouped by region, and the effects the game applies when you walk into some of them. Only general areas are listed, not routes or room layouts.',
    aliases:['map','areas','locations','regions','where is','dungeons'],requirements:[],steps:[],facts:[{label:'Anywhere outdoors',value:'Wardens get their woods buff. The lists below add the indoor and underground places that also count.'}],related:[],gaps:['Some areas belong to other maps or only appear when a dungeon is rolled for the round.'],
    sources:[{title:'Ratwood 2.0 source',url:`${base}code/game/area/roguetownareas.dm#L28`}],sections});
  return data;
}
module.exports={apply,ID};
