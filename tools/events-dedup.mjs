/**
 * GILOA nationwide event normalization & deduplication helpers.
 * Zero external dependencies (Node 20+ ESM).
 */
import crypto from 'node:crypto';

export const SOURCE_PRIORITY = [
  'popup-stores',
  'seoul-open-data',
  'gg-open-data',
  'kopis',
  'culture-portal',
  'tour-api',
  'public-festival',
  'bizinfo',
  'naver-search'
];

const SIDO_MAP = [
  [/^(서울특별시|서울시|서울)/, '서울'],
  [/^(부산광역시|부산시|부산)/, '부산'],
  [/^(대구광역시|대구시|대구)/, '대구'],
  [/^(인천광역시|인천시|인천)/, '인천'],
  [/^(광주광역시|광주시|광주)/, '광주'],
  [/^(대전광역시|대전시|대전)/, '대전'],
  [/^(울산광역시|울산시|울산)/, '울산'],
  [/^(세종특별자치시|세종시|세종)/, '세종'],
  [/^(경기도|경기)/, '경기'],
  [/^(강원특별자치도|강원도|강원)/, '강원'],
  [/^(충청북도|충북)/, '충북'],
  [/^(충청남도|충남)/, '충남'],
  [/^(전북특별자치도|전라북도|전북)/, '전북'],
  [/^(전라남도|전남)/, '전남'],
  [/^(경상북도|경북)/, '경북'],
  [/^(경상남도|경남)/, '경남'],
  [/^(제주특별자치도|제주도|제주)/, '제주']
];

export function getKstToday(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date);
}

function isValidIsoDate(year, month, day) {
  if (year < 2000 || year > 2100 || month < 1 || month > 12 || day < 1 || day > 31) return false;
  const d = new Date(Date.UTC(year, month - 1, day));
  return d.getUTCFullYear() === year && d.getUTCMonth() === month - 1 && d.getUTCDate() === day;
}

export function normalizeDate(raw) {
  if (raw == null) return null;
  const s = String(raw).trim();
  if (!s) return null;

  let m = s.match(/^(\d{4})(\d{2})(\d{2})(?:\D|$)/);
  if (m) {
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    return isValidIsoDate(y, mo, d) ? `${m[1]}-${m[2]}-${m[3]}` : null;
  }

  m = s.match(/(\d{4})\s*[-./년]\s*(\d{1,2})\s*[-./월]\s*(\d{1,2})/);
  if (m) {
    const y = Number(m[1]), mo = Number(m[2]), d = Number(m[3]);
    if (!isValidIsoDate(y, mo, d)) return null;
    return `${String(y).padStart(4, '0')}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }

  return null;
}

function round6(n) {
  return Math.round(n * 1e6) / 1e6;
}

export function validateKoreaCoords(lat, lng) {
  if (lat == null || lng == null || lat === '' || lng === '') return null;
  const a = Number(lat);
  const b = Number(lng);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  if (a >= 33 && a <= 39 && b >= 124 && b <= 132) {
    return { lat: round6(a), lng: round6(b) };
  }
  // Automatically fix swapped (lng, lat) order (e.g. Seoul Open Data LAT/LOT rows).
  if (a >= 124 && a <= 132 && b >= 33 && b <= 39) {
    return { lat: round6(b), lng: round6(a) };
  }
  return null;
}

export function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = deg => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function daysDiff(isoA, isoB) {
  const a = Date.parse(`${isoA}T00:00:00Z`);
  const b = Date.parse(`${isoB}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return Infinity;
  return Math.round((a - b) / 86400000);
}

export function normalizeEventTitle(title) {
  if (title == null) return '';
  let s = String(title).toLowerCase().trim();
  if (!s) return '';
  // Remove bracketed tags like [서울], (무료), 【2026】, <특별전>
  s = s.replace(/\[[^\]]*\]|\([^)]*\)|【[^】]*】|<[^>]*>/g, ' ');
  // Remove ordinal prefixes like 제12회, 제 3 회
  s = s.replace(/제\s*\d+\s*회/g, ' ');
  // Remove year tokens 2024-2030
  s = s.replace(/\b20(?:2[4-9]|30)\b/g, ' ');
  s = s.replace(/20(?:2[4-9]|30)(?=년|[^0-9]|$)/g, ' ');
  // Normalize common aliases before stripping whitespace/punctuation
  s = s
    .replace(/pop[\s-]*up\s*stores?/g, '팝업')
    .replace(/pop[\s-]*ups?/g, '팝업')
    .replace(/팝업\s*스토어/g, '팝업')
    .replace(/페스티벌|festival/g, '축제');
  // Strip punctuation, symbols, and whitespace
  const stripped = s.replace(/[^\p{L}\p{N}]+/gu, '');
  if (stripped) return stripped;
  return String(title).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
}

