/* GILOA News ticker — isolated module; does not touch map/GPS/storage state. */
(function () {
  "use strict";
  var API_URL = "https://fancy-king-3c9f.dotolee12.workers.dev/api/news";
  var COPY = {
    ko: { label: "NEWS", loading: "뉴스를 불러오는 중…", setup: "뉴스 서버 연결을 준비 중입니다.", error: "뉴스를 불러오지 못했어요. 잠시 후 다시 시도합니다.", empty: "표시할 뉴스가 없습니다.", pause: "뉴스 스크롤 일시 정지", resume: "뉴스 스크롤 재생" },
    en: { label: "NEWS", loading: "Loading headlines…", setup: "News service setup is pending.", error: "Headlines unavailable. Retrying shortly.", empty: "No headlines available.", pause: "Pause headlines", resume: "Resume headlines" },
    ja: { label: "NEWS", loading: "ニュースを読み込み中…", setup: "ニュースサービスの接続準備中です。", error: "ニュースを取得できません。しばらくして再試行します。", empty: "表示できるニュースはありません。", pause: "スクロールを一時停止", resume: "スクロールを再開" },
    zh: { label: "NEWS", loading: "正在加载新闻…", setup: "新闻服务正在准备连接。", error: "暂时无法获取新闻，将稍后重试。", empty: "暂无新闻。", pause: "暂停滚动", resume: "继续滚动" },
    es: { label: "NEWS", loading: "Cargando titulares…", setup: "El servicio de noticias aún se está configurando.", error: "No se pudieron cargar las noticias. Se volverá a intentar.", empty: "No hay titulares disponibles.", pause: "Pausar titulares", resume: "Reanudar titulares" }
  };
  var CATEGORY = {
    ko: {사회:"사회",경제:"경제",문화:"문화",스포츠:"스포츠",세계:"세계",IT:"IT",연예:"연예"},
    en: {사회:"Society",경제:"Business",문화:"Culture",스포츠:"Sports",세계:"World",IT:"Technology",연예:"Entertainment"},
    ja: {사회:"社会",경제:"経済",문화:"文化",스포츠:"スポーツ",세계:"世界",IT:"IT",연예:"芸能"},
    zh: {사회:"社会",경제:"经济",문화:"文化",스포츠:"体育",세계:"国际",IT:"科技",연예:"娱乐"},
    es: {사회:"Sociedad",경제:"Economía",문화:"Cultura",스포츠:"Deportes",세계:"Mundo",IT:"Tecnología",연예:"Entretenimiento"}
  };
  var lang = "ko", root, track, timer;
  function words() { return COPY[lang] || COPY.en; }
  function safeUrl(value) {
    try { var u = new URL(value); return /^https?:$/.test(u.protocol) ? u.href : ""; } catch (_) { return ""; }
  }
  function make(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text != null) el.textContent = text;
    return el;
  }
  function setStatus(message) {
    var status = root && root.querySelector(".giloa-news-status");
    if (status) status.textContent = message;
  }
  function setPaused(paused) {
    if (!root) return;
    root.classList.toggle("is-paused", paused);
    var button = root.querySelector(".giloa-news-pause");
    if (button) {
      button.setAttribute("aria-label", paused ? words().resume : words().pause);
      button.textContent = paused ? "▶" : "Ⅱ";
    }
  }
  function render(items) {
    track.textContent = "";
    if (!items.length) { setStatus(words().empty); return; }
    items.forEach(function (item) {
      var href = safeUrl(item.link);
      if (!href) return;
      var link = make("a", "giloa-news-item");
      link.href = href; link.target = "_blank"; link.rel = "noopener noreferrer";
      var category = make("span", "giloa-news-category", (CATEGORY[lang] || CATEGORY.en)[item.category] || item.category || "NEWS");
      var title = make("span", "giloa-news-title", item.title || "");
      link.appendChild(category); link.appendChild(title); track.appendChild(link);
    });
    if (!track.children.length) { setStatus(words().empty); return; }
    var copy = track.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    Array.prototype.forEach.call(copy.querySelectorAll("a"), function (a) { a.setAttribute("tabindex", "-1"); });
    track.appendChild(copy);
    setStatus("");
    var width = track.scrollWidth / 2;
    track.style.setProperty("--giloa-news-distance", "-" + width + "px");
    track.style.setProperty("--giloa-news-duration", Math.max(45, width / 45) + "s");
  }
  function refresh() {
    if (!API_URL || API_URL.indexOf("YOUR-CLOUDFLARE-WORKER") >= 0) {
      setStatus(words().setup); return;
    }
    setStatus(words().loading);
    fetch(API_URL, { method: "GET", mode: "cors", credentials: "omit", cache: "no-store" })
      .then(function (response) { if (!response.ok) throw new Error("HTTP " + response.status); return response.json(); })
      .then(function (data) { render(Array.isArray(data.items) ? data.items : []); })
      .catch(function () { setStatus(words().error); });
  }
  function init() {
    var top = document.getElementById("top-bar");
    if (!top || document.getElementById("giloa-news-ticker")) return;
    lang = (document.documentElement.lang || "ko").slice(0, 2);
    if (!COPY[lang]) lang = "en";
    root = make("section", "giloa-news-ticker");
    root.id = "giloa-news-ticker";
    root.setAttribute("aria-label", "News headlines");
    var brand = make("span", "giloa-news-brand", words().label);
    var viewport = make("div", "giloa-news-viewport");
    track = make("div", "giloa-news-track");
    viewport.appendChild(track);
    var status = make("span", "giloa-news-status", words().loading);
    var pause = make("button", "giloa-news-pause", "Ⅱ");
    pause.type = "button"; pause.setAttribute("aria-label", words().pause);
    pause.addEventListener("click", function () { setPaused(!root.classList.contains("is-paused")); });
    root.appendChild(brand); root.appendChild(viewport); root.appendChild(status); root.appendChild(pause);
    document.body.appendChild(root);
    root.addEventListener("mouseenter", function () { setPaused(true); });
    root.addEventListener("mouseleave", function () { if (!root.contains(document.activeElement)) setPaused(false); });
    root.addEventListener("focusin", function () { setPaused(true); });
    root.addEventListener("focusout", function (event) { if (!root.contains(event.relatedTarget)) setPaused(false); });
    root.addEventListener("touchstart", function () { setPaused(true); }, { passive: true });
    root.addEventListener("touchend", function () { setPaused(false); }, { passive: true });
    refresh();
    timer = window.setInterval(refresh, 20 * 60 * 1000);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) refresh(); });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
