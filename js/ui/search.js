// Find anything: states and Union Territories, districts, towns, regions, data maps, 3D models and the facts in Learn.
// An empty box offers your state, recent picks, popular states and a few things to try.
import { esc } from '../core/stats.js';

export function createSearch(app) {
  const { D, X } = app,
    I = app.inspect,
    $ = id => document.getElementById(id),
    q = $('q'),
    list = $('qList');
  if (!q) return {};
  const UTS = new Set([
    'Andaman & Nicobar',
    'Chandigarh',
    'Dadra and Nagar Haveli and Daman and Diu',
    'Delhi',
    'Jammu & Kashmir',
    'Ladakh',
    'Lakshadweep',
    'Puducherry',
  ]);
  const norm = s =>
    s
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9 ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const items = [
    ...D.names.map((n, k) => ({ n, sub: UTS.has(n) ? 'Union Territory' : 'State', kind: 0, id: k + 1 })),
    ...(X.districts || []).map(d => ({ n: d[0], sub: `District, ${D.names[d[1] - 1] || ''}`, kind: 1, lo: d[2], la: d[3] })),
    ...(X.towns || []).map(t => ({ n: t[0], sub: 'Town', kind: 2, lo: t[1], la: t[2], pop: t[3] || 0 })),
  ].map(x => ({ ...x, key: norm(x.n) }));
  const regionItems = () => [...(app.regions?.groups || []).map(g => ({ n: g.n, sub: g.sub, kind: 4, key: norm(g.n + ' ' + g.sub + ' region zone'), rk: g.key })), { n: 'Make your own region', sub: 'Tap states to build one', kind: 4, key: 'make your own region custom build', rk: '' }];
  const TYPE = ['State', 'District', 'Town', 'Fact', 'Region', 'Map', '3D', 'Read', 'Farm'];
  // data maps, paper models and the charts page can be found by name too
  let things = null;
  const thingItems = () =>
    (things ??= [
      ...(app.mapplus?.menu || []).flatMap(([g, l]) => l.map(([k, n]) => ({ n, sub: `${g} map`, kind: 5, run: () => app.mapplus.set(k), key: norm(`${n} ${g} map data`) }))),
      ...(app.model?.all() || []).map(([k, n]) => ({ n: `${n} in paper`, sub: '3D model', kind: 6, run: () => app.model.open(k), key: norm(`${n} in paper 3d model`) })),
      { n: 'My farm', sub: 'Harvests, rain and prices, by district', kind: 8, run: () => app.farm.open(), key: 'my farm farmer farming agriculture paddy rice cotton maize crop yield msp support price raitu rythu kisan నా పొలం రైతు मेरा खेत किसान' },
      { n: 'India in 12 charts', sub: 'Five-minute read', kind: 7, run: () => app.charts.open(), key: 'india in 12 charts graphs statistics' },
      { n: 'India in 3D', sub: 'Move the sun', kind: 6, run: () => app.alt.show('relief', true, 0), key: 'india in 3d relief mountains' },
    ]);
  let facts = null;
  const factItems = () =>
    facts?.length
      ? facts
      : (facts = (app.vfacts?.factIndex?.() || []).map(f => ({ n: f.t, sub: 'Fact', kind: 3, id: f.id, key: norm(f.t + ' ' + f.d) })));
  const RK = 'im-recent',
    recent = () => {
      try {
        return JSON.parse(localStorage.getItem(RK) || '[]');
      } catch (e) {
        return [];
      }
    },
    remember = x => {
      try {
        localStorage.setItem(
          RK,
          JSON.stringify([{ n: x.n, kind: x.kind }, ...recent().filter(r => r.n !== x.n || r.kind !== x.kind)].slice(0, 5)),
        );
      } catch (e) {}
    };
  let hits = [],
    cur = -1;
  function find(s) {
    const k = norm(s);
    if (!k) return [];
    const score = x =>
      x.key === k ? 0 : x.key.startsWith(k) ? 1 : x.key.split(' ').some(w => w.startsWith(k)) ? 2 : x.key.includes(k) ? 3 : 9;
    return [...items, ...regionItems(), ...thingItems(), ...factItems()]
      .map(x => [x, x.kind === 3 ? (x.key.includes(k) ? (norm(x.n).includes(k) ? 2.5 : 4) : 9) : score(x)])
      .filter(([, s]) => s < 9)
      .sort((a, b) => a[1] - b[1] || a[0].kind - b[0].kind || (b[0].pop || 0) - (a[0].pop || 0))
      .slice(0, 8)
      .map(([x]) => x);
  }
  function show(head = '', heads = {}) {
    list.innerHTML =
      (hits.length && head ? `<li class="qh" role="option" aria-disabled="true">${head}</li>` : '') +
      (hits
        .map(
          (x, i) =>
            (heads[i] ? `<li class="qh" role="option" aria-disabled="true">${heads[i]}</li>` : '') + `<li role="option" id="qo${i}" aria-selected="${i === cur}"><span class="qt k${x.kind}">${TYPE[x.kind]}</span><b>${esc(x.n)}</b><small>${esc(x.kind === 1 ? x.sub.replace(/^District, /, '') : x.kind > 3 && !/zone$/i.test(x.n) ? x.sub : '')}</small></li>`,
        )
        .join('') || (q.value.trim() ? '<li class="none">Nothing found</li>' : ''));
    list.hidden = !list.innerHTML;
    q.setAttribute('aria-expanded', !list.hidden);
    q.setAttribute('aria-activedescendant', cur >= 0 ? 'qo' + cur : '');
  }
  async function go(x) {
    list.hidden = true;
    q.setAttribute('aria-expanded', false);
    q.value = x.n;
    q.blur();
    remember(x);
    if (x.run) {
      q.value = '';
      app.setMode?.('explore');
      x.run();
      return;
    }
    if (x.kind === 3) {
      app.vfacts.showFact(x.id);
      return;
    }
    if (x.kind === 4) {
      q.value = '';
      if (x.rk) app.regions.show(x.rk);
      else app.regions.build();
      return;
    }
    if (x.kind === 0) {
      I.select({ lay: 0, id: x.id });
      I.zoomFeat(I.feat[0].get(x.id));
      return;
    }
    if (x.kind === 1) {
      await I.setLayer('districts', true);
      await app.sr.load(1);
      const id = app.sr.idAt(1, x.lo, x.la);
      if (id && I.feat[1].get(id)) {
        I.select({ lay: 1, id });
        I.zoomFeat(I.feat[1].get(id));
        return;
      }
    }
    I.setMarks({ pts: [[x.lo, x.la]], text: [[x.lo, x.la, x.n, '#f0483e']] });
    I.zoomTo(x.lo, x.la, Math.max(I.k(), 70), 600);
    I.announce(`${x.n}, ${x.sub}.`);
  }
  q.addEventListener('input', () => {
    hits = find(q.value);
    cur = hits.length ? 0 : -1;
    show();
  });
  q.addEventListener('focus', () => {
    if (q.value.trim()) return;
    const all = [...items, ...regionItems(), ...thingItems(), ...factItems()],
      state = n => items.find(x => x.kind === 0 && x.n === n),
      home = app.ranks?.home(),
      mine = home ? [items.find(x => x.kind === 0 && x.id === home)] : [],
      rec = recent()
        .map(r => all.find(x => x.n === r.n && x.kind === r.kind))
        .filter(x => x && !mine.includes(x))
        .slice(0, 3),
      fresh = l => l.filter(x => x && !mine.includes(x) && !rec.includes(x)),
      pop = fresh(['Maharashtra', 'Uttar Pradesh', 'Kerala', 'Tamil Nadu', 'West Bengal', 'Rajasthan'].map(state)).slice(0, 4),
      tries = fresh([thingItems().find(x => x.n === 'Income per person'), thingItems().find(x => x.kind === 7), thingItems().find(x => x.n === 'Kerala in paper'), regionItems().find(x => x.n === 'South India'), regionItems().at(-1)]).slice(0, 4),
      heads = {};
    hits = [];
    for (const [t, l] of [['Your state', mine], ['Recent', rec], ['Popular states', pop], ['Things to try', tries]]) {
      if (l.length) heads[hits.length] = t;
      hits.push(...l);
    }
    cur = -1;
    show('', heads);
  });
  q.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!hits.length) return;
      cur = (cur + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % hits.length;
      show();
    } else if (e.key === 'Enter' && hits[cur]) {
      e.preventDefault();
      go(hits[cur]);
    } else if (e.key === 'Escape') {
      list.hidden = true;
      q.setAttribute('aria-expanded', false);
    }
  });
  list.addEventListener('mousedown', e => {
    const li = e.target.closest('li[id]');
    if (li && !hits[+li.id.slice(2)]) return;
    if (li) {
      e.preventDefault();
      go(hits[+li.id.slice(2)]);
    }
  });
  q.addEventListener('blur', () =>
    setTimeout(() => {
      list.hidden = true;
      q.setAttribute('aria-expanded', false);
    }, 150),
  );
  addEventListener('keydown', e => {
    if (e.key === '/' && !e.target.closest('input,select,textarea')) {
      e.preventDefault();
      q.focus();
    }
  });
  // states, districts and towns only, for "Where are you from?"
  const places = t => {
    const k = norm(t);
    if (!k) return [];
    const sc = x => (x.key === k ? 0 : x.key.startsWith(k) ? 1 : x.key.split(' ').some(w => w.startsWith(k)) ? 2 : 9),
      had = new Set();
    return items
      .map(x => [x, sc(x)])
      .filter(q => q[1] < 9)
      .sort((a, b) => a[1] - b[1] || a[0].kind - b[0].kind || (b[0].pop || 0) - (a[0].pop || 0))
      .map(q => q[0])
      .filter(x => (x.kind === 2 && had.has(x.key) ? false : (had.add(x.key), true))); // a town named like its district shows once
  };
  return { find, places };
}
