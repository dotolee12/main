/* GILOA: independent Naver news ticker. No GPS, map, or user-storage access. */
(function () {
  "use strict";
  var API_URL = "https://fancy-king-3c9f.dotolee12.workers.dev/";
  var INTERVAL = 15 * 60 * 1000;
  var RETRY = 2 * 60 * 1000;
  var COPY = {
    ko: ["네이버 뉴스", "뉴스 불러오는 중…", "뉴스 연결 중 · 잠시 후 재시도", "표시할 뉴스가 없습니다.", "일시 정지", "재생"],
    en: ["NAVER NEWS", "Loading headlines…", "News unavailable · retrying", "No headlines available.", "Pause headlines", "Resume headlines"],
    ja: ["NAVERニュース", "ニュースを読み込み中…", "接続できません · 再試行します", "ニュースはありません。", "一時停止", "再生"],
    zh: ["NAVER 新闻", "正在加载新闻…", "新闻暂不可用 · 稍后重试", "暂无新闻。", "暂停", "继续"],
    "zh-tw": ["NAVER 新聞", "正在載入新聞…", "新聞暫不可用 · 稍後重試", "暫無新聞。", "暫停", "繼續"],
    es: ["NAVER NEWS", "Cargando titulares…", "Noticias no disponibles · reintentando", "Sin titulares.", "Pausar", "Reanudar"],
    fr: ["NAVER NEWS", "Chargement des titres…", "Actualités indisponibles · nouvel essai", "Aucun titre disponible.", "Mettre en pause", "Reprendre"]
  };
  var CATEGORIES = ["정치", "경제", "사회", "문화", "스포츠", "IT", "세계", "연예"];
  var LABELS = {
    ko: CATEGORIES, en: ["Politics","Economy","Society","Culture","Sports","Tech","World","Entertainment"],
    ja: ["政治","経済","社会","文化","スポーツ","IT","世界","芸能"],
    zh: ["政治","经济","社会","文化","体育","科技","国际","娱乐"],
    "zh-tw": ["政治","經濟","社會","文化","體育","科技","國際","娛樂"],
    es: ["Política","Economía","Sociedad","Cultura","Deportes","Tecnología","Mundo","Entretenimiento"],
    fr: ["Politique","Économie","Société","Culture","Sports","Tech","Monde","Divertissement"]
  };
  function language(value) {
    value = String(value || "ko").toLowerCase();
    if (/^zh-(tw|hk|hant)/.test(value)) return "zh-tw";
    value = value.split("-")[0];
    return COPY[value] ? value : "en";
  }
  function normalize(data) {
    var result = [], seen = Object.create(null);
    (data && Array.isArray(data.items) ? data.items : []).forEach(function (item) {
      if (!item || typeof item.title !== "string") return;
      var title = item.title.trim();
      if (!title || seen[title]) return;
      // The live Worker returns "url"; accept "link" from the earlier API version too.
      var raw = item.url || item.link;
      if (typeof raw !== "string") return;
      try {
        var link = new URL(raw);
        if (link.protocol !== "https:" && link.protocol !== "http:") return;
        if (link.username || link.password) return;
        seen[title] = true;
        result.push({ title: title, url: link.href, category: String(item.category || "") });
      } catch (_) {}
    });
    return result.slice(0, 70);
  }
  // Reusable pure functions for automated contract tests, not a browser global.
  if (typeof module === "object" && module.exports) {
    module.exports = { normalize: normalize, language: language, apiUrl: API_URL };
    return;
  }
  var root, viewport, track, brand, status, pause, items = [], nextDue = 0;
  var timer, inFlight = false, paused = false, state = 1;
  function copy() { return COPY[language(document.documentElement.lang)]; }
  function make(tag, cls, label) {
    var el = document.createElement(tag);
    el.className = cls;
    if (label != null) el.textContent = label;
    return el;
  }
  function updateCopy() {
    var words = copy();
    brand.textContent = words[0];
    root.setAttribute("aria-label", words[0]);
    status.textContent = state ? words[state] : "";
    status.hidden = !state;
    pause.setAttribute("aria-label", words[paused ? 5 : 4]);
    pause.title = words[paused ? 5 : 4];
    pause.setAttribute("aria-pressed", String(paused));
    pause.textContent = paused ? "▶" : "Ⅱ";
  }
  function setPaused(value) {
    paused = value;
    root.classList.toggle("is-paused", value);
    updateCopy();
  }
  function render() {
    track.textContent = "";
    var group = make("div", "giloa-news-group");
    var categories = LABELS[language(document.documentElement.lang)] || LABELS.en;
    items.forEach(function (item) {
      var link = make("a", "giloa-news-item");
      link.href = item.url;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      var index = CATEGORIES.indexOf(item.category);
      link.appendChild(make("span", "giloa-news-category", index < 0 ? item.category : categories[index]));
      link.appendChild(make("span", "giloa-news-title", item.title));
      group.appendChild(link);
    });
    if (items.length) {
      var duplicate = group.cloneNode(true);
      duplicate.classList.add("giloa-news-duplicate");
      duplicate.setAttribute("aria-hidden", "true");
      Array.prototype.forEach.call(duplicate.querySelectorAll("a"), function (a) { a.tabIndex = -1; });
      track.appendChild(group);
      track.appendChild(duplicate);
      function measure() {
        var width = group.getBoundingClientRect().width;
        track.style.setProperty("--giloa-news-duration", Math.max(30, width / 48) + "s");
      }
      measure();
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(measure);
    }
    updateCopy();
  }
  function schedule(delay) {
    clearTimeout(timer);
    nextDue = Date.now() + delay;
    timer = setTimeout(refresh, delay);
  }
  function refresh() {
    if (document.hidden || inFlight) return;
    inFlight = true;
    if (!items.length) { state = 1; updateCopy(); }
    var controller = typeof AbortController === "function" ? new AbortController() : null;
    var timeout = controller ? setTimeout(function () { controller.abort(); }, 12000) : null;
    fetch(API_URL, { mode: "cors", credentials: "omit", signal: controller ? controller.signal : undefined })
      .then(function (response) {
        if (!response.ok) throw new Error("News HTTP " + response.status);
        return response.json();
      })
      .then(function (data) {
        var fresh = normalize(data);
        if (!fresh.length && data.errors && data.errors.length) throw new Error("News source unavailable");
        items = fresh;
        state = items.length ? 0 : 3;
        render();
        schedule(INTERVAL);
      })
      .catch(function () {
        // Keep the last successfully loaded headlines when temporarily offline.
        if (!items.length) { state = 2; updateCopy(); }
        schedule(RETRY);
      })
      .then(function () { clearTimeout(timeout); inFlight = false; });
  }
  function init() {
    if (!document.getElementById("top-bar") || document.getElementById("giloa-news-ticker")) return;
    root = make("section", "giloa-news-ticker");
    root.id = "giloa-news-ticker";
    brand = make("span", "giloa-news-brand");
    viewport = make("div", "giloa-news-viewport");
    track = make("div", "giloa-news-track");
    status = make("span", "giloa-news-status");
    status.setAttribute("role", "status");
    pause = make("button", "giloa-news-pause");
    pause.type = "button";
    pause.addEventListener("click", function () { setPaused(!paused); });
    viewport.appendChild(track);
    viewport.appendChild(status);
    root.appendChild(brand); root.appendChild(viewport); root.appendChild(pause);
    document.body.appendChild(root);
    updateCopy();
    if (typeof MutationObserver === "function") {
      new MutationObserver(function () { render(); }).observe(document.documentElement, { attributes:true, attributeFilter:["lang"] });
    }
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden && Date.now() >= nextDue) refresh();
    });
    window.addEventListener("online", function () { if (!items.length && Date.now() >= nextDue) refresh(); });
    refresh();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
