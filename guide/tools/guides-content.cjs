/* SPDX-License-Identifier: AGPL-3.0-or-later */
// Player guides, written against the Ratwood 2.0 revision below. Each section explains a workflow;
// exact recipes stay on their item entries, linked by title in `links`. Re-check these against the
// source whenever the pinned revision changes (see `revision`).
const revision='542bc966877c467c2f3ffa59a4278afb7c0577bc';
const src=path=>({title:'Ratwood 2.0 · '+path.split('/').pop(),url:`https://github.com/Rotwood-Vale/Ratwood-2.0/blob/${revision}/${path}`});

const guides={
  'guide-controls':{
    summary:'Keys, water, washing, money and where to trade.',
    sections:[
      {title:'Keys',text:'These are the default hotkeys. Hotkey mode must be on (Tab toggles it). The full list is under OOC → _Help-Controls in game.',facts:[
        {label:'Move',value:'W A S D'},{label:'Left / right hand',value:'Q / E'},{label:'Change intent',value:'1 to 4 (current hand)'},
        {label:'Say something',value:'T'},{label:'Throw · drop · give',value:'R · Z · G'},{label:'Parry or dodge mode',value:'C'},
        {label:'Stand up / lie down',value:'V'},{label:'Cancel or resist a grab',value:'X'},{label:'Bite · jump · kick · steal',value:'H · J · K · L'},
        {label:'Sprint · sneak',value:'Alt · Ctrl + Alt'},{label:'Fixed eye (strafe) · look up',value:'F · Shift + F'},{label:'Aim height',value:'Mouse wheel'},
        {label:'Examine · focus',value:'Shift + left click · Shift + right click'},{label:'Point',value:'Ctrl + right click'},
        {label:'Use, interact',value:'Left click (hold to channel)'},{label:'Special interaction',value:'Right click, or middle click with no intent'},
        {label:'Bite, kick, jump, steal or spell',value:'Middle click with that intent selected'}]},
      {title:'Combat mode',text:'Left-click the combat mode button to parry or dodge attacks; keeping it on usually drains energy (blue stamina). Right-click it to surrender: a white flag shows and you briefly cannot move or fight. Middle-click toggles compliance, which drops your defence against grabs and tackles.'},
      {title:'Water and washing',steps:[
        'Drink: select Bite (H) and middle-click a water tile.',
        'Fill a container: select its Fill intent and click the water.',
        'Wash yourself: right-click water with an empty hand (3 seconds). Right-click while holding an item to wash the item instead.',
        'Sewer and swamp water can leave a leech on you about one wash in five.'],
        text:'Leaving an open bucket, pot or bin outside in the rain collects fresh water.',links:['Bucket','Leech']},
      {title:'Coins',text:'A zenny is worth 1 mammon, a ziliqua 5 and a zenar 10. To split a stack, hold it in your other hand and click it with your empty hand, then choose how many to take. Use a single coin in hand to flip it.'},
      {title:'Buying and selling',paragraphs:[
        'Stockpile: click it with an item to sell it, or right-click to sell everything next to you. Register an account at the NERVELOCK first or you will not be paid.',
        'Vomitorium: put in mammons to buy materials from the stockpile. It does not buy goods.',
        'Navigator: drop goods on the tiles around it. Trading balloons arrive on a timer, lift them away and leave mammons after tax.',
        'Shops and vendors: pay by striking them with coins; change comes back. Owners unlock them with their key to restock.',
        'Contract ledger: sign, abandon and turn in contracts. Heads from contract targets carry no extra bounty.'],
        text:'The Price list has every pack the merchant and other machines sell, with prices.',links:['Price list']}
    ],
    sources:['interface/interface.dm','code/_onclick/hud/screen_objects.dm','code/game/turfs/open/water.dm','code/game/objects/items/rogueitems/coins.dm','code/modules/roguetown/roguemachine/merchant/navigator.dm']
  },
  'guide-plants':{
    summary:'Soil, seed, harvesting, herbs and grain.',
    sections:[
      {title:'Preparing soil',steps:[
        'Use a hoe on dirt to make soil, or on existing soil to till it again. Tilling takes 3 seconds; from Journeyman Farming it takes 2 seconds, half a second less per level after that, down to half a second at Legendary.',
        'Plant seed in the soil. Making a mound for ordinary crop seed on bare dirt needs Journeyman Farming; herb seed makes its own mound.',
        'Water the soil with any filled container and feed it: ash adds 80 nutrition, manure or compost 150. Middle-click a composter to collect all its ready compost at your feet.',
        'Pull weeds by hand or with a hoe.'],
        facts:[
          {label:'Faster growth',value:'Freshly tilled soil ×1.6, fertilizer ×2, pollinated soil ×1.75. They multiply together.'},
          {label:'Fertilizer',value:'Lasts 60 minutes. It also kills weeds and cuts how much nutrition the plant uses to 40%.'},
          {label:'Feeding limit',value:'Soil holds up to 300 nutrition; ash, manure and compost are refused once it is 80% full.'}],
        links:['Hoe','Shovel','Ash','Compost','Composter','Bucket','Fertilizer']},
      {title:'Harvesting',text:'Harvest a ripe crop with a sickle. A scythe on the Reap intent harvests every ripe plant in a 3×2 area in front of you. A shovel uproots a plant or flattens the soil. Base wheat harvest is 3 to 5 stalks; Farming skill and conditions change it. With Master Farming or better, a crop that would be pulled up by harvesting stays planted and grows again.',links:['Sickle','Shovel']},
      {title:'Seed',text:'Put whole produce on the ground and strike it with a blunt attack. You get one seed, a second 90% of the time, a third 23% and a fourth 6%. The produce is used up, and one try in twenty fails and gives nothing, so keep spare crops. Grind harvested herbs in an alchemical mortar to get matching herb seed.',links:['Wheat Seeds','Alchemical Mortar','Pestle']},
      {title:'Grain',steps:[
        'Shuck a wheat, oat or rice stalk by right-clicking it with an empty active hand: you get grain and fiber.',
        'Or thresh stalks on the ground with a wooden club.',
        'Mill grain into flour at a millstone, or keep it for brewing and seed.'],
        links:['Wooden Club','Millstone','Flour']},
      {title:'Herbs',text:'Pick named herb bushes by hand. They grow back after five minutes. Planted herb seedlings grow in five minutes too, using up water and nutrition as they do.'},
      {title:'Fishing',text:'Fishing rods are crafted from the crafting menu. Chop fish on a table with a knife, cleaver or dagger to make mince for stews and other recipes.',links:['Fishing Rod','Knife']}
    ],
    sources:['code/modules/farming/soil.dm','code/modules/farming/tools.dm','code/modules/farming/seeds.dm','code/modules/roguetown/roguejobs/alchemist/herb_flora.dm','code/modules/roguetown/roguejobs/alchemist/herb_seeds.dm']
  },
  'guide-cooking':{
    summary:'Slicing, dough, pots, pans, ovens and keeping food fresh.',
    sections:[
      {title:'Preparing ingredients',text:'Slice most foods by clicking them with a knife on the Cut or Chop intent: meat, vegetables, fruit, bread, pies, cakes, butter and more. Chop raw meat or fish on a table to make mince. Flatten dough with a rolling pin. Each dish entry shows its exact inputs; expand an ingredient to see how to make it.',links:['Knife','Rollingpin','Dough','Butter']},
      {title:'Table recipes',text:'For assembled dishes, put the starting food on a table and click it with each listed ingredient in order. If you set the wrong recipe, middle-click the food to reset it.'},
      {title:'Soups, stews and hot drinks',steps:[
        'Fill a pot with water and left-click a lit hearth to place it.',
        'Wait for it to boil. Right-click the pot to fan the flames and speed this up.',
        'Left-click the pot with ingredients to drop them in. Larger pots take more at once.',
        'The pot turns them into a brew over about a minute. Dried rosa petals make tea and coffee beans make coffee.'],
        links:['Pot','Hearth']},
      {title:'Frying and baking',text:'Place a frying pan on a hearth and left-click it with an ingredient while the hearth is lit. Meat, cackleberries and sliced vegetables fry well; other recipes need an oven. Take food off when it is done: left on the pan, it burns away. You can also roast raw meat over a fire by clicking the fire while holding a knife, dagger or stake in your off hand; it is quicker but fails more often.',links:['Frypan','Oven','Hearth']},
      {title:'Keeping food',text:'Most food rots if left out. Ration wrapping paper also protects it; use a wrapped package in hand to open it. Cheese wheels age into a better cheese if left alone.',
        facts:[
          {label:'Does not rot',value:'Inside a chest, on a platter, on a cooling table, in a vendor or in a cooling backpack.'},
          {label:'Rots at half speed',value:'On an ordinary table.'},
          {label:'Rots fastest',value:'Anywhere else, such as the floor or your hands.'}],
        links:['Platter','Cooling Table','Ration Wrapping Paper']},
      {title:'Serving',text:'Rare dishes and costly recipes give larger mood and health bonuses. Everyone has a favourite and a hated meal and drink. Nobles prefer plated meals eaten with a fork or spoon and dislike plain, cheap food.',links:['Platter']}
    ],
    sources:['modular/Neu_Food/code/cookware/pot.dm','modular/Neu_Food/code/cookware/pan.dm','modular/Neu_Food/code/cookware/platter.dm','modular/Neu_Food/code/NeuFood.dm','modular/Neu_Food/code/cookware/ration.dm']
  },
  'guide-brewing':{
    summary:'Kegs, distillers, bottling and serving.',
    sections:[
      {title:'Using a keg',steps:[
        'Right-click an empty, idle keg to choose a drink. You need Apprentice Cooking.',
        'Load the listed ingredients and liquid. If anything is missing, starting tells you what.',
        'Left-click it with an empty hand, outside combat mode, to start brewing.',
        'When it is done, bottle it with a bottle kit, or middle-click to tap it and pour with the Fill intent.'],
        text:'Right-clicking a keg with a chosen but unstarted drink empties it (5 seconds).',links:['Fermentation Keg','Bottle Kit']},
      {title:'Distilling',text:'A copper distiller works like a keg but needs heat. Fuel it with logs or coal: a log burns 4 minutes, coal 6 minutes and hotter. Each piece of fuel adds heat on top of what is there, up to a limit, and the heat slowly falls once the fuel burns out. The brew only moves forward while the heat is above what the drink needs. Each drink entry lists its ingredients, time, heat and yield.',links:['Copper Distiller','Coal']},
      {title:'Aging and price',text:'Some wines improve if they rest in the finished keg before bottling or serving; the drink entry gives the times. An untapped keg is worth the recipe price plus the keg; tapping or opening drops the price to zero.'}
    ],
    sources:['code/modules/farming/fermentation_keg.dm','code/modules/farming/bottle_kit.dm','code/modules/roguetown/roguecrafting/engineering.dm','code/datums/brewing_recipes']
  },
  'guide-alchemy':{
    summary:'Grinding, the cauldron and how a potion is chosen.',
    sections:[
      {title:'Grinding',text:'Put an ingredient in an alchemical mortar and left-click it with a pestle to grind it for alchemy; middle-click to juice or grind it into the mortar instead. Right-click takes the item back out. Each ingredient entry shows what it grinds into.',links:['Alchemical Mortar','Pestle']},
      {title:'Brewing a potion',steps:[
        'Light a cauldron and fill it with at least 30 ounces of water (a folding cauldron needs 20).',
        'Add up to four different alchemical ingredients. Duplicates are refused.',
        'Each ingredient adds points to its scents: strong 3, medium 2, weak 1. The potion with the most points wins if it reaches 5.',
        'The last person to add an ingredient needs the recipe\'s Alchemy skill. Otherwise the batch is lost and the water turns to yuck.'],
        links:['Cauldron']},
      {title:'Plan before you brew',text:'Each potion entry lists the combinations that make it, so check there before you spend ingredients.'}
    ],
    sources:['code/modules/roguetown/roguecrafting/alchemy/cauldron.dm','code/modules/roguetown/roguecrafting/alchemy/alch_cauldron_recipes.dm']
  },
  'guide-crafting':{
    summary:'The crafting menu, butchery and hides.',
    sections:[
      {title:'The crafting menu',text:'Click the crafting button on your HUD to open the menu. Right-click it to make the last recipe again. Some places do not allow crafting. Each item entry lists its materials, tools, skill and station.'},
      {title:'Butchery',steps:[
        'Hold a short, sharp tool such as a knife.',
        'Middle-click the dead animal.',
        'Each part is cut in turn: 3 seconds per cut with no skill, half a second less per Butchering level, down to half a second at Master. On a meathook each cut is a quarter faster.'],
        facts:[
          {label:'Botched cuts',value:'Only below Journeyman: 70% chance with no skill, 50% at Novice, 30% at Apprentice. A botch gives a smaller amount or nothing.'},
          {label:'Perfect cuts',value:'10% at Journeyman, 50% at Expert, every cut at Master. Each creature page lists its normal, perfect and botched yields.'}],
        links:['Knife','Hunting Knife','Meathook','Sinew']},
      {title:'Hides',steps:[
        'Anchor a drying rack with a wooden stake.',
        'Put an uncured hide on it.',
        'Scrape it with a knife, sword or axe on the cut intent.'],
        facts:[
          {label:'Time',value:'12 seconds with no Skincrafting, 1.5 seconds less per level.'},
          {label:'Leather per hide',value:'A random 1 up to your Skincrafting level plus one, at most 6.'},
          {label:'Essence of Wilderness',value:'Each piece has a small chance to come with one: 1% at Novice, rising to 6% at Expert and 10% at Legendary, plus luck.'}],
        links:['Drying Rack','Stake','Cured Leather','Essence of Wilderness']}
    ],
    sources:['code/_onclick/hud/screen_objects.dm','code/modules/mob/living/simple_animal/simple_animal.dm','code/modules/roguetown/roguecrafting','code/modules/roguetown/roguejobs/tailor/tanning.dm']
  },
  'guide-smithing':{
    summary:'Ore, furnaces, the forge and the anvil.',
    sections:[
      {title:'Mining',text:'Use a pick on mineral walls. With Apprentice Mining and the auto-pick preference you can mine by walking into walls on the Pick intent.',links:['Iron Pick','Copper Pick']},
      {title:'Smelting',steps:[
        'Put ore or metal items into a lit furnace. Right-click to insert something as material rather than fuel, such as coal for steel.',
        'Take the finished bar out with tongs.',
        'For an alloy, fill a great furnace with exactly the four items below and nothing else.'],
        text:'Smelting skill sets the bar\'s quality; an alloy takes the average quality of what went in. Ore and bars count the same, by what they smelt into.',
        facts:[
          {label:'Steel',value:'3 iron + 1 coal or charcoal → 4 steel bars'},
          {label:'Bronze',value:'3 copper + 1 tin → 4 bronze bars'},
          {label:'Gilbranze',value:'3 glimmering slag + 1 gold → 4 gilbranze ingots'},
          {label:'Blacksteel',value:'3 steel + 1 silver → 2 blacksteel bars'}],
        links:['Stone Furnace','Great Furnace','Tongs','Coal','Iron Bar','Steel Bar','Bronze Bar','Gilbranze Ingot','Blacksteel Bar']},
      {title:'Forging',steps:[
        'Heat the bar in a lit forge while holding it in tongs. A stone forge keeps it hot for 20 seconds.',
        'Place the hot bar on an anvil, choose a recipe and hammer it.',
        'Add extra material when asked, and reheat as needed.',
        'Quench the finished piece in water.'],
        text:'Failing a step can ruin the bar, so practise on cheap metal.',links:['Stone Forge','Iron Anvil','Tongs']}
    ],
    sources:['code/modules/roguetown/roguejobs/blacksmith/smelter.dm','code/modules/roguetown/roguejobs/blacksmith/tools.dm','code/modules/roguetown/roguejobs/blacksmith/anvil_recipes']
  },
  'guide-sewing':{
    summary:'Needles, cloth and leather goods.',
    sections:[
      {title:'Needle and cloth',text:'Sewing recipes need a needle. A needle also mends damaged clothing and armour that can be sewn, using the higher of your Sewing or Skincrafting. Each garment entry lists its cloth, fiber and skill.',links:['Needle','Cloth','Thorn'],
        facts:[
          {label:'Repair per pass',value:'10 integrity, plus 10 per skill level. A pass takes 4 seconds, 1 second less per level.'},
          {label:'Failing',value:'60% chance with no skill, falling to none at Journeyman. A failed pass still repairs half as much.'},
          {label:'Field repairs',value:'Below Journeyman you cannot mend a field-repaired piece past 60%; take it to a skilled craftsman.'}],
        links:['Needle']},
      {title:'Leather',text:'Cure hides on a drying rack first (see Crafting & materials). Leather recipes use Skincrafting and need a needle and a drying rack nearby.',links:['Drying Rack','Cured Leather']}
    ],
    sources:['code/modules/roguetown/roguecrafting/leather','code/modules/roguetown/roguecrafting/sewing']
  },
  'guide-combat':{
    summary:'Intents, defence, armour and ranged weapons.',
    sections:[
      {title:'Intents',text:'Each weapon offers several intents: cut, stab, blunt and so on. Shift-right-click an intent to read what it does. Your target doll picks the body part. Each weapon entry lists its attacks, reach and costs.'},
      {title:'Defence',text:'Turn on combat mode (C) to parry or dodge. You can only parry or dodge attackers you can see in front of you. Running hurts your parry, and being pulled, or pulling someone, blocks both. Dodging needs free space to move into and enough stamina.',facts:[
        {label:'Parrying a chop',value:'Chop attacks do extra damage to the weapon or shield you parry with.'},
        {label:'Bracers and knuckles',value:'Let you parry unarmed; they take the damage instead.'},
        {label:'Old characters',value:'Get +20 parry chance, unless they have the Mage Armor trait; mages get their own age bonuses instead.'},
        {label:'Parry chance',value:'Your skill with the weapon gives 20% per level and the weapon’s Parry defense 10% per point, using your better hand. Each level of the attacker’s weapon skill takes 20% away. It stays between 5% and 90%, or at most 75% in armour you are not trained for (which also costs more stamina). Lying down cuts it by about a third.'},
        {label:'Dodge chance',value:'Each point of your Speed adds 10% (15% with Dodge Expert); each point of the attacker’s Speed takes 10% away, and so does each level of their skill with the weapon. Your own skill with that weapon type adds 10% per level. Lying down cuts it to a quarter. It usually stays between 5% and 90%.'}]},
      {title:'Armour',text:'Armour ratings are tiers, not percentages. The One armor channel tool shows what a single hit does.',facts:[
        {label:'Blunt and fire',value:'Absorbed by armour; the armour takes the damage.'},
        {label:'Acid and bullets',value:'Reduced by armour, but the rest still hurts you.'},
        {label:'Slash and stab',value:'Blocked unless penetration matches or beats the armour tier.'},
        {label:'Arrows and bolts',value:'Pass 20% at equal penetration and 80% at higher penetration.'},
        {label:'Dull blades',value:'Below 20% sharpness, a blade cannot penetrate armour at all.'}]},
      {title:'Bows and crossbows',text:'Load a bow by using an arrow on it, or click a quiver with the bow. Crossbows cannot load straight from a quiver and take time to load. Arrows deal full damage only within their best range.',links:['Shortbow','Crossbow','Quiver']}
    ],
    sources:['code/modules/mob/living/combat/parry.dm','code/modules/mob/living/combat/dodge.dm','code/modules/mob/living/living_defense.dm','code/__DEFINES/roguetown/armor_defines.dm','code/game/objects/items/rogueweapons/ranged/bows.dm']
  },
  'guide-medicine':{
    summary:'Bleeding, tending, surgery and revival.',
    sections:[
      {title:'Stopping bleeding',text:'Bandages treat light bleeding. Stitch worse wounds with a needle: each pass cuts the bleeding by half your Medicine skill, at least one point, until it stops.',links:['Bandages','Needle']},
      {title:'Surgery basics',steps:[
        'Lay the patient on a bed and uncover the site.',
        'Target the exact body part and use the Weak intent.',
        'Follow the operation\'s steps with the tool each one asks for.',
        'Remove your tools and close the incision when you finish.'],
        text:'Each operation has its own entry under Reference → Surgery with its tools and steps.',links:['Repair body','Bone fixing','Bone relocation','Removal of embedded objects','Force toxins out','Amputation','Prosthetic replacement','Infuse Lux']},
      {title:'Your chance of success',text:'Each step multiplies three things: the tool’s own chance, where the patient lies, and your Medicine skill.',facts:[
        {label:'Tool',value:'Each operation lists a chance for every tool that works. The proper tool is best; improvised ones work less often.'},
        {label:'Where the patient lies',value:'Bed ×1 · table ×0.8 · floor ×0.7 · standing ×0.6.'},
        {label:'Medicine skill',value:'Below a step’s minimum you cannot try it. At the step’s listed level the chance is unchanged; each level above adds half again, each level below takes away a fifth.'}]},
      {title:'Skill gates',facts:[
        {label:'Tending wounds',value:'Apprentice Medicine. Clothing over the site reduces healing.'},
        {label:'Setting bones',value:'Journeyman Medicine. Bone forceps work best; bare hands work worse. The patient then needs rest.'},
        {label:'Lux revival',value:'Expert Medicine, a dead patient with a heart and a body that can still be revived. Cure rot first. Revival does not heal the wounds.'}]},
      {title:'Poison and blood',text:'Ordinary healing potions and water do not treat toxin damage. Blessed water restores blood and treats toxin, oxygen, brain and clone damage, but not cuts, bruises or burns, and it harms the undead.',links:['Blessed Water','Force toxins out','Leech']}
    ],
    sources:['code/modules/surgery/surgeries','code/modules/roguetown/roguejobs/fisher/leeches.dm','code/modules/reagents']
  },
  'guide-magic':{
    summary:'Spellbooks, cantrips, runes and devotion.',
    sections:[
      {title:'Spellbooks',text:'Open and read your spellbook to bind spells through the aspect menu. Your training decides how many major aspects, minor aspects and utility choices you have; some are locked. Rebinding has a limited number of resets. Each spell entry lists its cost, range and cooldown.',links:['Lesser Tome of the Arcyne']},
      {title:'Prestidigitation',text:'This cantrip readies a hand with four modes. Clean washes things and gathers mana crystals from fountains or obsidian from lava. Spark lights flammable things. Light controls a floating light. Sense finds leylines and reports their direction, level and how drained they are. Each use costs stamina.'},
      {title:'Runes',steps:[
        'Use a stick of chalk in hand and pick a tier 1 or 2 rune.',
        'Drawing takes about 10 seconds, 0.5 seconds less per Arcane level.',
        'The array tells you which components are missing when you use it.'],
        text:'Arrays include knowledge, empowerment, imbuement, walls, teleport and summoning.',
        facts:[
          {label:'Chalk',value:'A stick has 8 uses. Press cinnabar into it to refill it to 8.'},
          {label:'Tier 4 runes',value:'Need an arcyne silver dagger: press cinnabar into a silver dagger (6 seconds, half a second less per Arcane level). The first use cuts your palm; use it again to pick and carve the rune.'},
          {label:'Who can draw',value:'Only arcyne characters can draw or carve runes.'}],
        links:['Stick of Chalk','Ritual Chalk','Cinnabar','Silver Dagger']},
      {title:'Devotion',text:'Use Check Devotion to see your devotion and Give Prayer to build it. Miracles spend it.',links:['Psycross']},
      {title:'Orison',text:'The praying hand has four actions. Fill makes blessed water. Touch strengthens your next spoken phrase or flickers lights. Use gives an adjacent living target five minutes of light, more on each repeat; middle-click the hand to remove your own. Shove heals a living target while you stay still and next to them, spending devotion.',links:['Blessed Water']}
    ],
    sources:['code/modules/spells/spell_types/wizard/magic_aspect.dm','code/modules/spells/spell_types/wizard/utility/prestidigitation.dm','code/game/objects/items/rogueitems/magic/mageitems.dm','code/modules/roguetown/roguejobs/mages/ritualrunes.dm','code/controllers/subsystem/rogue/miscprocs.dm']
  },
  'guide-heartbeasts':{
    summary:'Answering questions, research and flesh crafting.',
    sections:[
      {title:'Answering',text:'Interact with a heartbeast to hear its question and become its listener; it judges your spoken answer. Passing earns happiness, blood, research points and language progress. Two perfect answers raise its language tier, up to tier 4.',facts:[
        {label:'Right length',value:'30 points'},{label:'Right ending punctuation',value:'20 points'},{label:'Each matching concept word',value:'25 points, up to two'},{label:'To pass',value:'20 points; quirks can change the score'}]},
      {title:'Reading it',text:'Each heartbeast has one archetype, two traits and up to three quirks. Traits set the preferred answer length and punctuation; quirks such as Impatient or Royal add their own wishes. Concept entries list the words each topic listens for.'},
      {title:'Keeping it calm',text:'A Territorial heartbeast below 75% happiness may lash out within two tiles; move away. Feeding it fresh butchered meat raises happiness and calms it for ten minutes. It refuses food at 90% happiness or above.'},
      {title:'Research and flesh crafting',text:'Middle-click the heartbeast to open its research web: up to three choices at a time, with tier and point costs. Unlocks are shared. Flesh nodes (tier 1, 5 points) are needed for organs and body parts; Simple organs (tier 2, 40 points) turns nodes and heart blood into organs. Meat Decoys lets you make a flesh decoy from two fresh meat.',links:['Flesh Decoy']}
    ],
    sources:['code/modules/roguetown/roguemachine/heartbeast','code/modules/roguetown/roguecrafting/fleshcrafting.dm']
  }
};

function apply(data){
  for(const t of data.topics){
    const g=guides[t.id];if(!g)continue;
    Object.assign(t,{summary:g.summary,sections:g.sections,status:'source',sourceRevision:revision,sources:g.sources.map(src),steps:[],facts:[],requirements:[],gaps:[],pitfalls:[]});
  }
  return data;
}
module.exports={apply,guides,revision};
