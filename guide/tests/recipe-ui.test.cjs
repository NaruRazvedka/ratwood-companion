const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const core=require('../core.js');
const data=require('../data.js');
const topics=core.indexTopics(data.topics);
function renderers(){
  const app=fs.readFileSync(require.resolve('../app.js'),'utf8');
  const prefix=app.slice(0,app.indexOf('  mainPanel=mount('));
  const context={GUIDE_DATA:data,GuideCore:core,window:{localStorage:{getItem:()=>null}},location:{href:'https://example.invalid/guide/',pathname:'/guide/',search:''},history:{replaceState(){}},URL};
  vm.runInNewContext(prefix+'globalThis.renderers={articleHTML,recipePanelHTML,mount};})();',context);
  return context.renderers;
}

test('recipe summary retains source units, unknowns and route differences',()=>{
  const slab=topics.find(t=>t.aliases?.includes('Slab of dough'));
  assert.equal(core.recipeSummary(slab).yield,'2 item(s)');
  assert.ok(core.recipeSummary(slab).tools.includes('Sharp tool'));
  const wine=core.recipeSummary(topics.find(t=>t.title==='Wine-Raspberry'));
  assert.equal(wine.yield,'6 bottles per batch');assert.match(wine.time,/300 seconds brewing/);assert.match(wine.value,/65 mammons/);
  const cake=topics.find(t=>t.title==='Apple Cake');
  const timed=(cake.sourceRecipeVariants||[]).map(r=>r.baseSecondsPerStep).filter(v=>v!=null);
  if(timed.length)assert.ok(timed.every(v=>core.recipeSummary(cake).time.includes(String(v))));
  else assert.match(core.recipeSummary(cake).time,/Not fixed/,'Historical timing evidence must not be carried into a newer source revision.');
  assert.equal(cake.recipeProfile.evidence,'source');
  const unknown=core.recipeSummary({});assert.equal(unknown.yield,'Not stated');assert.match(unknown.time,/Not fixed/);
  const varied=core.recipeSummary({preparationRoutes:[{outputQuantity:2},{outputQuantity:4}]});assert.equal(varied.yield,'Varies by route');assert.equal(varied.alternative,true);
});

test('filters combine method and skill on the same route and preserve evidence uncertainty',()=>{
  const rows=core.indexTopics([{id:'a',title:'Example',section:'items',category:'Dishes',status:'source',recipeAudit:{state:'source-procedure'},itemProperties:{quality:{label:'Fine'}},preparationRoutes:[{method:'Smithing',skill:'Armorsmithing',steps:[]},{method:'Cutting',skill:'Cooking',steps:[]}]},{id:'b',title:'Unknown',section:'items',category:'Dishes',status:'source'},{id:'c',title:'Conflict',section:'items',availability:{state:'conflicting-route'}}]);
  assert.equal(core.search(rows,{quality:'Fine',method:'Smithing',skill:'Armorsmithing',evidence:'source'})[0].id,'a');
  assert.deepEqual(core.search(rows,{method:'Smithing',skill:'Cooking'}),[]);
  assert.equal(core.search(rows,{evidence:'incomplete'})[0].id,'b');assert.equal(core.search(rows,{evidence:'conflict'})[0].id,'c');
  assert.deepEqual(core.filterOptions(rows,{skill:'Cooking'}).method,['Cutting']);
  assert.deepEqual(core.filterOptions(rows,{method:'Smithing'}).skill,['Armorsmithing']);
  const options=core.filterOptions(topics);assert.ok(options.method.includes('Baking'));assert.ok(options.skill.includes('Sewing'));assert.ok(!options.skill.some(s=>s==='null'||s.startsWith('/')));
});

