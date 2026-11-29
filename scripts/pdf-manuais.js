// Gera docs/pdf/MANUAL-CURTO.pdf e docs/pdf/MANUAL.pdf a partir dos textos (usa o Chromium do Playwright).
import { readFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import { markdownToHtml } from '../src/ui/manual.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const CSS = 'body{font:11pt/1.45 Segoe UI,Arial,sans-serif;color:#151515;margin:0}h3{font-size:18pt;margin:0 0 8px}h4{font-size:13pt;margin:16px 0 6px}' +
  'h5{font-size:11.5pt;margin:12px 0 4px}p,ul,ol{margin:0 0 8px}table{width:100%;border-collapse:collapse;margin:0 0 10px;font-size:9.5pt}tr{page-break-inside:avoid}' +
  'th,td{border:1px solid #bbb;padding:3px 6px;text-align:left;vertical-align:top}code,pre{font-family:Consolas,monospace;font-size:9.5pt}pre{background:#f3f3f3;padding:6px 8px}';

// o manual do app não precisa de blocos de código, listas numeradas, linhas ou links; o PDF completo, sim
function html(md) {
  const parts = md.replace(/\r\n/g, '\n').split(/^```.*$/m);
  return parts.map((part, i) => {
    if (i % 2) return `<pre>${part.trim().replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre>`;
    const text = part.replace(/^---$/gm, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/^(\d+)\. /gm, '- $1. ');
    return markdownToHtml(text);
  }).join('');
}

mkdirSync(ROOT + 'docs/pdf', { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
for (const name of ['MANUAL-CURTO', 'MANUAL']) {
  await page.setContent(`<!doctype html><meta charset="utf-8"><style>${CSS}</style>${html(readFileSync(`${ROOT}docs/${name}.md`, 'utf8'))}`);
  await page.pdf({ path: `${ROOT}docs/pdf/${name}.pdf`, format: 'A4', margin: { top: '16mm', bottom: '16mm', left: '15mm', right: '15mm' } });
  console.log(`ok: docs/pdf/${name}.pdf`);
}
await browser.close();
