// Draws the parts of the page that change: hearts and bars, the hotbar, the pack, the party list and the victor.
// Pictures come from ui/ and the character sheets, sizes and colours from ui.css. A classic script, like sim.js.
globalThis.HeirUI = (() => {
  const HEARTS = 5, QUARTERS = HEARTS * 4;

  // Health (0 to 1) as five hearts, each 0 to 4 quarters. Whoever is standing always has something left to show.
  function quarters(health) {
    const left = Math.ceil(Math.max(0, Math.min(1, health)) * QUARTERS - 1e-6);
    return Array.from({ length: HEARTS }, (_, i) => Math.max(0, Math.min(4, left - i * 4)));
  }

  const api = { quarters };
  if (typeof document === 'undefined') return api;

  const $ = id => document.getElementById(id);
  const make = (tag, className, text) => { const el = document.createElement(tag); if (className) el.className = className; if (text !== undefined) el.textContent = text; return el; };
  const icon = name => { const el = make('i', 'icon'); el.style.backgroundImage = `url(ui/${name}.png)`; return el; };
  const face = color => { const el = make('span', 'face'); el.dataset.heir = color; return el; };

  const NAMES = { sword: 'Sword', shield: 'Shield', bow: 'Bow', bomb: 'Bomb', trap: 'Trap' };

  // --- Health ------------------------------------------------------------------------------------------------
  const cards = new Map();
  function makeCard(heir, bars) {
    const el = make('div', 'heir'), info = make('div', 'heir-info'), name = make('div', 'heir-name'), hearts = make('div', 'hearts');
    el.dataset.heir = heir.color;
    name.append(make('span', '', heir.name));
    if (heir.you && heir.name !== 'You') name.append(make('em', '', 'You'));
    hearts.setAttribute('role', 'img');
    for (let i = 0; i < HEARTS; i++) hearts.append(make('i'));
    info.append(name, hearts);
    el.append(face(heir.color), info);
    const fills = ['stamina', 'mana'].slice(0, bars).map(kind => { const bar = make('div', 'bar ' + kind); bar.append(make('i')); bar.title = kind === 'mana' ? 'Mana' : 'Stamina'; info.append(bar); return bar.firstChild; });
    return { el, hearts, fills, name: heir.name, shown: null, widths: [] };
  }
  // heirs: [{ id, name, color, health, you, bars }], bars being 0, 1 (stamina) or 2 (mana too). Keeps the cards it has, so a hit can be seen landing.
  api.party = heirs => {
    const same = heirs.length === cards.size && heirs.every(h => cards.get(h.id)?.name === h.name && cards.get(h.id).el.dataset.heir === String(h.color));
    if (!same) {
      cards.clear();
      for (const h of heirs) cards.set(h.id, makeCard(h, h.bars));
      $('hud').replaceChildren(...[...cards.values()].map(card => card.el));
    }
    for (const h of heirs) api.health(h.id, h.health);
  };
  api.health = (id, health) => {
    const card = cards.get(id), now = quarters(health), key = now.join('');
    if (!card || card.shown === key) return;
    const hurt = card.shown !== null && key < card.shown;
    card.shown = key;
    now.forEach((q, i) => { card.hearts.children[i].dataset.quarters = q; });
    card.hearts.setAttribute('aria-label', `Health ${Math.round(Math.max(0, health) * 100)}%`);
    card.el.classList.toggle('low', health > 0 && health <= .25);
    card.el.classList.toggle('out', health <= 0);
    if (hurt) { card.el.classList.remove('hurt'); void card.el.offsetWidth; card.el.classList.add('hurt'); }
  };
  api.bars = (id, ...values) => {
    const card = cards.get(id);
    if (!card) return;
    card.fills.forEach((fill, i) => { const width = Math.round(values[i] * 100); if (card.widths[i] !== width) { card.widths[i] = width; fill.style.width = width + '%'; } });
  };

  // --- Items -------------------------------------------------------------------------------------------------
  const KEYS = ['J', 'K', '3', '4'];
  function fillSlot(el, item, { corner = '', count = '', off = false, text = '' }) {
    el.classList.toggle('off', off);
    el.setAttribute('aria-label', NAMES[item] + (count === '' ? '' : ', ' + count + ' left') + (off ? ', solo only' : ''));
    el.title = NAMES[item];
    el.replaceChildren(icon(item), make('kbd', '', corner), make('b', '', count), ...(text ? [make('span', '', text)] : []));
  }
  // count(item) is how many are left, or '' when there is no limit; can(item) is whether it works in this match.
  api.hand = (hand, picks, count, can, openPack) => {
    const slots = hand.map((item, i) => { const el = make('div', 'slot' + (i < 2 ? ' in-hand' : '')); el.setAttribute('role', 'img'); fillSlot(el, item, { corner: KEYS[i], count: count(item), off: !can(item) }); return el; });
    const pack = make('button', 'slot pack-button');
    pack.type = 'button';
    pack.id = 'open-pack';
    pack.setAttribute('aria-label', 'Pack');
    pack.title = 'Pack';
    pack.append(icon('pack'), make('kbd', '', 'V'));
    pack.onclick = () => { openPack(); pack.blur(); };
    $('hotbar').replaceChildren(...slots, pack);
    for (const el of document.querySelectorAll('#items button')) {
      const item = el.dataset.item, nth = picks.indexOf(item);
      el.classList.toggle('in-hand', nth >= 0);
      el.disabled = !can(item);
      fillSlot(el, item, { corner: nth < 0 ? '' : String(nth + 1), count: count(item), off: !can(item), text: NAMES[item] });
    }
  };
  api.itemName = item => NAMES[item];

  // --- Rooms and results ----------------------------------------------------------------------------------------
  const MAX_NAME = 16;
  let editing = null; // { row, input, stop } while you type a new name

  function editName(row, button, name, rename) {
    const input = make('input'), page = $('room'), view = globalThis.visualViewport;
    input.maxLength = MAX_NAME;
    input.value = name;
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.enterKeyHint = 'done';
    input.setAttribute('aria-label', 'Your name');
    // A phone keyboard covers the lower half: leave that much room below, so the field can scroll above it.
    const makeRoom = () => { const covered = innerHeight - view.height; page.style.paddingBottom = covered > 80 ? covered + 'px' : ''; input.scrollIntoView({ block: 'center' }); };
    const stop = (save, refocus) => {
      if (editing?.input !== input) return;
      editing = null;
      view?.removeEventListener('resize', makeRoom);
      page.style.paddingBottom = '';
      const typed = input.value.trim();
      input.replaceWith(button);
      if (refocus) button.focus();
      if (save && typed && typed !== name) rename(typed);
    };
    input.onkeydown = e => { if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); stop(true, true); } else if (e.key === 'Escape') { e.stopPropagation(); stop(false, true); } };
    input.onblur = () => stop(true, false);
    editing = { row, input, stop };
    button.replaceWith(input);
    view?.addEventListener('resize', makeRoom);
    input.focus();
    input.select();
  }

  function rosterRow(heir, rename) {
    const row = make('li', heir ? '' : 'empty');
    if (!heir) { row.append(make('span', 'face'), make('span', 'heir-name', 'Empty')); return row; }
    row.dataset.heir = heir.color;
    const name = make('span', 'heir-name', heir.name), tags = [heir.you && 'You', heir.host && 'Host'].filter(Boolean).join(', ');
    row.append(face(heir.color));
    if (heir.you && rename) {
      const button = make('button', 'rename');
      button.type = 'button';
      button.setAttribute('aria-label', `Change your name, ${heir.name}`);
      button.append(name, icon('pencil'), make('em', '', tags));
      button.onclick = () => editName(row, button, heir.name, rename);
      row.append(button);
    } else {
      row.append(name);
      if (tags) row.append(make('em', '', tags));
    }
    return row;
  }
  // heirs: [{ name, color, you, host }]. rename(name) is called with your new name; leave it out while names are fixed.
  api.roster = (heirs, rename = null) => {
    const mine = heirs.findIndex(heir => heir.you);
    if (editing && (mine < 0 || !rename)) editing.stop(false, false);
    // The row you are typing in stays in the page, or it would lose the keyboard. The others change around it.
    const rows = Array.from({ length: 4 }, (_, i) => editing && i === mine ? editing.row : rosterRow(heirs[i], rename));
    if (!editing) return $('roster').replaceChildren(...rows);
    for (const row of [...$('roster').children]) if (row !== editing.row) row.remove();
    editing.row.before(...rows.slice(0, mine));
    editing.row.after(...rows.slice(mine + 1));
  };
  api.victor = (color, title, again = 'Back to room') => {
    $('victor').dataset.heir = color;
    $('winner').textContent = title;
    $('again').textContent = again;
  };
  api.clock = seconds => {
    const text = seconds === null ? '' : String(Math.floor(seconds / 60)).padStart(2, '0') + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
    if ($('clock-line').textContent !== text) $('clock-line').textContent = text;
  };

  // --- Over a menu ------------------------------------------------------------------------------------------------
  // Covers a page's panel with a line of text and choices: waiting for a room, trouble, or a question. The panel keeps
  // its size and its own buttons cannot be reached meanwhile. gate is 'moving', 'shut' or left out. null uncovers.
  // choices: [{ label, act, main, escape }], escape being the one the Escape key takes.
  let escape = null;
  api.cover = (page, what) => {
    const panel = $(page).querySelector('.panel');
    panel.querySelector('.cover')?.remove();
    panel.classList.toggle('covered', !!what);
    escape = null;
    if (!what) return;
    const el = make('div', 'cover'), text = make('p', what.problem ? 'problem' : '', what.text), row = make('div', 'choices');
    if (what.gate) el.append(make('i', 'gate ' + what.gate));
    for (const choice of what.choices) {
      const button = make('button', choice.main ? 'main' : '', choice.label);
      button.type = 'button';
      button.onclick = choice.act;
      row.append(button);
      if (choice.escape) escape = choice.act;
    }
    text.setAttribute('role', 'status');
    el.append(text, row);
    // Takes the focus itself, so a second Enter meant for the button before it does not press one of these.
    el.tabIndex = -1;
    panel.append(el);
    el.focus({ preventScroll: true });
    return { say: line => { text.textContent = line; } };
  };
  addEventListener('keydown', e => { if (e.code === 'Escape' && $('options').hidden) escape?.(); });

  // --- Options ----------------------------------------------------------------------------------------------------
  api.options = open => {
    const button = $('open-options'), panel = $('options');
    if (panel.hidden === !open) return;
    panel.hidden = !open;
    HeirSound.play(open ? 'open' : 'close');
    button.setAttribute('aria-expanded', String(open));
    if (!open && panel.contains(document.activeElement)) button.focus();
  };
  // The sliders stay where you left them.
  const saved = slider => 'heir-strike:' + slider.id;
  addEventListener('DOMContentLoaded', () => {
    for (const slider of document.querySelectorAll('.fx input')) {
      try { slider.value = localStorage.getItem(saved(slider)) ?? slider.value; } catch {}
      slider.addEventListener('change', () => { try { localStorage.setItem(saved(slider), slider.value); } catch {} });
    }
    $('open-options').onclick = e => { api.options($('options').hidden); e.currentTarget.blur(); };
    addEventListener('keydown', e => { if (e.code === 'Escape') api.options(false); });
    addEventListener('pointerdown', e => { if (!e.target.closest('#options, #open-options')) api.options(false); });
  });
  return api;
})();
