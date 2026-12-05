/* SPDX-License-Identifier: AGPL-3.0-or-later */
// "Where it can ambush you": most creatures are not placed on the map but jump out of an area's ambush list
// (an area's ambush_mobs, inherited by its sub-areas). Each creature gets the named places whose list holds it,
// with how often an ambush there picks it, read from the area code and the map's own area names.
const fs=require('fs'),path=require('path');

function ambushLists(files){
  const lists=new Map(); // area type -> [[mob type, weight]] (empty when an area clears its parent's list)
  for(const text of files){
    let current=null,open=null;
    for(const raw of text.split('\n')){
      const line=raw.replace(/\/\/.*$/,'');
      if(open){for(const m of line.matchAll(/(\/mob\/[\w/]+)\s*=\s*(\d+(?:\.\d+)?)/g))open.push([m[1],Number(m[2])]);if(/\)\s*$/.test(line.trim())||/^\S/.test(raw))open=null;continue;}
      if(/^\/area\//.test(raw)){current=raw.trim().split(/\s/)[0];continue;}
      if(/^\S/.test(raw)){current=null;continue;}
      const m=current&&line.match(/^\s+ambush_mobs\s*=\s*(.*)$/);
      if(!m)continue;
      const list=[];lists.set(current,list);
      for(const x of m[1].matchAll(/(\/mob\/[\w/]+)\s*=\s*(\d+(?:\.\d+)?)/g))list.push([x[1],Number(x[2])]);
      if(/^list\(\s*$/.test(m[1].trim())||(/^list\(/.test(m[1].trim())&&!/\)\s*$/.test(m[1].trim())))open=list;
    }
  }
  return lists;
}
// shortcut: ambush_config datums (deep one parties and the like) are skipped; resolve them if creature parties matter
const inherited=(lists,type)=>{for(let t=type;t.split('/').length>2;t=t.slice(0,t.lastIndexOf('/')))if(lists.has(t))return lists.get(t);return [];};

function apply(data,files,index){
  const lists=ambushLists(files),creatures=new Map(data.topics.filter(t=>t.kind==='creature'&&t.sourceObjectType).map(t=>[t.sourceObjectType,t]));
  const creatureOf=type=>{for(let t=type;t.split('/').length>4;t=t.slice(0,t.lastIndexOf('/')))if(creatures.has(t))return creatures.get(t);};
  const found=new Map(); // topic -> place name -> {maps, share}
  for(const [key,m] of Object.entries(index.maps))for(const a of m.areas){
    const list=inherited(lists,a.type||''),total=list.reduce((n,[,w])=>n+w,0);
    for(const [mob,w] of list){
      const t=creatureOf(mob);if(!t||!total)continue;
      const places=found.get(t)||new Map(),p=places.get(a.name)||{maps:new Set(),share:0};
      p.maps.add(key);p.share=Math.max(p.share,w/total);places.set(a.name,p);found.set(t,places);
    }
  }
  for(const [t,places] of found){
    t.sections=(t.sections||[]).filter(s=>s.title!=='Where it can ambush you');
    t.sections.push({title:'Where it can ambush you',text:'Travelling through these places can spring an ambush that includes it. The figure is how often an ambush there picks it.',
      places:[...places].sort((a,b)=>b[1].share-a[1].share||a[0].localeCompare(b[0])).map(([name,p])=>({name:name[0].toUpperCase()+name.slice(1),area:name,map:name,maps:[...p.maps],tags:[`${Math.max(1,Math.round(p.share*100))}% of ambushes`]}))});
  }
  return found.size;
}
// every area file in the snapshot, wherever a module keeps it
function areaFiles(snap){
  const out=[],walk=d=>{for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=path.join(d,e.name);if(e.isDirectory())walk(p);else if(e.name.endsWith('.dm')){const s=fs.readFileSync(p,'utf8');if(s.includes('ambush_mobs'))out.push(s);}}};
  for(const d of ['code','modular','modular_azurepeak','modular_deserttown','modular_helmsguard'])if(fs.existsSync(path.join(snap,d)))walk(path.join(snap,d));
  return out;
}
module.exports={apply,ambushLists,areaFiles};
