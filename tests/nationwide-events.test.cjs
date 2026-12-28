const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const dedupPromise = import('../tools/events-dedup.mjs');

test('title normalization strips years, ordinals, tags, punctuation and unifies aliases', async () => {
  const { normalizeEventTitle } = await dedupPromise;
  assert.equal(normalizeEventTitle('[서울] 2026 서울광장 스케이트장 (무료)'), '서울광장스케이트장');
  assert.equal(normalizeEventTitle('서울광장 스케이트장'), '서울광장스케이트장');
  assert.equal(normalizeEventTitle('제15회 부산 불꽃 페스티벌'), '부산불꽃축제');
  assert.equal(normalizeEventTitle('성수 캐릭터 팝업스토어'), normalizeEventTitle('성수 캐릭터 팝업'));
  assert.equal(normalizeEventTitle('Seongsu Brand Pop-Up Store'), normalizeEventTitle('Seongsu Brand Pop-up'));
});

test('Korea coordinate validation accepts valid points, swaps reversed lat/lng, and rejects invalid points', async () => {
  const { validateKoreaCoords, haversineMeters } = await dedupPromise;
  assert.deepEqual(validateKoreaCoords(37.565704, 126.976862), { lat: 37.565704, lng: 126.976862 });
  // Swapped Seoul Open Data LAT/LOT
  assert.deepEqual(validateKoreaCoords(126.978, 37.566), { lat: 37.566, lng: 126.978 });
  // Outside Korea
  assert.equal(validateKoreaCoords(0, 0), null);
  assert.equal(validateKoreaCoords(48.8566, 2.3522), null);
  assert.equal(validateKoreaCoords('invalid', 127), null);
  const d = haversineMeters(37.565704, 126.976862, 37.5665, 126.978);
  assert.ok(d > 100 && d < 200);
});

test('deduplication merges identical events across sources and keeps distinct events separate', async () => {
  const { deduplicateEvents } = await dedupPromise;
  const raw = [
    {
      id: 'seoul-plaza-ice-2026-2027',
      rawKind: 'plaza-event',
      names: { ko: '서울광장 스케이트장', en: 'Seoul Plaza Ice Skating Rink' },
      address: '서울 중구 세종대로 110',
      floor: '서울광장',
      lat: 37.565704,
      lng: 126.976862,
      start: '2026-12-18',
      end: '2027-02-09',
      source: 'https://plaza.seoul.go.kr/archives/18954',
      publisher: '서울특별시 서울광장',
      checkedAt: '2026-11-20',
      provider: 'popup-stores'
    },
    {
      names: { ko: '[서울] 2026 서울광장 스케이트장' },
      address: '서울특별시 중구 세종대로 110',
      place: '서울광장',
      // Reversed coords ~130m away + 1-day start shift
      lat: 126.978,
      lng: 37.5665,
      start: '2026-12-19',
      end: '2027-02-09',
      source: 'https://culture.seoul.go.kr/event/123',
      publisher: '서울열린데이터광장',
      checkedAt: '2026-12-27',
      provider: 'seoul-open-data'
    },
    {
      names: { ko: '서울광장 스케이트장' },
      address: '서울 중구 태평로1가',
      start: '2026-12-18',
      end: '2027-02-09',
      source: 'https://korean.visitkorea.or.kr/detail/fes_detail.do?cotid=1',
      publisher: '한국관광공사 TourAPI',
      checkedAt: '2026-12-28',
      provider: 'tour-api'
    },
    // Same title in a different city (> 1.5km away) must stay separate
    {
      names: { ko: '서울광장 스케이트장' },
      address: '부산광역시 해운대구 우동',
      lat: 35.1631,
      lng: 129.1636,
      start: '2026-12-18',
      end: '2027-02-09',
      source: 'https://example.com/busan',
      provider: 'tour-api'
    },
    // Different event at same venue on different dates must stay separate
    {
      names: { ko: '시청 광장 북페어' },
      address: '서울 중구 세종대로 110',
      lat: 37.565704,
      lng: 126.976862,
      start: '2027-01-10',
      end: '2027-01-12',
      source: 'https://example.com/bookfair',
      provider: 'culture-portal'
    },
    // Expired event must be excluded
    {
      names: { ko: '종료된 축제' },
      address: '서울 중구 세종대로 110',
      lat: 37.565704,
      lng: 126.976862,
      start: '2026-11-01',
      end: '2026-11-10',
      source: 'https://example.com/expired',
      provider: 'tour-api'
    },
    // Non-HTTPS source must be excluded
    {
      names: { ko: '비보안 행사' },
      address: '서울 중구 세종대로 110',
      lat: 37.565704,
      lng: 126.976862,
      start: '2026-12-20',
      end: '2026-12-30',
      source: 'http://example.com/insecure',
      provider: 'tour-api'
    }
  ];

  const { events, stats } = deduplicateEvents(raw, '2026-12-28');
  assert.equal(stats.rawCount, 7);
  assert.equal(stats.validCount, 5);
  assert.equal(stats.dedupedCount, 3);
  assert.equal(stats.mergedCount, 2);

  const merged = events.find(e => e.id === 'seoul-plaza-ice-2026-2027');
  assert.ok(merged);
  assert.equal(merged.names.en, 'Seoul Plaza Ice Skating Rink');
  assert.equal(merged.source, 'https://plaza.seoul.go.kr/archives/18954');
  assert.deepEqual(merged.providers, ['popup-stores', 'seoul-open-data', 'tour-api']);
  assert.equal(merged.checkedAt, '2026-12-28');
  assert.equal(merged.sido, '서울');
  assert.equal(merged.sigungu, '중구');
});

