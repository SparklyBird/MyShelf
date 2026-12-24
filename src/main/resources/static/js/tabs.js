/* ─── TABS ─────────────────────────────────────────────────
   Each tracker has its own tabs. Their names, colors and order come from the server.
   They work like browser tabs: drag to move, right-click to edit, "+" to add.
   Titles refer to a tab by its code, so renaming a tab touches nothing else.        */

let TABS = {};   // tracker → [{ code, name, color, builtIn, defaultName, defaultColor, leftover }]

async function loadTabs() { TABS = await (await fetch('/api/tabs')).json(); }

const tabs = () => TABS[S.category] || [];
const tabOf = code => tabs().find(t => t.code === code) || { code, name: code, color: '#94A3B8' };
// "leftover" tabs do not belong to this tracker, they only keep old titles reachable
const inCategory = code => tabs().some(t => t.code === code && !t.leftover);
const assignable = () => tabs().filter(t => !t.leftover && t.code !== 'FAVORITE').map(t => t.code);
// "Favorites" reads better in sentences than "Favorite", unless the tab has a name of its own
const favoritesRenamed = () => !/^favou?rites?$/i.test(tabOf('FAVORITE').name);
const favoritesName = () => favoritesRenamed() ? tabOf('FAVORITE').name : 'Favorites';

const ownTabs = () => tabs().filter(t => !t.leftover);

const TAB_COLORS = ['#A78BFA', '#F472B6', '#34D399', '#60A5FA', '#E879F9', '#00B4D8', '#F77F00', '#4CAF50', '#FFD60A', '#EF233C', '#94A3B8'];
const MAX_TABS = 20;

function make(tag, className, props = {}, ...children) {
  const el = Object.assign(document.createElement(tag), { className, ...props });
  el.append(...children);
  return el;
}

// ─── THE ROW OF TABS ──────────────────────────────────────
function renderTabs() {
  if (tabDrag) { tabDrag.renderLater = true; return; }   // never pull a tab out of the user's hand
  const row = document.getElementById('tabsRow');
  const counts = Object.fromEntries([...row.querySelectorAll('.tab-count')].map(el => [el.dataset.status, el.textContent]));
  row.replaceChildren(...tabs().map(t => {
    const dot = make('span', 'tab-dot');
    dot.style.background = t.color;
    const count = make('span', 'tab-count', { textContent: counts[t.code] || '0' });
    count.dataset.status = t.code;
    const tab = make('button', 'tab' + (t.code === S.status ? ' active' : ''), { onclick: () => switchTab(t.code) }, dot, ` ${t.name} `, count);
    tab.dataset.status = t.code;
    if (t.leftover) return tab;
    tab.title = 'Drag to move, right-click to edit';
    tab.onpointerdown = e => startTabDrag(e, tab);
    tab.oncontextmenu = e => {
      e.preventDefault();
      if (!tabDrag?.moved) openTabMenu(tab, t, e.pointerType !== 'mouse');
    };
    return tab;
  }));
  const full = ownTabs().length >= MAX_TABS;
  const add = make('button', 'tab-add', { id: 'tabAddBtn', textContent: '+', disabled: full, title: full ? `Up to ${MAX_TABS} tabs` : 'New tab', onclick: () => openTabForm(add) });
  add.setAttribute('aria-label', 'New tab');
  row.append(add);
  ['fStatus','detailMoveSelect','bulkStatus'].forEach(id => document.getElementById(id)
    .replaceChildren(...assignable().map(code => new Option(tabOf(code).name, code))));
}

async function saveTabs(list, removed = {}) {
  const category = S.category;
  const res = await fetch(`/api/tabs?category=${category}`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tabs: list.map(({ code, name, color }) => ({ code, name, color })), removed }),
  });
  const saved = await res.json();
  if (!res.ok) throw new Error(saved.error || 'Tabs were not saved');
  TABS[category] = saved;
  if (category !== S.category) return;
  renderTabs();
  loadCounts();
  if (S.query) refreshList();   // search results are grouped by tab
}

// ─── DRAGGING ─────────────────────────────────────────────
let tabDrag = null;

