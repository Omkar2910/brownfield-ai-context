#!/usr/bin/env python3
"""Converts the one-page overviews (HTML) into editable draw.io files, shape for shape.

It opens each page in a browser, reads the position, size and colours of every box, card, chip, label and arrow,
and writes them as draw.io shapes, so the draw.io file matches the PNG.

  python3 tools/html-to-drawio.py
    tools/architecture-overview.html -> presentation/3-one-page/v1-cards.drawio
    tools/one-page-v3.html           -> presentation/3-one-page/v3-architecture.drawio
"""
import html, json, os
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
PAGES = [
    dict(src='tools/architecture-overview.html', out='presentation/3-one-page/v1-cards.drawio', name='ctx kit overview (v1, cards)',
         boxes=['.label', '.card', '.home', '.repo', '.flow', '.step', '.rule'],
         labelled=['.chip', '.k', '.badge b'],
         texts=['h1', '.sub', '.badge', '.label .n', '.label .t', '.label .q', '.card h3', '.card p', '.card li', '.grp',
                '.home-title', '.home-title small', '.repo-title', '.repo-title small', '.flow h2', '.flow h2 small', '.step b', '.step p', '.rule'],
         triangles=['.tri'], split=['.arrow > div:last-child']),
    dict(src='tools/one-page-v3.html', out='presentation/3-one-page/v3-architecture.drawio', name='ctx kit architecture (v3)',
         boxes=['.zone', '.card', '.panel', '.step', '.row'],
         labelled=['.chip', '.num', '.k', '.badge b'],
         texts=['h1', '.sub', '.badge', '.zt', '.card h3', '.card p', '.grp', '.vlink', '.panel h2', '.step b', '.step', '.row'],
         split=['.link'], arrows=['.link svg']),
]

