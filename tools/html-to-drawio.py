#!/usr/bin/env python3
"""Converts the one-page overviews (HTML) into editable draw.io files that look like the PNGs.

Each card, step, chip row and title becomes ONE draw.io shape whose label carries the page's own styling (sizes,
weights, colours, chips, number circles), so draw.io lays the text out inside its box: centred where the page
centres it, padded where it pads it. Containers (zones, panels) are shapes with their title inside, at the top.

  python3 tools/html-to-drawio.py
    tools/architecture-overview.html -> presentation/3-one-page/v1-cards.drawio
    tools/one-page-v3.html           -> presentation/3-one-page/v3-architecture.drawio
"""
import html, os
from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..'))
PAGES = [
    dict(src='tools/architecture-overview.html', out='presentation/3-one-page/v1-cards.drawio', name='ctx kit overview (v1, cards)',
         containers={'.home': '.home-title', '.repo': '.repo-title', '.flow': '.flow h2'},
         leaves=['.label', '.card', '.step', '.rule'],
         texts=['h1', '.sub', '.badge'],
         split=['.arrow > div:last-child'], triangles=['.tri']),
    dict(src='tools/one-page-v3.html', out='presentation/3-one-page/v3-architecture.drawio', name='ctx kit architecture (v3)',
         containers={'.zone': '.zt', '.panel': '.panel h2'},
         leaves=['.card', '.step', '.row'],
         texts=['h1', '.sub', '.badge', '.vlink'],
         split=['.link'], arrows=['.link svg']),
]