function startTabDrag(e, tab) {
  if (e.button !== 0 || e.pointerType === 'touch') return;   // a finger scrolls the row; its long press opens the menu
  const row = document.getElementById('tabsRow');
  const all = ownTabs().map(t => row.querySelector(`.tab[data-status="${t.code}"]`));
  const from = all.indexOf(tab);
  const boxes = all.map(el => ({ left: el.offsetLeft, width: el.offsetWidth }));
  const own = boxes[from], last = boxes[boxes.length - 1];
  const step = own.width + (boxes.length > 1 ? boxes[1].left - boxes[0].left - boxes[0].width : 0);
  const startX = e.clientX, startScroll = row.scrollLeft;
  let x = startX, to = from;
  const drag = tabDrag = { moved: false, renderLater: false };
  tab.setPointerCapture(e.pointerId);

  const place = () => {
    const wanted = x - startX + row.scrollLeft - startScroll;
    const dx = Math.max(boxes[0].left - own.left, Math.min(wanted, last.left + last.width - own.left - own.width));
    to = from;
    all.forEach((el, i) => {
      const middle = boxes[i].left + boxes[i].width / 2;
      let shift = 0;
      if (i < from && own.left + dx < middle) { shift = step; to = Math.min(to, i); }
      if (i > from && own.left + dx + own.width > middle) { shift = -step; to = i; }
      el.style.transform = `translateX(${i === from ? dx : shift}px)`;
    });
  };
  // with many tabs the row scrolls while a tab is held at its edge
  const scroll = () => {
    if (tabDrag !== drag || !drag.moved) return;
    const edge = row.getBoundingClientRect();
    const speed = x < edge.left + 40 ? -8 : x > edge.right - 60 ? 8 : 0;
    if (speed) { row.scrollLeft += speed; place(); }
    requestAnimationFrame(scroll);
  };
  const finish = drop => {
    if (tabDrag !== drag) return;
    tabDrag = null;
    document.removeEventListener('keydown', cancel, true);
    if (!drag.moved) { if (drag.renderLater) renderTabs(); return; }
    tab.addEventListener('click', ev => ev.stopImmediatePropagation(), true);   // letting go is not a click
    const seenAt = tab.getBoundingClientRect().left;
    row.classList.remove('dragging');
    const before = TABS[S.category];
    if (drop && to !== from) {
      const list = ownTabs();
      list.splice(to, 0, list.splice(from, 1)[0]);
      TABS[S.category] = [...list, ...tabs().filter(t => t.leftover)];
      const category = S.category;
      saveTabs(list).catch(err => {
        TABS[category] = before;
        renderTabs();
        showError(err.message);
      });
    }
    renderTabs();
    const now = row.querySelector(`.tab[data-status="${tab.dataset.status}"]`);
    now?.animate([{ transform: `translateX(${seenAt - now.getBoundingClientRect().left}px)` }, { transform: 'none' }], { duration: 140, easing: 'ease-out' });
  };
  const cancel = ev => { if (ev.key === 'Escape') { ev.stopPropagation(); finish(false); } };

  tab.onpointermove = ev => {
    if (tabDrag !== drag) return;
    x = ev.clientX;
    if (!drag.moved) {
      if (Math.abs(x - startX) < 6) return;
      drag.moved = true;
      row.classList.add('dragging');
      tab.classList.add('held');
      requestAnimationFrame(scroll);
    }
    place();
  };
  tab.onpointerup = () => finish(true);
  tab.onpointercancel = tab.onlostpointercapture = () => finish(false);
  document.addEventListener('keydown', cancel, true);
}

// ─── MENU, FORM, REMOVING ─────────────────────────────────
let tabPopup = null;   // { box, code, picking }

function openTabPopup(anchor, box) {
  closeTabPopup();
  tabPopup = { box, code: anchor.dataset.status, picking: false };
  document.body.append(box);
  const at = anchor.getBoundingClientRect();
  box.style.left = Math.max(8, Math.min(at.left, innerWidth - box.offsetWidth - 8)) + 'px';
  box.style.top = at.bottom + 4 + 'px';
}

function closeTabPopup() { tabPopup?.box.remove(); tabPopup = null; }

document.addEventListener('pointerdown', e => {
  if (!tabPopup || tabPopup.box.contains(e.target)) return;
  if (tabPopup.picking) { tabPopup.picking = false; return; }   // this click only closes the system color picker
  closeTabPopup();
}, true);
window.addEventListener('resize', closeTabPopup);
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || !tabPopup) return;
  const { code } = tabPopup;
  closeTabPopup();
  document.querySelector(code ? `.tab[data-status="${code}"]` : '#tabAddBtn')?.focus();
});

function openTabMenu(tab, t, withoutMouse) {
  const list = ownTabs(), i = list.findIndex(x => x.code === t.code);
  const item = (text, action, disabled = false, title = '') => {
    const button = make('button', '', { type: 'button', textContent: text, disabled, title, onclick: () => { closeTabPopup(); action(); } });
    button.setAttribute('role', 'menuitem');
    return button;
  };
  const save = next => saveTabs(next).catch(e => showError(e.message));
  const move = step => { list.splice(i + step, 0, list.splice(i, 1)[0]); save(list); };
  const items = [item('Edit', () => openTabForm(tab, t))];
  if (withoutMouse) items.push(item('Move left', () => move(-1), i === 0), item('Move right', () => move(1), i === list.length - 1));
  if (t.builtIn && (t.name !== t.defaultName || t.color !== t.defaultColor)) {
    items.push(item('Reset name and color', () => save(list.map(x => x === t ? { ...t, name: t.defaultName, color: t.defaultColor } : x))));
  }
  items.push(item('Remove', () => openTabRemoval(tab, t), t.builtIn, t.builtIn ? 'Built-in tabs can be renamed, but not removed' : ''));
  const box = make('div', 'tab-popup tab-menu', {}, ...items);
  box.setAttribute('role', 'menu');
  box.onkeydown = e => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const usable = items.filter(b => !b.disabled);
    usable[(usable.indexOf(document.activeElement) + step + usable.length) % usable.length].focus();
  };
  openTabPopup(tab, box);
  items[0].focus();
}

