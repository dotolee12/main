(function(){'use strict';const national=['SAMSUNG','NAVER','LG'],local={songpa:[],busan:[],jeju:[]};const sites={'SAMSUNG':'https://www.samsung.com/','NAVER':'https://www.naver.com/','LG':'https://www.lg.com/','LOTTE WORLD':'https://adventure.lotteworld.com/','LOTTE WORLD MALL':'https://www.lwt.co.kr/','LOTTE HOTEL WORLD':'https://www.lottehotel.com/world-hotel/','PARADISE HOTEL BUSAN':'https://www.busanparadisehotel.co.kr/','BUSAN AIR CRUISE':'https://busanaircruise.co.kr/','SEA LIFE BUSAN':'https://www.visitsealife.com/busan/','JEJU AIR':'https://www.jejuair.net/','OSULLOC':'https://www.osulloc.com/','SHINHWA WORLD':'https://www.shinhwaworld.com/'};function brandImage(name){var img=document.createElement('img');img.alt=name;img.referrerPolicy='no-referrer';img.decoding='async';var entry=typeof localRegistry!=='undefined'&&localRegistry.find(function(b){return b.name===name;});if(entry){var displayName=(document.documentElement.lang||'ko').toLowerCase().slice(0,2)==='ko'?entry.name:entry.nameEn||entry.name;img.alt=displayName;if(!entry.logo)return document.createTextNode(displayName);img.src=entry.logo;img.className='ge-local-logo';img.onerror=function(){img.replaceWith(document.createTextNode(displayName));};return img;}var host=new URL(sites[name]).hostname;var files={'SAMSUNG':'Samsung wordmark.svg','NAVER':'Naver Logotype.svg','LG':'LG logo (2014).svg','JEJU AIR':'Jeju Air Logo.svg'};var fallback='https://www.google.com/s2/favicons?sz=128&domain='+encodeURIComponent(host);img.src=files[name]?'https://commons.wikimedia.org/wiki/Special:FilePath/'+encodeURIComponent(files[name]):fallback;img.onerror=function(){if(img.src!==fallback){img.src=fallback;return;}img.replaceWith(document.createTextNode(name));};return img;}

national.push('APPLE','GOOGLE','MICROSOFT','NIKE');Object.assign(sites,{'APPLE':'https://www.apple.com/','GOOGLE':'https://www.google.com/','MICROSOFT':'https://www.microsoft.com/','NIKE':'https://www.nike.com/'});
// 'songpa' is the existing selector key for all Seoul (do not rename: event filters use it).
// Count permanent brand-operated customer-facing locations, not wholesale stockists.
const localRegistry=[
  {
    "name": "이낙근찹쌀떡",
    "nameEn": "Lee Nakgeun",
    "region": "songpa",
    "stores": 2,
    "nationwide": false,
    "districts": "송파",
    "url": "https://leeddeok.co.kr/",
    "source": "https://leeddeok.co.kr/store.html",
    "logo": "https://leeddeok.co.kr/web/upload/images/b_logo.svg",
    "checked": "2026-12-26",
    "note": "오금·잠실"
  },
  {
    "name": "어니언",
    "nameEn": "Cafe Onion",
    "region": "songpa",
    "stores": 5,
    "nationwide": false,
    "districts": "성동·강북·종로·중구",
    "url": "https://www.onionkr.com/",
    "source": "https://www.onionkr.com/artfinger/offline.html?cate_no=26&page=1",
    "logo": "./features/company/logos/onion.svg",
    "checked": "2026-12-26",
    "note": "공식 목록 5개(4개 영업정보, 명동점은 개점 안내 포함)"
  },
  {
    "name": "포인트오브뷰",
    "nameEn": "Point of View",
    "region": "songpa",
    "stores": 2,
    "nationwide": false,
    "districts": "성동·영등포",
    "url": "https://www.pointofview.kr/",
    "source": "https://www.pointofview.kr/pointofview/about.html",
    "logo": "https://www.pointofview.kr/web/upload/favicon_20190125141723.ico",
    "checked": "2026-12-26",
    "note": "성수·더현대 서울"
  },
  {
    "name": "센터커피",
    "nameEn": "Center Coffee",
    "region": "songpa",
    "stores": 5,
    "nationwide": false,
    "districts": "강남·중구·광진·용산",
    "url": "https://www.centercoffee.co.kr/",
    "source": "https://www.centercoffee.co.kr/whereweare",
    "logo": "https://cdn.imweb.me/thumbnail/20261204/2000db736f418.png",
    "checked": "2026-12-26",
    "note": "삼성·명동·서울역·구의·광화문"
  },
  {
    "name": "로우키",
    "nameEn": "Lowkey Coffee",
    "region": "songpa",
    "stores": 6,
    "nationwide": false,
    "districts": "성동·서대문·강남·남양주",
    "url": "https://lowkeycoffee.com/",
    "source": "https://lowkeycoffee.com/store",
    "logo": "https://lowkeycoffee.com/theme/ppcle/img/lowkey-logo.png",
    "checked": "2026-12-26",
    "note": "매장 6개; 관계자 전용 로스터리 제외"
  },
  {
    "name": "유어마인드",
    "nameEn": "YOUR-MIND",
    "region": "songpa",
    "stores": 1,
    "nationwide": false,
    "districts": "서대문",
    "url": "https://www.your-mind.com/",
    "source": "https://www.your-mind.com/yourmind/offline.html",
    "logo": "https://www.your-mind.com/web/favicon/apple-touch-icon.png",
    "checked": "2026-12-26",
    "note": "연희동 오프라인 책방"
  },
  {
    "name": "커피한약방·혜민당",
    "nameEn": "Coffee Hanyakbang",
    "region": "songpa",
    "stores": 5,
    "nationwide": false,
    "districts": "중구·종로·동대문",
    "url": "https://coffeehanyakbang.com/",
    "source": "https://coffeehanyakbang.com/about",
    "logo": "https://cdn.imweb.me/thumbnail/20251002/149d6d1f4e206.png",
    "checked": "2026-12-26",
    "note": "같은 운영 브랜드 합산(커피수공업 포함), 사무실 제외"
  },
  {
    "name": "에이트디비전",
    "nameEn": "8DIVISION",
    "region": "songpa",
    "stores": 2,
    "nationwide": false,
    "districts": "중구·서초",
    "url": "https://shop.8division.com/",
    "source": "https://shop.8division.com/about.html",
    "logo": "https://shop.8division.com/web/upload/favicon-d7fa4da55d78a74ca7d241759f90e4d1.ico",
    "checked": "2026-12-26",
    "note": "명동·신세계 강남"
  },
  {
    "name": "오이뮤",
    "nameEn": "OIMU",
    "region": "songpa",
    "stores": 1,
    "nationwide": false,
    "districts": "종로",
    "url": "https://www.oimu-seoul.com/",
    "source": "https://www.oimu-seoul.com/shopinfo/company.html",
    "logo": "https://www.oimu-seoul.com/web/upload/product/icon/oimuLogoB.png",
    "checked": "2026-12-26",
    "note": "북촌 직영점; 스튜디오 및 타사 판매처 제외"
  },
  {
    "name": "키티버니포니",
    "nameEn": "Kitty Bunny Pony",
    "region": "songpa",
    "stores": 2,
    "nationwide": false,
    "districts": "마포·용산",
    "url": "https://shop.kittybunnypony.com/",
    "source": "https://shop.kittybunnypony.com/article/notice/1/188206/page/1/",
    "logo": "./features/company/logos/kitty-bunny-pony.svg",
    "checked": "2026-12-26",
    "note": "합정·이태원 플래그십; 같은 주소 패브릭스 포함"
  },
  {
    "name": "책방연희",
    "nameEn": "Bookshop Yeonhui",
    "region": "songpa",
    "stores": 2,
    "nationwide": false,
    "districts": "마포·종로",
    "url": "https://yeonhui.com/",
    "source": "https://yeonhui.com/",
    "logo": null,
    "checked": "2026-12-26",
    "note": "공식 홈페이지 홍대·광화문 안내"
  },
  {
    "name": "나폴레옹과자점",
    "nameEn": "Napoleon Bakery",
    "region": "songpa",
    "stores": 7,
    "nationwide": false,
    "districts": "성북·양천·노원·광진·동대문·강북",
    "url": "https://napoleonbakery.co.kr/",
    "source": "https://napoleonbakery.co.kr/h/b/napoleon/stores",
    "logo": "https://napoleonbakery.co.kr/_next/static/media/logo.a5044944.svg",
    "checked": "2026-12-26",
    "note": "공식 직영/판매 매장 7개"
  },
  {
    "name": "커피리브레",
    "nameEn": "Coffee Libre",
    "region": "songpa",
    "stores": 4,
    "nationwide": false,
    "districts": "마포·중구·영등포",
    "url": "https://coffeelibre.kr/",
    "source": "https://coffeelibre.kr/board/free/read.html?board_no=19&no=17143",
    "logo": "https://coffeelibre.kr/SkinImg/logo_footer.png",
    "checked": "2026-12-26",
    "note": "공식 FAQ 2026-08-12, 서울 카페 4개"
  },
  {
    "name": "스토리지북앤필름",
    "nameEn": "Storage Book & Film",
    "region": "songpa",
    "stores": 2,
    "nationwide": false,
    "districts": "용산",
    "url": "https://pf.kakao.com/_xfxaxdnT",
    "source": "https://korean.visitseoul.net/shopping/2024-StorageBookFilmRotaryBranch/KOPh102m6",
    "logo": null,
    "checked": "2026-12-26",
    "note": "해방촌·후암동; 사업자 공식 카카오 및 서울관광 안내"
  },
  {
    "name": "무자기",
    "nameEn": "MUJAGI",
    "region": "songpa",
    "stores": 2,
    "nationwide": false,
    "districts": "용산·수원",
    "url": "https://mujagi.com/",
    "source": "https://mujagi.com/jwgbox/about/stockist_OFFLINE.html",
    "logo": null,
    "checked": "2026-12-26",
    "note": "직영 매장 2개(해방촌, 수원), 타사 취급점 제외"
  },
  {
    "name": "김영모과자점",
    "nameEn": "Kim Young Mo",
    "region": "songpa",
    "stores": 6,
    "nationwide": false,
    "districts": "강남·서초",
    "url": "https://kimyoungmo.com/",
    "source": "https://kimyoungmo.com/bbs/board.php?bo_table=store&sca=%EA%B9%80%EC%98%81%EB%AA%A8%EA%B3%BC%EC%9E%90%EC%A0%90",
    "logo": null,
    "checked": "2026-12-26",
    "note": "김영모과자점 브랜드 6개, 별도 상호 매장 제외"
  }
];
localRegistry.filter(function(b){return Number.isInteger(b.stores)&&b.stores>=1&&b.stores<10&&b.nationwide===false&&b.source&&/^https:\/\//.test(b.source)&&/^https:\/\//.test(b.url)&&Object.prototype.hasOwnProperty.call(local,b.region);}).forEach(function(b){local[b.region].push(b.name);sites[b.name]=b.url;});
var labels={ko:['글로벌 예시','로컬 기업','지역 행사','서울','부산','제주','행사 안내','일시정지'],en:['Global demo','Local brands','Events','Seoul','Busan','Jeju','Event listings','Pause'],ja:['世界企業例','地域企業','イベント','ソウル','釜山','済州','イベント案内','停止'],zh:['全球品牌示例','本地品牌','活动','首尔','釜山','济州','活动指南','暂停'],tw:['全球品牌示例','本地品牌','活動','首爾','釜山','濟州','活動指南','暫停'],es:['Global demo','Marcas locales','Eventos','Seúl','Busan','Jeju','Agenda','Pausa'],fr:['Global démo','Marques locales','Événements','Séoul','Busan','Jeju','Agenda','Pause']};
var eventKindLabels={ko:{popup:'팝업',festival:'축제',exhibition:'전시',performance:'공연',fair:'박람회',market:'마켓',event:'행사'},en:{popup:'Pop-up',festival:'Festival',exhibition:'Exhibition',performance:'Show',fair:'Fair',market:'Market',event:'Event'},ja:{popup:'ポップアップ',festival:'祭り',exhibition:'展示',performance:'公演',fair:'展示会',market:'マーケット',event:'イベント'},zh:{popup:'快闪',festival:'节庆',exhibition:'展览',performance:'演出',fair:'博览会',market:'市集',event:'活动'},tw:{popup:'快閃',festival:'節慶',exhibition:'展覽',performance:'演出',fair:'博覽會',market:'市集',event:'活動'},es:{popup:'Pop-up',festival:'Festival',exhibition:'Expo',performance:'Show',fair:'Feria',market:'Mercado',event:'Evento'},fr:{popup:'Pop-up',festival:'Festival',exhibition:'Expo',performance:'Spectacle',fair:'Salon',market:'Marché',event:'Événement'}};
var eventStatusCopy={ko:['현재 위치 확인 중','반경 1km 내 진행 중인 행사 없음'],en:['Locating current position','No active events within 1km'],ja:['現在地を確認中','半径1km以内に開催中のイベントなし'],zh:['正在确认当前位置','1公里内暂无进行中的活动'],tw:['正在確認目前位置','1公里內暫無進行中的活動'],es:['Buscando ubicación actual','Sin eventos activos en 1 km'],fr:['Recherche de position','Aucun événement actif à 1 km']};
function kstToday(now){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(now||new Date());}
function haversineMeters(lat1,lng1,lat2,lng2){var R=6371000,r=Math.PI/180,dLat=(lat2-lat1)*r,dLng=(lng2-lng1)*r,a=Math.sin(dLat/2)*Math.sin(dLat/2)+Math.cos(lat1*r)*Math.cos(lat2*r)*Math.sin(dLng/2)*Math.sin(dLng/2);return 2*R*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));}
function validCoords(lat,lng){if(lat==null||lng==null||lat===''||lng==='')return null;var a=Number(lat),b=Number(lng);if(!Number.isFinite(a)||!Number.isFinite(b))return null;if(a>=33&&a<=39&&b>=124&&b<=132)return{lat:a,lng:b};if(a>=124&&a<=132&&b>=33&&b<=39)return{lat:b,lng:a};return null;}
function normEventKey(title,start){var s=String(title||'').toLowerCase().replace(/\[[^\]]*\]|\([^)]*\)|【[^】]*】/g,' ').replace(/제\s*\d+\s*회/g,' ').replace(/20(?:2[4-9]|30)/g,' ').replace(/pop[\s-]*up\s*stores?|팝업\s*스토어/g,'팝업').replace(/페스티벌|festival/g,'축제').replace(/[^\p{L}\p{N}]+/gu,'');return s+'|'+String(start||'');}
function mergeEventLists(primary,fallback){var out=[],seenId=Object.create(null),seenKey=Object.create(null);function pushList(list){(Array.isArray(list)?list:[]).forEach(function(e){if(!e||typeof e!=='object')return;var id=e.id?String(e.id):'';var key=normEventKey(e.names&&(e.names.ko||e.names.en)||'',e.start);if((id&&seenId[id])||(key!=='|'&&seenKey[key]))return;if(id)seenId[id]=true;if(key!=='|')seenKey[key]=true;out.push(e);});}pushList(primary);pushList(fallback);return out;}
function filterNearbyActive(list,pos,today,radiusM){var radius=Number.isFinite(radiusM)&&radiusM>0?radiusM:1000;if(!pos||!Number.isFinite(Number(pos.lat))||!Number.isFinite(Number(pos.lng)))return[];var pLat=Number(pos.lat),pLng=Number(pos.lng),dayStr=String(today||kstToday());return (Array.isArray(list)?list:[]).reduce(function(acc,e){if(!e||typeof e!=='object')return acc;if(!/^\d{4}-\d{2}-\d{2}$/.test(e.start)||!/^\d{4}-\d{2}-\d{2}$/.test(e.end))return acc;if(!(e.start<=dayStr&&dayStr<=e.end))return acc;if(typeof e.source!=='string'||!/^https:\/\//.test(e.source))return acc;var c=validCoords(e.lat,e.lng);if(!c)return acc;var d=haversineMeters(pLat,pLng,c.lat,c.lng);if(d<=radius)acc.push({event:e,distM:Math.round(d)});return acc;},[]).sort(function(a,b){return a.distM-b.distM;});}
function formatDistance(m){return m>=1000?(m/1000).toFixed(1)+'km':Math.max(1,Math.round(m))+'m';}
function formatShortPeriod(start,end,today){var y=String(today||'').slice(0,4);if(end&&end.slice(0,4)===y)return '~'+end.slice(5).replace('-','/');return start+'–'+end;}
var reloadNearbyEvents=function(){};
window.GiloaNearbyEvents={haversineMeters:haversineMeters,kstToday:kstToday,filterNearbyActive:filterNearbyActive,refresh:function(){return reloadNearbyEvents();}};
function init(){if(document.getElementById('giloa-edge-global'))return;
var style=document.createElement('style');style.textContent='.ge{position:fixed;z-index:969;background:#1a2035;color:#4fc3f7;border:1px solid #4fc3f788;border-radius:7px;display:flex;align-items:center;overflow:hidden;box-sizing:border-box;font:600 10px system-ui;gap:3px;padding:3px}.ge-side{width:48px;flex-direction:column}.ge-left{left:4px}.ge-right{right:4px}.ge-bottom{left:56px;right:56px;height:28px}.ge-view{flex:1;min-height:0;min-width:0;overflow:hidden;width:100%}.ge-track{display:flex;width:max-content;animation:ge-horizontal 36s linear infinite}.ge-bottom.ge-empty .ge-track{animation:none}.ge-bottom .ge-status{color:#cfd8dc;padding:0 8px;white-space:nowrap}.ge-side .ge-track{flex-direction:column;width:100%;height:max-content;animation:ge-up 28s linear infinite}.ge-right .ge-track{animation-direction:reverse}.ge-group{display:flex;flex:none;align-items:center}.ge-side .ge-group{flex-direction:column}.ge a{color:#fff;text-decoration:none;display:flex;align-items:center;justify-content:center;flex:none;padding:6px;white-space:nowrap}.ge-side a{width:40px;height:54px;white-space:normal;text-align:center;background:transparent;color:#fff;box-sizing:border-box;border-radius:0;margin:3px 0;overflow-wrap:anywhere;font-size:9px}.ge img{max-width:40px;max-height:44px;object-fit:contain}.ge-right .ge-local-logo{background:#f5f7fa;box-sizing:border-box;padding:2px;border-radius:4px;width:40px;height:auto;max-height:44px}.ge button,.ge select{background:#1a2035;color:#4fc3f7;border:0;font:inherit;max-width:100%}.ge.paused .ge-track,.ge:focus-within .ge-track{animation-play-state:paused}@media(hover:hover){.ge:hover .ge-track{animation-play-state:paused}}@keyframes ge-up{to{transform:translateY(-50%)}}@keyframes ge-horizontal{from{transform:translateX(-50%)}to{transform:translateX(0)}}@media(prefers-reduced-motion:reduce){.ge-track,.ge-side .ge-track{animation:none}.ge-view{overflow:auto}.ge-copy{display:none}}';document.head.appendChild(style);
function getMapInstance(){try{if(typeof map!=='undefined'&&map&&typeof map.getCenter==='function')return map;}catch(e){}try{if(typeof window!=='undefined'&&window.giloaMapBootstrap&&typeof window.giloaMapBootstrap.getCenter==='function')return window.giloaMapBootstrap;}catch(e){}return null;}
function readEventAnchorPos(){try{var m=getMapInstance();if(m){var c=m.getCenter();if(c&&Number.isFinite(Number(c.lat))&&Number.isFinite(Number(c.lng)))return{lat:Number(c.lat),lng:Number(c.lng)};}}catch(e){}try{if(typeof currentPos!=='undefined'&&currentPos&&Number.isFinite(Number(currentPos.lat))&&Number.isFinite(Number(currentPos.lng)))return{lat:Number(currentPos.lat),lng:Number(currentPos.lng)};}catch(e){}return null;}
var region='',district='',area='',userPos=null,boundMap=null,events=[],panels=[];function make(id,cls){var el=document.createElement('section');el.id=id;el.className='ge '+cls;el.innerHTML='<span class="ge-label"></span><div class="ge-view"><div class="ge-track"></div></div><button type="button">Ⅱ</button>';document.body.appendChild(el);el.querySelector('button').onclick=function(){var p=el.classList.toggle('paused');this.textContent=p?'▶':'Ⅱ';this.setAttribute('aria-pressed',String(p));};panels.push(el);return el;}
var left=make('giloa-edge-global','ge-side ge-left'),right=make('giloa-edge-local','ge-side ge-right'),bottom=make('giloa-edge-events','ge-bottom');var select=document.createElement('span');right.insertBefore(select,right.querySelector('.ge-view'));
function lang(){var l=(document.documentElement.lang||'ko').toLowerCase();return /zh-(tw|hant)/.test(l)?'tw':l.slice(0,2);}
function fill(el,items,images){var track=el.querySelector('.ge-track');track.textContent='';for(var j=0;j<2;j++){var g=document.createElement('div');g.className='ge-group'+(j?' ge-copy':'');if(j)g.setAttribute('aria-hidden','true');items.forEach(function(item){var a=document.createElement('a');a.href=item[1];a.target='_blank';a.rel='noopener noreferrer';a.title=item[0];a.setAttribute('aria-label',item[0]);if(j)a.tabIndex=-1;if(images)a.appendChild(brandImage(item[0]));else a.textContent=item[0];g.appendChild(a);});track.appendChild(g);}}
function render(){var l=lang(),w=labels[l]||labels.en;panels.forEach(function(el,i){el.querySelector('.ge-label').textContent=w[i];el.querySelector('button').setAttribute('aria-label',w[7]);});select.textContent=district||({ko:'위치 확인 중',en:'Locating',ja:'位置確認中',zh:'定位中',tw:'定位中',es:'Localizando',fr:'Localisation'})[l]||'Locating';select.setAttribute('aria-label',w[1]);var names=localRegistry.filter(function(b){return district&&b.region===region&&b.stores>=1&&b.stores<10&&b.nationwide===false&&b.districts.split('·').some(function(d){return d===district||d+'구'===district||d+'시'===district||d+'군'===district;});}).map(function(b){return b.name;});fill(left,national.map(function(n){return[n,sites[n]];}),true);fill(right,names.map(function(n){return[n,sites[n]];}),true);right.querySelector('.ge-track').style.animationDuration=Math.max(28,names.length*4)+'s';if(!names.length){var msg=document.createElement('span');msg.textContent=({ko:'등록 준비 중',en:'Coming soon',ja:'準備中',zh:'准备中',tw:'準備中',es:'Próximamente',fr:'Bientôt'})[l]||'Coming soon';right.querySelector('.ge-track').appendChild(msg);}var today=kstToday(),statusMsgs=eventStatusCopy[l]||eventStatusCopy.en,kindMap=eventKindLabels[l]||eventKindLabels.en,bTrack=bottom.querySelector('.ge-track');if(!userPos){bottom.classList.add('ge-empty');bTrack.textContent='';var waitSpan=document.createElement('span');waitSpan.className='ge-status';waitSpan.textContent=statusMsgs[0];bTrack.appendChild(waitSpan);bTrack.style.animationDuration='';return;}var nearby=filterNearbyActive(events,userPos,today,1000);if(!nearby.length){bottom.classList.add('ge-empty');bTrack.textContent='';var emptySpan=document.createElement('span');emptySpan.className='ge-status';emptySpan.textContent=statusMsgs[1];bTrack.appendChild(emptySpan);bTrack.style.animationDuration='';return;}bottom.classList.remove('ge-empty');var items=nearby.map(function(entry){var e=entry.event,kind=kindMap[e.kind]||kindMap.event,name=(e.names&&(e.names[l]||e.names.en||e.names.ko))||'',period=formatShortPeriod(e.start,e.end,today);return['['+kind+'] '+name+' · '+formatDistance(entry.distM)+' · '+period,e.source];});fill(bottom,items,false);bTrack.style.animationDuration=Math.max(24,nearby.length*9)+'s';}
function position(){var news=document.getElementById('giloa-news-ticker'),hud=document.getElementById('hud');var top=news?news.getBoundingClientRect().bottom+5:140;var h=hud?hud.getBoundingClientRect().top:innerHeight-80;var b=Math.max(36,innerHeight-h+4);bottom.style.bottom=b+'px';[left,right].forEach(function(el){el.style.top=top+'px';el.style.bottom=(b+34)+'px';el.style.display=innerHeight-b-top<130?'none':'flex';});}
function syncDistrict(){var changed=false,title='',m=getMapInstance();if(m&&m!==boundMap&&typeof m.on==='function'){boundMap=m;m.on('moveend',syncDistrict);}var nextPos=readEventAnchorPos();if(nextPos&&(!userPos||haversineMeters(userPos.lat,userPos.lng,nextPos.lat,nextPos.lng)>30)){userPos=nextPos;changed=true;}try{if(typeof currentPos!=='undefined'&&currentPos&&typeof currentPositionTimestamp==='number'&&Date.now()-currentPositionTimestamp<=120000&&typeof currentAccuracy==='number'&&currentAccuracy<=100&&typeof findAdminDistrictAt==='function')title=getAdminFeatureTitle(findAdminDistrictAt(currentPos));}catch(e){}var parts=title.trim().split(/\s+/),nextArea=parts[0]||'',nextDistrict=parts.length>1?parts[parts.length-1]:'';if(/세종/.test(nextArea)&&!nextDistrict)nextDistrict=nextArea;var nextRegion=/서울/.test(nextArea)?'songpa':/부산/.test(nextArea)?'busan':/제주/.test(nextArea)?'jeju':nextArea;if(nextDistrict!==district||nextRegion!==region){district=nextDistrict;area=nextArea;region=nextRegion;changed=true;}if(changed)render();}
function loadEvents(){var fetchJson=function(url){return fetch(url,{cache:'no-cache'}).then(function(r){if(!r.ok)throw Error(url);return r.json();}).then(function(d){return Array.isArray(d.events)?d.events:[];}).catch(function(){return[];});};return Promise.all([fetchJson('./data/nationwide-events.json'),fetchJson('./data/popup-stores.json')]).then(function(results){events=mergeEventLists(results[0],results[1]);render();});}
reloadNearbyEvents=loadEvents;
render();syncDistrict();setInterval(syncDistrict,5000);position();window.addEventListener('resize',position);window.addEventListener('giloa:ready',syncDistrict);if(typeof ResizeObserver==='function'){var ro=new ResizeObserver(position);['hud','giloa-news-ticker'].forEach(function(id){var e=document.getElementById(id);if(e)ro.observe(e);});}new MutationObserver(render).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});loadEvents();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init);else init();})();