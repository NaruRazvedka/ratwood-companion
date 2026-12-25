/* SPDX-License-Identifier: AGPL-3.0-or-later */
// Items whose use is a special behaviour the game's own text hides: an "In play" note in plain words and the unusual
// ways to get them, read from the game code at REVIEWED. A new game version keeps them, and tools/carry-reviews.py flags
// the files to re-check.
const REVIEWED='d0e933631f5a74f0ea31a0581e73148b2acf1d08';
const DREAM="Abyssor's dream realm";
const DREAM_NOTE=`${DREAM}: a strange place you are pulled into for 3 minutes before you wake where you were. Two random finds appear there, most often a volatile abyssal marker, otherwise an otherworldly axe, spear or sword, and rarely the otherworldly trident, a brain squid or an iridescent reaver. You get there by picking up an abyssal eel for the first time, or by a very rare chance while sleeping (five times likelier for Abyssor's faithful), when a fish bites, or when you witness a ritual. A Painter of Abyssor can also bring along someone they are holding who agrees, and Zizo's cult has ways to send people there; no finds appear on those visits, and some of the cult's last only 30 seconds.`;
const found={how:'Random loot',title:DREAM}; // the same row loot-content.cjs gives the dream's loot table
const reaver={how:'Produced by',title:'An iridescent reaver (use it in hand)'};
const NOTES={ // item type -> what it does, extra ways to get it
  '/obj/item/reagent_containers/food/snacks/fish/creepy_eel':{note:`Picking it up for the first time pulls you into ${DREAM}. After that it is an ordinary eel.\n\n${DREAM_NOTE}`},
  '/obj/item/reagent_containers/food/snacks/fish/creepy_squid':{note:"Looking at it closely terrifies anyone who does not follow Abyssor: they scream, fall down and are stressed for 5 minutes. Abyssor's faithful find it beautiful and are cheered for 25 minutes instead.",acquisition:[found,reaver]},
  '/obj/item/reagent_containers/food/snacks/fish/creepy_shark':{note:`Use it in hand to make one random find from ${DREAM} appear: usually a volatile abyssal marker, otherwise an otherworldly weapon, and rarely another reaver or a brain squid. It then needs 30 minutes before it works again.`,acquisition:[found,reaver]},
  '/obj/item/abyssal_marker/volatile':{note:"Anyone can use it. Use it in hand to mark the spot you stand on, then use it again to crush it: a rune etches itself at the mark and 10 seconds later a crystal spire rises there, spreading dark ice and calling up to 3 dreamfiends. Thrown, it shatters and does the same where it lands. A heretic (Heresiarch) raises a greater spire with up to 7 dreamfiends. One found in the dream realm needs 3 minutes before it works.",acquisition:[found,reaver]},
  '/obj/item/abyssal_marker/tidal':{note:"Only Abyssor's faithful can use it. Use it in hand to mark the spot you stand on, then again to crush it: a tidal spire rises at the mark and floods the ground around it with deep salt water. It calls no dreamfiends.",acquisition:[{how:'Made by',title:"The Rite of the Tides at Abyssor's ritual circle (a Ritualist of Abyssor, once a day)"}]},
  '/obj/item/rogueweapon/greataxe/dreamscape':{note:"Anyone can wield it, but it cannot be smelted down. A Dreamwalker repairs dream weapons just by carrying them, can bind one to summon it at will, and wields awakened versions that set foes alight and burn anyone else who grabs them.",acquisition:[found,reaver]},
  '/obj/item/clothing/mask/rogue/lordmask/naledi':{note:"Face armour as strong as plate, and it keeps sandstorms from blinding you while worn. Naledi wearers rely on it: without it they get Lost Mask (−3 WIL, −3 LCK) and stress until they put one on again. Mages with Mage's Dexterity also fight better in it, unless they hold Ferramancy or Armigery. The Blade of Psydon spell needs it to be cast."},
  // Workshop materials the game makes outside the crafting menu (see the Building & workshop and Plants guides).
  '/obj/item/customlock':{guide:'guide-building',note:'Hit it with a hammer to give it a number, or right-click it while holding a key to match that key. Then right-click it while holding a hammer to finish it into a lock.',acquisition:[{how:'Made by',title:'Artificer’s table: Locks 3x (1 iron ingot makes 3, Engineering 1)'}]},
  '/obj/item/customlock/finished':{guide:'guide-building',note:'Use it on a door, chest or closet that has no lock to fit it. Hit it with a hammer first to give it a name, which the door takes. Keys are matched by hammering the same number into a blank key, or right-clicking the blank while holding this lock. Made locks never open existing town doors.',acquisition:[{how:'Made by',title:'Finishing an unfinished lock with a hammer'}]},
  '/obj/item/customblank':{guide:'guide-building',note:'Hit it with a hammer to set its number, or right-click it while holding a lock or key to copy theirs. Then right-click it while holding a hammer to finish the key.',acquisition:[{how:'Made by',title:'Artificer’s table: Keys 3x (1 iron ingot makes 3, Engineering 1)'}]},
  '/obj/item/natural/stoneblock':{guide:'guide-building',note:'Used for stone platforms, stone walls, masonic floors and other masonry. Stoneworking roles get two blocks for every one.',acquisition:[{how:'Made by',title:'Chiselling a stone (1 block) or a boulder (3) with a two-handed chisel set'},{how:'Sold by',title:'Crown import: Stoneblocks crate (20 for 40)'}]},
  '/obj/item/natural/glass':{guide:'guide-building',note:'Used for windows, lamps and engineering parts.',acquisition:[{how:'Made by',title:'Blowing heated glass into a pane with a blowing rod (Novice Pottery)'},{how:'Sold by',title:'Crown import: Glass Crate (5 for 150)'}]},
  '/obj/item/natural/glass/heated':{guide:'guide-building',note:'Pick it up with tongs, not bare hands: without fireproof gloves it burns for 15. Use the tongs on a blowing rod, then right-click the rod to choose a shape and blow it three times.',acquisition:[{how:'Made by',title:'Smelting a glass batch or glass shards'}]},
  '/obj/item/natural/clay/glassbatch':{guide:'guide-building',note:'Smelt it to get heated glass for a blowing rod.',acquisition:[{how:'Made by',title:'Mortar and pestle: 2 clay, 2 ash and 1 stone dust'},{how:'Made by',title:'Kneading 2 ash and then stone dust into clay on a table (Journeyman Pottery)'}]},
  '/obj/item/natural/poo':{guide:'guide-plants',note:'Put it on soil for 150 nutrition, or craft it into fertilizer with compost and a bone.',acquisition:[{how:'Produced by',title:'Fed farm animals as they digest (one per 100 food eaten)'}]},
  '/obj/item/natural/poo/cow':{guide:'guide-plants',note:'Counts as nightsoil: put it on soil for 150 nutrition, or craft it into fertilizer with compost and a bone.',acquisition:[{how:'Produced by',title:'Cows fed wheat or oat grain'}]},
  '/obj/item/natural/poo/horse':{guide:'guide-plants',note:'Counts as nightsoil: put it on soil for 150 nutrition, or craft it into fertilizer with compost and a bone.',acquisition:[{how:'Produced by',title:'Fed goats, saigas, hogs, chickens, fogbeasts and truffle pigs'}]},
  '/obj/item/compost':{guide:'guide-plants',note:'Put it on soil for 150 nutrition, or craft fertilizer from 1 compost, 1 bone and 1 nightsoil.',acquisition:[{how:'Made by',title:'A composter: fill it with food or chaff, flip it, then take out ready compost'}]},
  '/obj/item/roguegear/bronze':{guide:'guide-building',note:'The cog most contraptions and artificer recipes ask for.',acquisition:[{how:'Made by',title:'Artificer’s table: 1 bronze bar makes 2 (Engineering 1), 3 bars make 6 (Engineering 2)'},{how:'Made by',title:'Using a wood metalizer on a wooden cog'}]},
  '/obj/item/roguegear/wood/basic':{guide:'guide-building',note:'Raises a wooden cart’s capacity to 90 and goes into cogwheels.',acquisition:[{how:'Made by',title:'Artificer’s table: 1 plank (Engineering 1), or 3 planks for 3 (Engineering 2)'}]},
  '/obj/item/roguegear/wood/reliable':{guide:'guide-building',note:'Raises a wooden cart’s capacity to 120 and misfires less in contraptions.',acquisition:[{how:'Made by',title:'Artificer’s table: 1 plank and 1 Essence of Lumber (Engineering 2)'}]},
  '/obj/item/roguegear/wood/unstable':{guide:'guide-building',note:'Raises a wooden cart’s capacity to 140, but can break at any time.',acquisition:[{how:'Made by',title:'Artificer’s table: 1 plank and 1 Essence of Wilderness (Engineering 3)'}]},
  '/obj/item/fishingcage':{note:"Set it in water in front of you, then put a worm or leech inside as bait. After a while (5 to 40 seconds, faster with Fishing skill) it catches an oyster, shrimp, crab or lobster. Taking the cage out before a catch loses the bait."}
};
function apply(data){
  for(const t of data.topics){
    const entry=NOTES[t.sourceObjectType||t.sourceType];
    if(!entry||t.section!=='items')continue;
    t.sections=[{title:'In play',text:entry.note},...(t.sections||[]).filter(s=>s.title!=='In play')];
    t.reviewedNote={revision:REVIEWED};
    if(entry.guide)t.related=[...new Set([entry.guide,...(t.related||[])])];
    t.acquisition=t.acquisition||[];
    for(const a of entry.acquisition||[])if(!t.acquisition.some(b=>b.how===a.how&&b.title===a.title))t.acquisition.unshift(a);
  }
  return data;
}
module.exports={apply,NOTES,REVIEWED};
