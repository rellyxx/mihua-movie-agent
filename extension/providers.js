// Imported by the extension options page and the service worker only.
(() => {
  const providers = new Map([
    ['openai', 'OpenAI', 'https://api.openai.com/v1/chat/completions', 'gpt-5.4-mini'],
    ['gemini', 'Google Gemini', 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', 'gemini-3.5-flash-lite'],
    ['openrouter', 'OpenRouter', 'https://openrouter.ai/api/v1/chat/completions', 'openai/gpt-5.4-mini'],
  ].map(([id, label, endpoint, defaultModel]) => [
    id, Object.freeze({id, label, endpoint, origin: new URL(endpoint).origin, defaultModel})
  ]));

  function getProvider(id) {
    return providers.get(id);
  }

  // One record makes changing provider and key atomic across options windows.
  // IndexedDB belongs to chrome-extension://<id>, so site/content-script
  // origins cannot open this database.
  function withRecord(mode, operation) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open('mihua-pause', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('settings');
      open.onerror = () => reject(new Error('storage'));
      open.onsuccess = () => {
        const db = open.result;
        const tx = db.transaction('settings', mode);
        const store = tx.objectStore('settings');
        let result;
        let failure;
        tx.oncomplete = () => { db.close(); resolve(result); };
        tx.onabort = () => { db.close(); reject(failure || new Error('storage')); };
        const request = store.get('active');
        request.onsuccess = () => {
          try {
            result = operation(request.result, store);
          } catch (error) {
            failure = error;
            tx.abort();
          }
        };
      };
    });
  }

  function validate({provider, model, key}) {
    if (!getProvider(provider)) throw new Error('provider');
    if (typeof model !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:/@-]{0,159}$/.test(model)) throw new Error('model');
    if (typeof key !== 'string' || !/^[!-~]{1,8192}$/.test(key)) throw new Error('key');
    return {provider, model, key};
  }

  function readSettings() {
    return withRecord('readonly', record => {
      if (!record) return null;
      try { return validate(record); } catch { return null; }
    });
  }

  async function readSummary() {
    const record = await readSettings();
    return record && {provider:record.provider, model:record.model};
  }

  function saveSettings({provider, model, key}) {
    return withRecord('readwrite', (previous, store) => {
      const retained = previous?.provider === provider ? previous.key : undefined;
      const record = validate({provider, model, key:key === '' ? retained : key});
      store.put(record, 'active');
      return {provider, model};
    });
  }

  function clearSettings() {
    return withRecord('readwrite', (_, store) => { store.delete('active'); });
  }

  globalThis.MihuaProviders = Object.freeze({getProvider, readSettings, readSummary, saveSettings, clearSettings});
})();
