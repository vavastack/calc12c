// Escolhe o motor pelo tipo do perfil: financeiro (12C), científico (HP 10C e 11C), inteiros de largura fixa (HP-16C)
// ou formulário (Black-Scholes).
import { Engine } from './engine.js';
import { Engine16 } from './engine16.js';
import { EngineBS } from './enginebs.js';
import { EngineSci } from './enginesci.js';
import { DEFAULT_PROFILE, getProfile, hasProfile } from './profiles.js';

const BY_KIND = { dec: Engine, sci: EngineSci, int: Engine16, form: EngineBS };

export function createEngine(opts = {}) {
  const profile = opts.profile ?? DEFAULT_PROFILE;
  const Motor = BY_KIND[getProfile(profile).kind];
  return new Motor({ ...opts, profile });
}

export function restoreEngine(json) {
  const o = JSON.parse(json);
  const id = o && typeof o === 'object' ? o.profile : undefined;
  const kind = typeof id === 'string' && hasProfile(id) ? getProfile(id).kind : 'dec';
  return BY_KIND[kind].restore(json);
}
