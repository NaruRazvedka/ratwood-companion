/* SPDX-License-Identifier: AGPL-3.0-or-later */
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
function sanitize(data){
  const clone=structuredClone(data);
  clone.publicEdition=true;
  clone.topics=clone.topics.filter(t=>t.section!=='sources'&&t.kind!=='source'&&t.status!=='historical'); // removed from the game; the guide covers the current version only
    const sourceFields=['id','title','kind','section','category','aliases','related','sources','status','sourceRevision','sourceType','sourceObjectType','sprite','spriteEvidence','itemInfo','itemProperties','preparationRoutes','sourceRecipeVariants','potRecipes','heatingRoutes','recipeRoutes','ingredients','availability','station','recipe','publicContent','traitClass','traitClasses','choiceType','relationships','stationTools','browseTags','acquisition'];
  clone.topics=clone.topics.map(t=>{
    const out=Object.fromEntries(sourceFields.filter(k=>t[k]!==undefined).map(k=>[k,t[k]]));
    if(out.category==='Armor')out.category='Clothing & armor';
    const current=t.publicContent;
    const traced=t.recipeRoutes?.length||t.preparationRoutes?.length||t.sourceRecipeVariants?.length||t.potRecipes?.length||t.heatingRoutes?.length;
    out.summary=current||t.kind==='guide'?t.summary:'';
    out.requirements=current?t.requirements:traced?t.requirements||[]:[];
    out.steps=current?t.steps:traced?t.steps||[]:[];
    out.facts=current?t.facts:[];
    out.sections=t.kind==='guide'||current?t.sections:undefined;
    out.gaps=current?t.gaps:traced?[]:['A complete source-backed procedure is not yet attached.'];
    if(!traced){delete out.ingredients;delete out.station;}
    else if(t.recipeRoutes?.length)out.ingredients=t.recipeRoutes[0].ingredients.map(i=>({label:(i.amount!=null?i.amount+' '+(i.unit||'×')+' ':'')+i.name,tool:false,options:[{id:i.id,name:i.name}]}));
    if(out.sprite?.includes('client-pack')){delete out.sprite;delete out.spriteEvidence;}
    return out;
  });
  const ids=new Set(clone.topics.map(t=>t.id));
  clone.categories=[...new Set(clone.topics.map(t=>t.category))];
  for(const t of clone.topics)t.related=(t.related||[]).filter(id=>ids.has(id));
  delete clone.coverage;delete clone.source;delete clone.catalogueAudit;
  clone.counts={topics:clone.topics.length,guides:clone.topics.filter(t=>t.section==='guides').length};
  return clone;
}
const bucketOf=id=>id.replace(/[^a-z0-9]/gi,'').slice(-1).toLowerCase()||'0';
function writeBundles(data){
  const hash=require('node:crypto').createHash('sha256').update(JSON.stringify(data));
  for(const asset of ['app.js','core.js','styles.css','scenario-tools.js','tools-ui.js','tools.css'])if(fs.existsSync(path.join(root,asset)))hash.update(fs.readFileSync(path.join(root,asset)));
  data.contentVersion=hash.digest('hex').slice(0,12);
  for(const page of ['index.html','tools.html']){
    const file=path.join(root,page);if(!fs.existsSync(file))continue;
    let html=fs.readFileSync(file,'utf8');
    for(const asset of ['search.js','core.js','app.js','scenario-tools.js','tools-ui.js','styles.css','tools.css'])html=html.replace(new RegExp('((?:src|href)="'+asset.replaceAll('.','\\.')+')(?:\\?v=[^" ]*)?"','g'),'$1?v='+data.contentVersion+'"');
    fs.writeFileSync(file,html);
  }
  const core=require('../core.js'),buckets=new Map(),summary=structuredClone(data);
  // the index carries only what search, browse and tiles read; the page opens its full record from details/
  for(const key of ['currentCoverage','cookbookCoverage','referenceMigrations'])delete summary[key];
  const keys=[]; // full-text search words, in topic order; search-keys.js loads after the first paint
  summary.topics=data.topics.map(t=>{
    const filename='details/'+bucketOf(t.id)+'.js';
    if(!buckets.has(filename))buckets.set(filename,{});
    buckets.get(filename)[t.id]=t;
    const out={};for(const field of ['id','title','kind','section','category','summary','aliases','sprite','status','availability','adult'])if(t[field]!==undefined)out[field]=t[field];
    out.browseTags=core.itemTags(t);
    // search matches each word as a substring, so a word inside another word of the same key adds nothing
    const words=[...new Set(core.indexTopics([t])[0].searchKey.split(' '))];
    keys.push(words.filter(w=>!words.some(o=>o!==w&&o.includes(w))).join(' '));
    if(t.itemInfo?.description?.text)out.itemInfo={description:{text:t.itemInfo.description.text}};
    const profile=core.recipeProfile(t);
    if(JSON.stringify(profile)!==JSON.stringify(core.recipeProfile(out)))out.recipeProfile=profile; // the app works out the rest itself
    return out;
  });
  // the map's item popups and the guide's "Show on the map" buttons look items up by game type
  const links={};for(const t of data.topics)for(const p of [t.sourceObjectType,t.sourceType,t.itemInfo?.type])if(/^\/(obj\/item|mob\/living)\//.test(p||'')&&!links[p])links[p]=[t.id,(t.sprite||'').replace('assets/sprites/current/','')];
  fs.writeFileSync(path.join(root,'map-links.json'),JSON.stringify(links)+'\n');
  const dir=path.join(root,'details');fs.mkdirSync(dir,{recursive:true});
  for(const [file,topics] of buckets)fs.writeFileSync(path.join(root,file),`/* Generated public topic details. */\nObject.assign(globalThis.GUIDE_TOPIC_DETAILS||(globalThis.GUIDE_TOPIC_DETAILS={}),${JSON.stringify(topics)});\n`);
  fs.writeFileSync(path.join(root,'search.js'),`/* Generated public search index. */\n(function(root){const data=${JSON.stringify(summary)};const bucketOf=${bucketOf};data.detailBundles={};for(const t of data.topics){data.detailBundles[t.id]='details/'+bucketOf(t.id)+'.js';t.detailLoaded=false;}if(typeof module!=='undefined'&&module.exports)module.exports=data;root.GUIDE_DATA=data;})(globalThis);\n`);
  fs.writeFileSync(path.join(root,'search-keys.js'),`/* Generated full-text search words, in search.js topic order. */\nglobalThis.GUIDE_SEARCH_KEYS=${JSON.stringify(keys)};\n`);
  return {topics:data.topics.length,bundles:buckets.size,searchBytes:fs.statSync(path.join(root,'search.js')).size,keyBytes:fs.statSync(path.join(root,'search-keys.js')).size};
}
function main(){
  const seed=path.join(root,'sources/public-seed.json');
  const data=JSON.parse(fs.readFileSync(seed));
  const load=name=>{const raw=fs.readFileSync(path.join(root,'sources',name));return JSON.parse(name.endsWith('.gz')?require('node:zlib').gunzipSync(raw):raw);};
  const fresh=path.join(root,'sources/ratwood-current/manifest.json');
  if(fs.existsSync(fresh)){
    const revision=JSON.parse(fs.readFileSync(fresh)).revision;
    const routes=load('ratwood2-preparation-routes.json');
    if(routes.some(r=>r.source?.includes('/blob/'+revision+'/'))){
      const prior=new Set();
      for(const t of data.topics){
        if(t.preparationRoutes?.length||t.sourceRecipeVariants?.length||t.potRecipes?.length||t.heatingRoutes?.length){prior.add(t.id);for(const field of ['preparationRoutes','sourceRecipeVariants','potRecipes','heatingRoutes'])delete t[field];t.steps=[];t.requirements=[];t.ingredients=[];}
        if(t.recipeRoutes)t.recipeRoutes=t.recipeRoutes.filter(r=>!['Alchemy cauldron','Butchery'].includes(r.method));
      }
      const content=require('./ratwood2-content.cjs');
      const recipeCoverage=[...content.apply(data.topics,load('ratwood2-food-recipes.json')),...content.applyStews(data.topics,load('ratwood2-stew-recipes.json'))];
      fs.writeFileSync(path.join(root,'sources/ratwood2-recipe-coverage.json'),JSON.stringify(recipeCoverage,null,2)+'\n');
      content.applyHeating(data.topics,load('ratwood2-heating.json'));
      require('./recipe-audit.cjs').applyPreparation(data.topics,routes);
      for(const t of data.topics)if(prior.has(t.id)&&!t.preparationRoutes?.length&&!t.sourceRecipeVariants?.length&&!t.potRecipes?.length&&!t.heatingRoutes?.length){t.status='unverified';t.gaps=['A preparation route from the previous revision was not confirmed by the current import. Check its historical source before relying on it.'];t.availability={state:'needs-review',note:t.gaps[0]};}
    }
  }
  const current=path.join(root,'sources/current-content.json');
  if(fs.existsSync(current))require('./current-content.cjs').apply(data,JSON.parse(fs.readFileSync(current)));
  // after the recipe catalogue, so its pages keep their ids, and before the modules that attach acquisition by type
  if(fs.existsSync(path.join(root,'sources/ratwood2-item-text.json')))require('./missing-items-content.cjs').apply(data,load('ratwood2-item-text.json'),fs.existsSync(path.join(root,'sources/current-effects.json'))?load('current-effects.json').filled:{},fs.existsSync(path.join(root,'sources/current-unspawned-items.json'))?load('current-unspawned-items.json').types:[]);
  const heartbeasts=path.join(root,'sources/current-heartbeasts.json');
  if(fs.existsSync(heartbeasts))require('./heartbeast-content.cjs').apply(data,JSON.parse(fs.readFileSync(heartbeasts)));
  const creatures=path.join(root,'sources/current-creatures.json');
  if(fs.existsSync(creatures))require('./creature-content.cjs').apply(data,JSON.parse(fs.readFileSync(creatures)));
  // surgery creates the surgical tool items, so it runs before the steps that link items
  const surgery=path.join(root,'sources/current-surgery.json');
  if(fs.existsSync(surgery))require('./surgery-content.cjs').apply(data,JSON.parse(fs.readFileSync(surgery)));
  const trade=path.join(root,'sources/current-trade.json');
  if(fs.existsSync(trade))require('./trade-content.cjs').apply(data,JSON.parse(fs.readFileSync(trade)));
  const gear=path.join(root,'sources/current-role-gear.json');
  if(fs.existsSync(gear))require('./role-gear-content.cjs').apply(data,JSON.parse(fs.readFileSync(gear)),fs.existsSync(path.join(root,'sources/ratwood2-item-text.json'))?load('ratwood2-item-text.json'):[]);
  const changes=path.join(root,'sources/current-changes.json');
  if(fs.existsSync(changes))require('./changes-content.cjs').apply(data,JSON.parse(fs.readFileSync(changes)));
  const areas=path.join(root,'sources/current-areas.json');
  if(fs.existsSync(areas))require('./areas-content.cjs').apply(data,JSON.parse(fs.readFileSync(areas)));
  const loot=path.join(root,'sources/current-loot.json');
  if(fs.existsSync(loot))require('./loot-content.cjs').apply(data,JSON.parse(fs.readFileSync(loot)));
  const worn=path.join(root,'sources/current-worn-effects.json');
  if(fs.existsSync(worn))require('./worn-content.cjs').apply(data,JSON.parse(fs.readFileSync(worn)));
  const natural=path.join(root,'sources/current-natural.json');
  if(fs.existsSync(natural))require('./natural-content.cjs').apply(data,JSON.parse(fs.readFileSync(natural)));
  const effects=path.join(root,'sources/current-effects.json');
  if(fs.existsSync(effects))require('./effects-content.cjs').apply(data,JSON.parse(fs.readFileSync(effects)));
  const cookbook=path.join(root,'sources/cookbook-ledger.json');
  if(fs.existsSync(cookbook))require('./cookbook-content.cjs').apply(data,JSON.parse(fs.readFileSync(cookbook)));
  const textPath=path.join(root,'sources/ratwood2-item-text.json');
  if(fs.existsSync(textPath)){
    const records=JSON.parse(fs.readFileSync(textPath)),types=new Map(records.map(r=>[r.type,r]));
    for(const t of data.topics){const record=types.get(t.sourceObjectType||t.sourceType);if(record)t.itemInfo=record;}
  }
  const properties=path.join(root,'sources/ratwood2-item-properties.json.gz');
  if(fs.existsSync(properties))require('./recipe-audit.cjs').applyProperties(data.topics,load('ratwood2-item-properties.json.gz'));
  require('./handler-content.cjs').apply(data);
  require('./engineering-content.cjs').apply(data);
  require('./guides-content.cjs').apply(data);
  require('./navigation-content.cjs').apply(data,fs.existsSync(textPath)?load('ratwood2-item-text.json'):[],fs.existsSync(properties)?load('ratwood2-item-properties.json.gz'):[]);
  require('./missing-items-content.cjs').finish(data);
  const sprites=path.join(root,'sources/current-sprites.json');
  if(fs.existsSync(sprites)){
    const byType=new Map(JSON.parse(fs.readFileSync(sprites)).map(r=>[r.type,r]));
    for(const t of data.topics){const sprite=byType.get(t.sourceObjectType||t.sourceType);if(sprite){t.sprite=sprite.path;t.spriteEvidence={source:sprite.source,sheet:sprite.sheet,state:sprite.state,note:sprite.note,definition:sprite.definition,revision:sprite.revision,sha:sprite.sha};}}
  }
  // each guide card shows the sprite of the first item its sections link to
  const byTitle=new Map(data.topics.filter(t=>t.sprite&&t.section==='items').map(t=>[t.title.toLowerCase(),t]));
  for(const g of data.topics)if(g.section==='guides'&&!g.sprite){const hit=(g.sections||[]).flatMap(s=>s.links||[]).map(n=>byTitle.get(String(n).toLowerCase())).find(Boolean);if(hit)g.sprite=hit.sprite;}
  require('./reference-migrations.cjs').apply(data);
  const nativePath=path.join(root,'sources/current-native-mechanics.json');
  if(fs.existsSync(nativePath)){
    const evidence=load('current-native-mechanics.json');
    data.nativeEvidence=evidence.revision===data.currentSource?.revision&&evidence.passed===evidence.total?{revision:evidence.revision,engine:evidence.byondVersion,passed:evidence.passed,total:evidence.total,kind:evidence.evidenceKind,recorded:evidence.recordedAtUtc,limitations:evidence.limitations}:null;
  }
  const clean=sanitize(data);
  require('./readability.cjs').apply(clean);
  require('./adult-content.cjs').apply(clean);
  clean.updated=clean.currentSource?.reviewed||clean.updated;
  const audit=require('./recipe-audit.cjs');
  const declarations=fs.existsSync(path.join(root,'sources/ratwood2-preparation-routes.json'))?load('ratwood2-preparation-routes.json'):[];
  const byType=new Map(clean.topics.filter(t=>t.sourceObjectType).map(t=>[t.sourceObjectType,t]));
  const processingCoverage=declarations.map(r=>({id:r.id,recipeType:r.recipeType,source:r.source,evidence:r.evidence,topicId:byType.get(r.outputType)?.id||null,reason:r.evidence==='source'?'Source procedure indexed; unmatched outputs retain an identity gap.':(r.gaps||[]).join(' ')}));
  fs.writeFileSync(path.join(root,'sources/recipe-guidance-audit.json'),JSON.stringify({reviewed:clean.updated,items:audit.audit(clean.topics),processingCoverage},null,2)+'\n');
  fs.writeFileSync(path.join(root,'sources/item-text-coverage.json'),JSON.stringify(clean.topics.filter(t=>t.section==='items').map(t=>({id:t.id,title:t.title,type:t.itemInfo?.type||null,status:t.itemInfo?.description?.text?'description':t.itemInfo?.description?'empty':t.itemInfo?.descriptionDynamic?'context-dependent':'unmatched',mechanics:t.itemInfo?.mechanics?.length||0})),null,2)+'\n');
  // "Show on the map": items the map can find and named places it has, read from the map's own data
  const mapDir=path.join(root,'../map/data');
  if(fs.existsSync(path.join(mapDir,'items.json'))){
    const mapNames=new Map(JSON.parse(fs.readFileSync(path.join(mapDir,'items.json'),'utf8')).items.map(([name,type])=>[type,name]));
    const areaNames=new Set(Object.values(JSON.parse(fs.readFileSync(path.join(mapDir,'index.json'),'utf8')).maps).flatMap(m=>m.areas.map(a=>a.name)));
    for(const t of clean.topics){
      const name=[t.sourceObjectType,t.sourceType,t.itemInfo?.type].map(p=>mapNames.get(p)).find(Boolean);
      if(name)t.mapFind=name;
      if(t.id===require('./areas-content.cjs').ID)for(const s of t.sections||[])if(s.paragraphs?.length){s.places=s.paragraphs[0].split(' · ').map(n=>[n,[...areaNames].find(a=>a.toLowerCase()===n.toLowerCase())||'']);delete s.paragraphs;}
    }
  }
  const bundles=writeBundles(clean);
  fs.writeFileSync(path.join(root,'data.js'),`/* Generated public field guide. */\n(function(root){const data=${JSON.stringify(clean)};if(typeof module!=='undefined'&&module.exports)module.exports=data;root.GUIDE_DATA=data;})(globalThis);\n`);
  console.log(JSON.stringify(bundles));
}
if(require.main===module)main();
module.exports={sanitize,writeBundles};
