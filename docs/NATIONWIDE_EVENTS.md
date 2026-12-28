# 전국 행사 매일 자동 수집 · 중복 병합 안내

길로아 하단의 **`지역 행사`** 오른쪽 스크롤 띠(`#giloa-edge-events`, `features/company/company-ticker.js`)에
**현재 위치 반경 1km 이내에서 지금 진행 중인 행사**(축제·팝업·전시·공연·박람회·마켓)를 매일 업데이트해 표시하는 파이프라인입니다.

기존 `data/popup-stores.json`, `popup-stores.js`, `features/places/tourism.js`(TourAPI), GPS·사진·EXIF·안개·`sw.js`는 변경하지 않습니다.

## 1. 파일 구성

| 파일 | 역할 |
|---|---|
| `tools/events-dedup.mjs` | 날짜·지역·제목 정규화, 한국 좌표 검증(위·경도 반전 자동 보정), 중복 병합(Deduplication) |
| `tools/update-nationwide-events.mjs` | 1·2차 소스 수집, 지오코딩 캐시 적용, `data/nationwide-events.json` 생성 |
| `data/event-geocode-cache.json` | 주소 → 검증된 `{ lat, lng }` 캐시 (좌표가 없는 행사의 반복 조회 방지) |
| `data/nationwide-events.json` | 중복 병합 완료된 최종 행사 JSON (하단 스크롤 띠가 직접 로드) |
| `.github/workflows/update-nationwide-events.yml` | 매일 04:00 KST(`0 19 * * *` UTC) 자동 수집·검증·커밋 |
| `tests/nationwide-events.test.cjs` | 중복 병합, 스키마, 하단 1km 필터링 테스트 |

## 2. 데이터 스키마 (`data/nationwide-events.json`)

```json
{
  "schemaVersion": 1,
  "updatedAt": "2026-12-28T12:00:00.000Z",
  "todayKst": "2026-12-28",
  "sources": [{ "source": "popup-stores", "status": "ok", "count": 13 }],
  "stats": {
    "rawCount": 13,
    "validCount": 1,
    "dedupedCount": 1,
    "mergedCount": 0,
    "geocodedCount": 1
  },
  "events": [
    {
      "id": "seoul-plaza-ice-2026-2027",
      "kind": "event",
      "names": { "ko": "서울광장 스케이트장", "en": "Seoul Plaza Ice Skating Rink" },
      "address": "서울 중구 세종대로 110",
      "place": "서울광장 · 시청역 5번 출구 앞",
      "sido": "서울",
      "sigungu": "중구",
      "lat": 37.565704,
      "lng": 126.976862,
      "start": "2026-12-18",
      "end": "2027-02-09",
      "hours": "Sun–Thu 10:00–21:30 / Fri–Sat 10:00–00:30",
      "source": "https://plaza.seoul.go.kr/archives/18954",
      "publisher": "서울특별시 서울광장",
      "checkedAt": "2026-11-20",
      "providers": ["popup-stores"]
    }
  ]
}
```

## 3. 중복 병합(Deduplication) 규칙

서로 다른 소스에서 들어온 두 레코드는 아래 3가지 조건을 모두 만족하면 하나의 행사로 병합합니다.

1. **정규화된 행사명**: 연도(`2024`–`2030`), 회차(`제12회`), 괄호 태그(`[서울]`, `(무료)`), 구두점·공백을 제거하고 `팝업스토어→팝업`, `페스티벌→축제`로 통일한 뒤:
   - 완전 일치, 또는
   - 4자 이상 포함 관계, 또는
   - Sørensen–Dice bigram 유사도 `>= 0.72`
2. **날짜**: 시작일 차이 `<= 1일`, 또는 (행사명 완전 일치 && 기간 겹침)
3. **위치**:
   - 두 레코드 모두 유효한 한국 좌표(`33~39`, `124~132`)가 있으면 거리 `<= 500m` (행사명 완전 일치 시 `<= 1,500m`)
   - 좌표가 없으면 동일 `sido` && (동일 `sigungu` 또는 정규화된 `place` 일치)

우선순위가 높은 출처(`popup-stores` > `seoul-open-data` > `gg-open-data` > `kopis` > `culture-portal` > `tour-api` > `public-festival` > `bizinfo` > `naver-search`)를 기준으로 다국어 `names`, 좌표, 공식 `https://` 출처 URL, `providers` 배열을 병합합니다.

## 4. 하단 `'지역 행사'` 1km 필터링 동작

- **기준 좌표**: 현재 보고 있는 지도 중심(`map.getCenter()` / `window.giloaMapBootstrap.getCenter()`) 기준이며, 지도를 움직이면 `moveend` 이벤트에서 즉시 갱신됩니다. 지도 인스턴스가 아직 없을 때는 `currentPos`(현재 GPS 위치)로 폴백합니다.
- 위 기준 좌표에서 **Haversine 거리 1,000m(1km) 이내**이고,
- 한국 시간(KST) 기준 **현재 진행 중(`start <= today <= end`)**이며,
- 유효한 한국 좌표와 `https://` 출처 URL이 있는 행사만 거리순으로 표시합니다.
- 표시 형식: `[카테고리] 행사명 · 320m · ~02/09` (오른쪽 방향으로 스크롤).
- `data/nationwide-events.json`과 `data/popup-stores.json`을 함께 읽어 클라이언트에서도 중복을 제거하므로 한쪽 파일이 실패해도 안전하게 동작합니다.

## 5. GitHub Secrets 설정 (자동 수집 활성화)

`dotolee12/main` → **Settings → Secrets and variables → Actions**에 아래 키를 등록하면 매일 04:00 KST에 해당 소스가 자동으로 수집됩니다. 등록되지 않은 소스는 오류 없이 건너뜁니다.

| Secret 이름 | 소스 / 용도 |
|---|---|
| `TOUR_API_KEY` | 한국관광공사 TourAPI (행사·축제) |
| `DATA_GO_KR_API_KEY` | 공공데이터포털 (전국문화축제표준데이터 등) |
| `CULTURE_API_KEY` | 한국문화정보원 문화포털 `period2` (미설정 시 `DATA_GO_KR_API_KEY` 재사용) |
| `SEOUL_OPEN_API_KEY` | 서울열린데이터광장 `culturalEventInfo` |
| `GG_OPEN_API_KEY` | 경기데이터드림 `GGCULTUREVENTSTUS` |
| `KOPIS_API_KEY` | KOPIS 공연예술통합전산망 |
| `BIZINFO_API_KEY` | 기업마당 교육·세미나·박람회 |
| `KAKAO_REST_API_KEY` | 좌표 없는 행사의 주소 → 좌표 지오코딩 (캐시 저장) |
| `NAVER_CLIENT_ID` / `NAVER_CLIENT_SECRET` | 네이버 뉴스 검색 API (팝업·플리마켓 보강) |

> **보안 원칙**: 수집 스크립트는 `process.env`에서만 키를 읽으며 `config.js`의 키를 읽거나 저장소에 하드코딩하지 않습니다.
