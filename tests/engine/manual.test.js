// O manual que aparece no app tem de ser o texto atual de docs/MANUAL-CURTO.md.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { manualModule } from '../../scripts/gerar-manual.js';

test('src/ui/manual-data.js está em dia com o manual curto', () => {
  const atual = readFileSync(new URL('../../src/ui/manual-data.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n');
  assert.equal(atual, manualModule());
});