JS = r"""
(cfg) => {
  const hex = c => { const m = /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(c || ''); if (!m) return null;
    if (m[4] !== undefined && Number(m[4]) === 0) return null; return '#' + [m[1], m[2], m[3]].map(x => Number(x).toString(16).padStart(2, '0')).join(''); };
  const px = v => Math.round(parseFloat(v) || 0);
  const esc = t => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const fam = cs => /Mono/.test(cs.fontFamily) ? "'Courier New',monospace" : 'Helvetica,Arial,sans-serif';

  // An element's subtree as HTML with the computed styles written inline (what a draw.io label needs).
  const ser = el => {
    let out = '';
    const pcs = getComputedStyle(el);
    for (const k of el.childNodes) {
      if (k.nodeType === 3) { const t = k.textContent.replace(/\s+/g, ' '); if (t.trim() || out) out += esc(t); continue; }
      if (k.nodeType === 1 && k.tagName === 'BR') { out += '<br>'; continue; }
      if (k.nodeType !== 1 || k.tagName.toLowerCase() === 'svg') continue;
      const cs = getComputedStyle(k);
      if (cs.display === 'none') continue;
      const blockish = /^(block|flex|grid|list-item)$/.test(cs.display);
      const inRow = /flex/.test(pcs.display) && !/column/.test(pcs.flexDirection);
      const st = [`font-size:${cs.fontSize}`, `color:${hex(cs.color) || '#14213d'}`, `font-family:${fam(cs)}`, `line-height:${cs.lineHeight === 'normal' ? '1.35' : cs.lineHeight}`];
      if (Number(cs.fontWeight) >= 600) st.push('font-weight:bold');
      if (cs.textTransform === 'uppercase') st.push('text-transform:uppercase');
      if (cs.letterSpacing !== 'normal') st.push(`letter-spacing:${cs.letterSpacing}`);
      const bg = hex(cs.backgroundColor); if (bg) st.push(`background:${bg}`);
      if (px(cs.borderTopWidth)) st.push(`border:${cs.borderTopWidth} ${cs.borderTopStyle} ${hex(cs.borderTopColor)}`);
      if (px(cs.borderTopLeftRadius)) st.push(`border-radius:${cs.borderTopLeftRadius}`);
      const pad = [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].map(px);
      const rb = k.getBoundingClientRect();
      const circle = rb.width < 40 && Math.abs(rb.width - rb.height) < 2 && (cs.borderTopLeftRadius === '50%' || px(cs.borderTopLeftRadius) >= rb.width / 2 - 1);   // number circles
      let tag = 'span';
      if (circle) st.push('display:inline-block', `width:${Math.round(rb.width)}px`, `height:${Math.round(rb.height)}px`, `line-height:${Math.round(rb.height)}px`, 'letter-spacing:0', 'text-align:center', 'vertical-align:middle', 'padding:0', `margin-right:${px(pcs.columnGap) || 6}px`);
      else if (inRow) {
        const gap = px(pcs.columnGap);
        if (pad.some(Boolean)) st.push(`padding:${pad.map(p => p + 'px').join(' ')}`);
        st.push('display:inline-block', `vertical-align:${pcs.alignItems === 'baseline' ? 'baseline' : 'middle'}`, `margin:0 ${gap}px ${/wrap/.test(pcs.flexWrap) ? (px(pcs.rowGap) || gap) : 0}px 0`);
        // a row spread to both ends (title left, note right): the last item floats right
        if (pcs.justifyContent === 'space-between' && k === [...el.children].pop() && [...el.childNodes].some(n => n !== k && (n.nodeType === 1 || n.textContent.trim()))) st.push('float:right', 'margin-right:0');
        st.push(`line-height:${cs.lineHeight === 'normal' ? '1.35' : cs.lineHeight}`);
        if (cs.whiteSpace === 'nowrap') st.push('white-space:nowrap');
      } else if (blockish) {
        tag = 'div';
        if (pad.some(Boolean)) st.push(`padding:${pad.map(p => p + 'px').join(' ')}`);
        const gapBelow = /flex|grid/.test(pcs.display) && /column/.test(pcs.flexDirection || '') ? px(pcs.rowGap) : (/grid/.test(pcs.display) ? px(pcs.rowGap) : 0);
        // a row of chips: no line box of its own between them (the chips set their own line height), and the gap
        // under its last line is not counted twice
        const rowOnly = /flex/.test(cs.display) && !/column/.test(cs.flexDirection) && ![...k.childNodes].some(n => n.nodeType === 3 && n.textContent.trim());
        const wrapGap = rowOnly && /wrap/.test(cs.flexWrap) ? (px(cs.rowGap) || px(cs.columnGap)) : 0;
        st.push('display:block', `margin:${px(cs.marginTop)}px 0 ${px(cs.marginBottom) + gapBelow - wrapGap}px 0`);
        if (rowOnly) st.push('font-size:0', 'line-height:0');
        if (cs.textAlign && !/start|left/.test(cs.textAlign)) st.push(`text-align:${cs.textAlign}`);
      } else {
        if (pad.some(Boolean)) st.push(`padding:${pad.map(p => p + 'px').join(' ')}`);
        if (cs.whiteSpace === 'nowrap') st.push('white-space:nowrap');
      }
      out += `<${tag} style="${st.join(';')}">${k.tagName === 'LI' ? '• ' : ''}${ser(k)}</${tag}>`;
    }
    return out.trim();
  };
  const wrap = (el, inner, extra = '') => {
    const cs = getComputedStyle(el);
    const lh = cs.lineHeight === 'normal' ? '1.35' : cs.lineHeight;
    const st = [`font-family:${fam(cs)}`, `font-size:${cs.fontSize}`, `color:${hex(cs.color) || '#14213d'}`, `line-height:${lh}`];
    if (Number(cs.fontWeight) >= 600) st.push('font-weight:bold');
    if (cs.textTransform === 'uppercase') st.push('text-transform:uppercase');
    if (cs.letterSpacing !== 'normal') st.push(`letter-spacing:${cs.letterSpacing}`);
    if (/flex/.test(cs.display) && !/column/.test(cs.flexDirection)) st.push('white-space:nowrap');
    return `<div style="${st.join(';')};${extra}">${inner}</div>`;
  };
  const geo = el => { const r = el.getBoundingClientRect(); return { x: Math.round(r.left), y: Math.round(r.top + window.scrollY), w: Math.round(r.width), h: Math.round(r.height) }; };
  const boxOf = el => { const cs = getComputedStyle(el); const bw = px(cs.borderTopWidth);
    const flexCol = /flex/.test(cs.display) && cs.flexDirection === 'column';
    return { fill: hex(cs.backgroundColor), stroke: bw ? hex(cs.borderTopColor) : null, sw: bw, dashed: cs.borderTopStyle === 'dashed', radius: px(cs.borderTopLeftRadius),
             pad: [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].map(px),
             align: cs.textAlign === 'center' ? 'center' : cs.textAlign === 'right' ? 'right' : 'left',
             valign: (flexCol && cs.justifyContent === 'center') || (/flex/.test(cs.display) && !flexCol && cs.alignItems === 'center') ? 'middle' : 'top' }; };

  const out = [];
  const pick = list => list.length ? [...document.querySelectorAll(list.join(','))] : [];
  for (const [sel, titleSel] of Object.entries(cfg.containers)) for (const el of document.querySelectorAll(sel)) {
    const t = el.querySelector(titleSel);
    out.push({ kind: 'shape', order: 0, ...geo(el), ...boxOf(el), valign: 'top', align: 'left', label: t ? wrap(t, ser(t), `width:${Math.ceil(t.getBoundingClientRect().width) + 2}px`) : '' });
  }
  for (const el of pick(cfg.leaves)) out.push({ kind: 'shape', order: 1, ...geo(el), ...boxOf(el), label: wrap(el, ser(el)) });
  for (const el of pick(cfg.texts)) { const b = boxOf(el); out.push({ kind: 'shape', order: 2, ...geo(el), ...b, fill: null, stroke: null, sw: 0, radius: 0, text: true, label: wrap(el, ser(el)) }); }
  for (const el of pick(cfg.split || [])) for (const k of el.childNodes) {
    if (k.nodeType !== 3 || !k.textContent.trim()) continue;
    const rg = document.createRange(); rg.selectNodeContents(k); const q = rg.getBoundingClientRect();
    out.push({ kind: 'shape', order: 2, x: Math.round(q.left) - 20, y: Math.round(q.top + window.scrollY), w: Math.round(q.width) + 40, h: Math.round(q.height),
               fill: null, stroke: null, sw: 0, radius: 0, dashed: false, pad: [0, 0, 0, 0], align: 'center', valign: 'top', text: true, label: wrap(el, esc(k.textContent.trim()), 'text-align:center') });
  }
  for (const el of pick(cfg.triangles || [])) { const cs = getComputedStyle(el); const g = geo(el);
    out.push({ kind: 'tri', order: 3, x: g.x, y: g.y, w: 18, h: 11, color: hex(cs.borderTopColor) || hex(cs.borderBottomColor) || '#9aa3b5', up: el.classList.contains('up') }); }
  for (const el of pick(cfg.arrows || [])) { const p = el.querySelector('path'); out.push({ kind: 'arrow', order: 3, ...geo(el), color: (p && p.getAttribute('stroke')) || '#9aa3b5' }); }
  out.sort((a, b) => a.order - b.order || (b.w * b.h) - (a.w * a.h));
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
        return f'<mxCell id="t{i}" value="" style="{st}" vertex="1" parent="1"><mxGeometry x="{c["x"]}" y="{c["y"]}" width="{c["w"]}" height="{c["h"]}" as="geometry"/></mxCell>'
    t, r, b, l = c['pad']
    st = (("text;" if c.get('text') else '') +
          f"rounded={1 if c['radius'] else 0};absoluteArcSize=1;arcSize={c['radius'] * 2};html=1;whiteSpace=wrap;"
          f"fillColor={c['fill'] or 'none'};strokeColor={c['stroke'] or 'none'};strokeWidth={max(c['sw'], 1) if c['stroke'] else 0};" + ('dashed=1;' if c.get('dashed') else '') +
          f"align={c['align']};verticalAlign={c['valign']};spacing=0;spacingTop={t};spacingRight={r};spacingBottom={b};spacingLeft={l};overflow=visible;")
    return (f'<mxCell id="c{i}" value="{html.escape(c["label"], quote=True)}" style="{st}" vertex="1" parent="1">'
            f'<mxGeometry x="{c["x"]}" y="{c["y"]}" width="{c["w"]}" height="{c["h"]}" as="geometry"/></mxCell>')

def main():
    with sync_playwright() as p:
        b = p.chromium.launch()
        for cfg in PAGES:
            pg = b.new_page(viewport={'width': 1920, 'height': 1080})
            pg.goto('file://' + os.path.join(ROOT, cfg['src'])); pg.wait_for_timeout(300)
            arg = {k: cfg.get(k, {} if k == 'containers' else []) for k in ('containers', 'leaves', 'texts', 'split', 'triangles', 'arrows')}
            res = pg.evaluate(JS, arg)
            cells = ''.join(cell_xml(i, c) for i, c in enumerate(res['cells']))
            xml = (f'<mxfile host="app.diagrams.net" agent="ctx kit tools/html-to-drawio.py"><diagram id="page" name="{html.escape(cfg["name"], quote=True)}">'
                   f'<mxGraphModel dx="{res["w"]}" dy="{res["h"]}" grid="0" gridSize="10" guides="1" tooltips="1" connect="1" arrows="1" fold="1" page="1" pageScale="1" '
                   f'pageWidth="{res["w"]}" pageHeight="{res["h"]}" background="#FFFFFF" math="0" shadow="0"><root><mxCell id="0"/><mxCell id="1" parent="0"/>{cells}</root></mxGraphModel></diagram></mxfile>\n')
            open(os.path.join(ROOT, cfg['out']), 'w').write(xml)
            print('wrote', cfg['out'], len(res['cells']), 'shapes')
            pg.close()
        b.close()

if __name__ == '__main__':
    main()
