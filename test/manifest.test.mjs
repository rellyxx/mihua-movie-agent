import test from 'node:test';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';

const root = new URL('../extension/', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');
test('the distributable has both locales and runs the pause UI in embedded web players', async () => {
  const manifest = JSON.parse(await read('manifest.json'));
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.content_scripts.length, 1);
  const [script] = manifest.content_scripts;
  assert.deepEqual(script.matches.sort(), ['http://*/*', 'https://*/*']);
  assert.equal(script.all_frames, true);
  assert.deepEqual(script.js, ['media.js', 'ui.js']);
  assert.equal(manifest.homepage_url, 'https://dianyingdazi.com/');
  for (const locale of ['zh_CN', 'en']) {
    const messages = JSON.parse(await read(`_locales/${locale}/messages.json`));
    for (const field of [manifest.name, manifest.description, manifest.action.default_title]) {
      assert.ok(messages[field.slice(6, -2)]?.message);
    }
  }
  assert.deepEqual(manifest.permissions, ['storage']);
  assert.equal(manifest.host_permissions, undefined);
  const context = vm.createContext({URL});
  const sourceFiles = ['providers-global.js', 'providers-cn.js', 'providers.js'];
  for (const file of sourceFiles) vm.runInContext(await read(file), context);
  const providers = Array.from(context.MihuaProviders.listProviders());
  const ids = providers.map(p => p.id);
  assert.equal(new Set(ids).size,ids.length);
  for (const id of ['openai', 'gemini', 'openrouter', 'anthropic', 'azure', 'mimo', 'stepfun']) {
    assert.ok(ids.includes(id), id);
  }
  const options = await read(manifest.options_page);
  for (const file of sourceFiles) assert.ok(options.includes('src="' + file + '"'));
  const expected = new Set();
  for (const p of providers) {
    assert.ok(p.label && /^https:\/\//.test(p.keyUrl) && /^https:\/\//.test(p.docsUrl), p.id);
    if (p.id === 'azure') {
      expected.add('https://*.openai.azure.com/*');
    } else {
      assert.equal(new URL(p.endpoint).protocol,'https:');
      assert.ok(p.defaultModel, p.id);
      expected.add(p.origin + '/*');
    }
  }
  assert.deepEqual([...manifest.optional_host_permissions].sort(),[...expected].sort());
  for (const path of [manifest.background.service_worker, manifest.options_page, ...script.js,
    manifest.action.default_popup, ...Object.values(manifest.icons)]) {
    await access(new URL(path, root));
  }
});
