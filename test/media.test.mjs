import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const mediaScript = new URL('../extension/media.js', import.meta.url);

// Supply browser primitives at the script boundary. Timers advance only when
// the test advances the video, so seeking and frame selection are repeatable.
function player(host = 'example.com') {
  const video = Object.assign(new EventTarget(), {
    localName: 'video', currentTime: 50, duration: 100, currentSrc: 'https://private.invalid/video?token=secret',
    videoWidth: 640, videoHeight: 360, readyState: 4, paused: true,
    textTracks: [], isConnected: true, getAttribute: () => null, closest: () => null, getRootNode: () => document,
    querySelectorAll: () => [], getBoundingClientRect: () => ({left: 0, top: 0, right: 640, bottom: 360, width: 640, height: 360}),
  });
  let image = 'normal';
  const document = Object.assign(new EventTarget(), {
    nodeType: 9, title: 'Sample film', hidden: false,
    querySelectorAll: () => [video], querySelector: () => null,
    createElement: () => ({
      getContext: () => ({
        drawImage() {},
        getImageData() {
          if (image === 'tainted') throw new DOMException('cross origin', 'SecurityError');
          return {data: new Uint8ClampedArray(image === 'blank' ? [0,0,0,255] : [80,150,90,255,200,180,70,255])};
        }
      }),
      toDataURL: () => 'data:image/jpeg;base64,' + Buffer.from('jpeg at ' + video.currentTime).toString('base64'),
    }),
  });
  let nextId = 0;
  const timers = new Map();
  const window = Object.assign(new EventTarget(), {
    innerWidth: 900, innerHeight: 600, document,
    getComputedStyle: () => ({visibility: 'visible', opacity: '1', display: 'block'}),
    setInterval(callback) { timers.set(++nextId,callback); return nextId; },
    clearInterval(id) { timers.delete(id); },
    MutationObserver: class { observe() {} disconnect() {} },
    location: new URL('https://' + host + '/watch'),
  });
  Object.assign(window, {window, top: window});
  vm.runInNewContext(readFileSync(mediaScript,'utf8'), window);
  const shown = [], dismissed = [];
  const cleanup = window.MihuaMedia.subscribe(v => shown.push(v), v => dismissed.push(v));
  return {
    video, shown, dismissed, cleanup,
    replace() {
      const shown = [], dismissed = [];
      const cleanup = window.MihuaMedia.subscribe(v => shown.push(v), v => dismissed.push(v));
      return {shown, dismissed, cleanup};
    },
    tick(time) { video.currentTime = time; for (const run of timers.values()) run(); },
    payload(kind = 'scene') { return JSON.parse(JSON.stringify(window.MihuaMedia.payload(video,kind))); },
    image(mode) { image = mode; },
  };
}

test('sends only selected past subtitle context and film metadata', () => {
  const p = player();
  p.video.textTracks = [
    {kind:'captions', mode:'disabled', cues:[{startTime:49,endTime:50,text:'disabled track'}]},
    {kind:'subtitles', mode:'showing', cues:[
      {startTime:1,endTime:2,text:'too old'},
      {startTime:42,endTime:44,text:'Meet Robin.'},
      {startTime:50,endTime:52,text:'Robin arrives.'},
      {startTime:51,endTime:53,text:'spoiler'},
    ]},
  ];
  const data = p.payload();
  assert.deepEqual(data.film, {title:'Sample film',currentTime:50,duration:100});
  assert.deepEqual(data.subtitles,[{timeSec:42,text:'Meet Robin.'},{timeSec:50,text:'Robin arrives.'}]);
  assert.doesNotMatch(JSON.stringify(data),/private\.invalid|secret/);
  assert.equal(data.frames.length,1);
  p.cleanup();
});

test('keeps recent chronological samples and resets them on seek or media changes', () => {
  const p = player();
  p.video.paused = false;
  p.video.dispatchEvent(new Event('play'));
  for (const t of [3, 15, 28, 39, 51, 62, 75]) p.tick(t);
  p.video.paused = true;
  p.video.dispatchEvent(new Event('pause'));
  for (const [kind,cap] of [['who',3],['scene',4]]) {
    const times = p.payload(kind).frames.map(frame => frame.timeSec);
    assert.ok(times.length > 1 && times.length <= cap, String(times));
    assert.equal(times.at(-1),75);
    assert.ok(times[0]>=30);
    assert.deepEqual(times,[...new Set(times)].sort((a,b)=>a-b));
  }
  p.video.dispatchEvent(new Event('seeking'));
  p.video.currentTime = 95;
  p.video.dispatchEvent(new Event('seeked'));
  assert.deepEqual(p.payload().frames.map(frame => frame.timeSec),[95]);
  p.video.currentSrc = 'https://example.com/another';
  p.video.currentTime = 97;
  assert.deepEqual(p.payload().frames.map(frame => frame.timeSec),[97]);
  p.cleanup();
});

test('omits blank, tainted, and encrypted frames, retaining subtitle-only use', () => {
  for (const mode of ['blank','tainted','encrypted']) {
    const p = player();
    p.image(mode);
    if (mode === 'encrypted') p.video.mediaKeys = {};
    p.video.textTracks = [{kind:'captions',mode:'showing',cues:[{startTime:49,endTime:52,text:'Hello!'}]}];
    const result = p.payload('who');
    assert.deepEqual(result.frames,[],mode);
    assert.equal(result.subtitles[0].text,'Hello!');
    p.cleanup();
  }
});

test('pause and resume control the overlay and cleanup stops observation', () => {
  const p = player();
  assert.equal(p.shown.length,1);
  p.video.paused = false;
  p.video.dispatchEvent(new Event('play'));
  assert.deepEqual(p.dismissed,[p.video]);
  p.video.paused = true;
  p.video.dispatchEvent(new Event('pause'));
  assert.equal(p.shown.length,2);
  p.cleanup();
  p.video.dispatchEvent(new Event('pause'));
  p.tick(51);
  assert.equal(p.shown.length,2);
});

test('new media reusing a paused player gets a fresh overlay', () => {
  const p = player();
  p.video.currentSrc += '&next=1';
  p.tick(56);
  assert.equal(p.dismissed.length,1);
  assert.equal(p.shown.length,2);
  p.cleanup();
});

test('subscriptions can be replaced and a stale cleanup cannot disable the new one', () => {
  const p = player();
  const later = p.replace();
  p.cleanup();
  const last = p.replace();
  assert.equal(later.dismissed.length,1);
  assert.equal(last.shown.length,1);
  last.cleanup();
});

test('keeps only visible captions from the selected streaming player', () => {
  const p = player('www.netflix.com');
  const container = {querySelectorAll: () => [
    {innerText:'A train arrives.',checkVisibility:() => true},
    {innerText:'Hidden transcript.',checkVisibility:() => false},
  ]};
  p.video.closest = selector => selector.includes('.watch-video') ? container : null;
  p.video.mediaKeys = {};
  assert.deepEqual(p.payload().subtitles,[{timeSec:50,text:'A train arrives.'}]);
  p.cleanup();
});
