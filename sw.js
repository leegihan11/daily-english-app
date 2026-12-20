/* 오프라인 지원 (서비스 워커).
   - 같은 출처(앱 파일·콘텐츠 JSON): 네트워크를 먼저 쓰고, 받은 응답은 저장해 두었다가 연결이 없을 때 꺼낸다.
     그래서 배포하면 바로 새 버전이 보이고, 배포할 때마다 올릴 버전 번호가 없다.
   - 다른 출처(CDN의 글꼴·anime.js): 주소에 버전이 들어 있어 내용이 바뀌지 않으므로 저장본을 먼저 쓴다. */
const CACHE = 'daily-english';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith('http')) return;
  const sameOrigin = new URL(request.url).origin === self.location.origin;
  event.respondWith(sameOrigin ? networkFirst(request) : cacheFirst(request));
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch (error) {
    const saved = await cache.match(request);
    if (saved) return saved;
    throw error;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}
