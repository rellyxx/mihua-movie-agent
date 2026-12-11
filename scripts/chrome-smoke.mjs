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
const fixtureAPIs = {
  'api.openai.com': '/v1/chat/completions',
  'api.anthropic.com': '/v1/messages',
  'api.deepseek.com': '/chat/completions',
  'qianfan.baidubce.com': '/v2/chat/completions'
};
let browser;
let server;
try {
  execFileSync('openssl', ['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-keyout',key,'-out',cert], {stdio:'ignore'});
  server = createServer({key: await readFile(key),cert: await readFile(cert)}, async (req, res) => {
    if (req.method === 'POST' && fixtureAPIs[req.headers.host] === req.url) {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      posts.push({host:req.headers.host, headers:req.headers, body:JSON.parse(Buffer.concat(chunks))});
      res.setHeader('Content-Type','application/json');
      const answer = {
        answer:'The traveler is waiting for a train.',characters:[{name:'Traveler',role:'Waiting on the platform'}],
        points:[{label:'Platform',detail:'A train passes.'}]
      };
      const response = req.headers.host === 'api.anthropic.com'
        ? {content:[{type:'text', text:JSON.stringify(answer)}]}
        : {choices:[{message:{content:JSON.stringify(answer)}}]};
      res.end(JSON.stringify(response));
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
  const mappedHosts = ['player.example.test', 'embed.example.test', ...Object.keys(fixtureAPIs)];
  const resolverRules = mappedHosts.map(host => 'MAP ' + host + ' ' + target).join(', ');
  browser = await puppeteer.launch({executablePath:process.env.CHROME_PATH,
    userDataDir:join(scratch,'profile'),headless:true,pipe:true,enableExtensions:true,
    defaultViewport:{width:960,height:540},
    args:['--no-proxy-server','--ignore-certificate-errors','--disable-background-networking','--lang=en-US',
      '--autoplay-policy=no-user-gesture-required',
      '--host-resolver-rules=' + resolverRules + ', MAP * ~NOTFOUND']});
  // Headless Chrome cannot click a native host-permission prompt. Pre-grant
  // the loopback-mapped provider in a temporary copy; keep all runtime code identical.
  const fixtureExtension = join(scratch, 'extension');
  await cp(extensionDir, fixtureExtension, { recursive: true });
  const manifestPath = join(fixtureExtension, 'manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  const grantedHosts = Object.keys(fixtureAPIs).map(host => 'https://' + host + '/*');
  assert.ok(grantedHosts.every(host => manifest.optional_host_permissions.includes(host)));
  manifest.host_permissions = grantedHosts;
  manifest.optional_host_permissions = manifest.optional_host_permissions.filter(host => !grantedHosts.includes(host));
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
  await page.waitForSelector('::-p-aria(米花影视助手[role="region"])', {timeout:5000});
  assert.equal(posts.length,0);
  if (process.env.MIHUA_SCREENSHOT) await page.screenshot({path:process.env.MIHUA_SCREENSHOT});
  await who.click();
  const setup = await page.waitForSelector('::-p-aria(Open model settings)',{timeout:9000});
  assert.equal(posts.length,0);
  await setup.click();
  const settingsTarget = await browser.waitForTarget(t => t.url().endsWith('/options.html'), {timeout:8000});
  const options = await settingsTarget.asPage();
  const password = await options.waitForSelector('input[type="password"]:enabled');
  assert.equal(await options.$eval('#brand', el => el.textContent), '米花影视助手');
  assert.equal(await options.title(), '米花影视助手 · AI settings');
  // Every selectable preset must resolve to a usable form and the matching key console.
  await options.evaluate(() => {
    const select = document.getElementById('provider');
    for (const item of select.options) {
      select.value = item.value;
      select.dispatchEvent(new Event('change'));
      const preset = MihuaProviders.getProvider(item.value);
      const deploymentHelp = document.getElementById('deploymentHelp');
      const helpVisible = deploymentHelp?.getClientRects().length > 0;
      if (!deploymentHelp || helpVisible !== (item.value === 'azure') ||
          (helpVisible && !deploymentHelp.textContent.includes('supports image input'))) {
        throw Error('Unexpected Azure image deployment guidance for ' + item.value);
      }
      if (document.getElementById('model').value !== preset.defaultModel ||
          document.getElementById('manage').href !== preset.keyUrl ||
          document.getElementById('modelDocs').href !== preset.docsUrl ||
          document.getElementById('azureFields').hidden === (item.value === 'azure')) {
        throw Error('Misconfigured provider form: ' + item.value);
      }
    }
  });
  await options.select('#provider', 'openai');
  await password.type('local-fixture-only');
  await options.click('button[type="submit"]');
  await options.waitForFunction(async () => (await globalThis.MihuaProviders.readSettings())?.key === 'local-fixture-only', {timeout:6000});
  await options.reload();
  assert.equal(await options.$eval('input[type=password]', el => el.value),'');
  await page.bringToFront();
  await (await page.waitForSelector('::-p-aria(Who is this?)')).click();
  await waitForAnswer(page);
  assert.equal(posts.length,1);
  assert.equal(posts[0].headers.authorization,'Bearer local-fixture-only');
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

  for (const [id, host] of [
    ['anthropic','api.anthropic.com'],
    ['deepseek','api.deepseek.com'],
    ['baidu-qianfan','qianfan.baidubce.com']
  ]) {
    await options.bringToFront();
    await options.select('#provider', id);
    assert.equal(await options.$eval('#key', el => el.value), '');
    await options.type('#key', 'fixture-' + id);
    await options.click('#save');
    await options.waitForFunction(async id => (await MihuaProviders.readSummary())?.provider === id, {}, id);
    await page.bringToFront();
    await page.goto('https://player.example.test/');
    await (await pause(page)).click();
    await waitForAnswer(page);
    const post = posts.at(-1);
    assert.equal(post.host, host);
    if (id === 'anthropic') {
      assert.equal(post.headers['x-api-key'], 'fixture-anthropic');
      assert.ok(post.body.messages[0].content.some(part => part.type === 'image'));
    } else {
      assert.equal(post.headers.authorization, 'Bearer fixture-' + id);
      const parts = post.body.messages.find(message => message.role === 'user')?.content;
      assert.ok(Array.isArray(parts) && parts.some(part =>
        part.type === 'image_url' && part.image_url?.url?.startsWith('data:image/jpeg;base64,/9j/')),
      id + ' must send a JPEG frame as image input');
      if (id === 'baidu-qianfan') assert.equal(post.body.model, 'internvl3-38b');
    }
  }
  assert.equal(posts.length, 5);

  const extensions = await browser.extensions();
  await extensions.get(extensionId).triggerAction(page);
  const popupTarget = await browser.waitForTarget(t => t.url().endsWith('/popup.html'), {timeout:5000});
  const popup = await popupTarget.asPage();
  await popup.waitForSelector('#enabled:enabled');
  assert.equal(await popup.$eval('#name', el => el.textContent), '米花影视助手');
  await popup.click('#enabled');
  await page.bringToFront();
  await page.waitForSelector('::-p-aria(What happened?)',{hidden:true,timeout:5000});
  console.log('Chrome passed: pause, settings, local key, direct request, temporal cut-off, cross-origin iframe, provider catalog, Azure deployment guidance, Claude, DeepSeek and Baidu routing, global toggle.');
} finally {
  await browser?.close();
  if (server?.listening) await new Promise(resolve => server.close(resolve));
  await rm(scratch,{recursive:true,force:true});
}