function bigrams(str) {
  const map = new Map();
  for (let i = 0; i < str.length - 1; i++) {
    const bg = str.slice(i, i + 2);
    map.set(bg, (map.get(bg) || 0) + 1);
  }
  return map;
}

export function titleSimilarity(normA, normB) {
  const a = String(normA || '');
  const b = String(normB || '');
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const ba = bigrams(a);
  const bb = bigrams(b);
  let overlap = 0;
  for (const [bg, count] of ba) {
    if (bb.has(bg)) overlap += Math.min(count, bb.get(bg));
  }
  return (2 * overlap) / (a.length - 1 + (b.length - 1));
}

export function normalizeRegion(address = '', sido = '', sigungu = '') {
  const rawAddr = String(address || '').trim();
  let normSido = '';
  for (const candidate of [String(sido || '').trim(), rawAddr]) {
    if (!candidate) continue;
    for (const [re, canonical] of SIDO_MAP) {
      if (re.test(candidate)) {
        normSido = canonical;
        break;
      }
    }
    if (normSido) break;
  }

  let normSigungu = String(sigungu || '').trim();
  if (!normSigungu && rawAddr) {
    const tokens = rawAddr.split(/\s+/);
    // Usually index 1 is 시/군/구; handle "세종특별자치시 XXX" gracefully.
    for (let i = 0; i < Math.min(tokens.length, 3); i++) {
      const tok = tokens[i];
      if (i === 0 && SIDO_MAP.some(([re]) => re.test(tok))) continue;
      if (/[구시군]$/.test(tok) && tok.length >= 2) {
        normSigungu = tok;
        break;
      }
    }
  }
  if (normSido === '세종' && !normSigungu) normSigungu = '세종';
  return { sido: normSido, sigungu: normSigungu };
}

export function classifyEventKind(rawKind = '', title = '', description = '') {
  const combined = `${rawKind || ''} ${title || ''} ${description || ''}`.toLowerCase();
  if (/팝업|pop[\s-]*up|plaza-event/.test(String(rawKind || '').toLowerCase())) {
    if (/plaza-event/.test(String(rawKind || '').toLowerCase())) return 'event';
    return 'popup';
  }
  if (/팝업|pop[\s-]*up/.test(`${title || ''}`.toLowerCase())) return 'popup';
  if (/플리마켓|프리마켓|야시장|벼룩시장|마켓|장터|flea\s*market/.test(combined)) return 'market';
  if (/박람회|페어|엑스포|컨퍼런스|세미나|포럼|심포지엄|전시회|expo|fair|conference|seminar/.test(combined)) return 'fair';
  if (/전시|미술관|박물관|갤러리|아트페어|exhibition|museum/.test(combined)) return 'exhibition';
  if (/공연|콘서트|뮤지컬|연극|음악회|오페라|국악|무용|발레|리사이틀|concert|musical|theater|theatre/.test(combined)) return 'performance';
  if (/축제|페스티벌|불꽃|등불|festival/.test(combined)) return 'festival';
  return 'event';
}

function sourceRank(provider) {
  const idx = SOURCE_PRIORITY.indexOf(provider);
  return idx === -1 ? SOURCE_PRIORITY.length : idx;
}

function normalizeHttpsUrl(raw) {
  if (!raw || typeof raw !== 'string') return '';
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'https:' || u.username || u.password) return '';
    return u.href;
  } catch {
    return '';
  }
}

