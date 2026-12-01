// SPDX-License-Identifier: AGPL-3.0-or-later
// "Where to get it: gathered or mined" from current-natural.json (trees, bushes, rocks, ore veins).
function apply(data,rows){
  const items=new Map();
  for(const t of data.topics)if(t.section==='items'&&t.sourceObjectType&&!items.has(t.sourceObjectType))items.set(t.sourceObjectType,t);
  for(const [type,sources] of Object.entries(rows)){
    const t=items.get(type);if(!t)continue;
    t.acquisition=t.acquisition||[];
    for(const s of sources){const title=s.from[0].toUpperCase()+s.from.slice(1);if(!t.acquisition.some(a=>a.how===s.how&&a.title===title))t.acquisition.unshift({how:s.how,title});}
  }
  return data;
}
module.exports={apply};
