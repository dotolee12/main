# 길로아 자동·수동 테스트 계획

## 완료 기준과 결과 표기

- PASS: 해당 검사 또는 실제 동작을 실행해 통과한 경우만 사용한다.
- FAIL: 실행했으나 기대 결과가 아니거나 준비된 자동 검사/의존성이 실패한 경우.
- 미검증: 실행하지 않았거나 실제 기기·허가·필수 산출물이 없는 경우. PASS를 대신하지 않는다.
- 검사 통과를 실제 사용자 데이터 보존이나 모바일 실기 통과와 동일하게 표현하지 않는다.
- 신규 기능과 직접 관련된 실패는 먼저 해결하고 재검증한다. 기존 실패는 코드 변경 전후 같은 조건과 비교한다. 기존 실패를 숨기기 위해 테스트를 삭제하거나 무력화하지 않는다.

## 자동 검사 (CI)

| 영역 | 검사/대표 파일 | 판정 범위 |
|---|---|---|
| 원본 조립과 문서 | features:check, feature-layout.test.cjs | 조립 동일성·문법·경로 제한·원본 순서 |
| GPS·경로·저장 | gps-session-path-regression.test.js, locked-gps-regression.test.cjs, persistence-restore-regression.test.js, journey-stability.test.js | 코드·가상 GPS·상태 복원/업데이트 회귀 |
| GPX | gpx-local-only.test.cjs, gpx-apk-export.test.cjs, gpx-web-import.test.cjs | 테스트 데이터 가져오기·추출·보존 |
| 사진·EXIF | photo-location-regression.test.js, photo-import-performance.test.js, photo-items.test.cjs | 촬영 위치 우선순위 및 복원 로직 |
| 지역·지도·주변 | map-layer-order.test.cjs, region-stay-core.test.js, local-shops.test.cjs, nearby-walk.test.cjs | 지역 판정·표시·가상 데이터 |
| 시작·UI·언어·네트워크 대응 | startup-entry.test.cjs, onboarding-regression.test.js, news-ticker.test.cjs, api-cache-regression.test.cjs | 초기화와 설정·일부 번역·실패 처리 |
| PWA | service-worker-stability.test.js | 캐시와 오프라인 관련 로직 |
| 검증 시스템 자체 | harness-runner.test.cjs | 검사 검색·실패 전달 전제·목록 출력 |

`npm run test:regression:list`가 실제 최신 전체 파일 목록을 표시한다. 이 표는 대표 테스트이며 생략된 테스트도 자동 검색한다. `protected-build-regression.test.js` 한 파일은 비공개 보호 빌드 산출물(`protected-dist`, Android assets)이 필요하므로 일반 CI에서 분리된 수동 검사 대상이다. 테스트 파일에 추가 제외 목록을 만들지 않는다.

## 수동 체크리스트 (테스트 데이터 사용)

| 확인 항목 | 방법 / 기대 결과 | 상태 |
|---|---|---|
| 앱 접근 / UI | 새 브라우저 프로필 또는 테스트 기기에 실행. 데스크톱·모바일·권한 거절에서도 오류 안내 | 미검증 |
| 현재 위치 | 권한 허용 후 현재 위치 및 지도 이동 확인 | 미검증 |
| 녹화 | 시작-이동-종료 후 경로 및 안개 제거, 기록 복원 | 미검증 |
| 잠금·장시간 GPS | Android 테스트 기기에서 잠금/화면 꺼짐/재진입 및 최대 8시간 기록 확인 | 미검증 |
| 데이터 보존 | 가상의 기존 경로·GPX·사진·기억·지역 체류·배지·아이템·경험치·설정으로 업데이트/새로 고침 후 보존 확인 | 미검증 |
| GPX | 합성 경로 내보내기 → 다시 가져오기, 원본 기록 보존 | 미검증 |
| 사진 | GPS EXIF가 있는 시험 사진과 없는 사진·HEIC, 촬영 위치/기존 fallback 확인 | 미검증 |
| 관광지·지도 | 기존 TourAPI 및 마커·레이어, API 실패 시의 안내 확인 | 미검증 |
| 언어 | 한국어·영어·일본어·중국어 전환과 기존 번역, 새 기능의 문자열 확인 | 미검증 |
| 오프라인 / PWA | 테스트 환경에서 네트워크 실패·재접속·서비스워커 업데이트 및 기록 보존 | 미검증 |
| Android 업데이트 | 별도 승인 후 기존 정식 패키지명·서명·높은 versionCode 확인, 삭제 없이 업데이트 | 미검증 |
| 보호 빌드 | 승인된 로컬 보호 빌드 산출물 환경에서 npm run test:protected | 미검증 |

개인 위치·사진 또는 실제 사용자 데이터를 GitHub/Actions/공개 PR에 올리지 않는다. 실제 저장 데이터에 테스트를 수행하지 않으며, 테스트 중에 기존 앱 삭제·저장소 초기화를 요구하지 않는다.

## 각 작업의 증거

PR 설명 또는 작업 기록에서 수정 파일과 이유, 변경하지 않은 기능, 실행 명령, 검사 종료 코드와 상태, 구체적 미검증 범위, CI 링크, 되돌리기 방법을 적는다. 새로운 성공 결과는 실제 수행 이후에만 기록한다.
