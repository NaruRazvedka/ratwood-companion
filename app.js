/* SPDX-License-Identifier: AGPL-3.0-or-later */
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const editor = $('editor');
  const tabs = [...document.querySelectorAll('[data-tab]')];
  const storageKey = 'ratwood-flavor-workshop-v1';
  const drafts = { sfw: '', nsfw: '', ooc: '', nsfw_ooc: '' };
  const labels = { sfw: 'SFW Appearance', nsfw: 'NSFW Appearance', ooc: 'SFW OOC Notes', nsfw_ooc: 'NSFW OOC Notes' };
  const histories = {};
  let active = 'sfw';
  let selection = [0, 0];
  let storageAvailable = true;
  let lastTyping = 0;
  let lastInputType = '';
  let startupSnapshot = null;
  let backedUp = false;
  function readSaved(text) {
    const saved = JSON.parse(text);
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) throw Error('Invalid draft data');
    for (const tab of ['sfw', 'nsfw', 'ooc']) if (typeof saved[tab] !== 'string') throw Error('Invalid draft data');
    if ('nsfw_ooc' in saved && typeof saved.nsfw_ooc !== 'string') throw Error('Invalid draft data');
    return saved;
  }
  try {
    const stored = localStorage.getItem(storageKey);
    if (stored !== null) {
      const saved = readSaved(stored);
      for (const tab of Object.keys(drafts)) drafts[tab] = saved[tab] || '';
      if (Object.hasOwn(drafts, saved.activeTab)) active = saved.activeTab;
      startupSnapshot = stored;
    }
  } catch {
    storageAvailable = false;
    $('save-status').textContent = 'Autosave unavailable. Copy drafts before closing.';
  }
  for (const tab of Object.keys(drafts)) histories[tab] = { entries: [{ value: drafts[tab], start: 0, end: 0 }], index: 0 };
  editor.value = drafts[active];

  function rememberSelection() {
    selection = [editor.selectionStart, editor.selectionEnd];
    const history = histories[active];
    const entry = history.entries[history.index];
    if (entry.value === editor.value) [entry.start, entry.end] = selection;
  }
  function save(writeDraft = true) {
    if (!storageAvailable) return;
    try {
      const stored = localStorage.getItem(storageKey);
      const saved = stored === null ? { ...drafts } : readSaved(stored);
      if (writeDraft && !backedUp && startupSnapshot !== null) {
        // Keep the saved state from before this editing session for recovery.
        const backupKey = storageKey + '-backups';
        const backups = JSON.parse(localStorage.getItem(backupKey) || '[]');
        if (!Array.isArray(backups)) throw Error('Invalid backups');
        if (backups.at(-1) !== startupSnapshot) backups.push(startupSnapshot);
        localStorage.setItem(backupKey, JSON.stringify(backups.slice(-10)));
        backedUp = true;
      }
      if (writeDraft) saved[active] = drafts[active];
      saved.nsfw_ooc ??= '';
      saved.activeTab = active;
      localStorage.setItem(storageKey, JSON.stringify(saved));
      $('save-status').textContent = 'All drafts saved';
    } catch {
      storageAvailable = false;
      $('save-status').textContent = 'Autosave unavailable. Copy drafts before closing.';
    }
  }
  function render() {
    const text = drafts[active];
    const count = Ratwood.byteLength(text);
    $('preview').innerHTML = Ratwood.parse(text);
    $('empty-preview').hidden = text.length !== 0;
    $('count').textContent = `${count} bytes`;
    $('preview-tab').textContent = labels[active];
    const dim = dimColors(text);
    $('dim-colors').hidden = !dim.length;
    $('dim-count').textContent = `${dim.length} ${dim.length === 1 ? 'color is' : 'colors are'} hard to read on the black examine window.`;
  }
  // WCAG contrast against the game window's black; 3:1 lets the game's own red headings pass
  function readable(hex) {
    const luminance = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map(c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4).reduce((sum, c, i) => sum + c * [.2126, .7152, .0722][i], 0);
    return (luminance + .05) / .05 >= 3;
  }
  function dimColors(text) { return [...new Set([...text.matchAll(/-=([0-9a-f]{6})/gi)].map(m => m[1].toUpperCase()))].filter(hex => !readable(hex)); }
  function brighten(hex) {
    let out = hex;
    // mixing toward white in small steps keeps the hue and stops at the first readable shade
    for (let t = .05; !readable(out) && t <= 1; t += .05) out = [0, 2, 4].map(i => { const c = parseInt(hex.slice(i, i + 2), 16); return Math.round(c + (255 - c) * t).toString(16).padStart(2, '0'); }).join('').toUpperCase();
    return out;
  }
  function commit(inputType = '') {
    const history = histories[active];
    if (history.entries[history.index].value !== editor.value) {
      const now = Date.now();
      const typing = inputType === 'insertText' || inputType === 'deleteContentBackward';
      const merge = typing && lastInputType === inputType && now - lastTyping < 750 && history.index > 0 && history.index === history.entries.length - 1;
      history.entries.splice(history.index + 1);
      const entry = { value: editor.value, start: editor.selectionStart, end: editor.selectionEnd };
      if (merge) history.entries[history.index] = entry;
      else { history.entries.push(entry); history.index++; }
      lastTyping = now;
      lastInputType = inputType;
    }
    drafts[active] = editor.value;
    selection = [editor.selectionStart, editor.selectionEnd];
    $('copy-status').textContent = 'Copies the original markup, ready to paste into character preferences.';
    save();
    render();
  }
  function undo(redo = false) {
    const history = histories[active];
    const index = history.index + (redo ? 1 : -1);
    if (index < 0 || index >= history.entries.length) return;
    history.index = index;
    const entry = history.entries[index];
    editor.value = entry.value;
    editor.setSelectionRange(entry.start, entry.end);
    drafts[active] = editor.value;
    selection = [entry.start, entry.end];
    lastInputType = '';
    save();
    render();
  }
  editor.addEventListener('beforeinput', event => {
    if (editor.value !== drafts[active]) showActiveDraft();
    if (event.inputType === 'historyUndo' || event.inputType === 'historyRedo') {
      event.preventDefault();
      undo(event.inputType === 'historyRedo');
    } else rememberSelection();
  });
  editor.addEventListener('input', event => commit(event.inputType));
  $('brighten-colors').addEventListener('click', () => {
    if (editor.value !== drafts[active]) showActiveDraft();
    const value = editor.value.replace(/-=([0-9a-f]{6})/gi, (all, hex) => readable(hex) ? all : '-=' + brighten(hex.toUpperCase()));
    if (value === editor.value) return;
    editor.setRangeText(value, 0, editor.value.length);
    commit();
  });
  editor.addEventListener('select', rememberSelection);
  editor.addEventListener('keyup', rememberSelection);
  editor.addEventListener('pointerup', rememberSelection);
  editor.addEventListener('blur', rememberSelection);
  editor.addEventListener('keydown', event => {
    if ((event.ctrlKey || event.metaKey) && !event.altKey && ['z', 'y'].includes(event.key.toLowerCase())) {
      event.preventDefault();
      undo(event.key.toLowerCase() === 'y' || event.shiftKey);
    }
  });

  function insert(before, after = '', line = false) {
    let [start, end] = selection;
    if (line) {
      start = editor.value.lastIndexOf('\n', start - 1) + 1;
      const next = editor.value.indexOf('\n', end);
      end = next === -1 ? editor.value.length : next;
    }
    const selected = editor.value.slice(start, end);
    const replacement = line ? selected.split('\n').map(text => before + text).join('\n') : before + selected + after;
    editor.focus();
    editor.setSelectionRange(start, end);
    rememberSelection();
    editor.setRangeText(replacement, start, end, 'end');
    const innerStart = start + before.length;
    editor.setSelectionRange(innerStart, line ? start + replacement.length : innerStart + selected.length);
    commit();
  }
  const formats = {
    bold: ['**', '**'], italic: ['*', '*'], center: ['|', '|'],
    large: ['^', '^'], small: ['((', '))'], heading: ['# ', '', true], list: ['* ', '', true]
  };
  for (const button of document.querySelectorAll('[data-format]')) {
    button.addEventListener('click', () => {
      if (button.dataset.format === 'rule') {
        const [start] = selection;
        insert((start > 0 && editor.value[start - 1] !== '\n' ? '\n' : '') + '---\n');
        // Put the caret after the rule; selected content remains available below it.
        editor.setSelectionRange(editor.selectionEnd, editor.selectionEnd);
        rememberSelection();
      } else insert(...formats[button.dataset.format]);
    });
  }
  function validColor(id = 'hex-color', status = 'color-error') {
    const valid = /^[0-9a-f]{6}$/i.test($(id).value);
    $(id).setAttribute('aria-invalid', String(!valid));
    $(status).textContent = valid ? '' : 'Enter six hex digits (0–9, A–F).';
    return valid;
  }
  function updateGradientSwatch() {
    if (['hex-color', 'gradient-hex'].every(id => /^[0-9a-f]{6}$/i.test($(id).value))) {
      $('gradient-swatch').style.background = `linear-gradient(to right, #${$('hex-color').value}, #${$('gradient-hex').value})`;
    }
  }
  for (const [picker, hex, status] of [['color-picker', 'hex-color', 'color-error'], ['gradient-picker', 'gradient-hex', 'gradient-status']]) {
    $(picker).addEventListener('input', () => {
      $(hex).value = $(picker).value.slice(1).toUpperCase();
      validColor(hex, status);
      updateGradientSwatch();
    });
    $(hex).addEventListener('input', () => {
      // pasted colors often carry a # or spaces ("#E39C9F"); keep just the six digits
      const cleaned = $(hex).value.replace(/[#\s]/g, '').slice(0, 6);
      if (cleaned !== $(hex).value) $(hex).value = cleaned;
      if (validColor(hex, status)) $(picker).value = '#' + $(hex).value;
      updateGradientSwatch();
    });
  }
  // Symbols and templates. Characters come from standard Unicode symbol ranges; templates use the current start color.
  const symbolGroups = {
    'Stars': '★☆✦✧✩✪✫✬✭✮✯✰⋆✶✷✸✹✺✻✼✽✾✿❀❁❂❃❇❈❉❊❋⁂',
    'Hearts': '♥♡❤❥❣❦❧ღ♥︎',
    'Lines': '─━│┃┄┅┈┉═║╌╍―‐‒–—⎯〰～~⸻',
    'Frames': '┌┐└┘├┤┬┴┼╔╗╚╝╠╣╦╩╬╭╮╯╰【】〖〗『』「」〔〕《》〈〉⟨⟩❨❩❪❫❬❭❮❯❰❱⦅⦆',
    'Dots': '･｡ﾟ゜°•◦∙⋅·∘○●◌◍◎◉⦿⊙⊚◯⁘⁙⁛⁜※',
    'Shapes': '◆◇◈◊■□▪▫▲△▴▵▶▷▸▹►▻▼▽▾▿◀◁◂◃◄◅⬥⬦⬧⬨',
    'Arrows': '←↑→↓↔↕↖↗↘↙⇐⇒⇔➤➢➣➳➵➸➺➻⟵⟶⟷↩↪⤴⤵',
    'Faith & court': '✝✞✟✠☦☨☩☥☧⚜♔♕♖♗♘♙♚♛♜♝♞♟⚔⚖⚚⚕☬',
    'Sky & nature': '☀☼☁☂☃☄☾☽✺❄❅❆☘⚘❦✾❀✿❁⸙ϟ',
    'Marks': '✓✔✗✘⛌☐☑☒✕✖⚠‼⁉❗❓❔❕♪♫♬♩§¶†‡',
    'Accents': '彡ミ乂丨ノヽ〆〇ᐟᐠᐡᐢᐣ꒰꒱˚˖ˎˏ˗ˋˊ'
  };
  // Decorations are uncolored so the player colors them with the tools; Layouts keep the example's own palette.
  const decorations = {
    Lines: ['彡★ ───── ｡･ﾟ･｡ ───── ✧ ───── ｡･ﾟ･｡ ───── ★彡', '─── ⋆⋅☆⋅⋆ ───', '━━━━━━ ✦ ━━━━━━', '⊹ ──────────── ⊹', '•───────•°•❀•°•───────•',
      '═══════ ❖ ═══════', '┈┈┈┈┈┈ ✿ ┈┈┈┈┈┈', '⋆ ˚｡⋆୨୧˚ ˚୨୧⋆｡˚ ⋆', '◇─────◇─────◇', '♰ ─────────── ♰', '⚔ ━━━━━━━━━━ ⚔', '❦ ══════════ ❦',
      '꒷꒦︶꒷꒦︶꒷꒦︶꒷꒦', '︵‿︵‿︵‿︵‿︵‿︵', '▸▹▸▹▸▹▸▹▸▹', '⟡ · ⟡ · ⟡ · ⟡', '┄┄┄┄ ☾ ┄┄┄┄', '•───── ⋅☾ ☽⋅ ─────•', '⊱ ────── {⋅ ✯ ⋅} ────── ⊰',
      '▬▬▬▬▬ ⚜ ▬▬▬▬▬', '〔 ✦ 〕━━━━━━━━〔 ✦ 〕', '❀ ⊹ ❀ ⊹ ❀ ⊹ ❀', '·͙⁺˚*•̩̩͙✩•̩̩͙*˚⁺‧͙', '━━━━━━ ⸙ ━━━━━━', '─── ✠ ───', '✶ ✷ ✸ ✹ ✺ ✹ ✸ ✷ ✶'],
    Pairs: [['✧･ﾟ: ', ' :ﾟ･✧'], ['꒰ ', ' ꒱'], ['⋆｡˚ ', ' ˚｡⋆'], ['❀ ', ' ❀'], ['『', '』'], ['【', '】'], ['⟨ ', ' ⟩'], ['✦ ', ' ✦'], ['─── ', ' ───'],
      ['༺ ', ' ༻'], ['♡ ', ' ♡'], ['☾ ', ' ☽'], ['⚜ ', ' ⚜'], ['» ', ' «'], ['˗ˏˋ ', ' ˎˊ˗'], ['⊹ ', ' ⊹'], ['彡★ ', ' ★彡'], ['[ ', ' ]'], ['〔 ', ' 〕'], ['♰ ', ' ♰']],
    Faces: ['(˶ᵔ ᵕ ᵔ˶)', '(｡•́︿•̀｡)', '(⁄ ⁄•⁄ω⁄•⁄ ⁄)', '(ꈍᴗꈍ)', '(¬‿¬)', '(＾▽＾)', '(╥﹏╥)', '(￣ω￣)', '(•̀ᴗ•́)و', '(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧', 'ʕ•ᴥ•ʔ', '(=^･ω･^=)',
      '(ᵔᴥᵔ)', '(ó﹏ò｡)', '(¬_¬)', '(°ロ°)', '(ง •̀_•́)ง', '(っ˘ω˘ς )', '(*≧ω≦*)', '(,,>﹏<,,)', 'ᓚᘏᗢ', '(=ↀωↀ=)', '/ᐠ｡ꞈ｡ᐟ\\', '(｡•̀ᴗ-)✧', '(⸝⸝ᵕᴗᵕ⸝⸝)', '( ͡° ͜ʖ ͡°)']
  };
  const layouts = {
    'Preference lists': '|-=C8A4C2♥ Favorites=-\n-=C8A4C2Item - ((note))=-|\n\n|-=FFFF59♡ Depends=-\n-=FFFF59Item - ((note))=-|\n\n|-=E08080⛌ No.=-\n-=E08080Item=-|'
  };
  const decoHints = { Lines: 'Click to insert a divider line.', Pairs: 'Select text, then click to wrap it.', Faces: 'Click to insert.', Layouts: 'Ready layouts and the ones you save from a selection.' };
  function insertText(text) {
    const [start, end] = selection;
    editor.focus();
    editor.setSelectionRange(start, end);
    editor.setRangeText(text, start, end, 'end');
    editor.setSelectionRange(start + text.length, start + text.length);
    rememberSelection();
    commit();
  }
  let symbolGroup = 'Stars';
  function renderSymbols() {
    const names = Object.keys(symbolGroups);
    $('symbol-tabs').replaceChildren(...names.map(name => {
      const b = document.createElement('button');
      b.textContent = name; b.setAttribute('aria-pressed', String(name === symbolGroup));
      b.addEventListener('click', () => { symbolGroup = name; renderSymbols(); });
      return b;
    }));
    $('symbol-grid').replaceChildren(...[...new Intl.Segmenter().segment(symbolGroups[symbolGroup])].map(({ segment }) => {
      const b = document.createElement('button');
      b.textContent = segment; b.title = segment; b.setAttribute('aria-label', 'Insert ' + segment);
      b.addEventListener('click', () => insertText(segment));
      return b;
    }));
  }
  let decoGroup = 'Lines';
  function renderDecor() {
    $('deco-tabs').replaceChildren(...[...Object.keys(decorations), 'Layouts'].map(name => {
      const b = document.createElement('button');
      b.textContent = name; b.setAttribute('aria-pressed', String(name === decoGroup));
      b.addEventListener('click', () => { decoGroup = name; renderDecor(); });
      return b;
    }));
    $('deco-hint').textContent = decoHints[decoGroup];
    const button = (label, title, run, remove) => {
      const b = document.createElement('button');
      b.textContent = label; b.title = title; b.setAttribute('aria-label', 'Insert ' + label);
      b.addEventListener('click', run);
      if (remove) b.addEventListener('contextmenu', event => { event.preventDefault(); remove(); });
      return b;
    };
    let items;
    if (decoGroup === 'Pairs') items = decorations.Pairs.map(([left, right]) => button(left + 'text' + right, 'Wrap the selection', () => insert(left, right)));
    else if (decoGroup === 'Layouts') {
      items = [...Object.entries(layouts).map(([name, text]) => button(name, text.replaceAll('\n', ' ⏎ '), () => insertText(text))),
        ...mine.map(t => button('★ ' + t.name, t.text.replaceAll('\n', ' ⏎ ') + '\nRight-click to delete.', () => insertText(t.text), () => {
          const before = mine;
          mine = mine.filter(x => x.name !== t.name); keep(mineKey, mine); renderDecor();
          offerUndo(`Deleted the template "${t.name}".`, () => { mine = before; keep(mineKey, mine); renderDecor(); });
        }))];
      const save = button('＋ Save selection as template', 'Save the selected text as your own layout', () => {
        const [start, end] = selection, text = editor.value.slice(start, end);
        if (!text.trim()) { $('deco-hint').textContent = 'Select the text you want to save first.'; return; }
        const name = (window.prompt?.('Name this template', 'My template') || '').trim().slice(0, 40);
        if (!name) return;
        mine = [...mine.filter(t => t.name !== name), { name, text }].slice(-30);
        keep(mineKey, mine); renderDecor();
      });
      save.className = 'save-template'; items.push(save);
    } else items = decorations[decoGroup].map(text => button(text, text, () => insertText(text)));
    $('deco-grid').className = 'deco-grid deco-' + decoGroup.toLowerCase();
    $('deco-grid').replaceChildren(...items);
  }
  // Personal templates and gradients live in this browser only; blocked storage just means they are not kept.
  function stored(key) { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } }
  function keep(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }
  const mineKey = 'ratwood-flavor-templates-v1', gradientKey = 'ratwood-flavor-gradients-v1';
  let mine = stored(mineKey).filter(t => t && typeof t.name === 'string' && typeof t.text === 'string');
  // Gradient presets: click to load both ends; save the current pair as your own.
  // Softer pairs, several taken from the example flavor text; each reads as one hue family rather than a jump.
  // Softer pairs, several taken from the example flavor text; each reads as one hue family rather than a jump.
  const presets = [['E0B87C', 'F8DFC0'], ['8A3B4F', 'E8A0A8'], ['6F4A8E', 'E3C9F0'], ['F57A7A', 'AC0F69'], ['BF4AAB', 'F1E7DE'],
    ['BF1717', 'E0B87C'], ['E6F0F7', '7FA6C9'], ['B8C98A', '4A6B35'], ['F8E3A0', 'B8862E'], ['2B1340', 'A721BF']];
  let myGradients = stored(gradientKey).filter(g => Array.isArray(g) && g.every(c => /^[0-9A-F]{6}$/.test(c))).slice(0, 20);
  // A rough spoken name for a hex color, so screen readers can tell gradient presets apart.
  function colorName(hex) {
    const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    if (d < 0.08) return l > 0.85 ? 'white' : l < 0.15 ? 'black' : 'gray';
    const h = (max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
    const hue = ['red', 'orange', 'yellow', 'green', 'green', 'teal', 'teal', 'blue', 'blue', 'purple', 'pink', 'rose', 'red'][Math.floor(h / 30)];
    return (l > 0.78 ? 'pale ' : l < 0.25 ? 'dark ' : '') + hue;
  }
  function renderGradients() {
    const swatch = ([a, b], own) => {
      const el = document.createElement('button');
      el.className = 'gradient-preset'; el.style.background = `linear-gradient(to right,#${a},#${b})`;
      el.title = `#${a} → #${b}` + (own ? ' · right-click to delete' : ''); el.setAttribute('aria-label', `Use gradient from ${colorName(a)} to ${colorName(b)} (#${a} to #${b})` + (own ? ', right-click to delete' : ''));
      el.addEventListener('click', () => { setColor(a, 'start'); setColor(b, 'end'); });
      if (own) el.addEventListener('contextmenu', event => {
        event.preventDefault(); const before = myGradients;
        myGradients = myGradients.filter(g => g.join() !== [a, b].join()); keep(gradientKey, myGradients); renderGradients();
        offerUndo('Deleted the gradient.', () => { myGradients = before; keep(gradientKey, myGradients); renderGradients(); });
      });
      return el;
    };
    const save = document.createElement('button');
    save.className = 'save-gradient'; save.textContent = '＋ Save current pair'; save.title = 'Save the current start and end colors'; save.setAttribute('aria-label', save.title);
    save.addEventListener('click', () => {
      if (!validColor() || !validColor('gradient-hex', 'gradient-status')) return;
      const pair = [$('hex-color').value.toUpperCase(), $('gradient-hex').value.toUpperCase()];
      myGradients = [pair, ...myGradients.filter(g => g.join() !== pair.join())].slice(0, 20); keep(gradientKey, myGradients); renderGradients();
    });
    $('gradient-presets').replaceChildren(...presets.map(p => swatch(p, false)), ...myGradients.map(g => swatch(g, true)), save);
  }
  renderSymbols();
  renderDecor();
  // Recent colors: the last 16 applied, newest first; kept per browser, harmless when storage is blocked.
  const recentKey = 'ratwood-flavor-colors-v1';
  let recent = [];
  try { recent = JSON.parse(localStorage.getItem(recentKey) || '[]').filter(c => /^[0-9A-F]{6}$/.test(c)).slice(0, 16); } catch { recent = []; }
  function setColor(hex, target) {
    const [picker, field, status] = target === 'end' ? ['gradient-picker', 'gradient-hex', 'gradient-status'] : ['color-picker', 'hex-color', 'color-error'];
    $(field).value = hex.toUpperCase(); $(picker).value = '#' + hex.toLowerCase();
    validColor(field, status); updateGradientSwatch();
  }
  function renderRecent() {
    $('recent-colors').replaceChildren(...recent.map(hex => {
      const b = document.createElement('button');
      b.className = 'swatch'; b.style.background = '#' + hex; b.title = '#' + hex; b.setAttribute('aria-label', 'Use #' + hex);
      b.addEventListener('click', () => setColor(hex, 'start'));
      b.addEventListener('contextmenu', event => { event.preventDefault(); setColor(hex, 'end'); });
      return b;
    }));
  }
  function remember(...colors) {
    for (const c of colors) recent = [c.toUpperCase(), ...recent.filter(r => r !== c.toUpperCase())];
    recent = recent.slice(0, 16);
    try { localStorage.setItem(recentKey, JSON.stringify(recent)); } catch {}
    renderRecent();
  }
  renderRecent();
  renderGradients();
  // Color from an image, in a dialog: a loupe magnifies the pixels under the pointer, a click selects one,
  // and the panel shows its HEX, RGB and HSL beside the image's main colors.
  const dialog = $('image-dialog'), canvas = $('pick-canvas'), context = canvas.getContext('2d', { willReadFrequently: true });
  const loupeCanvas = $('loupe-canvas'), loupeContext = loupeCanvas.getContext('2d');
  let point = null, picked = null, imagePalette = [];
  const hexAt = (x, y) => [...context.getImageData(x, y, 1, 1).data.slice(0, 3)].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  const rgbOf = hex => [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
  function hslOf(hex) {
    const [r, g, b] = rgbOf(hex).map(v => v / 255), max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    const sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
    const hue = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return `hsl(${Math.round(hue * 60)}, ${Math.round(sat * 100)}%, ${Math.round(l * 100)}%)`;
  }
  function select(hex) {
    picked = hex;
    $('picked-swatch').style.background = '#' + hex;
    $('picked-hex').textContent = '#' + hex;
    $('picked-rgb').textContent = `rgb(${rgbOf(hex).join(', ')})`;
    $('picked-hsl').textContent = hslOf(hex);
    renderImagePalette();
  }
  function renderImagePalette() {
    $('image-palette').replaceChildren(...imagePalette.map(hex => {
      const b = document.createElement('button');
      b.className = 'palette-swatch'; b.style.background = '#' + hex; b.title = '#' + hex; b.setAttribute('aria-label', 'Select #' + hex);
      b.setAttribute('aria-pressed', String(hex === picked));
      b.addEventListener('click', () => select(hex));
      return b;
    }));
  }
  function drawLoupe() {
    if (!point) { $('loupe').hidden = true; return; }
    const cells = 11, size = 12, half = 5;
    for (let dy = -half; dy <= half; dy++) for (let dx = -half; dx <= half; dx++) {
      const x = point.x + dx, y = point.y + dy, inside = x >= 0 && y >= 0 && x < canvas.width && y < canvas.height;
      loupeContext.fillStyle = inside ? '#' + hexAt(x, y) : '#000';
      loupeContext.fillRect((dx + half) * size, (dy + half) * size, size, size);
    }
    loupeContext.strokeStyle = 'rgba(0,0,0,.25)'; loupeContext.lineWidth = 1;
    for (let i = 1; i < cells; i++) { loupeContext.beginPath(); loupeContext.moveTo(i * size + .5, 0); loupeContext.lineTo(i * size + .5, cells * size); loupeContext.moveTo(0, i * size + .5); loupeContext.lineTo(cells * size, i * size + .5); loupeContext.stroke(); }
    loupeContext.lineWidth = 2; loupeContext.strokeStyle = '#000'; loupeContext.strokeRect(half * size, half * size, size, size);
    loupeContext.strokeStyle = '#fff'; loupeContext.strokeRect(half * size - 2, half * size - 2, size + 4, size + 4);
    const hex = hexAt(point.x, point.y), box = canvas.getBoundingClientRect(), stage = $('pick-stage').getBoundingClientRect();
    $('loupe-hex').textContent = '#' + hex; $('loupe-hex').style.background = '#' + hex;
    $('loupe-hex').style.color = rgbOf(hex).reduce((a, v, i) => a + v * [.299, .587, .114][i], 0) > 140 ? '#000' : '#fff';
    const left = box.left - stage.left + (point.x + .5) * box.width / canvas.width, top = box.top - stage.top + (point.y + .5) * box.height / canvas.height;
    $('loupe').style.left = left + 'px'; $('loupe').style.top = top + 'px';
    $('loupe').hidden = false;
  }
  function showImage(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const image = new Image(), url = URL.createObjectURL(file);
    image.onload = () => {
      const scale = Math.min(1, 760 / image.width, 520 / image.height);
      canvas.width = Math.max(1, Math.round(image.width * scale)); canvas.height = Math.max(1, Math.round(image.height * scale));
      context.imageSmoothingEnabled = false;
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      $('pick-empty').hidden = true; canvas.hidden = false;
      imagePalette = window.ratwoodPalette ? window.ratwoodPalette(context.getImageData(0, 0, canvas.width, canvas.height).data, 10) : [];
      point = { x: canvas.width >> 1, y: canvas.height >> 1 };
      select(imagePalette[0] || hexAt(point.x, point.y));
      if (!dialog.open) dialog.showModal?.();
      canvas.focus();
    };
    image.src = url;
  }
  function pointAt(event) {
    const box = canvas.getBoundingClientRect();
    return { x: Math.min(canvas.width - 1, Math.max(0, Math.floor((event.clientX - box.left) * canvas.width / box.width))),
             y: Math.min(canvas.height - 1, Math.max(0, Math.floor((event.clientY - box.top) * canvas.height / box.height))) };
  }
  canvas.hidden = true;
  canvas.addEventListener('pointermove', event => { point = pointAt(event); drawLoupe(); });
  canvas.addEventListener('pointerleave', () => { $('loupe').hidden = true; });
  canvas.addEventListener('click', event => { point = pointAt(event); select(hexAt(point.x, point.y)); drawLoupe(); });
  canvas.addEventListener('keydown', event => {
    if (!point) return;
    const step = event.shiftKey ? 10 : 1, moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (moves[event.key]) {
      event.preventDefault();
      point = { x: Math.min(canvas.width - 1, Math.max(0, point.x + moves[event.key][0])), y: Math.min(canvas.height - 1, Math.max(0, point.y + moves[event.key][1])) };
      drawLoupe();
    } else if (event.key === 'Enter') { event.preventDefault(); select(hexAt(point.x, point.y)); }
  });
  $('open-image').addEventListener('click', () => { dialog.showModal?.(); });
  $('close-image').addEventListener('click', () => dialog.close?.());
  $('pick-image').addEventListener('change', event => { showImage(event.target.files[0]); event.target.value = ''; });
  $('use-start').addEventListener('click', () => { if (picked) setColor(picked, 'start'); });
  $('use-end').addEventListener('click', () => { if (picked) setColor(picked, 'end'); });
  $('add-palette').addEventListener('click', () => { if (picked && !imagePalette.includes(picked)) { imagePalette = [...imagePalette, picked].slice(-12); renderImagePalette(); } });
  for (const id of ['picked-hex', 'picked-rgb', 'picked-hsl']) document.querySelector(`[data-copy="${id}"]`).addEventListener('click', async () => { try { await navigator.clipboard.writeText($(id).textContent); } catch {} });
  document.addEventListener('paste', event => { const file = [...(event.clipboardData?.files || [])].find(f => f.type.startsWith('image/')); if (file) { event.preventDefault(); showImage(file); } });
  $('pick-stage').addEventListener('dragover', event => event.preventDefault());
  $('pick-stage').addEventListener('drop', event => { event.preventDefault(); showImage(event.dataTransfer.files[0]); });
  // Chromium's EyeDropper samples anywhere on screen, including the game window.
  if (window.EyeDropper) {
    $('pick-screen').hidden = false;
    $('pick-screen').addEventListener('click', async event => {
      try { const { sRGBHex } = await new EyeDropper().open(); setColor(sRGBHex.slice(1), event.shiftKey ? 'end' : 'start'); } catch {}
    });
  }
  $('apply-color').addEventListener('click', () => {
    if (!validColor()) { $('hex-color').focus(); return; }
    insert('-=' + $('hex-color').value.toUpperCase(), '=-');
    remember($('hex-color').value);
  });
  $('apply-gradient').addEventListener('click', () => {
    if (!validColor()) { $('hex-color').focus(); return; }
    if (!validColor('gradient-hex', 'gradient-status')) { $('gradient-hex').focus(); return; }
    const [start, end] = selection;
    const text = editor.value.slice(start, end);
    if (!text.trim()) { $('gradient-status').textContent = 'Select the text you want to color first.'; return; }
    const replacement = ratwoodGradient(text, $('hex-color').value, $('gradient-hex').value);
    editor.focus();
    editor.setSelectionRange(start, end);
    rememberSelection();
    editor.setRangeText(replacement, start, end, 'end');
    editor.setSelectionRange(start, start + replacement.length);
    commit();
    $('gradient-status').textContent = 'Gradient applied. Ctrl+Z undoes this change.';
    remember($('gradient-hex').value, $('hex-color').value);
  });
  function showActiveDraft() {
    const history = histories[active];
    const entry = history.entries[history.index];
    editor.value = drafts[active];
    editor.setSelectionRange(entry.start, entry.end);
    selection = [entry.start, entry.end];
    lastInputType = '';
    for (const button of tabs) {
      const selected = button.dataset.tab === active;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
    }
    $('draft-panel').setAttribute('aria-labelledby', 'tab-' + active);
    editor.setAttribute('aria-label', labels[active] + ' source');
    $('copy-status').textContent = 'Copies the original markup, ready to paste into character preferences.';
    render();
  }
  function switchTab(tab) {
    rememberSelection();
    active = tab;
    showActiveDraft();
    save(false);
  }
  window.addEventListener('pageshow', () => {
    showActiveDraft();
    // Session-history form restoration can run after pageshow.
    window.requestAnimationFrame(showActiveDraft);
  });
  tabs.forEach((button, index) => {
    button.addEventListener('click', () => switchTab(button.dataset.tab));
    button.addEventListener('keydown', event => {
      let next;
      if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
      if (event.key === 'ArrowLeft') next = (index + tabs.length - 1) % tabs.length;
      if (event.key === 'Home') next = 0;
      if (event.key === 'End') next = tabs.length - 1;
      if (next !== undefined) { event.preventDefault(); tabs[next].focus(); switchTab(tabs[next].dataset.tab); }
    });
  });
  $('copy').addEventListener('click', async () => {
    const text = drafts[active];
    const tab = active;
    try {
      if (!navigator.clipboard?.writeText) throw Error('Clipboard unavailable');
      await navigator.clipboard.writeText(text);
      $('copy-status').textContent = `${labels[tab]} markup copied. Paste it into the matching game field.`;
    } catch {
      if (active !== tab) switchTab(tab);
      editor.focus();
      editor.select();
      rememberSelection();
      $('copy-status').textContent = 'Automatic copy unavailable. Your source is selected — press Ctrl+C (⌘C on Mac).';
    }
  });
  const backupKey = storageKey + '-backups';
  const sessionSnapshots = [];
  let snapshotChoices = [], incoming = null, incomingCharacters = {}, incomingExtras = { templates: [], gradients: [] };
  function currentDrafts() {
    let saved = {};
    if (storageAvailable) {
      try { const text = localStorage.getItem(storageKey); if (text !== null) saved = readSaved(text); }
      catch { storageAvailable = false; }
    }
    return { ...drafts, ...saved, [active]: drafts[active], activeTab: active };
  }
  function readImport(text) {
    incomingCharacters = {}; incomingExtras = { templates: [], gradients: [] };
    const value = JSON.parse(text);
    if (value?.format !== undefined) {
      if (value.format !== 'ratwood-flavor-workshop' || value.version !== 1) throw Error('Unsupported backup format');
      incomingCharacters = {};
      if (value.characters !== undefined) for (const [name, saved] of Object.entries(validCharacters({ active: '', others: value.characters }).others)) incomingCharacters[name.slice(0, 40)] = saved;
      // templates and gradient presets are only added, never replaced
      incomingExtras = {
        templates: (Array.isArray(value.templates) ? value.templates : []).filter(t => t && typeof t.name === 'string' && typeof t.text === 'string' && !mine.some(m => m.name === t.name)).slice(0, 30),
        gradients: (Array.isArray(value.gradients) ? value.gradients : []).filter(g => Array.isArray(g) && g.length === 2 && g.every(c => /^[0-9A-F]{6}$/.test(c)) && !myGradients.some(m => m.join() === g.join())).slice(0, 20)
      };
      return readSaved(JSON.stringify(value.drafts));
    }
    return readSaved(text);
  }
  function refreshSnapshots() {
    let persisted = [];
    try {
      const value = JSON.parse(localStorage.getItem(backupKey) || '[]');
      if (!Array.isArray(value)) throw Error();
      persisted = value.filter(text => { try { readSaved(text); return true; } catch { return false; } });
    } catch { /* Keep session recovery available when browser storage cannot be read. */ }
    snapshotChoices = [...new Set([...persisted, ...sessionSnapshots])].reverse();
    $('snapshot-list').innerHTML = '<option value="">Choose a snapshot</option>' + snapshotChoices.map((text, index) => `<option value="${index}">Snapshot ${snapshotChoices.length - index} · ${Ratwood.byteLength(text)} bytes${sessionSnapshots.includes(text) ? ' · this session' : ''}</option>`).join('');
  }
  function previewImport(text) {
    incoming = null;
    $('import-preview').hidden = true;
    try {
      const saved = readImport(text);
      incoming = Object.fromEntries(Object.keys(drafts).map(tab => [tab, saved[tab] || '']));
      for (const tab of Object.keys(drafts)) {
        $('preview-' + tab).value = incoming[tab];
        $('import-' + tab).checked = false;
      }
      $('import-preview').hidden = false;
      const extra = [incomingExtras.templates.length && `${incomingExtras.templates.length} template(s)`, incomingExtras.gradients.length && `${incomingExtras.gradients.length} gradient(s)`].filter(Boolean).join(' and ');
      $('backup-status').textContent = 'Preview ready. Select only the drafts you want to replace, then choose Replace selected drafts.' + (extra ? ` The backup also has ${extra} you do not have yet; they are added when you apply.` : '');
    } catch {
      $('backup-status').textContent = 'This is not a supported draft backup. No drafts were changed.';
    }
  }
  $('export-drafts').addEventListener('click', () => {
    const saved = currentDrafts();
    const text = JSON.stringify({ format: 'ratwood-flavor-workshop', version: 1, exportedAt: new Date().toISOString(), character: characters.active, drafts: Object.fromEntries(Object.keys(drafts).map(tab => [tab, saved[tab]])), characters: characters.others, templates: mine, gradients: myGradients, recentColors: recent }, null, 2);
    $('import-text').value = text;
    incoming = null;
    $('import-preview').hidden = true;
    try {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      const anchor = document.createElement('a');
      anchor.href = url; anchor.download = 'ratwood-drafts-' + new Date().toISOString().slice(0, 10) + '.json';
      document.body.append(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      $('backup-status').textContent = 'Backup download requested. Check that the file saved; the same JSON is available above for manual copying.';
    } catch {
      $('import-text').focus(); $('import-text').select();
      $('backup-status').textContent = 'Download unavailable. Copy the selected backup JSON and save it in a private text file.';
    }
  });
  $('import-file').addEventListener('change', async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    incoming = null; $('import-preview').hidden = true;
    try { $('import-text').value = await file.text(); previewImport($('import-text').value); }
    catch { $('backup-status').textContent = 'The file could not be read. No drafts were changed.'; }
    event.target.value = '';
  });
  $('import-text').addEventListener('input', () => { incoming = null; $('import-preview').hidden = true; });
  $('preview-import').addEventListener('click', () => previewImport($('import-text').value));
  $('draft-backups').addEventListener('toggle', refreshSnapshots);
  $('preview-snapshot').addEventListener('click', () => {
    const index = $('snapshot-list').value;
    if (index === '' || !snapshotChoices[Number(index)]) { $('backup-status').textContent = 'Choose a snapshot first.'; return; }
    previewImport(snapshotChoices[Number(index)]);
  });
  $('apply-import').addEventListener('click', () => {
    const chosen = Object.keys(drafts).filter(tab => $('import-' + tab).checked);
    const extras = incoming ? incomingExtras.templates.length + incomingExtras.gradients.length : 0;
    if (!incoming || (!chosen.length && !extras)) { $('backup-status').textContent = 'Preview a backup and select at least one draft first.'; return; }
    if (extras) {
      mine = [...mine, ...incomingExtras.templates].slice(-30); keep(mineKey, mine); renderDecor();
      myGradients = [...myGradients, ...incomingExtras.gradients].slice(0, 20); keep(gradientKey, myGradients); renderGradients();
    }
    const previous = currentDrafts();
    const snapshot = JSON.stringify(previous);
    sessionSnapshots.push(snapshot);
    if (storageAvailable) {
      try {
        const backups = JSON.parse(localStorage.getItem(backupKey) || '[]');
        if (!Array.isArray(backups)) throw Error();
        if (backups.at(-1) !== snapshot) backups.push(snapshot);
        localStorage.setItem(backupKey, JSON.stringify(backups.slice(-10)));
        const next = { ...previous };
        for (const tab of chosen) next[tab] = incoming[tab];
        localStorage.setItem(storageKey, JSON.stringify(next));
      } catch {
        storageAvailable = false;
        $('save-status').textContent = 'Autosave unavailable. Export drafts before closing.';
      }
    }
    for (const tab of chosen) {
      drafts[tab] = incoming[tab];
      const history = histories[tab];
      history.entries.splice(history.index + 1);
      history.entries.push({ value: incoming[tab], start: 0, end: 0 });
      history.index++;
    }
    backedUp = true;
    const added = Object.keys(incomingCharacters).filter(name => name && name !== characters.active && !Object.hasOwn(characters.others, name));
    if (added.length && !$('character-bar').hidden) {
      const next = { ...characters, others: { ...characters.others } };
      for (const name of added) next.others[name] = incomingCharacters[name];
      try { localStorage.setItem(charactersKey, JSON.stringify(next)); characters = next; renderCharacters(); } catch { added.length = 0; }
    } else added.length = 0;
    showActiveDraft(); refreshSnapshots();
    incoming = null; $('import-preview').hidden = true;
    $('backup-status').textContent = `${chosen.length} draft(s) replaced${added.length ? `; ${added.length} other character(s) added` : ''}${extras ? `; ${extras} template(s) and gradient(s) added` : ''}. ${storageAvailable ? 'Saved; a safety snapshot is available below.' : 'Session only: export your drafts before closing. A safety snapshot remains available in this session.'}`;
  });
  // Characters: the open one stays under storageKey exactly as before; the others wait whole in their own key.
  const charactersKey = storageKey + '-characters';
  let characters = { active: 'My character', others: {} };
  function validCharacters(value) {
    if (!value || typeof value.active !== 'string' || !value.others || typeof value.others !== 'object' || Array.isArray(value.others)) throw Error('Invalid characters');
    for (const saved of Object.values(value.others)) readSaved(JSON.stringify(saved));
    return value;
  }
  try { const text = localStorage.getItem(charactersKey); if (text !== null) characters = validCharacters(JSON.parse(text)); }
  catch { $('character-bar').hidden = true; } // never overwrite a store we could not read
  if (!storageAvailable) $('character-bar').hidden = true;
  function renderCharacters() {
    const names = [characters.active, ...Object.keys(characters.others)].sort((a, b) => a.localeCompare(b));
    $('character').replaceChildren(...names.map(name => Object.assign(document.createElement('option'), { value: name, textContent: name, selected: name === characters.active })));
    $('delete-character').disabled = names.length < 2;
  }
  function keepSnapshot(text) {
    sessionSnapshots.push(text);
    try { const backups = JSON.parse(localStorage.getItem(backupKey) || '[]'); if (Array.isArray(backups) && backups.at(-1) !== text) { backups.push(text); localStorage.setItem(backupKey, JSON.stringify(backups.slice(-10))); } } catch {}
  }
  // deleting asks nothing up front; an Undo button stays in the status line for a few seconds instead
  let undoTimer = 0;
  function offerUndo(message, restore) {
    const status = $('save-status'), undo = document.createElement('button');
    undo.type = 'button'; undo.className = 'undo'; undo.textContent = 'Undo';
    undo.onclick = () => { window.clearTimeout?.(undoTimer); restore(); if (undo.isConnected) status.textContent = 'Restored.'; };
    status.replaceChildren(message + ' ', undo);
    window.clearTimeout?.(undoTimer); undoTimer = window.setTimeout?.(() => { if (undo.isConnected) status.textContent = 'All drafts saved'; }, 8000);
  }
  function openCharacter(name, saved, keepCurrent = true) {
    const current = currentDrafts(); delete current.activeTab;
    const others = { ...characters.others };
    if (keepCurrent) others[characters.active] = current; else keepSnapshot(JSON.stringify(current));
    delete others[name];
    const next = { active: name, others };
    const fresh = Object.fromEntries(Object.keys(drafts).map(tab => [tab, saved?.[tab] || '']));
    const text = JSON.stringify({ ...fresh, activeTab: active });
    try {
      // the character list is written first, so a failure part-way leaves a copy rather than a loss
      localStorage.setItem(charactersKey, JSON.stringify(next));
      localStorage.setItem(storageKey, text);
    } catch {
      $('save-status').textContent = 'Could not switch characters: browser storage is unavailable. Nothing was changed.';
      return;
    }
    characters = next;
    for (const tab of Object.keys(drafts)) { drafts[tab] = fresh[tab]; histories[tab] = { entries: [{ value: fresh[tab], start: 0, end: 0 }], index: 0 }; }
    startupSnapshot = text; backedUp = false;
    renderCharacters(); showActiveDraft(); refreshSnapshots();
    $('save-status').textContent = `${name} open · all drafts saved`;
  }
  function askName(title, current = '') {
    const name = (window.prompt(title, current) ?? '').trim().slice(0, 40);
    if (!name || name === current) return null;
    if (name === characters.active || Object.hasOwn(characters.others, name)) { $('save-status').textContent = `There is already a character called ${name}.`; return null; }
    return name;
  }
  $('character').addEventListener('change', () => { const name = $('character').value; if (name !== characters.active) openCharacter(name, characters.others[name]); });
  $('new-character').addEventListener('click', () => { const name = askName('Name the new character'); if (name) openCharacter(name, null); else renderCharacters(); });
  $('rename-character').addEventListener('click', () => {
    const name = askName('Rename this character', characters.active); if (!name) return;
    const next = { ...characters, active: name };
    try { localStorage.setItem(charactersKey, JSON.stringify(next)); characters = next; renderCharacters(); }
    catch { $('save-status').textContent = 'Could not rename: browser storage is unavailable.'; }
  });
  $('delete-character').addEventListener('click', () => {
    const [other] = Object.keys(characters.others).sort((a, b) => a.localeCompare(b));
    if (!other) return;
    const name = characters.active, saved = currentDrafts();
    openCharacter(other, characters.others[other], false);
    offerUndo(`Deleted ${name}.`, () => openCharacter(name, saved));
  });
  renderCharacters();
  refreshSnapshots();
  updateGradientSwatch();
  showActiveDraft();
})();
