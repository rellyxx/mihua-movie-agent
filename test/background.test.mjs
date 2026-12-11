import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const script = readFileSync(new URL('../extension/background.js', import.meta.url), 'utf8');
const providers = {
  gemini: { id: 'gemini', endpoint: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions' },
  openai: { id: 'openai', endpoint: 'https://api.openai.com/v1/chat/completions' },
  openrouter: { id: 'openrouter', endpoint: 'https://openrouter.ai/api/v1/chat/completions' }
};
const settings = { provider: 'openai', model: 'model', key: 'fake-key-for-test' };
const sender = { id: 'mihua', tab: { id: 9 }, frameId: 0 };
const message = {
  type: 'analyze', kind: 'who',
  payload: {
    film: { title: 'Example', currentTime: 50, duration: 100, url: 'https://private.invalid/video' },
    frames: [{ timeSec: 50, dataBase64: '/9j/' }, { timeSec: 55, dataBase64: 'FUTURE==' }],
    subtitles: [{ timeSec: 44, text: 'Hello Robin' }, { timeSec: 52, text: 'Future cue' }],
    pageUrl: 'https://private.invalid/video', hint: 'page-controlled hint', endpoint: 'https://private.invalid/model'
  }
};

function modelReply(content) {
  return Response.json({ choices: [{ message: { content: typeof content === 'string' ? content : JSON.stringify(content) } }] });
}
function setup({ config = settings, granted = true, language = 'en-US', respond, shortTimeout = false } = {}) {
  const calls = [], requested = [], options = [];
  let listener;
  const chrome = {
    i18n: { getUILanguage: () => language },
    permissions: { contains: async ({origins}) => { requested.push(...origins); return granted; } },
    runtime: { id: 'mihua', openOptionsPage: async () => options.push(true),
      onMessage: { addListener(fn) { listener = fn; } } }
  };
  const api = { readSettings: async () => config, getProvider: id => providers[id] };
  vm.runInNewContext(script, {
    chrome, importScripts: path => assert.equal(path, 'providers.js'), MihuaProviders: api,
    URL, AbortController, TextDecoder, setTimeout: (fn, ms) => setTimeout(fn, shortTimeout ? 3 : ms), clearTimeout,
    fetch: async (url, init) => {
      calls.push({url, init});
      return respond ? respond(init) : modelReply({ answer:'The person is Robin.', characters: [{name:'Robin',role:'The courier'}] });
    }
  });
  function send(request = message, from = sender) {
    return new Promise(resolve => {
      if (listener(request, from, resolve) !== true) resolve(null);
    });
  }
  return { send, calls, requested, options };
}

test('each provider receives only selected bounded evidence with its own key in the worker', async () => {
  for (const provider of Object.keys(providers)) {
    const app = setup({ config: { ...settings, provider, endpoint:'https://private.invalid/' } });
    const result = await app.send();
    assert.equal(result?.ok, true);
    assert.deepEqual(JSON.parse(JSON.stringify(result.data)), {
      mode:'vision', answer:'The person is Robin.', characters:[{name:'Robin',role:'The courier'}]
    });
    assert.equal(app.calls.length, 1);
    const { url, init } = app.calls[0];
    assert.equal(url, providers[provider].endpoint);
    assert.equal(app.requested[0], new URL(url).origin + '/*');
    assert.equal(init.credentials, 'omit'); assert.equal(init.redirect, 'error');
    assert.equal(init.headers.Authorization, 'Bearer fake-key-for-test');
    assert.equal(init.method, 'POST');
    assert.doesNotMatch(init.body, /fake-key|private\.invalid|FUTURE|Future cue|page-controlled/);
    const body = JSON.parse(init.body);
    assert.equal(body.model, 'model');
    assert.ok(body.messages.some(m => m.role === 'system' && /English/.test(m.content)));
    const user = body.messages.find(m => m.role === 'user');
    assert.match(JSON.stringify(user), /Hello Robin/);
    assert.match(JSON.stringify(user), /Example/);
    assert.deepEqual(user.content.filter(x => x.type === 'image_url').map(x => x.image_url.url), ['data:image/jpeg;base64,/9j/']);
  }
});

test('subtitle-only scene recap uses Chinese for zh UI and discards unrelated provider response fields', async () => {
  const app = setup({ language:'zh-TW', respond:() => modelReply({
    mode:'vision', answer:'送信人到了。', points:[{label:'快递',detail:'罗宾前来送信',secret:'hidden'}], characters:[], key:'hidden'
  }) });
  const result = await app.send({ ...message, kind:'scene', payload:{ ...message.payload,frames:[] } });
  assert.deepEqual(JSON.parse(JSON.stringify(result.data)), {mode:'timecode', answer:'送信人到了。', points:[{label:'快递',detail:'罗宾前来送信'}]});
  assert.match(JSON.parse(app.calls[0].init.body).messages[0].content, /Chinese/);
});

test('fails closed without settings, a known provider, a valid model, a key, or host permission', async () => {
  for (const config of [null, {...settings,provider:'unknown'}, {...settings,key:' '}, {...settings,model:''}]) {
    const app = setup({ config });
    assert.equal((await app.send()).code,'settings');
    assert.equal(app.calls.length,0);
  }
  const app = setup({ granted:false });
  assert.equal((await app.send()).code,'permission');
  assert.equal(app.calls.length,0);
});

test('empty or future-only evidence never consumes model quota', async () => {
  const app = setup();
  const request = { ...message, payload:{ film:{title:'Film',currentTime:50},
    frames:[{ timeSec:51,dataBase64:'/9j/' }],subtitles:[{timeSec:50,text:' '}] } };
  assert.equal((await app.send(request)).code,'no_evidence');
  assert.equal(app.calls.length,0);
});

test('maps request failures without replaying the request or exposing provider errors', async () => {
  for (const [status,code] of [[400,'settings'],[401,'settings'],[403,'settings'],[404,'settings'],[429,'rate_limit'],[500,'unavailable']]) {
    const app = setup({respond:() => new Response('fake-key-for-test',{status})});
    const result = await app.send();
    assert.deepEqual(JSON.parse(JSON.stringify(result)),{ok:false,code});
    assert.equal(app.calls.length,1);
  }
  const offline = setup({respond:() => { throw Error('offline'); }});
  assert.equal((await offline.send()).code,'network');
  assert.equal(offline.calls.length,1);
});

test('timeout aborts the request and duplicate clicks do not submit again', async () => {
  const app = setup({shortTimeout:true,respond:init => new Promise((_, reject) => {
    init.signal.addEventListener('abort', () => reject(Error('aborted')), {once:true});
  })});
  const [first,duplicate] = await Promise.all([app.send(),app.send()]);
  assert.equal(first.code,'timeout'); assert.equal(duplicate.code,'busy');
  assert.equal(app.calls.length,1); assert.ok(app.calls[0].init.signal.aborted);
});

test('malformed model output and oversized responses never leak through', async () => {
  for (const reply of [modelReply('unstructured answer'), modelReply({points:[]}),modelReply({answer:'fake-key-for-test'}),modelReply({answer:'x'.repeat(120_000)})]) {
    const app = setup({respond:() => reply});
    assert.equal((await app.send()).code,'unavailable');
  }
});

test('settings open only on an explicit internal message and never return stored credentials', async () => {
  const app = setup();
  assert.equal((await app.send({type:'open-settings'})).ok,true);
  assert.ok(!(await app.send({type:'open-settings'}, {...sender,id:'untrusted'}))?.ok);
  assert.ok(!(await app.send({type:'get-settings'}))?.ok);
  assert.ok(!(await app.send({...message,kind:'invalid'}))?.ok);
  assert.equal(app.options.length,1);
  assert.equal(app.calls.length,0);
});

test('response allowlist checks decoded strings even if a provider echoes a quoted credential', async () => {
  const key = 'fake"quote';
  const app = setup({ config: { ...settings, key }, respond: () => modelReply({
    answer:'Example', characters:[{ name:'Bob', role:'Credential: ' + key }]
  }) });
  assert.equal((await app.send()).code, 'unavailable');
});
