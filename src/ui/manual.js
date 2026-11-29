// Manual dentro do app: mostra o manual curto (manual-data.js), sem precisar de internet.
import { MANUAL_MD } from './manual-data.js';

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inline = (s) => escapeHtml(s)
  .replace(/`([^`]+)`/g, '<code>$1</code>')
  .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
const cells = (line) => line.replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

// O suficiente do Markdown usado no manual: títulos, tabelas, listas e parágrafos.
export function markdownToHtml(md) {
  const lines = md.split('\n');
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const title = /^(#{1,3}) (.*)$/.exec(line);
    if (title) out.push(`<h${title[1].length + 2}>${inline(title[2])}</h${title[1].length + 2}>`);
    else if (line.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].startsWith('|')) rows.push(lines[i++]);
      i--;
      const tr = (r, tag) => `<tr>${cells(r).map((c) => `<${tag}>${inline(c)}</${tag}>`).join('')}</tr>`;
      out.push(`<div class="m-table"><table><thead>${tr(rows[0], 'th')}</thead><tbody>${rows.slice(2).map((r) => tr(r, 'td')).join('')}</tbody></table></div>`);
    } else if (line.startsWith('- ')) {
      const items = [];
      while (i < lines.length && lines[i].startsWith('- ')) items.push(`<li>${inline(lines[i++].slice(2))}</li>`);
      i--;
      out.push(`<ul>${items.join('')}</ul>`);
    } else out.push(`<p>${inline(line)}</p>`);
  }
  return out.join('');
}

export function mountManual(ctx) {
  const el = document.createElement('section');
  el.className = 'manual';
  el.hidden = true;
  el.setAttribute('aria-label', 'Manual da calculadora');
  el.innerHTML = '<header class="m-head"><span class="m-title">Manual</span>' +
    '<button type="button" class="m-close" aria-label="Fechar o manual">✕</button></header>' +
    `<div class="m-body">${markdownToHtml(MANUAL_MD)}</div>`;
  ctx.calc.append(el);
  const close = () => {
    el.hidden = true;
  };
  el.querySelector('.m-close').addEventListener('click', close);
  return {
    el,
    close,
    isOpen: () => !el.hidden,
    open: () => {
      ctx.settings?.close?.();
      ctx.verso?.close();
      el.hidden = false;
      el.scrollTop = 0;
    },
  };
}
