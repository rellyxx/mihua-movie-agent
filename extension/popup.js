const zh = chrome.i18n.getUILanguage().toLowerCase().startsWith('zh');
if (zh) {
  document.documentElement.lang = 'zh-CN';
  document.title = '米花暂停助手';
  const labels = {
    brand: '电影搭子',
    name: '米花暂停助手',
    setting: '暂停时显示助手',
    guide: '先在模型设置里填写 API Key。暂停视频后，选择「这是谁？」或「这一段讲了什么？」。',
    privacy: '点选分析时，插件会将片名、播放进度及可读取的近期画面和字幕直接发给你选的模型服务。',
    home: '访问电影搭子 ↗',
    settings: '模型设置'
  };
  for (const [id, label] of Object.entries(labels)) {
    document.getElementById(id).textContent = label;
  }
}
const enabled = document.getElementById('enabled');
chrome.storage.local.get({ enabled: true }).then((settings) => {
  enabled.checked = settings.enabled;
  enabled.disabled = false;
});
enabled.addEventListener('change', async () => {
  enabled.disabled = true;
  try {
    await chrome.storage.local.set({ enabled: enabled.checked });
  } catch {
    enabled.checked = !enabled.checked;
  } finally {
    enabled.disabled = false;
  }
});
