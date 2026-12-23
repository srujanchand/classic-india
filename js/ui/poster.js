// Poster: the whole country, or one state, composed on a page (A3, A2 or A1) with a title, a legend, a scale bar, a north arrow and
// sources. SVG and PDF keep every line as a vector; PNG is drawn at 200 dpi by the same renderer as the screen.
import { fmt } from '../core/stats.js';

export function createPoster(app) {
  const I = app.inspect,
    { D, cfg } = app,
    $ = id => document.getElementById(id),
    dlg = $('poster');
  const SIZES = { A3: [297, 420], A2: [420, 594], A1: [594, 841] },
    PT = 72 / 25.4;
  const sizeOf = k => SIZES[k].map(mm => Math.round(mm * PT)); // page size in points
  // where India sits on the page, in the same world units as the map
  const what = () =>
    dlg.querySelector('#pWhat [aria-pressed=true]')?.dataset.w === 'state' && I.selected()?.lay === 0 ? I.selected().id : 0;
  // one state: fit its own outline inside the frame, above the legend panel
  function composeState(W, H, id) {
    const f = I.feat[0].get(id),
      [[a, b], [c, d]] = d3.geoBounds(f),
      x0 = I.wx(a),
      x1 = I.wx(c),
      z0 = I.wz(d),
      z1 = I.wz(b);
    const fx0 = W * 0.042,
      fx1 = W - W * 0.042,
      fy0 = H * 0.105,
      fy1 = H - H * 0.05,
      pad = W * 0.04,
      bot = H * 0.12,
      w = fx1 - fx0 - 2 * pad,
      h = fy1 - fy0 - pad - bot;
    const k = Math.min(w / (x1 - x0), h / (z1 - z0));
    return { k, x: (fx0 + fx1) / 2 - (k * (x0 + x1)) / 2, y: fy0 + pad + h / 2 - (k * (z0 + z1)) / 2 };
  }
  const d3 = window.d3;
  function compose(W, H) {
    const id = what();
    if (id) return composeState(W, H, id);
    const m = W * 0.05,
      top = H * 0.12,
      bot = H * 0.07,
      x0 = I.wx(67.6),
      x1 = I.wx(97.8),
      z0 = I.wz(37.4),
      z1 = I.wz(6.4);
    const k = Math.min((W - 2 * m) / (x1 - x0), (H - top - bot) / (z1 - z0)),
      zt = I.wz(37.98);
    return { k, x: W / 2 - (k * (x0 + x1)) / 2, y: H * 0.105 - k * zt };
  }
  function scaleBar(T, W, H) {
    const kmPerPt = 111.32 / T.k,
      nice = [100, 200, 250, 500, 1000].find(v => v / kmPerPt > W * 0.12) || 1000;
    return { km: nice, len: nice / kmPerPt };
  }
  const title = () => ($('pTitle').value || 'India').trim(),
    sub = () => ($('pSub').value || '').trim();
  const L = () => I.layers;
  // the frame around the map, as SVG (also used for the PDF)
  function frame(T, W, H) {
    const m = W * 0.07,
      sb = scaleBar(T, W, H),
      s = W / 842,
      y0 = H - H * 0.085,
      serif = 'font-family="EB Garamond,Georgia,serif"',
      sans = 'font-family="Inter,Helvetica,Arial,sans-serif"';
    const leg = [
      ['#18181b', 1.8, '', 'India (Survey of India outline)'],
      L().states && ['#55555e', 1.1, '6 2.5 1.2 2.5', 'State or territory'],
      L().districts && ['#78644e', 0.6, '', 'District (2011 census)'],
      L().rivers && ['#2f78a8', 1.6, '', 'River'],
      L().contours && ['#7a5634', 0.9, '', 'Contour, 1,000 m (thin: 100–750 m)'],
      L().relief && ['#2f78a8', 0.7, '', 'Sea depth: 200, 1,000–4,000 m'],
      L().defacto && ['#9a2e18', 1.6, '7 5', 'Line of actual control'],
    ].filter(Boolean);
    // a neat frame: the map shows only inside it; legend and scale sit on small paper panels within it
    const fx0 = m * 0.6,
      fy0 = H * 0.105,
      fx1 = W - m * 0.6,
      fy1 = H - H * 0.05;
    let o = `<path d="M0 0H${W}V${H}H0Z M${fx0} ${fy0}V${fy1}H${fx1}V${fy0}Z" fill="#ffffff" fill-rule="evenodd"/><rect x="${fx0}" y="${fy0}" width="${fx1 - fx0}" height="${fy1 - fy0}" fill="none" stroke="#18181b" stroke-width="1"/>`;
    const lx = fx0 + 14 * s,
      ly = fy1 - (leg.length * 15 + 8) * s;
    o += `<rect x="${fx0 + 6 * s}" y="${ly - 14 * s}" width="${235 * s}" height="${(leg.length * 15 + 16) * s}" rx="${4 * s}" fill="#ffffff" fill-opacity=".92"/>`;
    o += `<text x="${W / 2}" y="${H * 0.058}" text-anchor="middle" ${serif} font-weight="600" font-size="${58 * s}" letter-spacing="${12 * s}" fill="#18181b">${esc(title().toUpperCase())}</text>`;
    if (sub())
      o += `<text x="${W / 2}" y="${H * 0.058 + 28 * s}" text-anchor="middle" ${serif} font-style="italic" font-size="${19 * s}" fill="#4b4b53">${esc(sub())}</text>`;
    leg.forEach(([c, w, dash, t], i) => {
      const y = ly + i * 15 * s;
      o += `<line x1="${lx}" x2="${lx + 28 * s}" y1="${y}" y2="${y}" stroke="${c}" stroke-width="${w * s * 1.3}" ${dash ? `stroke-dasharray="${dash}"` : ''}/><text x="${lx + 36 * s}" y="${y + 4 * s}" ${sans} font-size="${10 * s}" fill="#18181b">${t}</text>`;
    });
    const bx = fx1 - 14 * s - sb.len,
      by = fy1 - 30 * s;
    o += `<rect x="${bx - 10 * s}" y="${by - 20 * s}" width="${sb.len + 20 * s}" height="${46 * s}" rx="${4 * s}" fill="#ffffff" fill-opacity=".92"/><g ${sans} font-size="${9.5 * s}" fill="#18181b">`;
    for (let i = 0; i < 4; i++)
      o += `<rect x="${bx + (i * sb.len) / 4}" y="${by}" width="${sb.len / 4}" height="${5 * s}" fill="${i % 2 ? '#fff' : '#18181b'}" stroke="#18181b" stroke-width=".6"/>`;
    o += `<text x="${bx}" y="${by - 5 * s}">0</text><text x="${bx + sb.len}" y="${by - 5 * s}" text-anchor="end">${fmt(sb.km)} km</text><text x="${bx + sb.len}" y="${by + 18 * s}" text-anchor="end" fill="#4b4b53">Scale true at 22°N</text></g>`;
    const nx = fx1 - 22 * s,
      ny = fy0 + 40 * s;
    o += `<g transform="translate(${nx},${ny})"><path d="M0 ${-22 * s} L${8 * s} ${10 * s} L0 ${4 * s} L${-8 * s} ${10 * s} Z" fill="#18181b"/><text y="${-27 * s}" text-anchor="middle" ${serif} font-weight="600" font-size="${14 * s}" fill="#18181b">N</text></g>`;
    o += `<text x="${fx0}" y="${H - H * 0.025}" ${sans} font-size="${7.5 * s}" fill="#4b4b53">Outline: Survey of India. States: DataMeet. Districts: Census 2011 (DataMeet). Heights: averaged ~9 km grid. Rivers and lines of actual control: Natural Earth. Made with Classic India.</text>`;
    return o;
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  async function make(fmtName, sizeKey, btn) {
    const [W, H] = sizeOf(sizeKey),
      T = compose(W, H);
    btn.disabled = true;
    const was = btn.textContent;
    btn.textContent = 'Making it…';
    await new Promise(r => setTimeout(r, 30));
    const pst = dlg.querySelector('#pStyle [aria-pressed=true]')?.dataset.st,
      ridge = pst === 'ridge' || pst === 'transect' || pst === 'plate';
    try {
      if (ridge) {
        await app.sr.load(0);
        const svg =
            pst === 'plate'
              ? app.regions.plateSVG(W, H, I.selected().id, title(), sub())
              : pst === 'transect'
                ? app.alt.transectSVG(
                    W,
                    H,
                    title() === 'India' ? 'India, in section' : title(),
                    /^(Relief, rivers and borders|The land, line by line)$/.test(sub()) ? 'Two cuts across the land' : sub(),
                  )
                : app.alt.ridgeSVG(W, H, title(), sub()),
          name =
            pst === 'plate'
              ? `${app.D.names[I.selected().id - 1].toLowerCase().replace(/[^a-z0-9]+/g, '-')}-plate-${sizeKey.toLowerCase()}`
              : `india-${pst === 'transect' ? 'transects' : 'ridgelines'}-${sizeKey.toLowerCase()}`;
        if (fmtName === 'svg') I.save(svg, name + '.svg', 'image/svg+xml');
        else if (fmtName === 'png') {
          const s = 200 / 72,
            c = document.createElement('canvas');
          c.width = Math.round(W * s);
          c.height = Math.round(H * s);
          const g = c.getContext('2d'),
            img = new Image(),
            url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
          await new Promise((ok, no) => {
            img.onload = ok;
            img.onerror = no;
            img.src = url;
          });
          g.drawImage(img, 0, 0, c.width, c.height);
          URL.revokeObjectURL(url);
          await new Promise(r =>
            c.toBlob(b => {
              I.save(b, name + '.png');
              r();
            }, 'image/png'),
          );
        } else {
          const { jsPDF, svg2pdf } = await import('../vendor/pdf.js');
          const doc = new jsPDF({ unit: 'pt', format: [W, H], orientation: 'portrait', compress: true }),
            el = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
          el.style.position = 'fixed';
          el.style.left = '-99999px';
          document.body.appendChild(el);
          try {
            await svg2pdf(el, doc, { x: 0, y: 0, width: W, height: H });
          } finally {
            el.remove();
          }
          I.save(doc.output('blob'), name + '.pdf');
        }
        $('pNote').textContent = 'Saved.';
        btn.disabled = false;
        btn.textContent = was;
        return;
      }
      if (L().relief || L().contours) I.buildRelief();
      const id = what(),
        nm = id ? I.feat[0].get(id).properties.n : 'india',
        name = `${nm.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${sizeKey.toLowerCase()}-poster`;
      if (fmtName === 'svg') I.save(I.svgOf(T, W, H, frame(T, W, H), { focus: id }), name + '.svg', 'image/svg+xml');
      else if (fmtName === 'png') {
        const s = 200 / 72,
          c = document.createElement('canvas');
        c.width = Math.round(W * s);
        c.height = Math.round(H * s);
        const g = c.getContext('2d');
        g.fillStyle = '#ffffff';
        g.fillRect(0, 0, c.width, c.height);
        I.render(g, T, W, H, { s, print: true, labelScale: W / 842 });
        // the frame: draw the same SVG on top
        const img = new Image(),
          url = URL.createObjectURL(
            new Blob([`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${frame(T, W, H)}</svg>`], {
              type: 'image/svg+xml',
            }),
          );
        await new Promise((ok, no) => {
          img.onload = ok;
          img.onerror = no;
          img.src = url;
        });
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        await new Promise(r =>
          c.toBlob(b => {
            I.save(b, name + '.png');
            r();
          }, 'image/png'),
        );
      } else {
        const { jsPDF, svg2pdf } = await import('../vendor/pdf.js');
        const doc = new jsPDF({ unit: 'pt', format: [W, H], orientation: 'portrait', compress: true });
        const svg = I.svgOf(T, W, H, frame(T, W, H), { pdf: true, focus: id }),
          el = new DOMParser().parseFromString(svg, 'image/svg+xml').documentElement;
        el.style.position = 'fixed';
        el.style.left = '-99999px';
        document.body.appendChild(el);
        try {
          await svg2pdf(el, doc, { x: 0, y: 0, width: W, height: H });
        } finally {
          el.remove();
        }
        I.save(doc.output('blob'), name + '.pdf');
      }
      $('pNote').textContent = 'Saved. Fonts in the PDF fall back to standard serif and sans if EB Garamond and Inter are not installed.';
    } catch (e) {
      console.error(e);
      $('pNote').textContent = 'Sorry, that did not work: ' + e.message;
    }
    btn.disabled = false;
    btn.textContent = was;
  }
  $('iPoster').addEventListener('click', () => {
    const s = I.selected(),
      st = s && !s.lay ? I.feat[0].get(s.id)?.properties.n : '';
    $('pWhatBox').hidden = !st;
    $('pWhatState').textContent = st || 'Selected state';
    for (const b of $('pWhat').children) b.setAttribute('aria-pressed', b.dataset.w === (st ? 'state' : 'india'));
    $('pTitle').value = st || 'India';
    $('pPlate').hidden = !st;
    if (!st && $('pPlate').getAttribute('aria-pressed') === 'true') $('pStyle').firstElementChild.click();
    dlg.hidden = false;
  });
  $('pWhat').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    for (const x of $('pWhat').children) x.setAttribute('aria-pressed', x === b);
    const s = I.selected();
    $('pTitle').value = b.dataset.w === 'state' && s ? I.feat[0].get(s.id).properties.n : 'India';
  });
  $('pClose').addEventListener('click', () => {
    dlg.hidden = true;
  });
  dlg.addEventListener('click', e => {
    const b = e.target.closest('[data-f]');
    if (!b) return;
    if (b.dataset.f === 'viewpng') {
      app.mapplus?.saveView();
      $('pNote').textContent = 'Saved what you see now as a picture, with a title, key, scale bar and sources.';
      return;
    }
    if (b.dataset.f === 'view') {
      I.saveView();
      $('pNote').textContent = 'Saved what you see now as an SVG.';
      return;
    }
    make(b.dataset.f, dlg.querySelector('#pSize [aria-pressed=true]').dataset.s, b);
  });
  $('pStyle').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    for (const x of $('pStyle').children) x.setAttribute('aria-pressed', x === b);
    const r = b.dataset.st !== 'atlas';
    $('pWhatBox').hidden = r || !(I.selected()?.id && !I.selected().lay);
    if (r && $('pTitle').value === 'India') $('pSub').value = 'The land, line by line';
    else if (!r && $('pSub').value === 'The land, line by line') $('pSub').value = 'Relief, rivers and borders';
  });
  $('pSize').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (b) for (const x of $('pSize').children) x.setAttribute('aria-pressed', x === b);
  });
  return { make };
}
