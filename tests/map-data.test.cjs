/* SPDX-License-Identifier: AGPL-3.0-or-later */
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const zlib=require('node:zlib');
const dir=path.join(__dirname,'../map/data');
const index=JSON.parse(fs.readFileSync(path.join(dir,'index.json'),'utf8'));
const TYPES={cells:Uint32Array,areas:Uint16Array,flags:Uint8Array,stackStart:Uint32Array,sprite:Uint32Array,dx:Int16Array,dy:Int16Array,color:Uint32Array,order:Float32Array,kind:Uint8Array,lightXY:Uint16Array,lightRange:Float32Array,lightColor:Uint32Array};

test('map index names a revision, both maps and existing atlas pages',()=>{
  assert.match(index.revision,/^[a-f0-9]{40}$/);
  assert.deepEqual(Object.keys(index.maps),['rockhill','dun_world']);
  for(const page of index.atlas)assert.ok(fs.existsSync(path.join(dir,page.file)),page.file);
});

test('map sprites leave out editor helpers and artwork not cleared for redistribution',()=>{
  const bad=index.sprites.filter(s=>/licensed-infraredbaron|modular_deserttown\/icons\/clothing\/|sexcon|\/helpers\//i.test(s.key));
  assert.deepEqual(bad.map(s=>s.key),[]);
});

test('map sprites show what the game shows after loading, not mapper markers',()=>{
  // arrows on roofs, doors and curtains and "W" on water floors are swapped out when a round starts
  const markers=index.sprites.filter(s=>/\|(?:roof\w*-arw|\w+dir|\w*[a-z]W\d?|rockwd)\|/.test(s.key));
  assert.deepEqual(markers.map(s=>s.key),[]);
});

test('every level decodes and points only at real stacks, sprites and zones',()=>{
  for(const [name,m] of Object.entries(index.maps))m.levels.forEach((meta,z)=>{
    const raw=zlib.gunzipSync(fs.readFileSync(path.join(dir,meta.file)));
    const buf=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),lv={};
    for(const [key,[offset,length]] of Object.entries(meta.sections))lv[key]=new TYPES[key](buf,offset,length);
    const where=`${name} level ${z+1}`,tiles=m.width*m.height,stacks=lv.stackStart.length-1;
    assert.equal(lv.cells.length,tiles,where);assert.equal(lv.areas.length,tiles,where);assert.equal(lv.flags.length,tiles,where);
    assert.ok(lv.cells.every(c=>c<stacks),where+': stack index');
    assert.ok(lv.stackStart.every((v,i)=>!i||v>=lv.stackStart[i-1]),where+': stack order');
    assert.equal(lv.stackStart[stacks],lv.sprite.length,where);
    assert.ok(lv.sprite.every(s=>s<index.sprites.length),where+': sprite index');
    assert.ok(lv.areas.every(a=>a<=m.areas.length),where+': zone index');
    assert.equal(lv.lightXY.length/2,lv.lightColor.length,where);
    // lamps light up through brightness/bulb_colour, not light_outer_range: their warm default colour must be present
    assert.ok(lv.lightColor.some(c=>c===0xf9ad80ff),where+': lamp light');
  });
});

test('passages lead to a real tile of the same map, or are marked as leading off it',()=>{
  for(const [name,m] of Object.entries(index.maps)){
    assert.ok(m.links.length>0,name);
    for(const l of m.links){
      assert.ok(l.offMap||Array.isArray(l.to),`${name} ${l.x},${l.y},${l.z}`);
      if(l.to){const [x,y,z]=l.to;assert.ok(x>=1&&x<=m.width&&y>=1&&y<=m.height&&z>=1&&z<=m.levels.length,`${name} target`);}
    }
  }
});

test('item search points at real items and tiles, with a chance for each spot',()=>{
  const items=JSON.parse(fs.readFileSync(path.join(dir,'items.json'),'utf8'));
  assert.ok(items.items.length>100);
  assert.ok(items.items.every(([name,p,adult])=>name&&/^\/(obj\/item|mob\/living)/.test(p)&&!/sexcon/i.test(p)&&(adult===undefined||adult===1)));
  assert.ok(items.items.some(([,p])=>p.startsWith('/mob/living')),'creatures are searchable');
  for(const [name,flat] of Object.entries(items.maps)){
    const m=index.maps[name];
    assert.equal(flat.length%6,0,name);
    assert.equal(items.from[name].length,flat.length/6,`${name} has a source slot per spot`);
    assert.ok(items.from[name].every(i=>i>=0&&i<items.sources.length));
    for(let i=0;i<flat.length;i+=6){
      const [item,x,y,z,kind,pct]=flat.slice(i,i+6);
      assert.ok(item<items.items.length&&x>=1&&x<=m.width&&y>=1&&y<=m.height&&z>=1&&z<=m.levels.length&&kind<=2&&pct>=1&&pct<=100,`${name} spot ${i/6}`);
    }
  }
});

test('map item popups find guide entries for most items',()=>{
  const items=JSON.parse(fs.readFileSync(path.join(dir,'items.json'),'utf8')).items;
  const links=JSON.parse(fs.readFileSync(path.join(__dirname,'../guide/map-links.json'),'utf8'));
  assert.ok(items.filter(([,p])=>links[p]).length>items.length/2);
  assert.ok(Object.values(links).every(([id,sprite])=>id&&(!sprite||/^(?:[\w-]+\/)?[\w-]+\.png$/.test(sprite))));
});