test('articles use one compact recipe panel with collapsed prerequisites and footer provenance',()=>{
  const ui=renderers(),t=topics.find(t=>t.title==='Hardtack');
  for(const compact of [false,true]){
    const html=ui.articleHTML(t,compact);
    assert.ok(html.indexOf('entry-lead')<html.indexOf('recipe-panel'),'one-line description leads');
    if(html.includes('<h2>At a glance</h2>'))assert.ok(html.indexOf('recipe-panel')<html.indexOf('<h2>At a glance</h2>'),'recipe comes before specifications');
    assert.doesNotMatch(html,/<dt>Yield<\/dt><dd>1 item\(s\)<\/dd>/);
    assert.ok(html.includes('<dt>'+core.escapeHTML('Tools & requirements')+'</dt>'));
    assert.doesNotMatch(html,/<dt>Yield<\/dt><dd>Not stated/,'an unknown yield is not shown');
    assert.doesNotMatch(html,/Not fixed/,'unknown preparation time is hidden');
    assert.match(html,/recipe-diagram/);assert.match(html,/data-prerequisite=/);
    assert.doesNotMatch(html,/<details class="ingredient-card"[^>]* open/);
    assert.doesNotMatch(html,/source-details|Other preparation routes|Source preparation routes/);
  }
  const conflict=ui.articleHTML({...topics.find(t=>t.id==='sheet-7-r52'),availability:{state:'conflicting-route',label:'Conflicting preparation route',reason:'Two recipes.',sources:[]}},true);
  assert.match(conflict,/availability-note/);if(conflict.includes('recipe-panel'))assert.ok(conflict.indexOf('availability-note')<conflict.indexOf('recipe-panel'));
  const hostile=ui.recipePanelHTML({id:'unsafe',title:'<img src=x>',section:'items',recipeRoutes:[{ingredients:[{name:'<script>bad()</script>'}],steps:['<b>unsafe</b>']}]});
  assert.match(hostile,/&lt;script&gt;/);assert.doesNotMatch(hostile,/<script>|<img src=x>/);
});

