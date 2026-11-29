// Gera src/ui/manual-data.js a partir de docs/MANUAL-CURTO.md (o manual que aparece dentro do app).
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));

export function manualModule() {
  const md = readFileSync(ROOT + 'docs/MANUAL-CURTO.md', 'utf8').replace(/\r\n/g, '\n')
    // o app é offline e não leva endereços de rede: o manual completo é citado pelo nome do arquivo
    .replace(/\[MANUAL\.md\]\(MANUAL\.md\)/g, 'docs/MANUAL.md, no repositório do projeto');
  return '// Gerado por scripts/gerar-manual.js a partir de docs/MANUAL-CURTO.md: não edite aqui.\n' +
    `export const MANUAL_MD = ${JSON.stringify(md)};\n`;
}

export function writeManual() {
  writeFileSync(ROOT + 'src/ui/manual-data.js', manualModule());
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) writeManual();