test('data/nationwide-events.json conforms to schema with valid IDs, dates, HTTPS URLs and Korea coordinates', () => {
  const filePath = path.join(ROOT, 'data', 'nationwide-events.json');
  const data = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  assert.equal(data.schemaVersion, 1);
  assert.ok(Array.isArray(data.events));
  assert.ok(data.events.length >= 1);
  assert.equal(new Set(data.events.map(e => e.id)).size, data.events.length);

  for (const e of data.events) {
    assert.ok(e.id && typeof e.id === 'string');
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(e.start));
    assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(e.end));
    assert.ok(e.start <= e.end);
    assert.ok(new URL(e.source).protocol === 'https:');
    assert.ok(e.names && (e.names.ko || e.names.en));
    if (e.lat != null || e.lng != null) {
      assert.ok(e.lat >= 33 && e.lat <= 39, `lat out of range: ${e.lat}`);
      assert.ok(e.lng >= 124 && e.lng <= 132, `lng out of range: ${e.lng}`);
    }
  }
});

// Lightweight DOM stub so ticker tests require zero external packages (no jsdom needed).
function createDomStub(lang = 'ko') {
  class Element {
    constructor(tag) {
      this.tagName = tag.toUpperCase();
      this.id = '';
      this.className = '';
      this.children = [];
      this.attributes = {};
      this.style = {
        setProperty(k, v) { this[k] = v; }
      };
      this._text = '';
      this._html = '';
      const self = this;
      this.classList = {
        _set() { return new Set(self.className.split(/\s+/).filter(Boolean)); },
        add(c) { const s = this._set(); s.add(c); self.className = Array.from(s).join(' '); },
        remove(c) { const s = this._set(); s.delete(c); self.className = Array.from(s).join(' '); },
        toggle(c) { const s = this._set(); const has = s.has(c); if (has) s.delete(c); else s.add(c); self.className = Array.from(s).join(' '); return !has; },
        contains(c) { return this._set().has(c); }
      };
    }
    set textContent(val) {
      this._text = String(val == null ? '' : val);
      this.children = [];
    }
    get textContent() { return this._text; }
    set innerHTML(val) {
      this._html = val;
      if (val.includes('ge-track')) {
        this.children = [];
        const label = new Element('span'); label.className = 'ge-label';
        const view = new Element('div'); view.className = 'ge-view';
        const track = new Element('div'); track.className = 'ge-track';
        view.appendChild(track);
        const btn = new Element('button');
        this.appendChild(label); this.appendChild(view); this.appendChild(btn);
      }
    }
    get innerHTML() { return this._html; }
    appendChild(child) {
      if (child) this.children.push(child);
      return child;
    }
    insertBefore(newNode, refNode) {
      const idx = this.children.indexOf(refNode);
      if (idx >= 0) this.children.splice(idx, 0, newNode);
      else this.children.push(newNode);
      return newNode;
    }
    setAttribute(k, v) { this.attributes[k] = String(v); }
    getAttribute(k) { return this.attributes[k]; }
    querySelector(sel) {
      if (sel.startsWith('.')) {
        const cls = sel.slice(1);
        for (const c of this.children) {
          if (c.classList && c.classList.contains(cls)) return c;
          const deep = c.querySelector && c.querySelector(sel);
          if (deep) return deep;
        }
      } else {
        const tag = sel.toUpperCase();
        for (const c of this.children) {
          if (c.tagName === tag) return c;
          const deep = c.querySelector && c.querySelector(sel);
          if (deep) return deep;
        }
      }
      return null;
    }
  }

  const head = new Element('head');
  const body = new Element('body');
  const docEl = new Element('html');
  docEl.lang = lang;
  const byId = new Map();
  const origAppend = body.appendChild.bind(body);
  body.appendChild = child => {
    if (child && child.id) byId.set(child.id, child);
    return origAppend(child);
  };
  let langObserver = null;
  const document = {
    readyState: 'complete',
    documentElement: docEl,
    head,
    body,
    createElement: tag => new Element(tag),
    createTextNode: text => ({ textContent: String(text) }),
    getElementById: id => byId.get(id) || null,
    addEventListener() {}
  };
  return {
    document,
    byId,
    MutationObserver: function (cb) {
      langObserver = cb;
      this.observe = () => {};
    },
    setLang(next) {
      docEl.lang = next;
      if (langObserver) langObserver();
    }
  };
}