test('filter controls update actual catalogue results, reset, and hide on an article',()=>{
  class Element{
    constructor(){this.listeners={};this.dataset={};this.value='';this.classList={toggle(){},add(){}};this.innerHTML='';}
    addEventListener(name,fn){this.listeners[name]=fn;}
    setAttribute(){} focus(){} before(other){this.beforeElement=other;}
    querySelector(){return new Element();}querySelectorAll(){return [];}
  }
  const selectors=Object.fromEntries(['.menu-view','.category-list','.mobile-categories','.saved-nav','.saved-nav span','.app-notice','input'].map(k=>[k,new Element()]));
  const controls=['quality','method','skill','evidence'].map(id=>Object.assign(new Element(),{dataset:{filter:id},matches:s=>s==='[data-filter]'}));
  const clear=new Element(),bar=new Element();bar.querySelectorAll=()=>controls;bar.querySelector=()=>clear;
  const host=new Element();host.querySelector=s=>selectors[s]||new Element();
  const doc={createElement:()=>bar,addEventListener(){},defaultView:{scrollTo(){}}};
  const panel=renderers().mount(doc,host),view=selectors['.menu-view'];
  assert.match(view.innerHTML,/class="start"/,'a fresh visit opens on the start page');assert.equal(bar.hidden,true);
  for(const [name,value] of [['quality','Fine'],['method','Baking']]){const control=controls.find(c=>c.dataset.filter===name);control.value=value;host.listeners.change({target:control});}
  const ids=html=>[...html.matchAll(/class="item-tile"[^>]*data-topic="([^"]+)"/g)].map(m=>m[1]);
  const expected=core.groupVariants(core.search(topics,{section:'items',category:'Dishes',quality:'Fine',method:'Baking'})).slice(0,96);
  assert.deepEqual(ids(view.innerHTML),expected.filter(t=>!t.members).map(t=>t.id));
  assert.equal((view.innerHTML.match(/data-family="/g)||[]).length,expected.filter(t=>t.members).length);
  assert.equal(bar.hidden,false);assert.equal(clear.disabled,false);
  const button={dataset:{},closest(){return this;},hasAttribute:name=>name==='data-clear-filters'};
  host.listeners.click({target:button});assert.ok(controls.every(c=>c.value===''));assert.equal(clear.disabled,true);
  panel.navigate('sheet-7-r38');assert.equal(bar.hidden,true);assert.match(view.innerHTML,/recipe-panel/);
  const back={dataset:{},closest(){return this;},hasAttribute:name=>name==='data-back'};
  host.listeners.click({target:back});assert.equal(bar.hidden,true,'filters stay folded without active filters');assert.match(view.innerHTML,/data-toggle-filters/);
});

test('filter choices belong to the current category and compatible routes',()=>{
  const rows=core.indexTopics([
    {id:'dish',title:'Pie',section:'items',category:'Dishes',itemProperties:{quality:{label:'Fine'}},preparationRoutes:[{method:'Bake',skill:'Cooking',evidence:'source',steps:['Bake.']}]},
    {id:'drink',title:'Wine',section:'items',category:'Drinks',itemProperties:{quality:{label:'Nice'}},preparationRoutes:[{method:'Fermentation',skill:'Alchemy',steps:['Ferment.']}]},
    {id:'armor',title:'Mail',section:'items',category:'Clothing & armor',preparationRoutes:[{method:'Smithing',skill:'Armorsmithing',steps:['Forge.']}]}
  ]);
  const dishes=core.filterOptions(rows,{category:'Dishes'});
  assert.deepEqual(dishes.quality,['Fine']);assert.deepEqual(dishes.method,['Baking']);assert.deepEqual(dishes.skill,['Cooking']);assert.deepEqual(dishes.evidence,['source']);
  const drinks=core.filterOptions(rows,{category:'Drinks'});assert.deepEqual(drinks.quality,['Nice']);assert.deepEqual(drinks.method,['Fermentation']);
  assert.deepEqual(core.filterOptions(rows,{method:'Baking'}).skill,['Cooking']);
  assert.deepEqual(core.filterOptions(rows,{query:'wine'}).quality,['Nice']);
  assert.deepEqual(core.filterOptions(rows,{bookmarksOnly:true,bookmarks:new Set(['armor'])}).method,['Smithing']);
  for(const [field,values] of Object.entries(core.filterOptions(rows,{category:'Dishes'})))for(const value of values)
    assert.ok(core.search(rows,{category:'Dishes',[field]:value}).length,field+' '+value);
});

test('variant families fold only three or more look-alike entries and keep each member',()=>{
  assert.equal(core.variantFamily('Dot Tart with Plums'),'Dot Tart');assert.equal(core.variantFamily('Floor (Hexstone)'),'Floor');
  assert.equal(core.variantFamily('Sliced Pear Bookbread'),'Sliced Bookbread');assert.equal(core.variantFamily('Fish Stew'),'');
  const rows=[{title:'Bread'},{title:'Pie (Meat)'},{title:'Pie (Fish)'},{title:'Cake'},{title:'Pie (Poison Berry)'},{title:'Curtain (Red)'},{title:'Curtain (Blue)'}];
  const out=core.groupVariants(rows);
  assert.deepEqual(out.map(r=>r.members?'family:'+r.family:r.title),['Bread','family:Pie','Cake','Curtain (Red)','Curtain (Blue)']);
  assert.equal(out[1].members.length,3);
});

test('requirement lists do not repeat a skill already named',()=>{
  const sword=topics.find(t=>t.title==='Arming Sword'),route=core.recipeRoutes(sword)[0];
  const tools=core.routeSummary(sword,route).tools;
  assert.ok(tools.includes('Skill: Weaponsmithing'));assert.ok(!tools.includes('Weaponsmithing'),tools.join(' · '));
});

test('adult entries stay out of search and links until the reader turns them on',()=>{
  class Element{
    constructor(){this.listeners={};this.dataset={};this.value='';this.classList={toggle(){},add(){}};this.innerHTML='';}
    addEventListener(name,fn){this.listeners[name]=fn;}
    setAttribute(){} removeAttribute(){} focus(){} before(){}
    querySelector(){return new Element();}querySelectorAll(){return [];}
  }
  const selectors=Object.fromEntries(['.menu-view','.category-list','.mobile-categories','.saved-nav','.saved-nav span','.app-notice','input','.quick-results'].map(k=>[k,new Element()]));
  const host=new Element();host.querySelector=s=>selectors[s]||new Element();
  const asked=[];
  const doc={createElement:()=>new Element(),addEventListener(){},defaultView:{scrollTo(){},confirm:m=>{asked.push(m);return true;}}};
  const panel=renderers().mount(doc,host),view=selectors['.menu-view'],input=selectors.input;
  input.value='chastity cage';input.listeners.input({target:input});
  assert.doesNotMatch(view.innerHTML,/Chastity Cage/,'hidden while off');
  const toggle={dataset:{},closest(){return this;},hasAttribute:name=>name==='data-adult-toggle'};host.listeners.click({target:toggle});
  assert.equal(asked.length,1,'turning it on asks for age once');
  input.listeners.input({target:input});
  assert.match(view.innerHTML,/Chastity Cage/,'shown once on');
  const adult=topics.find(t=>t.adult&&t.section==='items');assert.equal(adult.category,'Adult');
});
