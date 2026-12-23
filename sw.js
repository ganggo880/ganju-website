// sw.js - 港居不動產 PWA 離線 Service Worker
// 提供全站 58 款不動產線上工具、3D 智慧島與隱私權專頁 100% 離線運作與極速快取體驗

const CACHE_NAME = 'ganju-pwa-v6.15';

// 核心離線資源清單
const PRECACHE_ASSETS = [
  './',
  './index.html',
  './rent-withholding-rules.html',
  './css/rent-withholding-rules.css',
  './js/rent-withholding-rules.js',
  './rent-collection.html',
  './css/rent-collection.css',
  './js/rent-collection.js',
  './id-card-straightener.html',
  './css/id-card-straightener.css',
  './js/id-card-straightener.js',
  './routine-inspection-report.html',
  './fall-prevention-agreement.html',
  './css/fall-prevention-agreement.css',
  './js/fall-prevention-agreement.js',
  './disaster-prevention-agreement.html',
  './css/disaster-prevention-agreement.css',
  './js/disaster-prevention-agreement.js',
  './altar-worship-agreement.html',
  './css/altar-worship-agreement.css',
  './js/altar-worship-agreement.js',
  './accessibility-agreement.html',
  './css/accessibility-agreement.css',
  './js/accessibility-agreement.js',
  './noise-prevention-agreement.html',
  './css/noise-prevention-agreement.css',
  './js/noise-prevention-agreement.js',
  './mold-prevention-agreement.html',
  './css/mold-prevention-agreement.css',
  './js/mold-prevention-agreement.js',
  './smoke-free-agreement.html',
  './css/smoke-free-agreement.css',
  './js/smoke-free-agreement.js',
  './emergency-entry-agreement.html',
  './css/emergency-entry-agreement.css',
  './js/emergency-entry-agreement.js',
  './lease-notarization-agreement.html',
  './css/lease-notarization-agreement.css',
  './js/lease-notarization-agreement.js',
  './household-registration-agreement.html',
  './css/household-registration-agreement.css',
  './js/household-registration-agreement.js',
  './fire-safety-agreement.html',
  './business-registration-agreement.html',
  './sublease-consent-agreement.html',
  './ownership-change-notice.html',
  './dispute-mediation-request.html',
  './arrears-installment-agreement.html',
  './renovation-consent-agreement.html',
  './parking-lease-agreement.html',
  './pet-addendum-agreement.html',
  './roommate-agreement.html',
  './proxy-authorization.html',
  './rent-arrears-notice.html',
  './rules-violation-notice.html',
  './abandoned-property-agreement.html',
  './css/fire-safety-agreement.css',
  './css/business-registration-agreement.css',
  './css/sublease-consent-agreement.css',
  './css/ownership-change-notice.css',
  './css/dispute-mediation-request.css',
  './css/arrears-installment-agreement.css',
  './css/renovation-consent-agreement.css',
  './css/parking-lease-agreement.css',
  './css/pet-addendum-agreement.css',
  './css/roommate-agreement.css',
  './css/proxy-authorization.css',
  './css/rent-arrears-notice.css',
  './css/rules-violation-notice.css',
  './css/abandoned-property-agreement.css',
  './js/fire-safety-agreement.js',
  './js/business-registration-agreement.js',
  './js/sublease-consent-agreement.js',
  './js/ownership-change-notice.js',
  './js/dispute-mediation-request.js',
  './js/arrears-installment-agreement.js',
  './js/renovation-consent-agreement.js',
  './js/parking-lease-agreement.js',
  './js/pet-addendum-agreement.js',
  './js/roommate-agreement.js',
  './js/proxy-authorization.js',
  './js/rent-arrears-notice.js',
  './js/rules-violation-notice.js',
  './js/abandoned-property-agreement.js',
  './tenant-check-in-form.html',
  './key-custody-agreement.html',
  './holding-deposit-receipt.html',
  './repair-work-order.html',
  './guarantor-agreement.html',
  './mandate-contract.html',
  './tenant-screening-checker.html',
  './lease-renewal-agreement.html',
  './lease-termination-agreement.html',
  './depreciation-calculator.html',
  './viewing-checklist.html',
  './property-roi-calculator.html',
  './rent-calculator.html',
  './file-converter.html',
  './photo-watermark.html',
  './id-card-watermark.html',
  './image-converter.html',
  './card-merger.html',
  './photo-time-location.html',
  './ocr-translator.html',
  './space-planner.html',
  './island.html',
  './lease-contract.html',
  './tax-calculator.html',
  './repair-inspection.html',
  './utility-splitter.html',
  './deposit-settlement.html',
  './rent-subsidy-checker.html',
  './rent-receipt.html',
  './listing-post-generator.html',
  './legal-notice-generator.html',
  './privacy.html',
  './manifest.json',
  './sitemap.xml',
  './robots.txt',
  
  // 樣式表
  './styles.css',
  './rent-calc.css',
  './watermark.css',
  './css/tokens.css',
  './css/components.css',
  './css/auth-guard.css',
  './css/routine-inspection-report.css',
  './css/tenant-check-in-form.css',
  './css/key-custody-agreement.css',
  './css/holding-deposit-receipt.css',
  './css/repair-work-order.css',
  './css/guarantor-agreement.css',
  './css/mandate-contract.css',
  './css/tenant-screening-checker.css',
  './css/lease-renewal-agreement.css',
  './css/lease-termination-agreement.css',
  './css/depreciation-calculator.css',
  './css/viewing-checklist.css',
  './css/property-roi-calculator.css',
  './css/space-planner.css',
  './css/lease-contract.css',
  './css/tax-calculator.css',
  './css/repair-inspection.css',
  './css/utility-splitter.css',
  './css/deposit-settlement.css',
  './css/rent-subsidy-checker.css',
  './css/rent-receipt.css',
  './css/listing-post-generator.css',
  './css/legal-notice-generator.css',
  './css/ocr-translator.css',
  './css/converter.css',
  './css/card-merger.css',
  './css/image-converter.css',
  './css/photo-time-location.css',
  './css/id-card-watermark.css',
  './css/privacy.css',
  
  // 腳本庫
  './script.js',
  './rent-calc.js',
  './js/auth-guard.js',
  './js/routine-inspection-report.js',
  './js/tenant-check-in-form.js',
  './js/key-custody-agreement.js',
  './js/holding-deposit-receipt.js',
  './js/repair-work-order.js',
  './js/guarantor-agreement.js',
  './js/mandate-contract.js',
  './js/tenant-screening-checker.js',
  './js/lease-renewal-agreement.js',
  './js/lease-termination-agreement.js',
  './js/depreciation-calculator.js',
  './js/viewing-checklist.js',
  './js/property-roi-calculator.js',
  './js/tracking.js',
  './js/utils.js',
  './js/navigation.js',
  './js/layout.js',
  './js/pwa.js',
  './js/space-planner.js',
  './js/lease-contract.js',
  './js/tax-calculator.js',
  './js/repair-inspection.js',
  './js/utility-splitter.js',
  './js/deposit-settlement.js',
  './js/rent-subsidy-checker.js',
  './js/rent-receipt.js',
  './js/listing-post-generator.js',
  './js/legal-notice-generator.js',
  './js/ocr-translator.js',
  './js/converter.js',
  './js/image-converter.js',
  './js/card-merger.js',
  './js/photo-time-location.js',
  './js/exif-parser.js',
  './js/watermark-engine.js',
  './js/watermark-app.js',
  './js/id-card-watermark.js',
  
  // 圖示與品牌
  './assets/logo.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/icon-maskable-192.png',
  './assets/icons/icon-maskable-512.png',
  './assets/icons/apple-touch-icon.png',
  './assets/icons/favicon-32.png'
];

