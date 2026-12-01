# Changes

## 2026-12-01 · Plain wording across the guide

- Spell pages no longer show game code. Costs read like "6 stamina", times are in seconds or minutes, range is in tiles, and casting rules are spelled out ("Shouted aloud", "Blocked by anti-magic; humanoids only"). Status effects show real durations and whether they stack.
- Removed hundreds of stock filler lines such as "A role defined by Ratwood." and the repeated "pinned source / live-server not tested" notes.
- Entries that shared a name are now told apart: the eight "High" effects become "High (moondust)", "High (ozium)" and so on; horse variants read "Horse (male, black, tame)".
- Potion effects, the craftsmanship page and the alchemy cauldron page are rewritten in plain words. Liquids are given in ounces.
- Code leftovers are gone from gear lists, butchering yields, item specifications and the price list. Recent changes skips developer-only lines.
- Removed empty entries left over from the old community workbook, and four effects that are no longer in the game.
- Workshop: the save status no longer repeats the header, the center and list buttons are easier to tell apart, and gradient presets have spoken color names for screen readers.

## 2026-11-30 · Creatures, where to get things, prices, places

- Creature pages show health, damage per hit, stats, dodge chance, when they run away, how far they notice you and what butchering yields. 121 creatures now have their sprite.
- Item pages have a "Where to get it" section: where it grows or is mined (trees, bushes, rocks, ore veins), the creatures they are butchered from, the seeds they grow from (with the harvest range), the merchant, black market, bathhouse or bandit hideout packs that sell them, and whether the town stockpile takes them.
- New Price list page with every public pack by seller and the stockpile reference prices. Adult bathhouse packs are on a separate list that stays hidden unless adult content is on.
- Role pages list the fixed starting gear. Gear that depends on body type, faith or a menu choice is named as such instead of listed as guaranteed.
- New Recent changes page from the game's own changelog (the last three months), and a Places page with the map's named areas by region and what happens when you enter some of them.
- Every entry has Copy link and Report a mistake; recipes have Copy recipe; weapons and armor have Compare (up to three side by side). Guides link to a Ratwood wiki search for further reading.
- Repository: `guide/data.js` is built in CI instead of committed, the item-properties source is gzipped (57.8 MB to 1.1 MB), and the daily source update opens a "Needs review" pull request when checks fail instead of failing silently. `node tools/readme-images.cjs` regenerates the README images.

## 2026-11-28 · Current game source, rewritten guides, smoother disclosures

- Refreshed every entry to Ratwood 2.0 revision 7685503 (was 2d61e02 from 17 November): 39 entries added, 42 removed, 1563 changed.
- Armor follows the new rules: fire is absorbed by armor like blunt, and projectiles with higher penetration than the armor pass 80%. The One armor channel tool uses them.
- All twelve guides were rewritten against the current source and the game's own help text. Wiki, workbook and "older source" material is gone; each guide explains the workflow, shows key tables and numbered steps, and links the stations, tools and ingredients it uses.
- New in the guides: scythe reaping, the stockpile and NERVELOCK accounts, chop parries damaging shields, and flesh-node research for heartbeasts.
- Collapsible sections open and close smoothly, and switching categories, sections or families crossfades. Typing stays instant.
- Adult content: 22 adult items and their crafting routes are now imported, and adult items, traits and effects are tagged. They stay hidden from lists, counts, search, links, bookmarks and recently viewed until a reader turns on "Show adult content" (asks once for 18+). The game's explicit interaction system is still not imported.
- Flavor Text Workshop: a tool rail beside the editor with recent colors, ten gradient presets plus your own, color picking from an image or (Chrome and Edge) the screen, eleven symbol groups, and templates including your own saved ones. Editor and preview stay equal halves.

## 2026-11-28 · Faster browsing, variant families, tidier entries

- Search shows the top six matches under the box as you type; arrow keys and Enter open one, Esc closes or clears. The start page lists what you viewed recently.
- The sidebar groups categories into a few folding sections. Filters open from one Filters button. Search always covers the whole guide.
- Look-alike variants (fillings, colours, designs) fold into one tile while browsing, with poisoned versions marked; any search still lists every entry.
- Recipes read left to right: ingredients, the workplace, the result. Connections are small sprite chips.
- A clicked sprite glides into the entry's title in browsers that support it. Pages also open faster: going back went from about 240 ms to 40 ms.
- The floating window has compact controls and keeps search at the top.
- Removed repeated or empty information: skills named twice, unknown yields and placeholder rows, identical attack tables for both grips, repeated reference rows and related links.
- Items the game names twice now use the game's own crafting-recipe names ("Left Eye Patch", "Couch (Right)") instead of code paths. The wine price note is in plain words.

