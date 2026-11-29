// Visor: indicadores (conforme o perfil), dígitos com ajuste de fonte, mensagem de erro e teclado do PC.
import { getProfile } from '../engine/profiles.js';

export const INDICATORS = getProfile('12c').indicators;

function ensureStructure(el, indicators) {
  const sig = indicators.join('|');
  if (el.querySelector('.digits') && el.dataset.inds === sig) return;
  el.dataset.inds = sig;
  el.innerHTML =
    '<div class="indicators">' + indicators.map((i) => `<span data-ind="${i}">${i}</span>`).join('') +
    '<button type="button" class="fmt-toggle" aria-label="Alternar formato dos números (pt-BR / en-US)"></button></div>' +
    '<div class="digits" role="status"></div><div class="msg"></div>';
}

// Reduz a fonte até o texto caber na largura do visor.
function fit(digits) {
  digits.style.fontSize = '';
  let size = parseFloat(getComputedStyle(digits).fontSize);
  while (digits.scrollWidth > digits.clientWidth && size > 14) {
    size -= 2;
    digits.style.fontSize = size + 'px';
  }
}

export function renderDisplay(el, s) {
  ensureStructure(el, getProfile(s.profile ?? '12c').indicators);
  const lit = {
    RPN: s.mode === 'rpn', ALG: s.mode === 'alg', '( )': s.parens > 0,
    f: s.shift === 'f', g: s.shift === 'g', BEGIN: s.begin, C: s.compound || s.carry === true || s.complex === true, 'D.MY': s.dmy, PRGM: s.prgm, UNDO: s.undo === true, G: s.oor === true,
    USER: s.user === true, RAD: s.angle === 'rad', GRAD: s.angle === 'grd',
  };
  for (const span of el.querySelectorAll('[data-ind]')) {
    span.classList.toggle('on', !!lit[span.dataset.ind]);
  }
  el.querySelector('.fmt-toggle').textContent = s.locale === 'br' ? 'BR' : 'US';
  el.querySelector('.digits').textContent = s.display;
  el.querySelector('.digits').classList.toggle('blink', s.blink === true); // 15C: flag 9 (estouro)
  el.querySelector('.msg').textContent = s.error ? s.error.message : '';
  fit(el.querySelector('.digits'));
}

const KEY_TO_ID = {
  ',': 'dot', '.': 'dot', Enter: 'enter', '+': 'plus', '-': 'minus', '*': 'times', x: 'times', '/': 'divide',
};

// Teclado do PC: dígitos, vírgula/ponto, Enter, + − × ÷ e Backspace.
export function bindKeyboard(engine, onChange = () => {}, target = window) {
  const handler = (ev) => {
    if (ev.ctrlKey || ev.metaKey || ev.altKey) return;
    if (getProfile(engine.profile).kind === 'form' || ev.target?.closest?.('input, select, textarea')) return; // quem digita é o campo
    if (document.querySelector('.manual:not([hidden])')) return; // com o manual aberto o teclado é dele
    if (ev.key === 'Backspace') {
      ev.preventDefault();
      engine.backspace();
    } else {
      const hex = getProfile(engine.profile).kind === 'int' && /^[a-fA-F]$/.test(ev.key) ? 'd' + ev.key.toLowerCase() : null; // letras A-F na 16C
      const id = hex ?? (/^[0-9]$/.test(ev.key) ? ev.key : KEY_TO_ID[ev.key]);
      if (!id) return;
      ev.preventDefault();
      engine.press(id);
    }
    onChange();
  };
  target.addEventListener('keydown', handler);
  return () => target.removeEventListener('keydown', handler);
}
