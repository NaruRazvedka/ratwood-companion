"""Source-only spell grants and reviewed mechanics for the pinned content importer."""
import re

ACTION = '/datum/action/cooldown/spell'
LEGACY = '/obj/effect/proc_holder/spell'
ASPECT = '/datum/magic_aspect/'
PATH = r'/[A-Za-z0-9_]+(?:/[A-Za-z0-9_]+)*'


def paths(value):
    return list(dict.fromkeys(re.findall(PATH, value or '')))


def list_field(value, key):
    """Extract one balanced nested list without flattening sibling configuration."""
    match = re.search(r'"' + key + r'"\s*=\s*list\(', value or '')
    if not match:
        return ''
    return balanced_body(value, match.end())


def balanced_body(value, start):
    depth = 1
    for index in range(start, len(value)):
        depth += (value[index] == '(') - (value[index] == ')')
        if depth == 0:
            return value[start:index]
    return ''


def enrich(topics, ledger, definitions, resolved, texts, topic, uid, plain, source, url):
    """Mutate the importer's ordinary topics; no separate runtime/data dependency."""
    by_path = {t.get('sourceType'): t for t in topics}
    constants = dict(re.findall(r'^#define\s+(\w+)\s+([^/\n]+)', '\n'.join(texts.values()), re.M))

    def resolve(value, depth=0):
        """A define's number, as text with its unit; None when it is not a plain number or time."""
        text = str(value).split('//')[0].strip()
        if depth < 5 and text in constants:
            return resolve(constants[text].split('//')[0], depth + 1)
        text = re.sub(r'\b[A-Z][A-Z0-9_]+\b', lambda m: resolve(m[0], depth + 1) or m[0] if m[0] not in ('SECONDS', 'MINUTES', 'HOURS') else m[0], text) if depth < 5 else text
        unit = re.fullmatch(r'\(?\s*([\d.\s*+/()-]+?)\s*\)?\s*(SECONDS|MINUTES|HOURS)?', text)
        if not unit or not re.search(r'\d', unit[1]):
            return None
        try:
            number = eval(unit[1], {'__builtins__': {}})  # only digits and arithmetic reach here
        except (SyntaxError, ZeroDivisionError, TypeError):
            return None
        seconds = {'SECONDS': 1, 'MINUTES': 60, 'HOURS': 3600}.get(unit[2])
        if not seconds:
            return f"{number:g}"
        total = number * seconds
        if total >= 60 and total % 60 == 0:
            return f"{total / 60:g} minute{'s' if total != 60 else ''}"
        return f"{total:g} second{'s' if total != 1 else ''}"

    def shown(value):
        return resolve(value) or re.sub(r'\b(SECONDS|MINUTES|HOURS)\b', lambda m: m[1].lower(), str(value))

    DAMAGE_TYPES = {'BRUTE': 'brute', 'BURN': 'burn', 'TOX': 'poison', 'OXY': 'suffocation', 'STAMINA': 'stamina', 'CLONE': 'cell'}
    RESOURCES = {'0': None, '1': 'stamina', '2': 'energy', '3': 'devotion', '4': 'blood', '5': 'vitae'}
    INVOKE = {'"none"': 'Silently', '"shout"': 'Shouted aloud', '"whisper"': 'Whispered', '"emote"': 'With a gesture'}
    RULES = {'SPELL_REQUIRES_WIZARD_GARB': 'needs wizard clothes', 'SPELL_REQUIRES_HUMAN': 'humanoids only', 'SPELL_REQUIRES_NO_ANTIMAGIC': 'blocked by anti-magic',
             'SPELL_REQUIRES_MIND': 'needs a player mind', 'SPELL_REQUIRES_NO_MOVE': 'stand still while casting', 'SPELL_REQUIRES_SAME_Z': 'target must be on the same level',
             'SPELL_CASTABLE_WHILE_MOUNTED': 'works while mounted', 'SPELL_REQUIRES_CMODE': 'needs combat mode', 'SPELL_REQUIRES_TARGET_CMODE': 'target must be in combat mode',
             'SPELL_CASTABLE_WITHOUT_INVOCATION': 'works even if you cannot speak', 'SPELL_CASTABLE_WHILE_PHASED': 'works while phased'}

    def cost(row, kind):
        amount = row.get(kind + '_resource_cost')
        raw = str(row.get(kind + '_resource_type') or '').strip()
        resource = RESOURCES.get(resolve(raw) or '') or {'SPELL_COST_STAMINA': 'stamina', 'SPELL_COST_ENERGY': 'energy', 'SPELL_COST_DEVOTION': 'devotion'}.get(raw)
        number = resolve(amount) if amount not in (None, 'null') else None
        return f"{number} {resource}" if resource and number and number != '0' else None

    def plain_facts(t, row):
        costs = [c for c in (cost(row, 'primary'), cost(row, 'secondary')) if c]
        fact(t, 'Cost', ' + '.join(costs) if costs else 'Free')
        for field, label in [('charge_time', 'Charge time'), ('cooldown_time', 'Cooldown'), ('hold_drain', 'Drain while held')]:
            if row.get(field) not in (None, 'null', '0'):
                fact(t, label, shown(row[field]))
        if row.get('cast_range') not in (None, 'null'):
            tiles = resolve(row['cast_range'])
            fact(t, 'Range', f"{tiles} tile{'s' if tiles != '1' else ''}" if tiles else shown(row['cast_range']))
        if row.get('point_cost') not in (None, 'null', '0'):
            fact(t, 'Learning points', shown(row['point_cost']))
        how = INVOKE.get(constants.get(str(row.get('invocation_type')), '').strip() or str(row.get('invocation_type')))
        if how:
            fact(t, 'How it is cast', how)
        projectile = str(row.get('projectile_type') or '').split('//')[0].strip()
        shot = resolved.get(projectile)
        if shot:
            t['projectileType'] = projectile  # effects-content reads its on_hit
            damage = resolve(shot.get('damage'))
            if damage and damage != '0' and str(shot.get('nodamage')).strip() != 'TRUE':
                kind = DAMAGE_TYPES.get(str(shot.get('damage_type')).split('//')[0].strip(), '')
                fact(t, 'Damage on hit', f"{damage} {kind}".strip())
            blast, radius = resolve(shot.get('arcyne_aoe_damage')), resolve(shot.get('arcyne_aoe_radius'))
            if blast and blast != '0' and radius and radius != '0':
                fact(t, 'Blast damage', f"{blast} to everyone within {radius} tile{'s' if radius != '1' else ''}")
        rules = [RULES[f] for f in re.findall(r'SPELL_\w+', row.get('spell_requirements') or '') if f in RULES]
        if rules:
            fact(t, 'Restrictions', '; '.join(rules).capitalize())

    def fact(t, label, value):
        t['facts'].append({'label': label, 'value': str(value)})

    referenced = set()
    for row in resolved.values():
        for field in ('fixed_spells', 'choice_spells', 'mastery_choice_spells', 'pointbuy_spells', 'variants', 'spells', 'subclass_mage_aspects'):
            referenced.update(paths(row.get(field)))
    # Named declarations are profiles, not a count of playable abilities.
    for path, definition in definitions.items():
        if not (path == ACTION or path.startswith(ACTION + '/')):
            continue
        own = definition['own']; row = resolved[path]
        title = plain(own.get('name')) or (plain(row.get('name')) if path in referenced else '')
        if own.get('abstract_type') == path or not title:
            ledger.append({'type': path, 'family': 'spell', 'state': 'excluded', 'reason': 'Abstract definition or no own literal display name.', 'availability': 'abstract' if own.get('abstract_type') == path else 'unnamed'})
            continue
        t = topic(path, title, 'Spells & abilities', 'spell')
        t['summary'] = plain(row.get('desc')) or ''
        plain_facts(t, row)
        if row.get('required_items') not in (None, 'null', 'list()'):
            t['requirements'].append('Required worn items: ' + row['required_items'])
        if row.get('click_to_activate') == 'TRUE':
            t['steps'] = ['Select the spell action.']
            if row.get('charge_required') == 'TRUE':
                if row.get('charge_then_click') == 'TRUE':
                    t['steps'].append('Hold the middle mouse button until charged, release it, then middle-click a valid target when the spell is ready.')
                else:
                    t['steps'].append('Hold the middle mouse button until charged, then release it on a valid target to attempt the cast.')
            else:
                t['steps'].append('Middle-click a valid target to attempt the cast.')
        elif row.get('click_to_activate') == 'FALSE':
            t['steps'] = ['Activate the spell action; the base non-click flow uses the caster as its target and performs any required charge before casting.']
        if ACTION in definitions:
            t['sources'].extend(source(ACTION))
        if path == ACTION + '/featherfall':
            t['steps'].append('The cast applies the Featherfall status to living creatures within range 1 of the caster, including the caster.')
        t['gaps'] = []
        topics.append(t); by_path[path] = t
        ledger.append({'type': path, 'family': 'spell', 'state': 'mapped', 'topicId': t['id']})

    aspects = {}
    grants = {}
    for path, definition in definitions.items():
        if not path.startswith(ASPECT) or not plain(definition['own'].get('name')):
            continue
        row = resolved[path]
        t = topic(path, plain(row['name']) + ' (aspect)', 'Spells & abilities', 'guide')
        description = plain(row.get('desc'))
        t['summary'] = description if description and description != 'TODO' else 'An aspect with the following source-defined spell selections.'
        for field, label in [('fixed_spells', 'Granted while bound'), ('choice_spells', 'Choice spell'), ('mastery_choice_spells', 'Mastery-only choice'), ('pointbuy_spells', 'Point-buy choice')]:
            for spell in paths(row.get(field)):
                if spell not in by_path:
                    continue
                st = by_path[spell]
                fact(t, label, st['title']); fact(st, label + ' from aspect', t['title'])
                t['related'].append(st['id']); st['related'].append(t['id'])
                st['sources'].extend(source(path))
                grants.setdefault(spell, []).append(path)
        # Each named variant contains replacement or additive paths; retain its condition.
        variants = row.get('variants', '')
        for variant in re.findall(r'"([\w -]+)"\s*=\s*list\(', variants):
            for spell in paths(list_field(variants, variant)):
                if spell not in by_path:
                    continue
                st = by_path[spell]
                fact(st, 'Aspect variant reference', t['title'] + ': ' + variant + ' (swap or additive; see source)')
                st['sources'].extend(source(path)); st['related'].append(t['id']); t['related'].append(st['id'])
                grants.setdefault(spell, []).append(path)
        if row.get('pointbuy_budget'):
            fact(t, 'Point-buy budget', row['pointbuy_budget'])
        fact(t, 'Selection', 'Role configuration controls aspect slots, allowed and locked aspects, mastery and variant overrides. Being listed here does not make every selection available to every character.')
        topics.append(t); aspects[path] = t; by_path[path] = t

    reachable_aspects = set()
    role_methods = {}
    for filename, text in texts.items():
        for method in re.finditer(r'^(' + PATH + r')\([^\n]*\)\s*\n([^\n]*(?:\n(?!/)[^\n]*)*)', text, re.M):
            owner = method[1].rsplit('/', 1)[0]
            role_methods.setdefault(owner, []).append((method[2], [{'title': 'Role grant handler', 'url': url + filename + '#L' + str(text[:method.start()].count('\n') + 1)}]))
    for t in list(topics):
        if t['kind'] != 'role':
            continue
        path = t['sourceType']; row = resolved.get(path, {})
        config = row.get('subclass_mage_aspects', '')
        configs = [(config, source(path))] if config and config != 'null' else []
        # Method bodies are bounded by the next top-level definition, never the whole file.
        for body, sources in role_methods.get(path, []):
            for call in re.finditer(r'setup_mage_aspects\(list\(', body):
                configs.append(('conditional setup_mage_aspects ' + balanced_body(body, call.end()), sources))
        for spell in paths(row.get('spells', '')):
            if spell in by_path and by_path[spell]['kind'] == 'spell':
                st = by_path[spell]; fact(st, 'Role spell list', t['title'])
                st['related'].append(t['id']); t['related'].append(st['id']); st['sources'].extend(source(path))
                grants.setdefault(spell, []).append(path)
        for config, sources in configs:
            fact(t, 'Aspect configuration', ' / '.join(k + ': ' + v for k, v in re.findall(r'"(mastery|major|minor|utilities|ward)"\s*=\s*(\w+)', config)) + (' (conditional role setup; see source)' if 'setup_mage_aspects' in config else ''))
            t['sources'].extend(sources)
            locked = paths(list_field(config, 'locked_aspects'))
            for ap, at in aspects.items():
                kind = 'major' if resolved[ap].get('aspect_type') == 'ASPECT_MAJOR' else 'minor' if resolved[ap].get('aspect_type') == 'ASPECT_MINOR' else None
                allowed = paths(list_field(config, 'allowed_' + (kind + 's' if kind else '')))
                slots = re.search(r'"' + (kind or 'no-kind') + r'"\s*=\s*(\d+)', config)
                if ap not in locked and not (slots and int(slots[1]) > 0 and (not allowed or ap in allowed)):
                    continue
                reachable_aspects.add(ap)
                t['related'].append(at['id']); at['related'].append(t['id'])
                fact(at, 'Role configuration permits', t['title'] + (' (locked aspect)' if ap in locked else ' (selection subject to slots and class restrictions)'))
            for spell in paths(list_field(config, 'post_aspect_spells')):
                if spell in by_path:
                    st = by_path[spell]; fact(st, 'Role configuration grants', t['title'] + ' after aspect binding (see conditions)')
                    st['sources'].extend(sources); st['related'].append(t['id']); t['related'].append(st['id'])
                    grants.setdefault(spell, []).append(path)

    for t in topics:
        if t['kind'] != 'spell':
            continue
        path = t['sourceType']
        reachable = any(p in reachable_aspects or p.startswith(('/datum/advclass/', '/datum/job/')) for p in grants.get(path, []))
        # the ledger keeps the short evidence label; the page gets a plain sentence
        availability = 'source-configured route' if reachable else 'aspect-listed; role route unconfirmed' if grants.get(path) else 'declared-only in this index'
        if reachable:
            fact(t, 'Availability', 'A role or aspect gives this spell.')
        elif grants.get(path):
            fact(t, 'Availability', 'Listed in a magic aspect; no role was found that grants that aspect.')
        else:
            fact(t, 'Availability', 'No role or aspect in the game gives this spell; it may be admin-only or unused.')
        for entry in ledger:
            if entry.get('type') == path:
                entry['availability'] = availability

    add_reviewed_mechanics(topics, definitions, texts, topic, uid, url)