test('company-ticker filters bottom events strictly to active events within 1km and keeps left/right tickers intact', async () => {
  const source = fs.readFileSync(path.join(ROOT, 'features', 'company', 'company-ticker.js'), 'utf8');
  const stub = createDomStub('ko');

  const sampleNationwide = {
    events: [
      {
        id: 'near-500',
        kind: 'exhibition',
        names: { ko: '시청 근처 전시', en: 'City Hall Exhibition' },
        lat: 37.5698,
        lng: 126.976862,
        start: '2026-12-20',
        end: '2026-12-30',
        source: 'https://example.com/near-500'
      },
      {
        id: 'near-150',
        kind: 'popup',
        names: { ko: '광장 팝업', en: 'Plaza Pop-up' },
        lat: 37.5665,
        lng: 126.9772,
        start: '2026-12-25',
        end: '2026-12-29',
        source: 'https://example.com/near-150'
      },
      {
        id: 'far-1200',
        kind: 'festival',
        names: { ko: '멀리 있는 축제', en: 'Far Festival' },
        lat: 37.5775,
        lng: 126.976862,
        start: '2026-12-20',
        end: '2026-12-30',
        source: 'https://example.com/far'
      },
      {
        id: 'future-near',
        kind: 'popup',
        names: { ko: '예정 팝업', en: 'Upcoming Pop-up' },
        lat: 37.566,
        lng: 126.977,
        start: '2027-01-05',
        end: '2027-01-10',
        source: 'https://example.com/future'
      },
      {
        id: 'expired-near',
        kind: 'market',
        names: { ko: '종료 마켓', en: 'Ended Market' },
        lat: 37.566,
        lng: 126.977,
        start: '2026-12-01',
        end: '2026-12-20',
        source: 'https://example.com/expired'
      }
    ]
  };

  // Fixed UTC timestamp corresponding to 2026-12-28 in KST
  const fixedNow = Date.parse('2026-12-28T03:00:00Z');
  const FakeDate = class extends Date {
    constructor(...args) { super(...(args.length ? args : [fixedNow])); }
    static now() { return fixedNow; }
  };

  const context = {
    window: { addEventListener() {} },
    document: stub.document,
    MutationObserver: stub.MutationObserver,
    Intl,
    Date: FakeDate,
    URL,
    innerHeight: 900,
    setInterval: () => 0,
    console,
    currentPos: { lat: 37.565704, lng: 126.976862 },
    fetch: async url => ({
      ok: true,
      json: async () => url.includes('nationwide-events.json') ? sampleNationwide : { events: [] }
    })
  };
  context.window.document = stub.document;
  vm.runInNewContext(source, context);
  await new Promise(resolve => setTimeout(resolve, 20));

  // Left and right tickers remain intact
  assert.ok(stub.byId.get('giloa-edge-global'));
  assert.ok(stub.byId.get('giloa-edge-local'));
  const bottom = stub.byId.get('giloa-edge-events');
  assert.ok(bottom);
  assert.equal(bottom.classList.contains('ge-empty'), false);

  const track = bottom.querySelector('.ge-track');
  assert.equal(track.children.length, 2); // primary group + clone for seamless rightward scroll
  const firstGroup = track.children[0];
  assert.equal(firstGroup.children.length, 2); // only near-150 and near-500
  assert.ok(firstGroup.children[0].textContent.includes('[팝업] 광장 팝업'));
  assert.ok(firstGroup.children[1].textContent.includes('[전시] 시청 근처 전시'));

  // Language switch updates category labels & names
  stub.setLang('en');
  assert.ok(bottom.querySelector('.ge-track').children[0].children[0].textContent.includes('[Pop-up] Plaza Pop-up'));
  stub.setLang('ja');
  assert.ok(bottom.querySelector('.ge-track').children[0].children[0].textContent.includes('[ポップアップ]'));
  stub.setLang('zh');
  assert.ok(bottom.querySelector('.ge-track').children[0].children[0].textContent.includes('[快闪]'));

  // Pure helper boundary check: 950m included, 1050m excluded
  const api = context.window.GiloaNearbyEvents;
  assert.equal(api.kstToday(new Date('2026-12-27T15:00:00Z')), '2026-12-28');
  const filtered = api.filterNearbyActive([
    { id: 'in', names: { ko: '안' }, lat: 37.5742, lng: 126.976862, start: '2026-12-28', end: '2026-12-28', source: 'https://example.com/in' },
    { id: 'out', names: { ko: '밖' }, lat: 37.5752, lng: 126.976862, start: '2026-12-28', end: '2026-12-28', source: 'https://example.com/out' }
  ], { lat: 37.565704, lng: 126.976862 }, '2026-12-28', 1000);
  const filteredIds = Array.from(filtered.map(x => x.event.id));
  assert.deepEqual(filteredIds, ['in']);
});

