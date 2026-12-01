#!/usr/bin/env python3
"""Renders presentation/1-for-you/presenter-guide.md to presenter-guide.pdf (A4) with Playwright."""
import os, markdown
from playwright.sync_api import sync_playwright
here = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'presentation', '1-for-you')
md = open(os.path.join(here, 'presenter-guide.md')).read()
body = markdown.markdown(md, extensions=['tables', 'toc', 'fenced_code'])
css = """
body{font-family:Inter,Calibri,sans-serif;color:#1F2937;font-size:10.5pt;line-height:1.5;max-width:none;margin:0}
h1{font-size:24pt;margin:0 0 6pt} h2{font-size:15pt;margin:20pt 0 6pt;padding-top:8pt;border-top:1px solid #E5E7EB;page-break-after:avoid}
h3{font-size:12pt;margin:14pt 0 4pt;page-break-after:avoid} p,li{margin:4pt 0}
table{border-collapse:collapse;width:100%;margin:6pt 0;font-size:9.5pt;page-break-inside:auto} tr{page-break-inside:avoid}
th{background:#F3F4F6;text-align:left} th,td{border:1px solid #E5E7EB;padding:4pt 6pt;vertical-align:top}
code{font-family:'DejaVu Sans Mono',monospace;font-size:8.8pt;background:#F3F4F6;padding:0 3px;border-radius:3px}
blockquote{margin:8pt 0;padding:8pt 12pt;background:#F0FDFA;border-radius:8px;color:#134E4A}
img{width:100%;border:1px solid #E5E7EB;border-radius:6px;margin:6pt 0;page-break-inside:avoid}
a{color:#1D4ED8;text-decoration:none}
"""
tmp = os.path.join(here, '_guide.html')
open(tmp, 'w').write(f'<!doctype html><html><head><meta charset="utf-8"><style>{css}</style></head><body>{body}</body></html>')
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); pg.goto('file://' + tmp); pg.wait_for_timeout(300)
    pg.pdf(path=os.path.join(here, 'presenter-guide.pdf'), format='A4', margin={'top': '16mm', 'bottom': '16mm', 'left': '15mm', 'right': '15mm'},
           display_header_footer=True, header_template='<span></span>',
           footer_template='<div style="font-size:8px;color:#9CA3AF;width:100%;text-align:center"><span class="pageNumber"></span> / <span class="totalPages"></span> · ctx kit presenter\'s guide</div>')
    b.close()
os.remove(tmp)
print('wrote presentation/1-for-you/presenter-guide.pdf')