export function areDuplicateEvents(a, b) {
  const normA = a._normTitle || normalizeEventTitle(a.names?.ko || a.names?.en || '');
  const normB = b._normTitle || normalizeEventTitle(b.names?.ko || b.names?.en || '');
  if (!normA || !normB) return false;

  const exactTitle = normA === normB;
  const includesTitle =
    Math.min(normA.length, normB.length) >= 4 &&
    (normA.includes(normB) || normB.includes(normA));
  const sim = exactTitle ? 1 : titleSimilarity(normA, normB);
  const titleMatch = exactTitle || includesTitle || sim >= 0.72;
  if (!titleMatch) return false;

  const startDiff = Math.abs(daysDiff(a.start, b.start));
  const rangesOverlap = a.start <= b.end && b.start <= a.end;
  const dateMatch = startDiff <= 1 || (exactTitle && rangesOverlap);
  if (!dateMatch) return false;

  const coordsA = validateKoreaCoords(a.lat, a.lng);
  const coordsB = validateKoreaCoords(b.lat, b.lng);
  if (coordsA && coordsB) {
    const dist = haversineMeters(coordsA.lat, coordsA.lng, coordsB.lat, coordsB.lng);
    return dist <= 500 || (exactTitle && dist <= 1500);
  }

  if (a.sido && b.sido && a.sido === b.sido) {
    if (a.sigungu && b.sigungu && a.sigungu === b.sigungu) return true;
    const placeA = normalizeEventTitle(a.place || a.floor || '');
    const placeB = normalizeEventTitle(b.place || b.floor || '');
    if (placeA && placeB && placeA === placeB) return true;
  }
  return false;
}

function getBestProvider(record) {
  const list = Array.isArray(record.providers) && record.providers.length
    ? record.providers
    : [record.provider || ''];
  return list.slice().sort((x, y) => sourceRank(x) - sourceRank(y))[0] || '';
}

export function mergeEventRecords(existing, incoming) {
  const existingBest = getBestProvider(existing);
  const incomingBest = getBestProvider(incoming);
  const existingIsPrimary = sourceRank(existingBest) <= sourceRank(incomingBest);
  const primary = existingIsPrimary ? existing : incoming;
  const secondary = existingIsPrimary ? incoming : existing;

  const names = Object.assign({}, secondary.names || {}, primary.names || {});
  const primaryCoords = validateKoreaCoords(primary.lat, primary.lng);
  const secondaryCoords = validateKoreaCoords(secondary.lat, secondary.lng);
  const coords = primaryCoords || secondaryCoords;

  const providers = Array.from(new Set([
    ...(Array.isArray(existing.providers) ? existing.providers : (existing.provider ? [existing.provider] : [])),
    ...(Array.isArray(incoming.providers) ? incoming.providers : (incoming.provider ? [incoming.provider] : []))
  ])).filter(Boolean).sort((x, y) => sourceRank(x) - sourceRank(y) || x.localeCompare(y));

  const checkedAt = [primary.checkedAt || '', secondary.checkedAt || ''].sort().pop() || '';
  const source = normalizeHttpsUrl(primary.source) || normalizeHttpsUrl(secondary.source);

  const merged = {
    id: primary.id || secondary.id || '',
    kind: primary.kind && primary.kind !== 'event' ? primary.kind : (secondary.kind || primary.kind || 'event'),
    names,
    address: primary.address || secondary.address || '',
    place: primary.place || secondary.place || '',
    floor: primary.floor || secondary.floor || '',
    sido: primary.sido || secondary.sido || '',
    sigungu: primary.sigungu || secondary.sigungu || '',
    lat: coords ? coords.lat : null,
    lng: coords ? coords.lng : null,
    start: primary.start || secondary.start,
    end: primary.end || secondary.end,
    hours: primary.hours || secondary.hours || '',
    source,
    publisher: primary.publisher || secondary.publisher || '',
    checkedAt,
    providers
  };
  if (primary._normTitle || secondary._normTitle) {
    merged._normTitle = primary._normTitle || secondary._normTitle;
  }
  return merged;
}

