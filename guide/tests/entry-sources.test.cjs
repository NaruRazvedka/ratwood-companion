const test=require('node:test'),assert=require('node:assert/strict');
const {apply}=require('../tools/origins-content.cjs'),{howToGet}=require('../tools/build-public.cjs'),{mergeOldNames}=require('../tools/reference-migrations.cjs');
const data=require('../data.js');
const item=(id,type,more={})=>({id,title:id,section:'items',sourceObjectType:type,...more});

test('items with no recipe say where they come from, or plainly that the game never hands them out',()=>{
  const topics=[item('ring','/obj/item/ring'),item('gold','/obj/item/ring/gold',{steps:['Smith it.']}),item('lost','/obj/item/lost'),item('gift','/obj/item/gift'),{id:'monk',title:'Monk',section:'characters',sourceType:'/datum/job/monk'},item('mapped','/obj/item/mapped')];
  apply({topics},{'/obj/item/gift':[{how:'Given to',owner:'/datum/job/monk',title:'monk',source:'a.dm#L1'}]},{types:['/obj/item/lost'],unnamed:['/obj/item/ring']},new Set(['/obj/item/mapped']));
  const by=Object.fromEntries(topics.map(t=>[t.id,t]));
  assert.deepEqual(by.gift.acquisition,[{how:'Given to',title:'Monk',topicId:'monk'}]);
  assert.deepEqual(by.ring.origin.topicIds,['gold']);
  assert.match(by.lost.origin.text,/Nothing in the current game/);
  assert.equal(by.gold.origin,undefined);assert.equal(by.mapped.origin,undefined,'the map already answers it');
});

test('every published item has a recipe, a source, a place or an explanation',()=>{
  const bare=data.topics.filter(t=>t.section==='items'&&!t.acquisition?.length&&!t.preparationRoutes?.length&&!t.recipeRoutes?.length&&!t.steps?.length&&!t.potRecipes?.length&&!t.sourceRecipeVariants?.length&&!t.heatingRoutes?.length&&!t.origin&&!t.mapFind);
  assert.deepEqual(bare.map(t=>t.title),[]);
});

test('brandies and spirits name the brew they start from',()=>{
  const route=data.topics.find(t=>t.title==='Apple Brandy').preparationRoutes[0];
  assert.equal(route.ingredients[0].type,'/datum/reagent/consumable/ethanol/cider');
  assert.match(route.steps[0],/Apple Cider.*first/);assert.ok(route.requirements.includes('Copper distiller'));
});

test('an ingredient hint prefers gathering over buying, and buying over luck',()=>{
  const acquisition=[{how:'Random loot',title:'Caches'},{how:'Sold by',title:'The merchant'},{how:'Mined from',title:'Salt vein'}];
  assert.equal(howToGet({title:'Salt',acquisition}),'Mined from Salt vein');
  assert.equal(howToGet({title:'Salt',acquisition:acquisition.slice(0,2)}),'Sold by the merchant');
  assert.equal(howToGet({title:'Nothing'}),'');
});

test('an old name with a recipe of its own is never merged away',()=>{
  const make=more=>({topics:[{id:'item-iron',title:'Iron',...more},{id:'item-iron-bar',title:'Iron Bar'}]});
  const merged=mergeOldNames(make());
  assert.equal(merged.redirects['item-iron'],'item-iron-bar');assert.deepEqual(merged.topics[0].aliases,['Iron']);
  assert.equal(mergeOldNames(make({preparationRoutes:[{}]})).topics.length,2);
});
