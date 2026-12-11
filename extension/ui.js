(() => {
  'use strict';

  const chinese = chrome.i18n.getUILanguage().toLowerCase().startsWith('zh');
  const t = (zh, en) => chinese ? zh : en;
  const media = globalThis.MihuaMedia;
  const referral = '?utm_source=chrome_extension&utm_medium=referral&utm_campaign=mihua_pause';
  const site = 'https://dianyingdazi.com/';
  const labels = {
    brand: chrome.i18n.getMessage('extensionName'),
    who: t('这是谁？', 'Who is this?'),
    scene: t('这一段讲了什么？', 'What happened?'),
    dismiss: t('关闭暂停问答', 'Close pause assistant'),
    disclosure: t('点选问题会将片名、进度和可读取的近期画面与字幕，直接发送至你在插件设置中选择的模型服务。',
      'Choosing a question sends the title, timestamp and available recent frames and captions directly to the model provider selected in your extension settings.'),
    homepage: t('电影搭子 ↗', 'Dianying Dazi ↗'),
    working: t('正在查看暂停前的线索…', 'Checking this moment…'),
    unavailable: t('没有可读取的画面或字幕。受保护或跨域的视频可能限制画面读取，可以开启播放器字幕再试。',
      'No readable frames or captions. Protected or cross-origin video can restrict frames. Try enabling the player’s captions.'),
    fallback: t('暂时无法根据这些线索可靠解答。', 'There is too little evidence for a reliable answer.'),
    settings: t('请在模型设置中检查服务商、API 密钥和模型名称，再回来重试。',
      'Check your provider, API key and model name in settings, then try again.'),
    permission: t('请在模型设置中允许插件连接你选择的服务地址，再回来重试。',
      'Allow access to your provider URL in model settings, then try again.'),
    openSettings: t('打开模型设置', 'Open model settings'),
    settingsHelp: t('点浏览器工具栏的米花图标可打开模型设置。', 'Use the Mihua toolbar icon to open model settings.'),
    rateLimit: t('模型服务已限流或额度不足。请稍后再试，或检查服务商账户余额与用量。',
      'Your provider’s rate limit or quota was reached. Try later or check your provider’s usage and billing.'),
    failed: t('模型服务暂时无法完成请求，请稍后重试。', 'Your model provider couldn’t complete the request. Please try again.'),
    busy: t('上一个问题还在处理中，请稍后重试。', 'The previous request is still running. Try again shortly.'),
    timeout: t('等待解答超时，请稍后再试。', 'The answer took too long. Please try again.'),
    captions: t('最近字幕', 'Recent captions'),
    vision: t('根据视频画面', 'Based on video frames'),
    transcript: t('根据字幕', 'Based on captions')
  };

  const css = `
    :host { color-scheme: dark; }
    *, *::before, *::after { box-sizing: border-box; }
    .card {
      color: #fbf7f0; background: #201e1bfa; border: 1px solid #685e4c;
      border-radius: 14px; padding: 12px; box-shadow: 0 5px 24px #0008;
      font: 14px/1.45 system-ui, sans-serif; text-align: start; direction: ltr;
      max-height: inherit; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin;
      overflow-wrap: anywhere;
    }
    .header, .actions, .footer { display: flex; align-items: center; gap: 8px; }
    .header { margin-bottom: 8px; }
    .brand { font-size: 13px; font-weight: 700; }
    time { color: #ffd283; font: 12px/1.4 ui-monospace, monospace; }
    button { cursor: pointer; font-family: inherit; }
    .close { margin-left: auto; padding: 0; width: 26px; height: 26px; border: 0; border-radius: 50%;
      color: #dfd7cb; background: transparent; font-size: 20px; }
    .close:hover { background: #494032; }
    .actions { flex-wrap: wrap; gap: 6px; }
    .ask, .settings { min-height: 34px; padding: 5px 10px; border: 1px solid #827259; border-radius: 8px;
      color: #fff5e9; background: #3e372c; font-size: 13px; font-weight: 600; }
    .ask { flex: 1 1 auto; }
    .ask:hover, .ask[aria-pressed="true"], .settings { background: #ffd283; color: #312311; }
    .ask[aria-disabled="true"] { cursor: progress; }
    button:focus-visible, a:focus-visible { outline: 2px solid #fff1a9; outline-offset: 2px; }
    .disclosure, .basis, .footer { color: #d4cdbf; font-size: 12px; }
    .disclosure { margin: 8px 0; }
    .output:empty { display: none; }
    .output { border-top: 1px solid #554d40; margin: 9px 0; padding-top: 9px; }
    .output p { margin: 0 0 6px; white-space: pre-line; }
    .output ul { padding-inline-start: 17px; margin: 6px 0; }
    .output li + li { margin-top: 4px; }
    .footer { justify-content: flex-end; }
    a { color: #ffd283; text-decoration: underline; text-underline-offset: 2px; }
    @media (forced-colors: active) { .card, button { border: 1px solid ButtonText; } }
  `;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function homepageLink() {
    const link = element('a', '', labels.homepage);
    link.href = site + referral;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.addEventListener('click', event => {
      if (!event.isTrusted) event.preventDefault();
    });
    return link;
  }

  function clock(seconds) {
    const total = Math.floor(Math.max(0, Number(seconds) || 0));
    const minutes = Math.floor(total / 60);
    const secs = String(total % 60).padStart(2, '0');
    return minutes < 60 ? `${minutes}:${secs}` :
      `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')}:${secs}`;
  }

  let active;
  let unsubscribe;
  let stylesheet;

  function dismiss(video) {
    if (!active || (video && active.video !== video)) return;
    const { host, controller, observer } = active;
    active = null;
    controller.abort();
    observer.disconnect();
    host.remove();
  }

  function valid(session) {
    const { video } = session;
    return active === session && video.isConnected && video.paused && !video.ended && !video.seeking &&
      video.currentSrc === session.src && video.srcObject === session.stream &&
      Math.abs(video.currentTime - session.seconds) < 0.25;
  }

  function position(session) {
    if (!valid(session)) return dismiss(session.video);
    const { video, host } = session;
    const rect = video.getBoundingClientRect();
    const left = Math.max(0, rect.left);
    const top = Math.max(0, rect.top);
    const right = Math.min(window.innerWidth, rect.right);
    const bottom = Math.min(window.innerHeight, rect.bottom);
    const width = Math.min(312, right - left - 12);
    const height = bottom - top - 12;
    if (width < 120 || height < 60) {
      host.remove();
      return;
    }

    const fullscreen = document.fullscreenElement;
    if (fullscreen && fullscreen !== video && !fullscreen.contains(video) &&
      !video.getRootNode().host?.closest(':fullscreen')) {
      host.remove();
      return;
    }
    const parent = fullscreen && fullscreen !== video ? fullscreen : document.documentElement;
    if (host.parentElement !== parent) parent.append(host);
    const set = (key, value) => host.style.setProperty(key, value + 'px', 'important');
    set('top', top + 6);
    set('left', right - width - 6);
    set('width', width);
    set('max-height', height);
    if (!host.matches(':popover-open')) host.showPopover();
  }

  function renderReply(output, kind, data, payload) {
    const hasCaptions = payload.subtitles?.length > 0;
    const hasVision = data?.mode === 'vision' && payload.frames?.length > 0;
    const hasText = data?.mode === 'timecode' && hasCaptions;
    if ((!hasVision && !hasText) || !data?.answer) {
      output.append(element('p', '', labels.fallback));
      if (hasCaptions) {
        output.append(element('p', 'basis', labels.captions));
        for (const cue of payload.subtitles.slice(-2)) output.append(element('p', '', cue.text));
      }
      return;
    }
    const basis = hasVision ? labels.vision : labels.transcript;
    output.append(element('p', 'basis', basis));
    output.append(element('p', '', data.answer));
    const entries = kind === 'who' ? data.characters : data.points;
    if (!Array.isArray(entries) || !entries.length) return;
    const list = element('ul');
    for (const item of entries.slice(0, 4)) {
      const title = kind === 'who' ? item?.name : item?.label;
      const detail = kind === 'who' ? item?.role : item?.detail;
      if (!title || !detail) continue;
      const line = element('li');
      line.append(element('strong', '', title), ' — ', String(detail));
      list.append(line);
    }
    if (list.childElementCount) output.append(list);
  }

  function show(video) {
    if (!video.paused || video.ended || video.seeking || !video.isConnected) return;
    if (active?.video === video && valid(active)) return;
    dismiss();
    const host = document.createElement('div');
    host.popover = 'manual';
    for (const [key, value] of Object.entries({
      all: 'initial', position: 'fixed', inset: 'auto', margin: '0', padding: '0', border: '0',
      background: 'transparent', overflow: 'visible', 'z-index': '2147483647'
    })) host.style.setProperty(key, value, 'important');
    const root = host.attachShadow({ mode: 'closed' });
    if (!stylesheet) {
      stylesheet = new CSSStyleSheet();
      stylesheet.replaceSync(css);
    }
    root.adoptedStyleSheets = [stylesheet];
    const card = element('section', 'card');
    card.setAttribute('lang', chinese ? 'zh-CN' : 'en');
    card.setAttribute('aria-label', labels.brand);
    const header = element('div', 'header');
    const close = element('button', 'close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', labels.dismiss);
    close.addEventListener('click', e => { if (e.isTrusted) dismiss(video); });
    header.append(element('strong', 'brand', labels.brand), element('time', '', clock(video.currentTime)), close);

    const actions = element('div', 'actions');
    const output = element('div', 'output');
    output.setAttribute('role', 'status');
    const disclosure = element('p', 'disclosure', labels.disclosure);
    disclosure.id = 'mihua-sharing';
    const footer = element('div', 'footer');
    footer.append(homepageLink());
    card.append(header, actions, disclosure, output, footer);
    root.append(card);

    const controller = new AbortController();
    const observer = new ResizeObserver(() => { if (active === session) position(session); });
    const session = { video, host, controller, observer, src: video.currentSrc, stream: video.srcObject,
      seconds: video.currentTime, pending: false };
    active = session;
    for (const kind of ['who', 'scene']) {
      const button = element('button', 'ask', labels[kind]);
      button.type = 'button';
      button.setAttribute('aria-describedby', disclosure.id);
      button.setAttribute('aria-pressed', 'false');
      actions.append(button);
      button.addEventListener('click', async event => {
        if (!event.isTrusted || !valid(session) || session.pending) return;
        session.pending = true;
        for (const sibling of actions.children) {
          sibling.setAttribute('aria-pressed', String(sibling === button));
          sibling.setAttribute('aria-disabled', 'true');
        }
        output.replaceChildren(element('p', '', labels.working));
        try {
          const payload = media.payload(video, kind);
          if (!payload?.frames?.length && !payload?.subtitles?.length) {
            output.replaceChildren(element('p', '', labels.unavailable));
            return;
          }
          const reply = await chrome.runtime.sendMessage({ type: 'analyze', kind, payload });
          if (!valid(session)) return;
          output.replaceChildren();
          if (reply?.ok) {
            renderReply(output, kind, reply.data, payload);
          } else if (reply?.code === 'settings' || reply?.code === 'permission') {
            const settings = element('button', 'settings', labels.openSettings);
            settings.type = 'button';
            settings.addEventListener('click', async e => {
              if (!e.isTrusted || !valid(session)) return;
              try {
                await chrome.runtime.sendMessage({ type: 'open-settings' });
              } catch {
                if (valid(session)) output.replaceChildren(element('p', '', labels.settingsHelp));
              }
            });
            output.append(element('p', '', labels[reply.code]), settings);
          } else {
            const message = {
              timeout: labels.timeout, busy: labels.busy, no_evidence: labels.unavailable, rate_limit: labels.rateLimit
            }[reply?.code] || labels.failed;
            output.append(element('p', '', message));
          }
        } catch {
          if (valid(session)) output.replaceChildren(element('p', '', labels.failed));
        } finally {
          session.pending = false;
          for (const sibling of actions.children) sibling.removeAttribute('aria-disabled');
        }
      });
    }

    for (const eventType of ['pointerdown', 'pointerup', 'click', 'dblclick', 'keyup']) {
      root.addEventListener(eventType, event => event.stopPropagation());
    }
    root.addEventListener('keydown', event => {
      if (event.isTrusted && event.key === 'Escape') dismiss(video);
      event.stopPropagation();
    });
    const options = { signal: controller.signal, capture: true, passive: true };
    const update = () => { if (active === session) position(session); };
    window.addEventListener('scroll', update, options);
    window.addEventListener('resize', update, options);
    document.addEventListener('fullscreenchange', update, options);
    for (const type of ['play', 'seeking', 'loadstart', 'emptied', 'ended', 'enterpictureinpicture']) {
      video.addEventListener(type, () => dismiss(video), options);
    }
    observer.observe(video);
    position(session);
  }

  function setEnabled(enabled) {
    if (enabled && !unsubscribe) unsubscribe = media.subscribe(show, dismiss);
    if (!enabled && unsubscribe) {
      unsubscribe();
      unsubscribe = undefined;
      dismiss();
    }
  }
  let settingsChanged = false;
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === 'local' && changes.enabled) {
      settingsChanged = true;
      setEnabled(changes.enabled.newValue !== false);
    }
  });
  chrome.storage.local.get({ enabled: true }).then(({ enabled }) => {
    if (!settingsChanged) setEnabled(enabled !== false);
  }).catch(() => {});
})();