// 1. 安裝事件：預先快取全站核心靜態檔案
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // 使用 cache.addAll 進行預載，個別檔案若失敗進行容錯捕捉
      return Promise.allSettled(
        PRECACHE_ASSETS.map((url) =>
          cache.add(url).catch((err) => {
            console.warn(`[PWA SW] Precache 略過非關鍵資源: ${url}`, err);
          })
        )
      );
    }).then(() => self.skipWaiting())
  );
});

// 2. 啟動事件：清除舊版快取並立即接管控制權
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          if (name !== CACHE_NAME) {
            console.log(`[PWA SW] 清除舊版本快取: ${name}`);
            return caches.delete(name);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// 3. 擷取事件：智慧快取策略
self.addEventListener('fetch', (event) => {
  const req = event.request;
  const url = new URL(req.url);

  // 僅處理 GET 請求，忽略其他非 HTTP 協議
  if (req.method !== 'GET' || !url.protocol.startsWith('http')) return;

  // A. 頁面導航（HTML 文件）：Network First，若離線則 Fallback 至 Cache
  if (req.mode === 'navigate' || req.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(req)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const resClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone));
          }
          return networkResponse;
        })
        .catch(async () => {
          const cachedResponse = await caches.match(req);
          if (cachedResponse) return cachedResponse;
          // 若特定頁面未快取，回傳已快取的首頁
          return caches.match('./index.html') || caches.match('./');
        })
    );
    return;
  }

  // A2. 房源資料：Network First，避免顯示已下架的舊房源；離線時才用快取
  if (url.origin === self.location.origin && url.pathname.endsWith('/data/listings.json')) {
    event.respondWith(
      fetch(req)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const resClone = networkResponse.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone)));
          }
          return networkResponse;
        })
        .catch(async () => (await caches.match(req)) || Response.error())
    );
    return;
  }

  // B. 靜態資源（CSS、JS、字型、圖片、第三方 CDN 庫）：Cache First，背景動態擴充快取
  event.respondWith(
    caches.match(req).then((cachedResponse) => {
      if (cachedResponse) {
        // 背景觸發更新以保證最新 (Stale-While-Revalidate)
        fetch(req)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200) {
              caches.open(CACHE_NAME).then((cache) => cache.put(req, networkResponse));
            }
          })
          .catch(() => {});
        return cachedResponse;
      }

      // 未快取則從網路取得並動態存入快取（包含 cdnjs、Three.js、FontAwesome）
      return fetch(req)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const resClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, resClone));
          }
          return networkResponse;
        })
        .catch(() => {
          // 網路失敗且無快取時的靜態防護
          return new Response('Offline resource not available', {
            status: 503,
            statusText: 'Service Unavailable',
            headers: { 'Content-Type': 'text/plain' }
          });
        });
    })
  );
});
