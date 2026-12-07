/* SPDX-License-Identifier: AGPL-3.0-or-later */
// Items whose use is a special behaviour the game's own text hides: an "In play" note in plain words and the unusual
// ways to get them, read from the game code at REVIEWED. A new game version keeps them, and tools/carry-reviews.py flags
// the files to re-check.
const REVIEWED='85979aa1c5ea1410200945d0a608c7dabff01053';
const DREAM="Abyssor's dream realm";
const DREAM_NOTE=`${DREAM}: a strange place you are pulled into for 3 minutes before you wake where you were. Two random finds appear there, most often a volatile abyssal marker, otherwise an otherworldly axe, spear or sword, and rarely the otherworldly trident, a brain squid or an iridescent reaver. You get there by picking up an abyssal eel for the first time, or by a very rare chance while sleeping (five times likelier for Abyssor's faithful), when a fish bites, or when you witness a ritual.`;
const found={how:'Random loot',title:DREAM}; // the same row loot-content.cjs gives the dream's loot table
const reaver={how:'Produced by',title:'An iridescent reaver (use it in hand)'};
const NOTES={ // item type -> what it does, extra ways to get it
  '/obj/item/reagent_containers/food/snacks/fish/creepy_eel':{note:`Picking it up for the first time pulls you into ${DREAM}. After that it is an ordinary eel.\n\n${DREAM_NOTE}`},
  '/obj/item/reagent_containers/food/snacks/fish/creepy_squid':{note:"Looking at it closely terrifies anyone who does not follow Abyssor: they scream, fall down and are stressed for 5 minutes. Abyssor's faithful find it beautiful and are cheered for 25 minutes instead.",acquisition:[found,reaver]},
  '/obj/item/reagent_containers/food/snacks/fish/creepy_shark':{note:`Use it in hand to make one random find from ${DREAM} appear: usually a volatile abyssal marker, otherwise an otherworldly weapon, and rarely another reaver or a brain squid. It then needs 30 minutes before it works again.`,acquisition:[found,reaver]},
  '/obj/item/abyssal_marker/volatile':{note:"Anyone can use it. Use it in hand to mark the spot you stand on, then use it again to crush it: a rune etches itself at the mark and 10 seconds later a crystal spire rises there, spreading dark ice and calling up to 3 dreamfiends. Thrown, it shatters and does the same where it lands. A heretic (Heresiarch) raises a greater spire with up to 7 dreamfiends. One found in the dream realm needs 3 minutes before it works.",acquisition:[found,reaver]},
  '/obj/item/abyssal_marker/tidal':{note:"Only Abyssor's faithful can use it. Use it in hand to mark the spot you stand on, then again to crush it: a tidal spire rises at the mark and floods the ground around it with deep salt water. It calls no dreamfiends.",acquisition:[{how:'Made by',title:"The Rite of the Tides at Abyssor's ritual circle (a Ritualist of Abyssor, once a day)"}]},
  '/obj/item/rogueweapon/greataxe/dreamscape':{note:"Anyone can wield it, but it cannot be smelted down. A Dreamwalker repairs dream weapons just by carrying them, can bind one to summon it at will, and wields awakened versions that set foes alight and burn anyone else who grabs them.",acquisition:[found,reaver]},
  '/obj/item/clothing/mask/rogue/lordmask/naledi':{note:"Face armour as strong as plate, and it keeps sandstorms from blinding you while worn. Naledi wearers rely on it: without it they get Lost Mask (−3 WIL, −3 LCK) and stress until they put one on again. Mages with dexterity training also fight better in it. The Blade of Psydon spell needs it to be cast."},
  '/obj/item/fishingcage':{note:"Set it in water in front of you, then put a worm or leech inside as bait. After a while (5 to 40 seconds, faster with Fishing skill) it catches an oyster, shrimp, crab or lobster. Taking the cage out before a catch loses the bait."}
};
function apply(data){
  for(const t of data.topics){
    const entry=NOTES[t.sourceObjectType||t.sourceType];
    if(!entry||t.section!=='items')continue;
    t.sections=[{title:'In play',text:entry.note},...(t.sections||[]).filter(s=>s.title!=='In play')];
    t.reviewedNote={revision:REVIEWED};
    t.acquisition=t.acquisition||[];
    for(const a of entry.acquisition||[])if(!t.acquisition.some(b=>b.how===a.how&&b.title===a.title))t.acquisition.unshift(a);
  }
  return data;
}
module.exports={apply,NOTES,REVIEWED};
