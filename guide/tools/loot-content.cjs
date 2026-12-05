// SPDX-License-Identifier: AGPL-3.0-or-later
// "Where to get it: random loot" from current-loot.json, grouped by the kind of place the spawner belongs to.
const PLACES={'dungeon_chest.dm':'Dungeon chests','sarcophagi.dm':'Sarcophagi','corpse_spawner.dm':'Corpses','clutter_spawner.dm':'Clutter around the map',
  'roguemapgen.dm':'Map loot spots','equipment_spawners.dm':'Equipment caches','loot_spawners.dm':'Loot spots','lootdrop.dm':'Loot spots','unassuming_fluff.dm':"Abyssor's dream realm"};
function apply(data,loot){
  const items=new Map();
  for(const t of data.topics)if(t.section==='items'&&t.sourceObjectType&&!items.has(t.sourceObjectType))items.set(t.sourceObjectType,t);
  for(const [type,spawners] of Object.entries(loot.items)){
    const t=items.get(type);if(!t)continue;
    const places=[...new Set(spawners.map(p=>PLACES[loot.spawners[p].source.split('#')[0].split('/').pop()]||'Loot spots'))];
    t.acquisition=t.acquisition||[];
    for(const title of places)if(!t.acquisition.some(a=>a.how==='Random loot'&&a.title===title))t.acquisition.push({how:'Random loot',title});
  }
  return data;
}
module.exports={apply};