def add_reviewed_mechanics(topics, definitions, texts, topic, uid, url):
    reagent_file = 'code/modules/roguetown/roguecrafting/alchemy/reagents.dm'
    effects = {
        'healthpot': (17, 'Each tick it restores up to 15 blood (never above normal) and heals some wounds. While at least 1 unit is left, it also heals bruises, burns and cell damage (1.75 each), suffocation (1.25), brain damage (5) and eye damage (1). It does not heal poison. With 60 units or more in you, it burns off 2 extra units each tick.'),
        'stronghealth': (42, 'Each tick it restores up to 20 blood (never above normal) and heals wounds faster than the plain potion. While at least 1 unit is left, it also heals bruises, burns and cell damage (7 each), suffocation (5), brain damage (5) and eye damage (2.5). It wears off three times faster than the plain potion. With 60 units or more in you, it also clears out any plain health potion.'),
        'manapot': (72, 'Each tick it restores 30 energy (the blue bar), except for characters with the Infinite Stamina trait. It does not lower fatigue.'),
        'strongmana': (85, 'Each tick it restores 120 energy (the blue bar), except for characters with the Infinite Stamina trait. It wears off three times faster than the plain potion.'),
        'stampot': (101, 'Each tick it lowers fatigue (the green bar) by 20. It does not restore energy.'),
        'strongstam': (113, 'Each tick it lowers fatigue (the green bar) by 50. It wears off as fast as the plain potion.'),
        'antidote': (134, 'Each tick it heals 4 poison damage and removes 1 unit of every harmful substance in you. It wears off slowly, at a tenth of the normal rate.'),
        'strong_antidote': (155, 'Each tick it heals 12 poison damage and removes 3 units of every harmful substance in you. It wears off slowly, at a tenth of the normal rate.'),
    }
    for t in topics:
        path = t.get('sourceObjectType', '')
        if not path.startswith('/datum/reagent/medicine/') or path.rsplit('/', 1)[-1] not in effects:
            continue
        line, effect = effects[path.rsplit('/', 1)[-1]]
        handler = path + '/on_mob_life('
        reagent_text = texts.get(reagent_file, '')
        if handler in reagent_text:
            line = reagent_text[:reagent_text.index(handler)].count('\n') + 1
        t['facts'].append({'label': 'Effect while in you', 'value': effect})
        t['sources'].append({'title': 'Potion effect code', 'url': url + reagent_file + '#L' + str(line)})
        t['gaps'].append('Amounts are per tick while the potion digests. How much you recover in total depends on how much you drank and on your body.')

    mechanics = [
        ('reference-residual-focus', 'Spell implements and Residual Focus', '/datum/status_effect/buff/residual_focus', 'Holding an implement during an action-family cast can recover energy over 20 seconds.', [
            ('Refund pool', 'The stamina and energy you actually spent on the cast go into a pool; devotion and blood do not count. Only your best held implement counts; two implements do not add together.'),
            ('Recovery', 'The pool comes back to you as energy over 20 seconds. Casting again adds to the pool and restarts the timer. It does not lower the cost up front or give stamina back at once.'),
            ('Limits', 'You cannot go above your maximum energy, so some of the pool can be lost.')], [('code/modules/spells/spell_cooldown.dm',1548), ('code/datums/status_effects/rogue/residual_focus.dm',1), ('code/game/objects/items/spell_implements/_spell_implement.dm',1)]),
        ('reference-portable-cauldron', 'Normal and portable alchemy cauldrons', '/obj/machinery/light/rogue/cauldron', 'A folding cauldron has different capacity and water requirements.', [
            ('Normal cauldron', 'Four different ingredients; needs at least 30 ounces of water.'),
            ('Folding cauldron', 'Three ingredients; needs at least 20 ounces of water. Four-ingredient recipes do not fit.'),
            ('Processing', 'Keep it lit with the ingredients and enough water in it, and it brews over time. Adding another ingredient restarts the brew, and the skill of whoever added the last ingredient is the one checked.'),
            ('Yield', 'Each recipe makes a fixed amount. Extra water does not make more.')], [('code/modules/roguetown/roguecrafting/alchemy/cauldron.dm',56), ('code/modules/roguetown/roguecrafting/alchemy/cauldron.dm',135), ('code/modules/roguetown/roguecrafting/alchemy/cauldron.dm',194)]),
    ]
    for identifier, title, path, summary, facts, sources in mechanics:
        if path not in definitions:
            continue
        t = topic(path, title, 'Alchemy' if 'cauldron' in identifier else 'Spells & abilities', 'guide')
        t['id'] = identifier; t['summary'] = summary
        # A mechanic explanation is distinct from the item/effect used as its evidence.
        t.pop('sourceType',None)
        t['facts'] = [{'label': label, 'value': value} for label, value in facts]
        t['sources'] = [{'title': 'Game source', 'url': url + file + '#L' + str(line)} for file, line in sources]
        t['gaps'] = []
        t['related'] = [uid(path)] if 'residual' in identifier else []
        topics.append(t)
