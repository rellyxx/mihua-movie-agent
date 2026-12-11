// Use a disposable Chrome profile and local TLS fixtures. No real API key or provider traffic.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

if (!process.env.CHROME_PATH) throw Error('Set CHROME_PATH to a Chrome for Testing executable.');
const extensionDir = fileURLToPath(new URL('../extension/', import.meta.url));
const player = await readFile(new URL('fixtures/player.html', import.meta.url));
const scratch = await mkdtemp(join(tmpdir(), 'mihua-smoke-'));
const cert = join(scratch, 'cert.pem');
const key = join(scratch, 'key.pem');
const posts = [];
let browser;
let server;
try {
  execFileSync('openssl', ['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-keyout',key,'-out',cert], {stdio:'ignore'});
  server = createServer({key: await readFile(key),cert: await readFile(cert)}, async (req, res) => {
    if (req.headers.host === 'api.openai.com' && req.method === 'POST' && req.url === '/v1/chat/completions') {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      posts.push({authorization:req.headers.authorization,body:JSON.parse(Buffer.concat(chunks))});
      res.setHeader('Content-Type','application/json');
      const answer = {
        answer:'The traveler is waiting for a train.',characters:[{name:'Traveler',role:'Waiting on the platform'}],
        points:[{label:'Platform',detail:'A train passes.'}]
      };
      res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(answer)}}]}));
    } else if (req.headers.host === 'player.example.test') {
      res.setHeader('Content-Type','text/html; charset=utf-8'); res.end(player);
    } else if (req.headers.host === 'embed.example.test') {
      res.setHeader('Content-Type','text/html; charset=utf-8');
      res.end('<title>Embedded screening</title><style>*{margin:0}iframe{width:100vw;height:100vh;border:0}</style><iframe src="https://player.example.test/" allow="autoplay"></iframe>');
    } else {
      res.writeHead(404); res.end();
    }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const target = '127.0.0.1:' + server.address().port;
  browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH,
    userDataDir:join(scratch,'profile'),headless:true,pipe:true,enableExtensions:true,
    defaultViewport:{width:960,height:540},
    args:['--no-proxy-server','--ignore-certificate-errors','--disable-background-networking','--lang=en-US',
      '--autoplay-policy=no-user-gesture-required',
      '--host-resolver-rules=MAP player.example.test '+target+', MAP embed.example.test '+target+', MAP api.openai.com '+target+', MAP * ~NOTFOUND']});
  // Headless Chrome cannot click a native host-permission prompt. Pre-grant
  // the loopback-mapped provider in a temporary copy; keep all runtime code identical.
  const fixtureExtension = join(scratch, 'extension');
  await cp(extensionDir, fixtureExtension, { recursive: true });
  const manifestPath = join(fixtureExtension, 'manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const grantedHost = 'https://api.openai.com/*';
  assert.ok(manifest.optional_host_permissions.includes(grantedHost));
  manifest.host_permissions = [grantedHost];
  manifest.optional_host_permissions = manifest.optional_host_permissions.filter(host => host !== grantedHost);
  await writeFile(manifestPath, JSON.stringify(manifest));
  const extensionId = await browser.installExtension(fixtureExtension);
  const page = await browser.newPage();
  await page.goto('https://player.example.test/');
  async function pause(frame) {
    await frame.waitForFunction(() => document.querySelector('video')?.currentTime > 1.05);
    await frame.evaluate(() => document.querySelector('video').pause());
    return frame.waitForSelector('::-p-aria(Who is this?)',{timeout:8000});
  }
  async function waitForAnswer(frame) {
    const status = await frame.waitForSelector('::-p-aria([role="status"])');
    try {
      await frame.waitForFunction(el => el.textContent.includes('The traveler is waiting for a train.'),
        {timeout:10000}, status);
    } catch (error) {
      throw Error('Expected a model answer; displayed status: ' + await status.evaluate(el => el.textContent) +
        ' (local POST count: ' + posts.length + ')', {cause:error});
    }
  }
  const who = await pause(page);
  assert.equal(posts.length,0);
  if (process.env.MIHUA_SCREENSHOT) await page.screenshot({path:process.env.MIHUA_SCREENSHOT});
  await who.click();
  const setup = await page.waitForSelector('::-p-aria(Open model settings)',{timeout:9000});
  assert.equal(posts.length,0);
  await setup.click();
  const settingsTarget = await browser.waitForTarget(t => t.url().endsWith('/options.html'), {timeout:8000});
  const options = await settingsTarget.asPage();
  const password = await options.waitForSelector('input[type="password"]:enabled');
  await password.type('local-fixture-only');
  await options.click('button[type="submit"]');
  await options.waitForFunction(async () => (await globalThis.MihuaProviders.readSettings())?.key === 'local-fixture-only', {timeout:6000});
  await options.reload();
  assert.equal(await options.$eval('input[type=password]', el => el.value),'');
  await page.bringToFront();
  await (await page.waitForSelector('::-p-aria(Who is this?)')).click();
  await waitForAnswer(page);
  assert.equal(posts.length,1);
  assert.equal(posts[0].authorization,'Bearer local-fixture-only');
  const body = JSON.stringify(posts[0].body);
  assert.ok(body.includes('data:image/jpeg;base64,'));
  assert.ok(body.includes("I'll wait for the last train."));
  assert.ok(!body.includes('FUTURE_CUE_MUST_STAY_LOCAL') && !body.includes('player.example.test'));

  await page.goto('https://embed.example.test/');
  const embedded = await page.waitForFrame(f => f.url().startsWith('https://player.example.test'));
  await pause(embedded);
  await (await embedded.waitForSelector('::-p-aria(What happened?)')).click();
  await waitForAnswer(embedded);
  assert.equal(posts.length,2);

  const extensions = await browser.extensions();
  await extensions.get(extensionId).triggerAction(page);
  const popupTarget = await browser.waitForTarget(t => t.url().endsWith('/popup.html'), {timeout:5000});
  const popup = await popupTarget.asPage();
  await popup.waitForSelector('#enabled:enabled');
  await popup.click('#enabled');
  await page.bringToFront();
  await embedded.waitForSelector('::-p-aria(What happened?)',{hidden:true,timeout:5000});
  console.log('Chrome passed: pause, settings, local key, direct request, temporal cut-off, cross-origin iframe, global toggle.');
} finally {
  await browser?.close();
  if (server?.listening) await new Promise(resolve => server.close(resolve));
  await rm(scratch,{recursive:true,force:true});
}