// Without a tab the form adds a new one
function openTabForm(anchor, t) {
  const used = tabs().map(x => x.color);
  let color = t ? t.color : TAB_COLORS.find(c => !used.includes(c)) || TAB_COLORS[used.length % TAB_COLORS.length];
  const name = make('input', '', { type: 'text', value: t?.name || '', maxLength: 30, placeholder: t?.defaultName || 'Tab name', autocomplete: 'off' });
  name.setAttribute('aria-label', 'Tab name');
  const error = make('p', 'tab-form-error');
  error.setAttribute('role', 'alert');
  name.oninput = () => { error.textContent = ''; };

  const custom = make('input', 'tab-color tab-color-custom', { type: 'color', title: 'Any color', value: color.toLowerCase() });
  custom.setAttribute('aria-label', 'Any color');
  const swatches = TAB_COLORS.map(c => {
    const button = make('button', 'tab-color', { type: 'button', title: c, onclick: () => pick(c) });
    button.style.background = c;
    button.setAttribute('aria-label', `Color ${c}`);
    return button;
  });
  const pick = c => {
    color = c.toUpperCase();
    swatches.forEach((button, i) => button.setAttribute('aria-pressed', TAB_COLORS[i] === color));
    custom.classList.toggle('picked', !TAB_COLORS.includes(color));
  };
  custom.onclick = () => { if (tabPopup) tabPopup.picking = true; };
  custom.oninput = () => pick(custom.value);
  pick(color);

  const submit = make('button', 'btn-primary', { type: 'submit', textContent: t ? 'Save' : 'Add tab' });
  const form = make('form', 'tab-popup tab-form', {}, name, make('div', 'tab-colors', {}, ...swatches, custom), error, submit);
  form.onsubmit = async e => {
    e.preventDefault();
    const list = ownTabs();
    const edited = { code: t?.code || null, name: name.value, color };
    submit.disabled = true;
    try {
      await saveTabs(t ? list.map(x => x.code === t.code ? edited : x) : [...list, edited]);
    } catch (err) {
      error.textContent = err.message;
      submit.disabled = false;
      return;
    }
    if (tabPopup?.box === form) closeTabPopup();
    if (t) return;
    const added = ownTabs().at(-1);
    switchTab(added.code);
    if (added.code === 'FAVORITE') showToast(`Open a title and press “☆ Add to ${favoritesName()}”`, 'success');
    document.getElementById('tabAddBtn').scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  openTabPopup(anchor, form);
  name.select();
}

function openTabRemoval(tab, t) {
  const count = parseInt(tab.querySelector('.tab-count').textContent) || 0;
  const targets = ownTabs().filter(x => x.code !== t.code && x.code !== 'FAVORITE');
  const select = make('select', '', {}, ...targets.map(x => new Option(x.name, x.code)));
  select.setAttribute('aria-label', 'Move titles to');
  const error = make('p', 'tab-form-error');
  error.setAttribute('role', 'alert');
  const remove = make('button', 'btn-danger', { type: 'button', textContent: 'Remove' });
  const box = make('div', 'tab-popup tab-form', {}, make('strong', '', { textContent: `Remove “${t.name}”?` }));
  // titles hidden by the 18+ filter are not counted, so the choice stays visible while the filter is on
  if (t.code === 'FAVORITE') box.append(make('p', '', { textContent: `Titles stay in their own tabs. Any that are only here move to “${targets[0].name}”.` }));
  else if (count || S.hideAdult) box.append(make('label', '', {}, count ? `Move ${count} ${count === 1 ? 'title' : 'titles'} to` : 'Move hidden titles to', select));
  box.append(error, make('div', 'tab-form-buttons', {},
    make('button', 'btn-ghost', { type: 'button', textContent: 'Cancel', onclick: closeTabPopup }), remove));
  remove.onclick = async () => {
    const target = select.value;
    remove.disabled = true;
    try { await saveTabs(ownTabs().filter(x => x.code !== t.code), { [t.code]: target }); }
    catch (e) { error.textContent = e.message; remove.disabled = false; return; }
    if (tabPopup?.box === box) closeTabPopup();
    if (S.status === t.code) switchTab(target);
    else if (S.status === target) refreshList();
  };
  openTabPopup(tab, box);
  remove.focus();
}
