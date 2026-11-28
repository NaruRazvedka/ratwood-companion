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
      $('save-status').textContent = 'All drafts saved on this browser';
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
  const templates = () => {
    const c = /^[0-9a-f]{6}$/i.test($('hex-color').value) ? $('hex-color').value.toUpperCase() : 'E0B87C';
    return {
      'Divider': `|-=${c}彡★ ───── ｡･ﾟ･｡ ───── ✧ ───── ｡･ﾟ･｡ ───── ★彡=-|`,
      'Header with quote': `# |((-=${c}彡★ ───── ✧ ───── ★彡=-))|\n|((-=${c}"A line your character might say."=-))|\n---`,
      'Section label': `|-=${c}[Label]=-|`,
      'Simple rule': '---',
      'OOC note': `**-=${c}A note for other players.=-**`,
      'Preference lists': `|-=${c}♥ Favorites=-\n-=${c}Item - ((note))=-|\n\n|-=${c}♡ Depends=-\n-=${c}Item - ((note))=-|\n\n|-=${c}⛌ No.=-\n-=${c}Item=-|`
    };
  };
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
    const names = [...Object.keys(symbolGroups), 'Templates'];
    $('symbol-tabs').replaceChildren(...names.map(name => {
      const b = document.createElement('button');
      b.textContent = name; b.setAttribute('aria-pressed', String(name === symbolGroup));
      b.addEventListener('click', () => { symbolGroup = name; renderSymbols(); });
      return b;
    }));
    const isTemplates = symbolGroup === 'Templates';
    const items = isTemplates ? [...Object.entries(templates()), ...mine.map(t => [t.name, t.text, true])] : [...new Intl.Segmenter().segment(symbolGroups[symbolGroup])].map(s => [s.segment, s.segment]);
    $('symbol-grid').className = isTemplates ? 'symbol-grid template-grid' : 'symbol-grid';
    const buttons = items.map(([label, text, own]) => {
      const b = document.createElement('button');
      b.textContent = own ? '★ ' + label : label; b.title = text.replaceAll('\n', ' ⏎ ') + (own ? '\nRight-click to delete.' : '');
      b.setAttribute('aria-label', isTemplates ? 'Insert ' + label + ' template' : 'Insert ' + label);
      // built-in templates are rebuilt on click so they pick up a start color chosen after the tab opened
      b.addEventListener('click', () => insertText(isTemplates && !own ? templates()[label] : text));
      if (own) b.addEventListener('contextmenu', event => { event.preventDefault(); if (window.confirm?.(`Delete the template "${label}"?`) === false) return; mine = mine.filter(t => t.name !== label); keep(mineKey, mine); renderSymbols(); });
      return b;
    });
    if (isTemplates) {
      const save = document.createElement('button');
      save.className = 'save-template'; save.textContent = '＋ Save selection as template';
      save.addEventListener('click', () => {
        const [start, end] = selection, text = editor.value.slice(start, end);
        if (!text.trim()) { $('gradient-status').textContent = 'Select the text you want to save as a template first.'; return; }
        const name = (window.prompt?.('Name this template', 'My template') || '').trim().slice(0, 40);
        if (!name) return;
        mine = [...mine.filter(t => t.name !== name), { name, text }].slice(-30);
        keep(mineKey, mine); renderSymbols();
      });
      buttons.push(save);
    }
    $('symbol-grid').replaceChildren(...buttons);
  }
  // Personal templates and gradients live in this browser only; blocked storage just means they are not kept.
  function stored(key) { try { return JSON.parse(localStorage.getItem(key) || '[]'); } catch { return []; } }
  function keep(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} }
  const mineKey = 'ratwood-flavor-templates-v1', gradientKey = 'ratwood-flavor-gradients-v1';
  let mine = stored(mineKey).filter(t => t && typeof t.name === 'string' && typeof t.text === 'string');
  // Gradient presets: click to load both ends; save the current pair as your own.
  const presets = [['Honey', 'E0B87C', 'F8DFC0'], ['Plum dusk', '492233', 'E0B87C'], ['Rose petal', 'FFFFFF', '351927'], ['Ember', 'F57A7A', 'AC0F69'],
    ['Violet bloom', 'BF4AAB', 'F1E7DE'], ['Blood', 'BF1717', 'E0B87C'], ['Frost', 'DCE9F5', '6A8CB8'], ['Moss', 'C9D8A0', '3E5A2E'], ['Gilded', 'FFE29A', 'B8860B'], ['Nightshade', 'A721BF', '2B1340']];
  let myGradients = stored(gradientKey).filter(g => Array.isArray(g) && g.every(c => /^[0-9A-F]{6}$/.test(c))).slice(0, 20);
  function renderGradients() {
    const swatch = ([name, a, b], own) => {
      const el = document.createElement('button');
      el.className = 'gradient-preset'; el.style.background = `linear-gradient(to right,#${a},#${b})`;
      el.title = (name || `#${a} → #${b}`) + (own ? ' · right-click to delete' : ''); el.setAttribute('aria-label', 'Use gradient ' + el.title);
      el.addEventListener('click', () => { setColor(a, 'start'); setColor(b, 'end'); });
      if (own) el.addEventListener('contextmenu', event => { event.preventDefault(); myGradients = myGradients.filter(g => g.join() !== [a, b].join()); keep(gradientKey, myGradients); renderGradients(); });
      return el;
    };
    const save = document.createElement('button');
    save.className = 'save-gradient'; save.textContent = '＋'; save.title = 'Save the current start and end colors'; save.setAttribute('aria-label', save.title);
    save.addEventListener('click', () => {
      if (!validColor() || !validColor('gradient-hex', 'gradient-status')) return;
      const pair = [$('hex-color').value.toUpperCase(), $('gradient-hex').value.toUpperCase()];
      myGradients = [pair, ...myGradients.filter(g => g.join() !== pair.join())].slice(0, 20); keep(gradientKey, myGradients); renderGradients();
    });
    $('gradient-presets').replaceChildren(...presets.map(p => swatch(p, false)), ...myGradients.map(([a, b]) => swatch(['', a, b], true)), save);
  }
  renderSymbols();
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
  // Color from an image: draw it on a canvas and read the clicked pixel.
  const canvas = $('pick-canvas'), context = canvas.getContext('2d', { willReadFrequently: true });
  function showImage(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const image = new Image(), url = URL.createObjectURL(file);
    image.onload = () => {
      const scale = Math.min(1, 520 / image.width);
      canvas.width = Math.round(image.width * scale); canvas.height = Math.round(image.height * scale);
      context.imageSmoothingEnabled = false;
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url); $('image-picker').hidden = false;
    };
    image.src = url;
  }
  function pixel(event) {
    const box = canvas.getBoundingClientRect();
    const x = Math.floor((event.clientX - box.left) * canvas.width / box.width), y = Math.floor((event.clientY - box.top) * canvas.height / box.height);
    return [...context.getImageData(x, y, 1, 1).data.slice(0, 3)].map(v => v.toString(16).padStart(2, '0')).join('').toUpperCase();
  }
  canvas.addEventListener('click', event => setColor(pixel(event), 'start'));
  canvas.addEventListener('contextmenu', event => { event.preventDefault(); setColor(pixel(event), 'end'); });
  $('pick-image').addEventListener('change', event => { showImage(event.target.files[0]); event.target.value = ''; });
  $('close-image').addEventListener('click', () => { $('image-picker').hidden = true; });
  document.addEventListener('paste', event => { const file = [...(event.clipboardData?.files || [])].find(f => f.type.startsWith('image/')); if (file) { event.preventDefault(); showImage(file); } });
  $('image-picker').addEventListener('dragover', event => event.preventDefault());
  $('image-picker').addEventListener('drop', event => { event.preventDefault(); showImage(event.dataTransfer.files[0]); });
  document.querySelector('.tool-rail').addEventListener('drop', event => { event.preventDefault(); showImage(event.dataTransfer.files[0]); });
  document.querySelector('.tool-rail').addEventListener('dragover', event => event.preventDefault());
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
  let snapshotChoices = [], incoming = null;
  function currentDrafts() {
    let saved = {};
    if (storageAvailable) {
      try { const text = localStorage.getItem(storageKey); if (text !== null) saved = readSaved(text); }
      catch { storageAvailable = false; }
    }
    return { ...drafts, ...saved, [active]: drafts[active], activeTab: active };
  }
  function readImport(text) {
    const value = JSON.parse(text);
    if (value?.format !== undefined) {
      if (value.format !== 'ratwood-flavor-workshop' || value.version !== 1) throw Error('Unsupported backup format');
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
      $('backup-status').textContent = 'Preview ready. Select only the drafts you want to replace, then choose Replace selected drafts.';
    } catch {
      $('backup-status').textContent = 'This is not a supported draft backup. No drafts were changed.';
    }
  }
  $('export-drafts').addEventListener('click', () => {
    const saved = currentDrafts();
    const text = JSON.stringify({ format: 'ratwood-flavor-workshop', version: 1, exportedAt: new Date().toISOString(), drafts: Object.fromEntries(Object.keys(drafts).map(tab => [tab, saved[tab]])) }, null, 2);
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
    if (!incoming || !chosen.length) { $('backup-status').textContent = 'Preview a backup and select at least one draft first.'; return; }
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
    showActiveDraft(); refreshSnapshots();
    incoming = null; $('import-preview').hidden = true;
    $('backup-status').textContent = `${chosen.length} draft(s) replaced. ${storageAvailable ? 'Saved; a safety snapshot is available below.' : 'Session only: export your drafts before closing. A safety snapshot remains available in this session.'}`;
  });
  refreshSnapshots();
  updateGradientSwatch();
  showActiveDraft();
})();
