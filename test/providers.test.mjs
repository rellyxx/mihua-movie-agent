import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

function loadProviders() {
  let value;
  // Mimic the IndexedDB request/transaction ordering at the browser boundary.
  const db = {
    createObjectStore() {}, close() {},
    transaction() {
      const transaction = {
        abort() { queueMicrotask(() => transaction.onabort?.()); },
        objectStore() {
          return {
            get() {
              const request = {};
              queueMicrotask(() => {
                request.result = structuredClone(value);
                request.onsuccess();
                queueMicrotask(() => transaction.oncomplete?.());
              });
              return request;
            },
            put(next) { value = structuredClone(next); },
            delete() { value = undefined; }
          };
        },
      };
      return transaction;
    },
  };
  const indexedDB = { open() {
    const request = {result:db};
    queueMicrotask(() => { request.onupgradeneeded?.(); request.onsuccess(); });
    return request;
  }};
  const context = {indexedDB, URL};
  for (const file of ['providers-global.js', 'providers-cn.js', 'providers.js']) {
    vm.runInNewContext(readFileSync(new URL('../extension/' + file, import.meta.url), 'utf8'), context);
  }
  return context.MihuaProviders;
}

test('keeps the original provider IDs and never accepts an arbitrary provider URL', () => {
  const settings = loadProviders();
  for (const [id,endpoint] of [
    ['openai','https://api.openai.com/v1/chat/completions'],
    ['gemini','https://generativelanguage.googleapis.com/v1beta/openai/chat/completions'],
    ['openrouter','https://openrouter.ai/api/v1/chat/completions'],
  ]) {
    const provider = settings.getProvider(id);
    assert.equal(provider.endpoint,endpoint);
    assert.equal(provider.origin,new URL(endpoint).origin);
    assert.ok(provider.defaultModel);
  }
  assert.equal(settings.getProvider('https://example.com'),undefined);
  assert.equal(settings.getProvider('__proto__'),undefined);
});

test('stores, retains and erases a key without exposing it in form summaries', async () => {
  const settings = loadProviders();
  assert.equal(await settings.readSettings(),null);
  await settings.saveSettings({provider:'openai',model:'model-one',key:'test-token'});
  assert.deepEqual({...await settings.readSummary()},{provider:'openai',model:'model-one'});
  await settings.saveSettings({provider:'openai',model:'model-two',key:''});
  assert.deepEqual({...await settings.readSettings()},{provider:'openai',model:'model-two',key:'test-token'});
  await settings.clearSettings();
  assert.equal(await settings.readSettings(),null);
});

test('changing providers requires a new key and invalid input preserves saved settings', async () => {
  const settings = loadProviders();
  await settings.saveSettings({provider:'openai',model:'model',key:'old-token'});
  for (const patch of [{provider:'gemini',key:''},{provider:'not-registered'},{model:'a bad id'},{key:'x\ny'}]) {
    await assert.rejects(settings.saveSettings({provider:'openai',model:'model',key:'token',...patch}));
  }
  assert.equal((await settings.readSettings()).key,'old-token');
  await settings.saveSettings({provider:'gemini',model:'other-model',key:'other-token'});
  assert.equal((await settings.readSettings()).key,'other-token');
});


test('Azure accepts only a resource name, and a saved key belongs to that exact resource', async () => {
  const api = loadProviders();
  const config = {provider:'azure',resource:'cinema-east',model:'my-vision-deployment',key:'test-key'};
  assert.equal(api.getProvider('azure','cinema-east').endpoint,
    'https://cinema-east.openai.azure.com/openai/v1/chat/completions');
  for (const resource of ['', 'https://other.example', 'x.evil', 'x@y', 'x/path', ' x', '-x']) {
    await assert.rejects(api.saveSettings({...config,resource}));
  }
  await api.saveSettings(config);
  assert.deepEqual({...await api.readSummary()},{provider:'azure',resource:'cinema-east',model:config.model});
  await assert.rejects(api.saveSettings({...config,resource:'cinema-west',key:''}));
  await api.saveSettings({...config,key:'',model:'next-deployment'});
  assert.equal((await api.readSettings()).key,config.key);
});
