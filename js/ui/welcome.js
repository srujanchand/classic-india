// The first visit: one short hello over the map. Say where you are from and your state's page opens, or start with one of three
// things that change every day. It shows once on a device, never when someone arrives through a link, and is always in the More menu.
import { esc } from '../core/stats.js';

export function createWelcome(app, linked) {
  const $ = id => document.getElementById(id),
    KEY = 'im-hello',
    seen = () => {
      try {
        return !!localStorage.getItem(KEY);
      } catch (e) {
        return true;
      }
    },
    day = Math.floor(Date.now() / 864e5),
    MODELS = [['uttarakhand', 'Uttarakhand'], ['kerala', 'Kerala'], ['telangana', 'Telangana'], ['ladakh', 'Ladakh'], ['jammukashmir', 'Jammu & Kashmir'], ['uttarpradesh', 'Uttar Pradesh'], ['westbengal', 'West Bengal'], ['sevensisters', 'the Seven Sisters']],
    MAPS = [['epc', 'Who earns the most?', 'money'], ['lit', 'Where can women read?', 'people'], ['fuel', 'Who cooks with clean fuel?', 'homes'], ['dens', 'Where is India crowded?', 'people'], ['toilet', 'Who has a good toilet?', 'homes'], ['egr', 'Who is growing fastest?', 'money'], ['air', 'How far is an airport?', 'travel']];
  let el = null,
    back = null,
    hits = [],
    cur = -1;
  const model = MODELS[day % MODELS.length],
    map = MAPS[day % MAPS.length];

  function open() {
    if (el) return;
    back = document.activeElement;
    document.body.insertAdjacentHTML(
      'beforeend',
      `<div class="hello" id="hello" role="dialog" aria-modal="true" aria-labelledby="heH"><div class="hebox"><button class="x" id="heX" aria-label="Close">×</button>
        <h2 id="heH">See India clearly</h2><p class="hesub">A map you can play with: people, money, land and every border.</p>
        <label class="heq" for="heQ">Where are you from?</label>
        <div class="hein"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M15.5 15.5 21 21" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg><input id="heQ" type="search" autocomplete="off" placeholder="A state, district or city" role="combobox" aria-expanded="false" aria-controls="heL" aria-autocomplete="list"><ul id="heL" role="listbox" aria-label="Matches" hidden></ul></div>
        <p class="heor">Or start here</p>
        <div class="hegrid"><button data-go="paper"><img alt="" src="img/${model[0]}.jpg" width="300" height="400"><span><b>${esc(model[1][0].toUpperCase() + model[1].slice(1))} in paper</b><small>A 3D model that builds itself</small></span></button><button data-go="map"><img alt="" id="heMap" width="300" height="400"><span><b>${esc(map[1])}</b><small>Today’s map</small></span></button><button data-go="charts"><span class="hech" aria-hidden="true"><svg viewBox="0 0 150 80"><g fill="#6a4fc9"><circle cx="10" cy="24" r="6"/><circle cx="27" cy="24" r="6"/><circle cx="10" cy="41" r="6"/><circle cx="27" cy="41" r="6"/></g><g fill="#cacad0"><circle cx="10" cy="58" r="6"/><circle cx="27" cy="58" r="6"/></g><g fill="#1f7a4d"><rect x="48" y="12" width="9" height="54" rx="2"/><rect x="61" y="26" width="9" height="40" rx="2"/><rect x="74" y="38" width="9" height="28" rx="2"/><rect x="87" y="48" width="9" height="18" rx="2"/></g><path d="M106 66c14-3 20-9 27-24 4-9 7-20 13-30v54z" fill="#c9b98a"/></svg></span><span><b>India in 12 charts</b><small>A five-minute read</small></span></button></div>
        <button class="textbtn" id="heGo">Just show me the map</button></div></div>`,
    );
    el = $('hello');
    import('./posters.js').then(async ({ poster, outlines }) => {
      await app.econ.load();
      const im = $('heMap');
      if (im) im.src = poster(map[2], { ...outlines(app), incomes: [...app.econ.values('epc').values()].filter(Number.isFinite) });
    });
    bind();
    // on a phone the keyboard would cover everything, so the box waits for a tap
    if (matchMedia('(hover: hover)').matches) $('heQ').focus({ preventScroll: true });
    else $('heX').focus({ preventScroll: true, focusVisible: false });
  }
  function close(keep) {
    if (!el) return;
    el.remove();
    el = null;
    try {
      localStorage.setItem(KEY, '1');
      localStorage.setItem('im-tips', '1');
    } catch (e) {}
    if (!keep) (back?.isConnected && back !== document.body ? back : $('inspC'))?.focus?.({ preventScroll: true, focusVisible: false });
  }
  function show() {
    const l = $('heL'),
      q = $('heQ');
    l.innerHTML = hits.map((x, i) => `<li role="option" id="heo${i}" aria-selected="${i === cur}"><b>${esc(x.n)}</b><small>${esc(x.sub)}</small></li>`).join('') || (q.value.trim() ? '<li class="none">Nothing found. Try a district or a bigger town nearby.</li>' : '');
    l.hidden = !l.innerHTML;
    q.setAttribute('aria-expanded', String(!l.hidden));
    cur >= 0 ? q.setAttribute('aria-activedescendant', 'heo' + cur) : q.removeAttribute('aria-activedescendant');
  }
  async function choose(x) {
    if (!x) return;
    let id = x.kind === 0 ? x.id : 0;
    if (!id) {
      await app.sr.load(0);
      id = app.sr.idAt(0, x.lo, x.la);
      if (!id && x.st) id = x.st;
    }
    if (!id) return;
    app.ranks.setHome(id);
    close(true);
    app.place.open(id);
  }
  function bind() {
    const q = $('heQ');
    q.oninput = () => {
      hits = app.search.places(q.value).slice(0, 6);
      cur = hits.length ? 0 : -1;
      show();
    };
    q.onkeydown = e => {
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && hits.length) {
        e.preventDefault();
        cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
        show();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        choose(hits[cur]);
      }
    };
    $('heL').onpointerdown = e => {
      const li = e.target.closest('li[id]');
      if (!li) return;
      e.preventDefault();
      choose(hits[+li.id.slice(3)]);
    };
    $('heX').onclick = $('heGo').onclick = () => close();
    el.onclick = e => {
      if (e.target === el) return close();
      const k = e.target.closest('[data-go]')?.dataset.go;
      if (!k) return;
      close(true);
      if (k === 'paper') app.model.open(model[0]);
      else if (k === 'map') app.mapplus.set(map[0]);
      else app.charts.open();
    };
  }
  addEventListener(
    'keydown',
    e => {
      if (!el) return;
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        return close();
      }
      if (e.key !== 'Tab') return e.target.closest?.('#hello') ? undefined : e.stopPropagation();
      const f = [...el.querySelectorAll('button,input')].filter(x => x.offsetParent),
        a = document.activeElement;
      if (!el.contains(a) || (e.shiftKey ? a === f[0] : a === f.at(-1))) {
        e.preventDefault();
        (e.shiftKey ? f.at(-1) : f[0]).focus();
      }
    },
    true,
  );
  app.welcome = { open, close, isOpen: () => !!el };
  if (!linked && !seen()) open();
}
