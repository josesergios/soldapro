// One-time (or reset) set-up of the SoldaPro owner access code:
//   node tools/configurar-acesso.mjs
// Writes only the SHA-256 hash into access.json; the plain code is never saved to disk.
import { createInterface } from 'node:readline';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { hashCode, DEFAULT_OFFLINE_DAYS } from '../js/access.js';

const ACCESS_PATH = resolve(fileURLToPath(new URL('../access.json', import.meta.url)));

export async function setOwnerCode(code, filePath = ACCESS_PATH) {
  const clean = String(code || '').trim();
  if (clean.length < 4) throw new Error('O código deve ter pelo menos 4 caracteres.');
  let current = { version: 1, offlineDays: DEFAULT_OFFLINE_DAYS, ownerHash: '', guests: [] };
  try { current = JSON.parse(await readFile(filePath, 'utf8')); } catch { /* create new */ }
  const next = {
    version: current.version || 1,
    offlineDays: Number(current.offlineDays) || DEFAULT_OFFLINE_DAYS,
    ownerHash: await hashCode(clean),
    guests: Array.isArray(current.guests) ? current.guests : [],
  };
  await writeFile(filePath, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  return next;
}

async function main() {
  const io = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  let hidden = false;
  const write = io._writeToOutput.bind(io);
  io._writeToOutput = (text) => { if (!hidden) write(text); };
  const ask = (question, secret) => new Promise((resolveAnswer) => {
    io.question(question, (answer) => {
      hidden = false;
      if (secret) process.stdout.write('\n');
      resolveAnswer(answer.trim());
    });
    hidden = !!secret;
  });
  try {
    console.log('\nConfigurar código de dono do SoldaPro\n');
    console.log('O código não aparece ao escrever e nunca é guardado em texto puro (só o hash SHA-256 vai para access.json).\n');
    const code1 = await ask('1. Escolha o seu código de dono (mín. 4 caracteres): ', true);
    if (code1.length < 4) throw new Error('O código deve ter pelo menos 4 caracteres.');
    const code2 = await ask('2. Repita o mesmo código para confirmar: ', true);
    if (code1.toUpperCase() !== code2.toUpperCase()) throw new Error('Os dois códigos não coincidem.');
    await setOwnerCode(code1);
    console.log('\nPronto! O hash do seu código de dono foi guardado em access.json.');
    console.log('Guarde o seu código num lugar seguro — depois é só publicar no GitHub.\n');
  } catch (err) {
    console.log(`\nNão deu: ${err.message}\n`);
    process.exitCode = 1;
  } finally {
    io.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