test('company-ticker shows localized waiting and empty messages without breaking', async () => {
  const source = fs.readFileSync(path.join(ROOT, 'features', 'company', 'company-ticker.js'), 'utf8');
  const stub = createDomStub('ko');
  const context = {
    window: { addEventListener() {} },
    document: stub.document,
    MutationObserver: stub.MutationObserver,
    Intl,
    Date,
    URL,
    innerHeight: 900,
    setInterval: () => 0,
    console,
    fetch: async () => ({ ok: true, json: async () => ({ events: [] }) })
  };
  vm.runInNewContext(source, context);
  await new Promise(resolve => setTimeout(resolve, 20));

  const bottom = stub.byId.get('giloa-edge-events');
  assert.equal(bottom.classList.contains('ge-empty'), true);
  assert.ok(bottom.querySelector('.ge-track').children[0].textContent.includes('현재 위치 확인 중'));

  // With position but no active events within 1km
  const stub2 = createDomStub('ko');
  const context2 = {
    window: { addEventListener() {} },
    document: stub2.document,
    MutationObserver: stub2.MutationObserver,
    Intl,
    Date,
    URL,
    innerHeight: 900,
    setInterval: () => 0,
    console,
    currentPos: { lat: 33.4996, lng: 126.5312 },
    fetch: async () => ({ ok: true, json: async () => ({ events: [] }) })
  };
  vm.runInNewContext(source, context2);
  await new Promise(resolve => setTimeout(resolve, 20));
  const bottom2 = stub2.byId.get('giloa-edge-events');
  assert.equal(bottom2.classList.contains('ge-empty'), true);
  assert.ok(bottom2.querySelector('.ge-track').children[0].textContent.includes('반경 1km 내 진행 중인 행사 없음'));
});