function normalizeRawEvent(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const start = normalizeDate(raw.start);
  const end = normalizeDate(raw.end || raw.start);
  if (!start || !end || start > end) return null;

  const source = normalizeHttpsUrl(raw.source);
  if (!source) return null;

  const koName = String(raw.names?.ko || raw.title || '').trim();
  const enName = String(raw.names?.en || '').trim();
  if (!koName && !enName) return null;

  const names = Object.assign({}, raw.names || {});
  if (koName) names.ko = koName;
  if (enName) names.en = enName;

  const address = String(raw.address || '').trim();
  const region = normalizeRegion(address, raw.sido, raw.sigungu);
  const coords = validateKoreaCoords(raw.lat, raw.lng);
  const provider = String(raw.provider || (Array.isArray(raw.providers) ? raw.providers[0] : '') || '').trim();
  const providers = Array.isArray(raw.providers) && raw.providers.length
    ? Array.from(new Set(raw.providers.filter(Boolean)))
    : (provider ? [provider] : []);

  const kind = raw.kind && ['popup', 'festival', 'exhibition', 'performance', 'fair', 'market', 'event'].includes(raw.kind)
    ? raw.kind
    : classifyEventKind(raw.rawKind || raw.kind, koName || enName, raw.description || '');

  return {
    id: provider === 'popup-stores' && raw.id ? String(raw.id) : '',
    kind,
    names,
    address,
    place: String(raw.place || raw.floor || '').trim(),
    floor: String(raw.floor || '').trim(),
    sido: region.sido,
    sigungu: region.sigungu,
    lat: coords ? coords.lat : null,
    lng: coords ? coords.lng : null,
    start,
    end,
    hours: String(raw.hours || '').trim(),
    source,
    publisher: String(raw.publisher || '').trim(),
    checkedAt: normalizeDate(raw.checkedAt) || '',
    providers,
    _normTitle: normalizeEventTitle(koName || enName)
  };
}

function makeEventId(event) {
  if (event.providers.includes('popup-stores') && event.id) return event.id;
  const key = [
    event._normTitle || normalizeEventTitle(event.names.ko || event.names.en),
    event.start,
    event.sido || '',
    event.sigungu || '',
    event.lat != null ? event.lat.toFixed(3) : ''
  ].join('|');
  const digest = crypto.createHash('sha1').update(key).digest('hex').slice(0, 10);
  return `evt-${digest}`;
}

export function deduplicateEvents(rawEvents, todayKst = getKstToday()) {
  const input = Array.isArray(rawEvents) ? rawEvents : [];
  const normalized = [];
  for (const raw of input) {
    const rec = normalizeRawEvent(raw);
    if (!rec) continue;
    if (rec.end < todayKst) continue;
    normalized.push(rec);
  }

  // Sort by source priority so higher-trust records seed each cluster first.
  normalized.sort((a, b) => {
    const pa = sourceRank(getBestProvider(a));
    const pb = sourceRank(getBestProvider(b));
    if (pa !== pb) return pa - pb;
    if (a.start !== b.start) return a.start.localeCompare(b.start);
    return (a._normTitle || '').localeCompare(b._normTitle || '');
  });

  const clusters = [];
  for (const rec of normalized) {
    let matchedIndex = -1;
    for (let i = 0; i < clusters.length; i++) {
      if (areDuplicateEvents(clusters[i], rec)) {
        matchedIndex = i;
        break;
      }
    }
    if (matchedIndex >= 0) {
      clusters[matchedIndex] = mergeEventRecords(clusters[matchedIndex], rec);
    } else {
      clusters.push(rec);
    }
  }

  const events = clusters.map(cluster => {
    const id = makeEventId(cluster);
    const out = {
      id,
      kind: cluster.kind,
      names: cluster.names,
      address: cluster.address,
      place: cluster.place,
      sido: cluster.sido,
      sigungu: cluster.sigungu,
      lat: cluster.lat,
      lng: cluster.lng,
      start: cluster.start,
      end: cluster.end,
      source: cluster.source,
      publisher: cluster.publisher,
      checkedAt: cluster.checkedAt,
      providers: cluster.providers
    };
    if (cluster.floor) out.floor = cluster.floor;
    if (cluster.hours) out.hours = cluster.hours;
    return out;
  });

  events.sort((a, b) => {
    if (a.start !== b.start) return a.start.localeCompare(b.start);
    if (a.sido !== b.sido) return a.sido.localeCompare(b.sido);
    return a.id.localeCompare(b.id);
  });

  const geocodedCount = events.filter(e => e.lat != null && e.lng != null).length;
  return {
    events,
    stats: {
      rawCount: input.length,
      validCount: normalized.length,
      dedupedCount: events.length,
      mergedCount: normalized.length - events.length,
      geocodedCount
    }
  };
}
