(() => {
  const api = globalThis.MihuaProviders;
  const byId = id => document.getElementById(id);
  const zh = /^zh\b/i.test(chrome.i18n.getUILanguage());
  const t = (en, cn) => zh ? cn : en;
  document.documentElement.lang = zh ? 'zh-CN' : 'en';
  const provider = byId('provider');
  const model = byId('model');
  const resource = byId('resource');
  const key = byId('key');
  const fields = byId('fields');
  const status = byId('status');
  const groups = new Map();
  for (const choice of api.listProviders()) {
    if (!groups.has(choice.group)) {
      const group = document.createElement('optgroup');
      group.label = choice.group === 'china' ? t('Chinese providers', '国内服务商') : t('International providers', '国际服务商');
      groups.set(choice.group, group);
      provider.append(group);
    }
    const option = document.createElement('option');
    option.value = choice.id;
    option.textContent = zh ? choice.labelZh || choice.label : choice.label;
    groups.get(choice.group).append(option);
  }
  let saved = null;

  if (zh) {
    const labels = {
      title: 'AI 设置',
      intro: '用自己的 API 密钥分析暂停的视频。使用产生的费用由所选服务商向你的账户收取。',
      providerLabel: 'AI 服务商', resourceLabel: 'Azure OpenAI 资源名称',
      resourceHelp: '填写 Azure 终结点中 .openai.azure.com 前面的资源名称。',
      deploymentHelp: '请选择支持图片输入的模型，填写你在 Azure 中为该模型设置的部署名称。',
      modelDocs: '模型文档 ↗', modelLabel: '视觉模型 ID', keyLabel: 'API 密钥',
      disclosure: '密钥以明文保存在当前 Chrome 配置文件中。点击提问后，扩展会将视频标题、播放时间、近期画面和字幕直接发送给你选择的服务商。',
      save: '保存设置', remove: '删除已保存的密钥', manage: '获取 API 密钥 ↗',
    };
    for (const [id, value] of Object.entries(labels)) byId(id).textContent = value;
    document.title = byId('brand').textContent + ' · ' + byId('title').textContent;
  }

  function updateForm() {
    const choice = api.getProvider(provider.value);
    const sameProvider = saved?.provider === choice.id;
    const isAzure = choice.id === 'azure';
    byId('azureFields').hidden = !isAzure;
    resource.required = isAzure;
    resource.value = isAzure && sameProvider ? saved.resource || '' : '';
    byId('modelLabel').textContent = isAzure ? t('Azure deployment name', 'Azure 部署名称')
      : t('Vision model ID', '视觉模型 ID');
    byId('deploymentHelp').hidden = !isAzure;
    if (isAzure) model.setAttribute('aria-describedby', 'deploymentHelp');
    else model.removeAttribute('aria-describedby');
    model.value = sameProvider ? saved.model : choice.defaultModel;
    model.placeholder = isAzure ? t('Your Azure deployment name', '填写 Azure 部署名称') : '';
    updateKey();
    byId('manage').href = choice.keyUrl;
    byId('modelDocs').href = choice.docsUrl;
    byId('remove').hidden = !saved;
  }

  function updateKey() {
    const retaining = saved?.provider === provider.value &&
      (provider.value !== 'azure' || saved.resource === resource.value.trim().toLowerCase());
    key.value = '';
    key.required = !retaining;
    key.placeholder = retaining
      ? t('Saved · leave blank to keep this key', '已保存，留空即可继续使用')
      : t('Paste your provider API key', '粘贴该服务商的 API 密钥');
  }
  resource.addEventListener('input', updateKey);

  function failure(error) {
    if (error?.message === 'model' && provider.value === 'azure') return t('Enter a valid Azure deployment name.', '请输入有效的 Azure 部署名称。');
    if (error?.message === 'model') return t('Enter a valid vision model ID.', '请输入有效的视觉模型 ID。');
    if (error?.message === 'key') return t('Enter a key for this provider.', '请输入该服务商的 API 密钥。');
    return t('Could not save the change in this Chrome profile. Please try again.', '当前 Chrome 配置文件无法保存更改，请重试。');
  }

  provider.addEventListener('change', () => { status.textContent = ''; updateForm(); });

  byId('form').addEventListener('submit', async event => {
    event.preventDefault();
    const azureResource = provider.value === 'azure' ? resource.value.trim().toLowerCase() : undefined;
    const choice = api.getProvider(provider.value, azureResource);
    if (fields.disabled) return;
    if (!choice?.origin) {
      status.textContent = t('Enter a valid Azure OpenAI resource name.', '请输入有效的 Azure OpenAI 资源名称。');
      return;
    }
    const input = {provider:choice.id, model:model.value.trim(), key:key.value.trim(), resource:azureResource};
    fields.disabled = true;
    status.textContent = '';
    try {
      // Chrome requires the optional origin request in the submit gesture,
      // before any asynchronous storage operation.
      const granted = await chrome.permissions.request({origins:[choice.origin + '/*']});
      if (!granted) {
        status.textContent = t('Allow access to your provider to save these settings.', '请允许访问所选服务商后再保存。');
        return;
      }
      saved = await api.saveSettings(input);
      updateForm();
      status.textContent = t('Settings saved. Pause a video to ask a question.', '设置已保存。暂停视频即可提问。');
    } catch (error) {
      status.textContent = failure(error);
    } finally {
      fields.disabled = false;
    }
  });

  byId('remove').addEventListener('click', async () => {
    fields.disabled = true;
    try {
      await api.clearSettings();
      saved = null;
      updateForm();
      status.textContent = t('Saved key deleted from this Chrome profile.', '已从当前 Chrome 配置文件中删除密钥。');
    } catch (error) {
      status.textContent = failure(error);
    } finally {
      fields.disabled = false;
    }
  });

  api.readSummary().then(summary => {
    saved = summary;
    if (saved) provider.value = saved.provider;
    updateForm();
    fields.disabled = false;
  }).catch(() => {
    status.textContent = t('Chrome could not open the local settings. Reload this page to try again.', 'Chrome 无法打开本地设置，请刷新页面重试。');
  });
})();