test('company-ticker follows visible map center on moveend and falls back to currentPos when map is absent', async () => {
  const source = fs.readFileSync(path.join(ROOT, 'features', 'company', 'company-ticker.js'), 'utf8');
  const stub = createDomStub('ko');
  let center = { lat: 37.565704, lng: 126.976862 };
  const handlers = {};
  const fakeMap = {
    getCenter: () => center,
    on: (ev, fn) => { handlers[ev] = fn; }
  };
  const fixedNow = Date.parse('2026-12-28T03:00:00Z');
  const FakeDate = class extends Date {
    constructor(...args) { super(...(args.length ? args : [fixedNow])); }
    static now() { return fixedNow; }
  };
  const sample = {
    events: [
      {
        id: 'plaza',
        kind: 'festival',
        names: { ko: '서울광장 스케이트장' },
        lat: 37.565704,
        lng: 126.976862,
        start: '2026-12-18',
        end: '2027-02-09',
        source: 'https://plaza.seoul.go.kr/archives/18954'
      },
      {
        id: 'songpa',
        kind: 'popup',
        names: { ko: '서울책보고 겨울 팝업' },
        lat: 37.522028,
        lng: 127.103847,
        start: '2026-12-08',
        end: '2027-02-28',
        source: 'https://example.com/songpa'
      }
    ]
  };
  const context = {
    window: { addEventListener() {}, giloaMapBootstrap: fakeMap },
    document: stub.document,
    MutationObserver: stub.MutationObserver,
    Intl,
    Date: FakeDate,
    URL,
    innerHeight: 900,
    setInterval: () => 0,
    console,
    // Even if GPS is in Jeju, map center (Seoul Plaza) drives the bottom ticker.
    currentPos: { lat: 33.4996, lng: 126.5312 },
    fetch: async url => ({
      ok: true,
      json: async () => url.includes('nationwide-events.json') ? sample : { events: [] }
    })
  };
  vm.runInNewContext(source, context);
  await new Promise(resolve => setTimeout(resolve, 20));

  const bottom = stub.byId.get('giloa-edge-events');
  assert.equal(bottom.classList.contains('ge-empty'), false);
  assert.ok(bottom.querySelector('.ge-track').children[0].children[0].textContent.includes('서울광장 스케이트장'));
  assert.equal(typeof handlers.moveend, 'function');

  // Pan map to Songpa -> moveend immediately switches ticker events
  center = { lat: 37.522028, lng: 127.103847 };
  handlers.moveend();
  assert.equal(bottom.classList.contains('ge-empty'), false);
  assert.ok(bottom.querySelector('.ge-track').children[0].children[0].textContent.includes('서울책보고 겨울 팝업'));

  // Pan map to empty area -> shows empty message
  center = { lat: 33.4996, lng: 126.5312 };
  handlers.moveend();
  assert.equal(bottom.classList.contains('ge-empty'), true);
  assert.ok(bottom.querySelector('.ge-track').children[0].textContent.includes('반경 1km 내 진행 중인 행사 없음'));
});