JS = r"""
(cfg) => {
  const hex = c => { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(c || ''); if (!m) return null;
    if (m[4] !== undefined && Number(m[4]) === 0) return null; return '#' + [m[1], m[2], m[3]].map(x => Number(x).toString(16).padStart(2, '0')).join(''); };
  const all = sel => sel.length ? [...document.querySelectorAll(sel.join(','))] : [];
  const boxes = new Set(all(cfg.boxes)), labelled = new Set(all(cfg.labelled)), texts = new Set(all(cfg.texts));
  const tris = new Set(all(cfg.triangles || [])), arrows = new Set(all(cfg.arrows || [])), split = new Set(all(cfg.split || []));
  const isTextish = el => labelled.has(el) || texts.has(el);
  const labelOf = el => {
    const c = el.cloneNode(true);
    const orig = [...el.querySelectorAll('*')], copy = [...c.querySelectorAll('*')];
    // block-level children start a new line; nested elements drawn on their own, and icons, are dropped
    orig.forEach((o, i) => { const d = getComputedStyle(o).display; if (/^(block|flex|grid)$/.test(d) && !isTextish(o)) copy[i].insertAdjacentHTML('afterend', '<br>'); });
    orig.forEach((o, i) => { if (isTextish(o)) copy[i].remove(); else if (o.tagName.toLowerCase() === 'svg') copy[i].replaceWith(document.createElement('br')); });
    let h = c.innerHTML.replace(/\sclass="[^"]*"/g, '').replace(/\sstyle="[^"]*"/g, '').replace(/\s+/g, ' ').trim();
    h = h.replace(/<code>/g, '<font face="Courier New">').replace(/<\/code>/g, '</font>')
         .replace(/<(\/?)(strong)>/g, '<$1b>').replace(/<small>/g, '<span style="font-size:11px;color:#6B7280">').replace(/<\/small>/g, '</span>')
         .replace(/<span>/g, '').replace(/<\/span>(?!)/g, '').replace(/<\/?div>/g, '<br>');
    h = h.replace(/(<br>\s*)+$/, '').replace(/^(\s*<br>)+/, '').replace(/(<br>\s*){2,}/g, '<br>');
    if (el.tagName === 'LI') h = '• ' + h;
    return h;
  };
  // Where the element's own text sits (its text nodes, not the parts drawn separately)
  const contentRect = el => {
    let L = 1e9, T = 1e9, R = -1e9, B = -1e9;
    const walk = n => { for (const k of n.childNodes) {
      if (k.nodeType === 3) { if (!k.textContent.trim()) continue; const rg = document.createRange(); rg.selectNodeContents(k);
        for (const q of rg.getClientRects()) { L = Math.min(L, q.left); T = Math.min(T, q.top); R = Math.max(R, q.right); B = Math.max(B, q.bottom); } }
      else if (k.nodeType === 1 && !isTextish(k) && k.tagName.toLowerCase() !== 'svg') walk(k); } };
    walk(el);
    return R > L ? { L, T, R, B } : null;
  };
  const out = [];
  for (const el of document.querySelectorAll('body *')) {
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const s = getComputedStyle(el);
    const geo = { x: Math.round(r.left), y: Math.round(r.top + window.scrollY), w: Math.round(r.width), h: Math.round(r.height) };
    const bw = parseFloat(s.borderTopWidth) || 0;
    const box = { fill: hex(s.backgroundColor), stroke: bw ? hex(s.borderTopColor) : null, dashed: s.borderTopStyle === 'dashed', radius: parseFloat(s.borderTopLeftRadius) || 0 };
    const font = { color: hex(s.color) || '#14213D', size: Math.round(parseFloat(s.fontSize)), bold: Number(s.fontWeight) >= 600, mono: /Mono/.test(s.fontFamily),
                   align: s.textAlign === 'center' ? 'center' : s.textAlign === 'right' ? 'right' : 'left', upper: s.textTransform === 'uppercase' };
    if (split.has(el)) {   // each run of text on its own, where it sits (labels above and below an arrow)
      for (const k of el.childNodes) { if (k.nodeType !== 3 || !k.textContent.trim()) continue;
        const rg = document.createRange(); rg.selectNodeContents(k); const q = rg.getBoundingClientRect();
        out.push({ kind: 'text', x: Math.round(q.left), y: Math.round(q.top + window.scrollY), w: Math.round(q.width), h: Math.round(q.height), ...font, label: k.textContent.trim() }); }
      continue; }
    if (tris.has(el)) { out.push({ kind: 'tri', ...geo, h: 11, w: 18, color: hex(s.borderTopColor) || hex(s.borderBottomColor) || '#9AA3B5', up: el.classList.contains('up') }); continue; }
    if (arrows.has(el)) { const p = el.querySelector('path'); out.push({ kind: 'arrow', ...geo, color: (p && p.getAttribute('stroke')) || '#9AA3B5' }); continue; }
    if (boxes.has(el) && !texts.has(el)) { out.push({ kind: 'box', ...geo, ...box }); continue; }
    const cr = contentRect(el);
    if (labelled.has(el) || (boxes.has(el) && texts.has(el))) {
      const off = cr ? { padL: Math.max(0, Math.round(cr.L - r.left)), padT: Math.max(0, Math.round(cr.T - r.top)), padR: Math.max(0, Math.round(r.right - cr.R) - 2) } : { padL: 0, padT: 0, padR: 0 };
      out.push({ kind: 'lbox', ...geo, ...box, ...font, label: labelOf(el), ...off, nowrap: labelled.has(el) }); continue; }
    if (texts.has(el)) { let label = labelOf(el); if (font.upper) label = label.toUpperCase();
      const g = cr ? { x: Math.round(cr.L), y: Math.round(cr.T + window.scrollY), w: Math.round(cr.R - cr.L), h: Math.round(cr.B - cr.T) } : geo;
      out.push({ kind: 'text', ...g, ...font, label }); }
  }
  return { cells: out, w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight };
}
"""

