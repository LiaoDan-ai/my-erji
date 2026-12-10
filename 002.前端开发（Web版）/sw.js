/* Service Worker —— 应用外壳离线缓存 + 通知点击 */
const CACHE = 'diary-shell-v20';
const SHELL = [
  './', './index.html', './manifest.webmanifest',
  './assets/icon.svg', './assets/favicon.ico',
  './css/tokens.css', './css/base.css', './css/components.css', './css/views.css',
  './js/main.js',
  './js/core/dom.js', './js/core/util.js', './js/core/icons.js', './js/core/store.js',
  './js/core/crypto.js', './js/core/charts.js', './js/core/banner.js', './js/core/version.js',
  './js/domain/analytics.js', './js/domain/tags.js', './js/domain/reminders.js', './js/domain/account.js',
  './js/views/today.js', './js/views/calendar.js', './js/views/timeline.js', './js/views/insights.js',
  './js/views/improvements.js', './js/views/achievements.js', './js/views/entry.js',
  './js/views/report.js', './js/views/tags.js', './js/views/search.js', './js/views/trash.js',
  './js/views/onboarding.js', './js/views/settings.js', './js/views/account.js',
  './js/views/login.js', './js/views/register.js', './js/views/_shared.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 全部走「网络优先，缓存兜底」：
// 个人应用改版频繁，缓存优先会把旧版本一直喂给用户（曾经真发生过）。
// 断网时回退缓存，离线照常可用。
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;

  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res && res.status === 200 && res.type === 'basic') {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, copy));
        }
        return res;
      })
      .catch(async () => {
        const hit = await caches.match(e.request);
        if (hit) return hit;
        if (e.request.mode === 'navigate') return caches.match('./index.html');
        return new Response('离线且无缓存', { status: 504, statusText: 'Offline' });
      })
  );
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
      for (const c of list) {
        if ('focus' in c) { c.navigate('/#/today'); return c.focus(); }
      }
      if (self.clients.openWindow) return self.clients.openWindow('./#/today');
    })
  );
});
