// Pilha da HP-15C: a pilha RPN com a pilha imaginária em paralelo (modo complexo). Ficha: hp15c.md, §4.
// A pilha real se comporta igual dentro e fora do modo complexo (p.124).
import { Stack } from './stack.js';

const zeros = () => ({ x: 0, y: 0, z: 0, t: 0, lastX: 0 });

export class Stack15 extends Stack {
  constructor() {
    super();
    this.im = null; // null = fora do modo complexo
    this.keepIm = false; // depois de ← ou CLx o próximo número mantém a parte imaginária
  }

  _lift() {
    super._lift();
    if (this.im) {
      this.im.t = this.im.z;
      this.im.z = this.im.y;
      this.im.y = this.im.x;
    }
  }

  // Número novo (digitado ou chamado): a parte imaginária de X zera, salvo logo após ← ou CLx.
  _newNumber(lifted) {
    if (this.im && (lifted || !this.keepIm)) this.im.x = 0;
    this.keepIm = false;
  }

  _startEntry(initial) {
    const lifted = this.liftEnabled;
    super._startEntry(initial);
    this._newNumber(lifted);
  }

  recall(v) {
    this.commit();
    const lifted = this.liftEnabled;
    super.recall(v);
    this._newNumber(lifted);
  }

  enter() {
    super.enter(); // sobe a pilha sem passar por _lift
    if (this.im) {
      this.im.t = this.im.z;
      this.im.z = this.im.y;
      this.im.y = this.im.x;
    }
    this.keepIm = false;
  }

  swap() {
    super.swap();
    if (this.im) [this.im.x, this.im.y] = [this.im.y, this.im.x];
  }

  rollDown() {
    super.rollDown();
    const m = this.im;
    if (m) [m.x, m.y, m.z, m.t] = [m.y, m.z, m.t, m.x];
  }

  rollUp() {
    super.rollUp();
    const m = this.im;
    if (m) [m.x, m.y, m.z, m.t] = [m.t, m.x, m.y, m.z];
  }

  clx() {
    super.clx();
    this.keepIm = true;
  }

  clearAll() {
    super.clearAll();
    if (this.im) this.im = zeros();
    this.keepIm = false;
  }

  complexOn() {
    if (!this.im) this.im = zeros();
  }

  complexOff() {
    this.im = null;
    this.keepIm = false;
  }

  // Desce a pilha imaginária junto com a real (operações complexas de dois números).
  dropIm() {
    if (!this.im) return;
    this.im.y = this.im.z;
    this.im.z = this.im.t;
  }

  toJSON() {
    return { ...super.toJSON(), im: this.im ? { ...this.im } : null, keepIm: this.keepIm };
  }

  static fromJSON(o) {
    const s = Object.assign(new Stack15(), Stack.fromJSON(o));
    const num = (v) => typeof v === 'number' && Number.isFinite(v);
    if (o.im !== null && !(o.im && Object.keys(zeros()).every((k) => num(o.im[k])))) throw new Error('pilha inválida');
    if (typeof o.keepIm !== 'boolean') throw new Error('pilha inválida');
    s.im = o.im ? { x: o.im.x, y: o.im.y, z: o.im.z, t: o.im.t, lastX: o.im.lastX } : null;
    s.keepIm = o.keepIm;
    return s;
  }
}