## 2026-11-28 · Start page, bigger sprites, recipe first

- The guide now opens on a start page: one search box, six goal cards (cooking, brewing and alchemy, gear, gathering, wounds, magic and faith) with their guides, your bookmarks, and a short "First time in Rockhill?" panel you can hide.
- Item sprites draw at exactly twice their size on tiles and item pages, so each item is recognisable at a glance.
- Item pages show the name, description and preparation first; specifications and behaviour notes follow, collapsed where long. "Yield: 1 item(s)" is no longer shown.
- Bundled the open-licensed Alegreya and Alegreya Sans typefaces, so pages look the same on every system and offline.
- The search bar stays at the top while scrolling, buttons and tiles respond to hover and clicks, and pages fade in once. Reduced-motion settings turn all of this off.

## 2026-11-19 · Processing, navigation and scenario tools

- Added the action-based spell family alongside proc-holder spells, with aspect/role grant links, casting requirements, precise potion effects and Residual Focus.
- Corrected the declared smelting-count label and added real normal/great-furnace routes, stalk shucking/threshing, seed extraction and station operation.
- Added short item summaries, armor-zone states, bag grids, pixel-scaled image inspection, tool/storage cross-listing, linked equipment and directed connections.
- Shortened nested preparation panels and added output targets, ingredient choices, shared-batch rounding, leftovers and partial material totals.
- Added six bounded scenario tools for cauldrons, furnaces, farming, brewing, base attacks and a single armor channel.
- Recorded 75 isolated native BYOND assertions against pinned source handlers. Published the sanitized evidence and reproducible fixture source; full-game state and live-server behavior remain outside that evidence.


## 2026-11-18 · Item use and equipment specifications

- Added inherited weapon force, wielded force, skill, strength requirements, parry, durability and grip information.
- Added per-attack damage multipliers, armor channels, penetration, reach, timing and fatigue costs; kept projectile damage separate from melee force.
- Added armor body-zone coverage, rating channels, class, repair and material information.
- Added storage grid dimensions, size limits, container volume, tool behavior, food contents and processing targets, plant growth settings, and liquid metabolism and composition.
- Added casting costs, target range, held/worn-item requirements and restrictions to spell entries.
- Expanded the pinned source snapshot with equipment constants and storage components. Statistics retain claim-level source references and unresolved expressions remain explicit.
- Indexed the new specifications for search and added property coverage accounting by category.

## 2026-11-17 · Filters and sharing

- Scoped quality, preparation, skill and evidence filters to the current category, search and compatible selections. Hide controls without useful choices and clear selections that no longer apply.
- Added large sharing cards for the guide and workshop.
- Credited NaruRazvedka (Pushinka) as creator and ChatGPT for development, research and editing assistance.

## 2026-11-17 · Companion revamp

- Updated the workshop parser to the pinned current Ratwood color and numbered-list behavior; verified 354 outputs against the real DM parser with BYOND 516.1688.
- Added workshop JSON export and file/paste import, with previews and explicit selection of the fields to replace.
- Added earlier-snapshot recovery, safety snapshots before replacement, and per-field undo for imports.
- Kept imports usable when browser storage fails, with session recovery and an export-before-closing warning.
- Added navigation between the workshop and guide, local-file-to-hosted migration guidance, and larger workshop controls and labels.
- Added a shared credits page and public-distribution notices separating licensed source material from personal research assets.
- Expanded the public guide to 5,126 topics and 3,146 items, with current source recipes, acquisition routes, traits, roles, skills, conditions and heartbeast answer tables.
- Matched 2,725 catalogue items to exact current-revision sprites. Other items retain licensed historical artwork or clear category icons.
- Reconciled all 114 cookbook entries. Raelesini and unresolved source declarations retain explicit research gaps.
- Added route-specific ingredient diagrams, expandable prerequisites, written steps, and item totals where quantities and yields support them.
- Made search global, added ordinary-question handling and spelling suggestions, and preserved browser navigation, catalogue position and focus.
- Added bookmark export/import and compact-window synchronization; increased text and control sizes.
- Added a reproducible public build, daily source checks, change reports, and tested deployment packaging. Restricted GitHub policies fall back to a review branch/link without expanding review permissions.
- Update proposals flag previously managed references absent from a new import and retain reviewed artwork until replacement licenses are checked.

Source revision: `2d61e02c69520dacb0f4edc1d269395713cbeafb`. Source checks and parser fixtures do not establish the version deployed on the live server.
