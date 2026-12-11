// Imported by the extension options page and the service worker only.
(() => {
  const providers = new Map();
  function addProviders(group, entries) {
    for (const entry of entries) {
      const origin = entry.endpoint ? new URL(entry.endpoint).origin : undefined;
      providers.set(entry.id, Object.freeze({...entry, group, origin}));
    }
  }
  addProviders('global', globalThis.MihuaGlobalCatalog);
  addProviders('china', globalThis.MihuaChinaCatalog);

  function listProviders() { return Array.from(providers.values()); }

  function getProvider(id, resource) {
    const choice = providers.get(id);
    if (id !== 'azure' || resource === undefined) return choice;
    if (typeof resource !== 'string' || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(resource)) return undefined;
    const origin = 'https://' + resource + '.openai.azure.com';
    return {...choice, origin, endpoint:origin + '/openai/v1/chat/completions'};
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

  function validate({provider, model, key, resource}) {
    if (!getProvider(provider)) throw new Error('provider');
    if (provider === 'azure' && !getProvider(provider, resource)?.endpoint) throw new Error('resource');
    if (typeof model !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9._:/@-]{0,159}$/.test(model)) throw new Error('model');
    if (typeof key !== 'string' || !/^[!-~]{1,8192}$/.test(key)) throw new Error('key');
    return provider === 'azure' ? {provider, model, key, resource} : {provider, model, key};
  }

  function readSettings() {
    return withRecord('readonly', record => {
      if (!record) return null;
      try { return validate(record); } catch { return null; }
    });
  }

  async function readSummary() {
    const record = await readSettings();
    if (!record) return null;
    const {key, ...summary} = record;
    return summary;
  }

  function saveSettings({provider, model, key, resource}) {
    return withRecord('readwrite', (previous, store) => {
      const sameAccount = previous?.provider === provider &&
        (provider !== 'azure' || previous.resource === resource);
      const retained = sameAccount ? previous.key : undefined;
      const record = validate({provider, model, resource, key:key === '' ? retained : key});
      store.put(record, 'active');
      return provider === 'azure' ? {provider, model, resource} : {provider, model};
    });
  }

  function clearSettings() {
    return withRecord('readwrite', (_, store) => { store.delete('active'); });
  }

  globalThis.MihuaProviders = Object.freeze({getProvider, listProviders, readSettings, readSummary, saveSettings, clearSettings});
})();
