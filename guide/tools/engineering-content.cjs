// SPDX-License-Identifier: AGPL-3.0-or-later
// Engineering parts: the carried item takes its name from the structure it places and has no text of its own.
// Values are read from code/game/rotational_objects (stress_use, set_stress_generation, cog_size).
const {revision}=require('./handler-content.cjs');
const base=`https://github.com/Rotwood-Vale/Ratwood-2.0/blob/${revision}/code/game/`;
const PARTS={
  cog:['Cogwheel','Passes turning power to touching cogs and shafts. Two cogs side by side turn in opposite directions.','Uses 3 power','rotational_objects/rotation_shaft.dm#L13'],
  large_cog:['Large Cogwheel','A cog twice the size of the normal one. Driving a small cog from a large one doubles its speed; the other way round halves it.','Uses 6 power','rotational_objects/rotation_shaft.dm#L19'],
  shaft:['Engineering Shaft','Carries turning power in a straight line between machines and cogs.','','rotational_objects/rotation_shaft.dm#L1'],
  horizontal:['Gearbox','Turns the direction of power along a flat line of shafts.','Uses 12 power','rotational_objects/horizontal_gearbox.dm#L1'],
  vertical:['Vertical Gearbox','Passes power up or down between levels.','Uses 12 power','rotational_objects/vertical_gearbox.dm#L1'],
  waterwheel:['Waterwheel','Makes power. Place it on a flowing river with enough water; the river’s direction sets which way it turns.','Makes 1024 power','rotational_objects/waterwheel.dm#L1'],
  minecart_rail:['Cart Rail','Track that carries carts.','','objects/minecart_system/minecart_rail.dm#L1'],
  railbreak:['Cart Rail Brake','Stops carts on the track. Needs turning power to work.','',''],
};
function apply(data){
  for(const t of data.topics){
    const type=t.sourceObjectType||'';
    if(!type.startsWith('/obj/item/rotation_contraption/'))continue;
    const part=PARTS[type.split('/').pop()];
    if(!part)continue;
    const [title,summary,power,source]=part;
    if(t.title!==title){t.aliases=[...new Set([...(t.aliases||[]),t.title])];t.title=title;}
    t.summary=summary; // replaces the generic workbook line these items carried
    t.publicContent=true;t.facts=t.facts||[];
    if(power&&!t.facts.some(f=>f.label==='Power'))t.facts.push({label:'Power',value:power.startsWith('Makes')?power.replace('Makes','Adds')+' to its network':power+' from its network'});
    if(source)t.sources=[...(t.sources||[]),{title:'Ratwood 2.0 source',url:base+source}];
  }
  return data;
}
module.exports={apply};
