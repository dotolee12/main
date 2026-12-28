/**
 * GILOA daily nationwide event collector.
 * Reads API keys ONLY from process.env (never from config.js).
 * Writes data/nationwide-events.json and updates data/event-geocode-cache.json.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getKstToday,
  normalizeDate,
  validateKoreaCoords,
  deduplicateEvents,
  classifyEventKind
} from './events-dedup.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const POPUP_PATH = path.join(ROOT, 'data', 'popup-stores.json');
const CACHE_PATH = path.join(ROOT, 'data', 'event-geocode-cache.json');
const OUTPUT_PATH = path.join(ROOT, 'data', 'nationwide-events.json');
const REQUEST_TIMEOUT_MS = 15000;

function stripTags(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

function xmlTag(block, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i');
  const m = String(block || '').match(re);
  return m ? stripTags(m[1]) : '';
}

function xmlBlocks(xml, tag) {
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>[\\s\\S]*?</${tag}>`, 'gi');
  return String(xml || '').match(re) || [];
}

function toHttpsUrl(raw, fallback = '') {
  const candidates = [raw, fallback];
  for (const c of candidates) {
    if (!c || typeof c !== 'string') continue;
    const trimmed = c.trim();
    const match = trimmed.match(/https?:\/\/[^\s"'<>]+/i);
    const urlStr = match ? match[0] : trimmed;
    try {
      const u = new URL(urlStr);
      if (u.protocol === 'http:') u.protocol = 'https:';
      if (u.protocol === 'https:' && !u.username && !u.password) return u.href;
    } catch {
      // try next
    }
  }
  return '';
}

async function fetchWithTimeout(url, options = {}) {
  return fetch(url, {
    ...options,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
  });
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function loadJsonFile(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8'));
  } catch {
    return fallback;
  }
}

function addDaysIso(iso, days) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// 1. Local curated popup-stores.json (read-only)
async function collectPopupStores(today) {
  if (!fs.existsSync(POPUP_PATH)) {
    return { source: 'popup-stores', status: 'skipped', reason: 'file missing', items: [] };
  }
  const data = JSON.parse(fs.readFileSync(POPUP_PATH, 'utf8'));
  const events = Array.isArray(data.events) ? data.events : [];
  const items = events.map(e => ({
    id: e.id,
    kind: e.kind === 'plaza-event' ? 'event' : classifyEventKind(e.kind || 'popup', e.names?.ko || e.names?.en),
    rawKind: e.kind || 'popup',
    names: e.names || {},
    address: e.address || '',
    place: e.floor || '',
    floor: e.floor || '',
    start: e.start,
    end: e.end,
    hours: e.hours || '',
    source: e.source,
    publisher: e.publisher || '',
    checkedAt: e.checkedAt || data.checkedAt || today,
    provider: 'popup-stores'
  }));
  return { source: 'popup-stores', status: 'ok', count: items.length, items };
}

// 2. Korea Tourism Organization TourAPI (searchFestival2 -> fallback searchFestival1)
async function collectTourApi(today) {
  const key = process.env.TOUR_API_KEY;
  if (!key) return { source: 'tour-api', status: 'skipped', reason: 'TOUR_API_KEY missing', items: [] };
  const startParam = today.replace(/-/g, '');
  const endParam = addDaysIso(today, 90).replace(/-/g, '');
  const endpoints = [
    'https://apis.data.go.kr/B551011/KorService2/searchFestival2',
    'https://apis.data.go.kr/B551011/KorService1/searchFestival1'
  ];
  let lastErr = '';
  for (const base of endpoints) {
    try {
      const items = [];
      for (let pageNo = 1; pageNo <= 5; pageNo++) {
        const params = new URLSearchParams({
          serviceKey: key,
          MobileOS: 'ETC',
          MobileApp: 'GILOA',
          _type: 'json',
          eventStartDate: startParam,
          eventEndDate: endParam,
          numOfRows: '100',
          pageNo: String(pageNo)
        });
        const res = await fetchWithTimeout(`${base}?${params.toString()}`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        const body = json?.response?.body;
        const rows = body?.items?.item;
        const list = Array.isArray(rows) ? rows : (rows ? [rows] : []);
        for (const r of list) {
          const coords = validateKoreaCoords(r.mapy, r.mapx);
          const url = toHttpsUrl(
            r.homepage,
            r.contentid ? `https://korean.visitkorea.or.kr/detail/fes_detail.do?cotid=${encodeURIComponent(r.contentid)}` : 'https://korean.visitkorea.or.kr/'
          );
          if (!url) continue;
          items.push({
            names: { ko: r.title || '' },
            address: [r.addr1, r.addr2].filter(Boolean).join(' ').trim(),
            place: r.eventplace || '',
            lat: coords?.lat ?? null,
            lng: coords?.lng ?? null,
            start: r.eventstartdate,
            end: r.eventenddate || r.eventstartdate,
            source: url,
            publisher: '한국관광공사 TourAPI',
            checkedAt: today,
            provider: 'tour-api'
          });
        }
        const total = Number(body?.totalCount || 0);
        if (list.length < 100 || pageNo * 100 >= total) break;
      }
      return { source: 'tour-api', status: 'ok', count: items.length, items };
    } catch (err) {
      lastErr = err.message;
    }
  }
  return { source: 'tour-api', status: 'error', reason: lastErr, items: [] };
}

// 3. Nationwide Public Cultural Festival Standard Data (data.go.kr)
async function collectPublicFestival(today) {
  const key = process.env.DATA_GO_KR_API_KEY || process.env.TOUR_API_KEY;
  if (!key) return { source: 'public-festival', status: 'skipped', reason: 'DATA_GO_KR_API_KEY missing', items: [] };
  const items = [];
  for (let pageNo = 1; pageNo <= 5; pageNo++) {
    const params = new URLSearchParams({
      serviceKey: key,
      pageNo: String(pageNo),
      numOfRows: '200',
      type: 'json'
    });
    const res = await fetchWithTimeout(`https://api.data.go.kr/openapi/tn_pubr_public_cltur_fstvl_api?${params.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const body = json?.response?.body;
    const rows = body?.items;
    const list = Array.isArray(rows) ? rows : (rows?.item ? (Array.isArray(rows.item) ? rows.item : [rows.item]) : []);
    for (const r of list) {
      const url = toHttpsUrl(r.homepageUrl, 'https://www.data.go.kr/data/15013104/standard.do');
      if (!url) continue;
      const coords = validateKoreaCoords(r.latitude, r.longitude);
      items.push({
        names: { ko: r.fstvlNm || '' },
        description: r.fstvlCo || '',
        rawKind: 'festival',
        address: r.rdnmadr || r.lnmadr || '',
        place: r.opar || '',
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        start: r.fstvlStartDate,
        end: r.fstvlEndDate || r.fstvlStartDate,
        source: url,
        publisher: r.mnnstNm || r.auspcInsttNm || '전국문화축제표준데이터',
        checkedAt: normalizeDate(r.referenceDate) || today,
        provider: 'public-festival'
      });
    }
    const total = Number(body?.totalCount || 0);
    if (list.length < 200 || (total > 0 && pageNo * 200 >= total)) break;
  }
  return { source: 'public-festival', status: 'ok', count: items.length, items };
}

// 4. Culture Portal (KCISA) period2 API (JSON or XML)
async function collectCulturePortal(today) {
  const key = process.env.CULTURE_API_KEY || process.env.DATA_GO_KR_API_KEY || process.env.TOUR_API_KEY;
  if (!key) return { source: 'culture-portal', status: 'skipped', reason: 'CULTURE_API_KEY missing', items: [] };
  const from = today.replace(/-/g, '');
  const to = addDaysIso(today, 90).replace(/-/g, '');
  const items = [];
  for (let pageNo = 1; pageNo <= 3; pageNo++) {
    const params = new URLSearchParams({
      serviceKey: key,
      from,
      to,
      cPage: String(pageNo),
      rows: '100',
      PageNo: String(pageNo),
      numOfrows: '100'
    });
    const res = await fetchWithTimeout(`https://apis.data.go.kr/B553457/cultureinfo/period2?${params.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    let list = [];
    if (text.trim().startsWith('{')) {
      const json = JSON.parse(text);
      const rawItems = json?.response?.body?.items?.item;
      list = Array.isArray(rawItems) ? rawItems : (rawItems ? [rawItems] : []);
    } else {
      list = xmlBlocks(text, 'item').map(block => ({
        title: xmlTag(block, 'title'),
        startDate: xmlTag(block, 'startDate'),
        endDate: xmlTag(block, 'endDate'),
        place: xmlTag(block, 'place'),
        realmName: xmlTag(block, 'realmName'),
        area: xmlTag(block, 'area'),
        sigungu: xmlTag(block, 'sigungu'),
        gpsX: xmlTag(block, 'gpsX'),
        gpsY: xmlTag(block, 'gpsY'),
        seq: xmlTag(block, 'seq'),
        url: xmlTag(block, 'url')
      }));
    }
    for (const r of list) {
      const coords = validateKoreaCoords(r.gpsY, r.gpsX);
      const url = toHttpsUrl(
        r.url,
        r.seq ? `https://www.culture.go.kr/perform/performView.do?seq=${encodeURIComponent(r.seq)}` : 'https://www.culture.go.kr/'
      );
      if (!url) continue;
      items.push({
        names: { ko: stripTags(r.title || '') },
        rawKind: r.realmName || '',
        address: [r.area, r.sigungu, r.place].filter(Boolean).join(' ').trim(),
        place: r.place || '',
        sido: r.area || '',
        sigungu: r.sigungu || '',
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        start: r.startDate,
        end: r.endDate || r.startDate,
        source: url,
        publisher: '한국문화정보원 문화포털',
        checkedAt: today,
        provider: 'culture-portal'
      });
    }
    if (list.length < 100) break;
  }
  return { source: 'culture-portal', status: 'ok', count: items.length, items };
}

// 5. Seoul Open Data culturalEventInfo
async function collectSeoulOpenData(today) {
  const key = process.env.SEOUL_OPEN_API_KEY;
  if (!key) return { source: 'seoul-open-data', status: 'skipped', reason: 'SEOUL_OPEN_API_KEY missing', items: [] };
  const items = [];
  for (let startIdx = 1; startIdx <= 3001; startIdx += 1000) {
    const endIdx = startIdx + 999;
    const url = `http://openapi.seoul.go.kr:8088/${encodeURIComponent(key)}/json/culturalEventInfo/${startIdx}/${endIdx}/`;
    const res = await fetchWithTimeout(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const block = json?.culturalEventInfo;
    const rows = Array.isArray(block?.row) ? block.row : [];
    for (const r of rows) {
      const coords = validateKoreaCoords(r.LAT, r.LOT);
      const link = toHttpsUrl(r.ORG_LINK || r.HMPG_ADDR, 'https://culture.seoul.go.kr/');
      if (!link) continue;
      items.push({
        names: { ko: r.TITLE || '' },
        rawKind: r.CODENAME || '',
        address: ['서울', r.GUNAME, r.PLACE].filter(Boolean).join(' ').trim(),
        place: r.PLACE || '',
        sido: '서울',
        sigungu: r.GUNAME || '',
        lat: coords?.lat ?? null,
        lng: coords?.lng ?? null,
        start: r.STRTDATE,
        end: r.END_DATE || r.STRTDATE,
        source: link,
        publisher: r.ORG_NAME || '서울열린데이터광장',
        checkedAt: today,
        provider: 'seoul-open-data'
      });
    }
    const total = Number(block?.list_total_count || 0);
    if (rows.length < 1000 || endIdx >= total) break;
  }
  return { source: 'seoul-open-data', status: 'ok', count: items.length, items };
}

// 6. Gyeonggi Data Dream GGCULTUREVENTSTUS
async function collectGyeonggiOpenData(today) {
  const key = process.env.GG_OPEN_API_KEY;
  if (!key) return { source: 'gg-open-data', status: 'skipped', reason: 'GG_OPEN_API_KEY missing', items: [] };
  const items = [];
  for (let pIndex = 1; pIndex <= 3; pIndex++) {
    const params = new URLSearchParams({
      KEY: key,
      Type: 'json',
      pIndex: String(pIndex),
      pSize: '500'
    });
    const res = await fetchWithTimeout(`https://openapi.gg.go.kr/GGCULTUREVENTSTUS?${params.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const list = json?.GGCULTUREVENTSTUS;
    const rows = Array.isArray(list) ? (list.find(x => Array.isArray(x.row))?.row || []) : [];
    for (const r of rows) {
      const link = toHttpsUrl(r.URL || r.HMPG_ADDR, 'https://data.gg.go.kr/');
      if (!link) continue;
      items.push({
        names: { ko: r.TITLE || r.EVENT_NM || '' },
        rawKind: r.CATEGORY_NM || '',
        address: ['경기', r.INST_NM || r.SIGUN_NM, r.EVENT_PLC || ''].filter(Boolean).join(' ').trim(),
        place: r.EVENT_PLC || r.INST_NM || '',
        sido: '경기',
        sigungu: r.SIGUN_NM || '',
        start: r.BEGIN_DE || r.EVENT_BGNG_YMD,
        end: r.END_DE || r.EVENT_END_YMD || r.BEGIN_DE,
        source: link,
        publisher: r.INST_NM || '경기데이터드림',
        checkedAt: today,
        provider: 'gg-open-data'
      });
    }
    if (rows.length < 500) break;
  }
  return { source: 'gg-open-data', status: 'ok', count: items.length, items };
}

// 7. KOPIS Performing Arts Open API (XML)
async function collectKopis(today) {
  const key = process.env.KOPIS_API_KEY;
  if (!key) return { source: 'kopis', status: 'skipped', reason: 'KOPIS_API_KEY missing', items: [] };
  const stdate = today.replace(/-/g, '');
  const eddate = addDaysIso(today, 30).replace(/-/g, '');
  const params = new URLSearchParams({
    service: key,
    stdate,
    eddate,
    cpage: '1',
    rows: '100',
    prfstate: '02'
  });
  const res = await fetchWithTimeout(`https://www.kopis.or.kr/openApi/restful/pblprfr?${params.toString()}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const xml = await res.text();
  const blocks = xmlBlocks(xml, 'db');
  const items = [];
  for (const b of blocks) {
    const id = xmlTag(b, 'mt20id');
    const title = xmlTag(b, 'prfnm');
    const place = xmlTag(b, 'fcltynm');
    const area = xmlTag(b, 'area');
    const start = xmlTag(b, 'prfpdfrom');
    const end = xmlTag(b, 'prfpdto');
    const genrenm = xmlTag(b, 'genrenm');
    if (!title || !start) continue;
    items.push({
      names: { ko: title },
      rawKind: genrenm || '공연',
      address: [area, place].filter(Boolean).join(' ').trim(),
      place,
      sido: area || '',
      start,
      end: end || start,
      source: id
        ? `https://www.kopis.or.kr/por/db/pblprfr/pblprfrView.do?menuId=MNU_00020&mt20Id=${encodeURIComponent(id)}`
        : 'https://www.kopis.or.kr/',
      publisher: 'KOPIS 공연예술통합전산망',
      checkedAt: today,
      provider: 'kopis'
    });
  }
  return { source: 'kopis', status: 'ok', count: items.length, items };
}

// 8. Bizinfo (기업마당) seminar / exhibition / fair API
async function collectBizinfo(today) {
  const key = process.env.BIZINFO_API_KEY;
  if (!key) return { source: 'bizinfo', status: 'skipped', reason: 'BIZINFO_API_KEY missing', items: [] };
  const params = new URLSearchParams({
    crtfcKey: key,
    dataType: 'json',
    searchCnt: '100',
    hashtags: '행사'
  });
  const res = await fetchWithTimeout(`https://www.bizinfo.go.kr/uss/rss/bizinfoApi.do?${params.toString()}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  const rows = Array.isArray(json?.jsonArray) ? json.jsonArray : [];
  const items = [];
  for (const r of rows) {
    const period = String(r.reqstBeginEndDe || '');
    const parts = period.split('~');
    const start = normalizeDate(parts[0]);
    const end = normalizeDate(parts[1] || parts[0]);
    if (!start || !end) continue;
    const url = toHttpsUrl(r.pblancUrl, 'https://www.bizinfo.go.kr/');
    if (!url) continue;
    items.push({
      names: { ko: stripTags(r.pblancNm || '') },
      rawKind: '박람회',
      address: String(r.jrsdInsttNm || '').trim(),
      place: String(r.excInsttNm || '').trim(),
      start,
      end,
      source: url,
      publisher: r.jrsdInsttNm || '기업마당',
      checkedAt: today,
      provider: 'bizinfo'
    });
  }
  return { source: 'bizinfo', status: 'ok', count: items.length, items };
}

// 9. Optional Naver News Search API for pop-up / flea-market candidates
async function collectNaverSearch(today) {
  const clientId = process.env.NAVER_CLIENT_ID;
  const clientSecret = process.env.NAVER_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return { source: 'naver-search', status: 'skipped', reason: 'NAVER_CLIENT_ID/SECRET missing', items: [] };
  }
  const queries = ['팝업스토어 오픈', '플리마켓 일정'];
  const items = [];
  const year = today.slice(0, 4);
  for (const q of queries) {
    const params = new URLSearchParams({ query: q, display: '30', sort: 'date' });
    const res = await fetchWithTimeout(`https://openapi.naver.com/v1/search/news.json?${params.toString()}`, {
      headers: {
        'X-Naver-Client-Id': clientId,
        'X-Naver-Client-Secret': clientSecret
      }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const rows = Array.isArray(json?.items) ? json.items : [];
    for (const r of rows) {
      const title = stripTags(r.title || '');
      const desc = stripTags(r.description || '');
      const text = `${title} ${desc}`;
      const rangeMatch =
        text.match(/(\d{4}[-./]\d{1,2}[-./]\d{1,2})\s*[~–-]\s*(\d{4}[-./]\d{1,2}[-./]\d{1,2})/) ||
        text.match(/(\d{1,2})월\s*(\d{1,2})일\s*[~–-]\s*(\d{1,2})월\s*(\d{1,2})일/);
      if (!rangeMatch) continue;
      const start = rangeMatch.length === 3
        ? normalizeDate(rangeMatch[1])
        : normalizeDate(`${year}-${rangeMatch[1]}-${rangeMatch[2]}`);
      const end = rangeMatch.length === 3
        ? normalizeDate(rangeMatch[2])
        : normalizeDate(`${year}-${rangeMatch[3]}-${rangeMatch[4]}`);
      if (!start || !end || end < today) continue;
      const addrMatch = text.match(/(서울|부산|대구|인천|광주|대전|울산|세종|경기|강원|충북|충남|전북|전남|경북|경남|제주)\s*[가-힣]+[구시군]/);
      if (!addrMatch) continue;
      const link = toHttpsUrl(r.originallink || r.link);
      if (!link) continue;
      items.push({
        names: { ko: title },
        description: desc,
        rawKind: q.includes('팝업') ? 'popup' : 'market',
        address: addrMatch[0],
        start,
        end,
        source: link,
        publisher: '네이버 뉴스 검색',
        checkedAt: today,
        provider: 'naver-search'
      });
    }
    await sleep(150);
  }
  return { source: 'naver-search', status: 'ok', count: items.length, items };
}

async function geocodeAddressKakao(query, restKey) {
  const params = new URLSearchParams({ query });
  const res = await fetchWithTimeout(`https://dapi.kakao.com/v2/local/search/address.json?${params.toString()}`, {
    headers: { Authorization: `KakaoAK ${restKey}` }
  });
  if (!res.ok) return null;
  const json = await res.json();
  const doc = json?.documents?.[0];
  if (!doc) return null;
  return validateKoreaCoords(doc.y, doc.x);
}

async function applyGeocoding(events, cache) {
  const restKey = process.env.KAKAO_REST_API_KEY;
  let newLookups = 0;
  for (const e of events) {
    if (e.lat != null && e.lng != null) continue;
    const key = String(e.address || '').trim();
    if (!key) continue;
    const cached = cache[key];
    if (cached) {
      const valid = validateKoreaCoords(cached.lat, cached.lng);
      if (valid) {
        e.lat = valid.lat;
        e.lng = valid.lng;
      }
      continue;
    }
    if (!restKey || newLookups >= 120) continue;
    try {
      const coords = await geocodeAddressKakao(key, restKey);
      newLookups++;
      if (coords) {
        e.lat = coords.lat;
        e.lng = coords.lng;
        cache[key] = coords;
      }
      await sleep(120);
    } catch {
      // Leave un-geocoded; never fabricate coordinates.
    }
  }
  return newLookups;
}

async function main() {
  const today = getKstToday();
  const cache = loadJsonFile(CACHE_PATH, {});
  const collectors = [
    collectPopupStores,
    collectTourApi,
    collectPublicFestival,
    collectCulturePortal,
    collectSeoulOpenData,
    collectGyeonggiOpenData,
    collectKopis,
    collectBizinfo,
    collectNaverSearch
  ];

  const sourceReports = [];
  const rawEvents = [];

  for (const fn of collectors) {
    try {
      const report = await fn(today);
      const { items, ...meta } = report;
      sourceReports.push(meta);
      rawEvents.push(...(items || []));
      console.log(`[events] ${meta.source}: ${meta.status}` + (meta.count != null ? ` (${meta.count})` : '') + (meta.reason ? ` — ${meta.reason}` : ''));
    } catch (err) {
      const name = fn.name.replace(/^collect/, '').toLowerCase();
      sourceReports.push({ source: name, status: 'error', reason: err.message });
      console.warn(`[events] ${name}: error — ${err.message}`);
    }
  }

  // Apply cached coordinates before deduplication so spatial matching works across sources.
  for (const item of rawEvents) {
    if (item.lat != null && item.lng != null) continue;
    const cached = cache[String(item.address || '').trim()];
    if (!cached) continue;
    const valid = validateKoreaCoords(cached.lat, cached.lng);
    if (valid) {
      item.lat = valid.lat;
      item.lng = valid.lng;
    }
  }

  const firstPass = deduplicateEvents(rawEvents, today);
  const newLookups = await applyGeocoding(firstPass.events, cache);
  const finalResult = newLookups > 0 ? deduplicateEvents(firstPass.events, today) : firstPass;

  // Keep raw/valid counts from the full collection run.
  finalResult.stats.rawCount = firstPass.stats.rawCount;
  finalResult.stats.validCount = firstPass.stats.validCount;
  finalResult.stats.mergedCount = firstPass.stats.validCount - finalResult.stats.dedupedCount;

  const output = {
    schemaVersion: 1,
    updatedAt: new Date().toISOString(),
    todayKst: today,
    sources: sourceReports,
    stats: finalResult.stats,
    events: finalResult.events
  };

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2) + '\n', 'utf8');
  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(`[events] wrote ${OUTPUT_PATH} (${output.stats.dedupedCount} events, ${output.stats.geocodedCount} geocoded, ${output.stats.mergedCount} merged)`);
}

main().catch(err => {
  console.error('[events] fatal:', err);
  process.exitCode = 1;
});
