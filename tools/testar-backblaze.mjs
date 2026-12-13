// Quick check of the Backblaze key for the SoldaPro backup: writes and reads back one small file.
// Run with: cmd /k node tools\testar-backblaze.mjs   (nothing is saved to disk)
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { sign, parseConfig } from '../js/cloud.js';

const FILE = 'soldapro-teste.txt';

async function check(cfg) {
  const path = `/${cfg.bucket}/${FILE}`;
  const text = `teste ${new Date().toISOString()}`;
  const put = await sign({ method: 'PUT', host: cfg.host, path, body: text, keyId: cfg.keyId, appKey: cfg.appKey, region: cfg.region });
  const sent = await fetch(`https://${cfg.host}${path}`, { method: 'PUT', headers: put, body: text });
  if (!sent.ok) return `Gravar falhou: HTTP ${sent.status}. ${sent.status === 403 ? 'Chave sem permissão no bucket.' : sent.status === 401 ? 'Chave ou endereço errados.' : ''}`;
  const get = await sign({ method: 'GET', host: cfg.host, path, keyId: cfg.keyId, appKey: cfg.appKey, region: cfg.region });
  const back = await fetch(`https://${cfg.host}${path}`, { headers: get });
  if (!back.ok) return `Ler falhou: HTTP ${back.status}.`;
  return (await back.text()) === text ? 'OK: gravou e leu o arquivo de teste.' : 'Leu, mas o conteúdo não bate.';
}

async function main() {
  const io = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  let hidden = false;
  const write = io._writeToOutput.bind(io);
  io._writeToOutput = (s) => { if (!hidden) write(s); };
  const ask = (q, secret) => new Promise((resolve) => {
    io.question(q, (a) => { hidden = false; if (secret) process.stdout.write('\n'); resolve(a.trim()); });
    hidden = !!secret;
  });
  try {
    const endpoint = await ask('1. Endpoint (ex.: s3.eu-central-003.backblazeb2.com): ');
    const bucket = await ask('2. Nome do bucket: ');
    const keyId = await ask('3. keyID da chave nova: ');
    const appKey = await ask('4. applicationKey da chave nova (não aparece ao colar): ', true);
    const cfg = parseConfig({ endpoint, bucket, keyId, appKey });
    if (!cfg) console.log('\nEndpoint ou nome do bucket fora do formato.');
    else console.log(`\n${await check(cfg)}`);
  } catch (err) {
    console.log(`\nNão deu: ${err.message}`);
  } finally {
    io.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
