// Loaded in Chrome's isolated world, independently in each permitted frame.
(() => {
  if (globalThis.MihuaMedia) return;
  const windowSeconds = 45;
  const states = new WeakMap();
  let stopSubscription;
  const previewSelector = '[aria-hidden="true"], [inert], .ad-showing, .ytp-ad-player-overlay, ytd-video-preview, ytd-moving-thumbnail-renderer';

  function reset(video, state) {
    state.source = video.currentSrc;
    state.stream = video.srcObject;
    state.page = location.href;
    state.frames = [];
    state.captions = [];
    state.lastSample = -Infinity;
    state.lastTime = video.currentTime;
    state.tainted = false;
  }

  function synchronize(video, state) {
    const changed = state.source !== video.currentSrc || state.stream !== video.srcObject ||
      state.page !== location.href || video.currentTime < state.lastTime - 0.3;
    if (changed) reset(video, state);
    state.lastTime = video.currentTime;
    return changed;
  }

  function visibleArea(video, state) {
    if (document.hidden || !video.isConnected || video.readyState < 2 || !video.videoWidth ||
        !video.videoHeight || video.ended || state.seeking || video.seeking ||
        !Number.isFinite(video.currentTime) || (video.currentTime <= 0 && !video.played?.length) ||
        (video.muted && video.loop && !video.controls) || video.closest(previewSelector) ||
        state.intersecting === false) return 0;
    if (video.checkVisibility && !video.checkVisibility({checkOpacity:true, checkVisibilityCSS:true})) return 0;
    const rect = video.getBoundingClientRect();
    const width = Math.min(rect.right, innerWidth) - Math.max(0, rect.left);
    const height = Math.min(rect.bottom, innerHeight) - Math.max(0, rect.top);
    return width >= 160 && height >= 85 ? width * height : 0;
  }

  function imageAtPlayhead(video, state) {
    if (state.protected || video.mediaKeys || state.tainted || video.readyState < 2) return null;
    try {
      // Probe the whole image at thumbnail size. Some decoders return solid
      // black for protected media even when drawImage itself succeeds.
      const probe = document.createElement('canvas');
      probe.width = 16;
      probe.height = 9;
      const probeContext = probe.getContext('2d', {willReadFrequently:true});
      probeContext.drawImage(video, 0, 0, 16, 9);
      const pixels = probeContext.getImageData(0, 0, 16, 9).data;
      let visible = false;
      for (let i = 0; i < pixels.length; i += 4) {
        if (pixels[i + 3] && Math.max(pixels[i], pixels[i+1], pixels[i+2]) > 12) {
          visible = true;
          break;
        }
      }
      if (!visible) return null;
      const canvas = document.createElement('canvas');
      const scale = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL('image/jpeg', 0.72);
      const prefix = 'data:image/jpeg;base64,';
      if (!url.startsWith(prefix)) return null;
      return {timeSec: video.currentTime, dataBase64: url.slice(prefix.length)};
    } catch (error) {
      if (error.name === 'SecurityError') {
        state.tainted = true;
        state.frames = [];
      }
      return null;
    }
  }

  function cleanText(text, limit) {
    return String(text ?? '').replace(/<[^>]{1,100}>/g, '').replace(/\s+/g, ' ').trim().slice(0, limit);
  }

  function captionAtPlayhead(video, state) {
    // These players render visible captions in their own DOM. Keep the
    // selector scoped to the player containing this video (feeds may have many).
    let lines;
    const host = location.hostname;
    if (/(^|\.)youtube(?:-nocookie)?\.com$/.test(host)) {
      lines = video.closest('.html5-video-player')?.querySelectorAll('.ytp-caption-window-container .ytp-caption-segment');
    } else if (/(^|\.)bilibili\.com$/.test(host)) {
      lines = video.closest('.bpx-player-container')?.querySelectorAll('.bpx-player-subtitle-panel-text');
    } else if (/(^|\.)netflix\.com$/.test(host)) {
      lines = video.closest('.watch-video, [data-uia="player"]')?.querySelectorAll('.player-timedtext-text-container');
    }
    if (!lines?.length) return;
    const visibleLines = Array.from(lines).filter(line =>
      !line.checkVisibility || line.checkVisibility({checkOpacity:true, checkVisibilityCSS:true}));
    const text = cleanText(visibleLines.map(line => line.innerText).join(' '), 240);
    const last = state.captions.at(-1);
    if (text && (text !== last?.text || video.currentTime - last.timeSec > 8)) {
      state.captions.push({timeSec:video.currentTime, text});
      state.captions = state.captions.filter(cue => cue.timeSec >= video.currentTime - windowSeconds).slice(-24);
    }
  }

  function subtitles(video, state) {
    // Chrome returns cues in start-time order. Seek to the playhead without
    // reading or serializing the rest of a feature-length subtitle file.
    try {
      const tracks = Array.from(video.textTracks).filter(t => t.kind === 'captions' || t.kind === 'subtitles');
      const track = tracks.find(t => t.mode === 'showing') || tracks.find(t => t.mode === 'hidden');
      const cues = track?.cues?.length ? track.cues : track?.activeCues;
      if (cues?.length) {
        let left = 0, right = cues.length;
        while (left < right) {
          const mid = Math.floor((left + right) / 2);
          if (cues[mid].startTime <= video.currentTime) left = mid + 1;
          else right = mid;
        }
        const recent = [];
        for (let i = left - 1; i >= 0 && recent.length < 24; i--) {
          const cue = cues[i];
          if (cue.startTime < video.currentTime - windowSeconds) break;
          const text = cleanText(cue.text, 240);
          if (text) recent.push({timeSec:cue.startTime, text});
        }
        if (recent.length) return recent.reverse();
      }
    } catch { /* A player may restrict access to its text track. */ }
    captionAtPlayhead(video, state);
    return state.captions.filter(c => c.timeSec <= video.currentTime && c.timeSec >= video.currentTime - windowSeconds).slice(-24);
  }

  function playerTitle(video) {
    const title = video.getAttribute('title') || document.querySelector('meta[property="og:title"]')?.content || document.title;
    return cleanText(title, 160).replace(/(?:https?:\/\/|blob:|file:|data:)[^\s]+/gi, '').trim() || 'Video';
  }

  function payload(video, kind) {
    const currentTime = video.currentTime;
    const film = {title:playerTitle(video), currentTime};
    if (Number.isFinite(video.duration) && video.duration > 0) film.duration = video.duration;
    const state = states.get(video);
    if (!state || !video.paused || !visibleArea(video, state)) return {film, frames:[], subtitles:[]};
    synchronize(video, state);
    const frame = imageAtPlayhead(video, state);
    // Captures from before the CDM was attached must not be used.
    const recent = state.protected || video.mediaKeys || state.tainted ? [] :
      state.frames.filter(f => f.timeSec >= currentTime - windowSeconds && f.timeSec < currentTime - 0.5);
    if (frame) recent.push(frame);
    const frames = recent.slice(kind === 'who' ? -3 : -4);
    return {film, frames, subtitles:subtitles(video, state)};
  }

  function subscribe(onPaused, onDismiss) {
    stopSubscription?.();
    const videos = new Set();
    const observedRoots = new WeakSet();
    const handlers = new Map();
    let displayed;
    let stopped = false;

    function display(next) {
      if (displayed === next) return;
      if (displayed) onDismiss(displayed);
      displayed = next;
      if (next) onPaused(next);
    }

    function refresh(sample = false) {
      let primary;
      let largest = 0;
      for (const video of videos) {
        if (!video.isConnected) { forget(video); continue; }
        const state = states.get(video);
        if (synchronize(video, state) && displayed === video) display();
        const area = visibleArea(video, state);
        if (area > largest) { primary = video; largest = area; }
      }
      display(primary?.paused ? primary : undefined);
      if (sample !== true || !primary || primary.paused) return;
      const state = states.get(primary);
      captionAtPlayhead(primary, state);
      if (primary.currentTime - state.lastSample < 12) return;
      state.lastSample = primary.currentTime;
      const frame = imageAtPlayhead(primary, state);
      if (frame) state.frames = [...state.frames.filter(f => f.timeSec >= primary.currentTime - windowSeconds), frame].slice(-4);
    }

    const events = ['play','pause','seeking','seeked','ended','emptied','loadstart','loadeddata','encrypted'];
    function track(video) {
      if (videos.has(video)) return;
      videos.add(video);
      const state = {protected:false};
      states.set(video, state);
      reset(video, state);
      const handle = event => {
        if (event.type === 'loadstart' || event.type === 'emptied') {
          reset(video, state);
          state.protected = false;
          state.seeking = false;
          if (displayed === video) display();
        }
        if (event.type === 'encrypted') {
          state.protected = true;
          state.frames = [];
        }
        if (event.type === 'seeking') { reset(video, state); state.seeking = true; }
        if (event.type === 'seeked') state.seeking = false;
        refresh();
      };
      handlers.set(video, handle);
      for (const name of events) video.addEventListener(name, handle);
      intersection?.observe(video);
    }

    function forget(video) {
      for (const name of events) video.removeEventListener(name, handlers.get(video));
      intersection?.unobserve(video);
      handlers.delete(video);
      states.delete(video);
      videos.delete(video);
    }

    const intersection = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
      for (const entry of entries) {
        const state = states.get(entry.target);
        if (state) state.intersecting = entry.isIntersecting;
      }
      if (!stopped) refresh();
    }) : null;
    const observer = new MutationObserver(records => {
      let changed = false;
      for (const record of records) for (const node of record.addedNodes) {
        if (node.nodeType === 1) changed = inspectTree(node) || changed;
      }
      if (changed || (displayed && !displayed.isConnected)) refresh();
    });

    function inspectTree(root) {
      const previousSize = videos.size;
      const inspect = node => {
        if (node.localName === 'video') track(node);
        if (node.shadowRoot) observeRoot(node.shadowRoot);
      };
      inspect(root);
      for (const node of root.querySelectorAll('*')) inspect(node);
      return videos.size !== previousSize;
    }

    function observeRoot(root) {
      if (observedRoots.has(root)) return;
      observedRoots.add(root);
      observer.observe(root, {childList:true, subtree:true});
      inspectTree(root);
    }
    // Custom elements can attach an open shadow root after insertion. A
    // composed pointer event lets us discover it on the first interaction.
    function discoverOnInteraction(event) {
      for (const node of event.composedPath()) if (node?.shadowRoot) observeRoot(node.shadowRoot);
    }

    observeRoot(document);
    const refreshLayout = () => refresh();
    window.addEventListener('resize', refreshLayout);
    document.addEventListener('visibilitychange', refreshLayout);
    document.addEventListener('pointerdown', discoverOnInteraction, true);
    const timer = setInterval(() => refresh(true), 1400);
    refresh();

    stopSubscription = () => {
      if (stopped) return;
      stopped = true;
      clearInterval(timer);
      observer.disconnect();
      intersection?.disconnect();
      document.removeEventListener('pointerdown', discoverOnInteraction, true);
      document.removeEventListener('visibilitychange', refreshLayout);
      window.removeEventListener('resize', refreshLayout);
      display();
      for (const video of videos) forget(video);
      stopSubscription = undefined;
    };
    return stopSubscription;
  }

  globalThis.MihuaMedia = {subscribe, payload};
})();
