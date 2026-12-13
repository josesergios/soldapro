// One-time set-up of the automatic backup: run on your own computer with `node tools/ligar-backblaze.mjs`.
// It lets the site upload to your bucket and creates a key limited to that bucket. Nothing is saved to disk.
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';

const SITE = 'https://josesergios.github.io';

export async function setup(masterId, masterKey, bucketName, request = fetch) {
  const read = async (res) => {
    const data = await res.json();
    if (!res.ok) throw new Error(data.code === 'unauthorized' || data.code === 'bad_auth_token' ? 'O keyID ou a chave principal não estão certos.' : `${data.code}: ${data.message}`);
    return data;
  };
  const auth = await read(await request('https://api.backblazeb2.com/b2api/v3/b2_authorize_account', {
    headers: { authorization: `Basic ${Buffer.from(`${masterId}:${masterKey}`).toString('base64')}` },
  }));
  const { apiUrl, s3ApiUrl } = auth.apiInfo.storageApi;
  const call = async (name, body) => read(await request(`${apiUrl}/b2api/v3/${name}`, {
    method: 'POST', headers: { authorization: auth.authorizationToken }, body: JSON.stringify({ accountId: auth.accountId, ...body }),
  }));

  const bucket = (await call('b2_list_buckets', { bucketName })).buckets[0];
  if (!bucket) throw new Error(`Não encontrei o bucket "${bucketName}". Confirme o nome.`);
  if (bucket.bucketType !== 'allPrivate') throw new Error('Este bucket não é privado. No site do Backblaze, mude-o para Private e tente de novo.');
  await call('b2_update_bucket', {
    bucketId: bucket.bucketId,
    corsRules: [{ corsRuleName: 'soldapro', allowedOrigins: [SITE], allowedOperations: ['s3_get', 's3_put', 's3_head'], allowedHeaders: ['*'], maxAgeSeconds: 3600 }],
  });
  const key = await call('b2_create_key', { keyName: 'soldapro', bucketId: bucket.bucketId, capabilities: ['listBuckets', 'listFiles', 'readFiles', 'writeFiles'] });
  return { endpoint: new URL(s3ApiUrl).host, bucket: bucketName, keyId: key.applicationKeyId, appKey: key.applicationKey };
}

async function main() {
  const io = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  let hidden = false;
  const write = io._writeToOutput.bind(io);
  io._writeToOutput = (text) => { if (!hidden) write(text); };
  const ask = (question, secret) => new Promise((resolve) => {
    io.question(question, (answer) => {
      hidden = false;
      if (secret) process.stdout.write('\n');
      resolve(answer.trim());
    });
    hidden = !!secret;
  });
  try {
    console.log('\nLigar o SoldaPro ao Backblaze\n');
    console.log('No site do Backblaze, em "Application Keys", gere a "Master Application Key".\n');
    const bucket = await ask('1. Nome do bucket: ');
    const id = await ask('2. keyID da chave principal: ');
    const master = await ask('3. applicationKey da chave principal (não aparece ao escrever; cole e Enter): ', true);
    console.log('\nA configurar…');
    const out = await setup(id, master, bucket);
    console.log('\nPronto. No celular, em Minhas Notas > Backup automático, escreva:\n');
    console.log(`  Endpoint:        ${out.endpoint}`);
    console.log(`  Bucket:          ${out.bucket}`);
    console.log(`  keyID:           ${out.keyId}`);
    console.log(`  applicationKey:  ${out.appKey}`);
    console.log('\nGuarde a applicationKey: não volta a aparecer. Não a envie no chat.\n');
  } catch (err) {
    console.log(`\nNão deu: ${err.message}\n`);
    process.exitCode = 1;
  } finally {
    io.close();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