def cell_xml(i, c):
    if c['kind'] == 'arrow':
        y = c['y'] + c['h'] / 2
        st = f"endArrow=block;endFill=1;html=1;strokeColor={c['color']};strokeWidth=2.5;"
        return (f'<mxCell id="a{i}" value="" style="{st}" edge="1" parent="1"><mxGeometry relative="1" as="geometry">'
                f'<mxPoint x="{c["x"] + 2}" y="{y}" as="sourcePoint"/><mxPoint x="{c["x"] + c["w"] - 2}" y="{y}" as="targetPoint"/></mxGeometry></mxCell>')
    if c['kind'] == 'tri':
        st = f"triangle;whiteSpace=wrap;html=1;direction={'north' if c['up'] else 'south'};fillColor={c['color']};strokeColor=none;"
    elif c['kind'] == 'box':
        st = (f"rounded={1 if c['radius'] else 0};absoluteArcSize=1;arcSize={int(c['radius'] * 2)};whiteSpace=wrap;html=1;"
              f"fillColor={c['fill'] or 'none'};strokeColor={c['stroke'] or 'none'};strokeWidth=1.5;" + ('dashed=1;' if c['dashed'] else ''))
    else:
        fam = 'Courier New' if c['mono'] else 'Helvetica'
        common = (f"html=1;whiteSpace={'nowrap' if c.get('nowrap') else 'wrap'};fontFamily={fam};fontSize={c['size']};fontColor={c['color']};align={c['align']};"
                  f"overflow=visible;" + ('fontStyle=1;' if c['bold'] else ''))
        if c['kind'] == 'lbox':
            st = (f"rounded={1 if c['radius'] else 0};absoluteArcSize=1;arcSize={int(c['radius'] * 2)};fillColor={c['fill'] or 'none'};strokeColor={c['stroke'] or 'none'};"
                  f"verticalAlign=top;spacing=0;spacingLeft={c['padL']};spacingTop={c['padT']};spacingRight={c['padR']};spacingBottom=0;" + common)
        else:
            one_line = c['h'] < c['size'] * 1.75
            st = "text;verticalAlign=top;spacing=0;" + (common.replace('whiteSpace=wrap', 'whiteSpace=nowrap') if one_line else common)
    w = round(c['w'] * 1.04) + 6 if c['kind'] == 'text' else c['w']  # draw.io's Helvetica runs a little wider than Inter
    val = html.escape(c.get('label', ''), quote=True)
    return f'<mxCell id="c{i}" value="{val}" style="{st}" vertex="1" parent="1"><mxGeometry x="{c["x"]}" y="{c["y"]}" width="{w}" height="{c["h"]}" as="geometry"/></mxCell>'

def main():
    with sync_playwright() as p:
        b = p.chromium.launch()
        for cfg in PAGES:
            pg = b.new_page(viewport={'width': 1920, 'height': 1080})
            pg.goto('file://' + os.path.join(ROOT, cfg['src'])); pg.wait_for_timeout(300)
            res = pg.evaluate(JS, {k: cfg.get(k, []) for k in ('boxes', 'labelled', 'texts', 'triangles', 'arrows', 'split')})
            cells = ''.join(cell_xml(i, c) for i, c in enumerate(res['cells']))
            xml = (f'<mxfile host="app.diagrams.net" agent="ctx kit tools/html-to-drawio.py"><diagram id="page" name="{html.escape(cfg["name"], quote=True)}">'
                   f'<mxGraphModel dx="{res["w"]}" dy="{res["h"]}" grid="0" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" '
                   f'pageWidth="{res["w"]}" pageHeight="{res["h"]}" background="#FFFFFF" math="0" shadow="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/>{cells}</root></mxGraphModel></diagram></mxfile>\n')
            open(os.path.join(ROOT, cfg['out']), 'w').write(xml)
            kinds = {}
            for c in res['cells']: kinds[c['kind']] = kinds.get(c['kind'], 0) + 1
            print('wrote', cfg['out'], kinds)
            pg.close()
        b.close()

if __name__ == '__main__':
    main()
