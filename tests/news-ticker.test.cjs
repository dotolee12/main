const test = require("node:test");
const assert = require("node:assert/strict");
const { normalize, language, apiUrl } = require("../features/news/news-ticker.js");
test("live Worker url field, legacy link, title and category are preserved", () => {
  const items = normalize({items:[
    {category:"정치",title:"기사 제목",url:"https://n.news.naver.com/article/1"},
    {category:"경제",title:"Legacy headline",link:"https://news.naver.com/2"}
  ]});
  assert.equal(items.length,2);
  assert.equal(items[0].url,"https://n.news.naver.com/article/1");
  assert.equal(items[0].category,"정치");
  assert.equal(items[1].url,"https://news.naver.com/2");
  assert.equal(apiUrl, "https://fancy-king-3c9f.dotolee12.workers.dev/");
});
test("missing, duplicate, unsafe and credential-bearing items are rejected", () => {
  assert.equal(normalize({items:[
    {title:"Hi",url:"https://example.com"},
    {title:"Hi",url:"https://example.com/dup"},
    {title:"Unsafe",url:"javascript:alert(1)"},
    {title:"Private",url:"https://user:pass@example.com/"},
    null,
    {title:" ",url:"https://example.com"}
  ]}).length,1);
  assert.deepEqual(normalize({errors:[{status:401}]}),[]);
});
test("all GILOA languages, regional variants and safe fallback", () => {
  for (const lang of ["ko","en","ja","fr","es","zh"]) assert.equal(language(lang),lang);
  assert.equal(language("zh-CN"),"zh");
  assert.equal(language("zh-Hant"),"zh-tw");
  assert.equal(language("zh-TW"),"zh-tw");
  assert.equal(language("xx"),"en");
});

const { createHeadlineTranslator, formatBatch, parseBatch, makeBatches, targetCode } = require("../features/news/news-ticker.js");

test("batch markers keep translated headlines tied to their articles", () => {
  assert.equal(formatBatch(["첫 제목", "둘째 제목"]), "⟦1⟧ 첫 제목\n⟦2⟧ 둘째 제목");
  assert.deepEqual(parseBatch("⟦2⟧ Second title\n⟦1⟧ First title", 2), ["First title", "Second title"]);
  assert.equal(parseBatch("⟦1⟧ First\n⟦1⟧ Wrong article", 2), null);
  assert.equal(parseBatch("Only one translation", 2), null);
  assert.equal(parseBatch("", 0), null);
  assert.deepEqual(targetCode("zh"), "zh-CN");
  assert.deepEqual(targetCode("zh-tw"), "zh-TW");
  const longTitles = Array.from({length:35}, (_, i)=>("긴 제목 ".repeat(35)+i));
  const batches = makeBatches(longTitles);
  assert.deepEqual(batches.flat(), longTitles);
  assert.ok(batches.every((batch)=>batch.length <= 7 && encodeURIComponent(formatBatch(batch)).length <= 4500));
});
test("titles translate only for selected language and cached results are reused", async () => {
  const calls = [];
  const translator = createHeadlineTranslator(async (text, lang) => {
    calls.push([text, lang]);
    return text.replace("첫 제목", lang === "ja" ? "最初の見出し" : "First headline")
               .replace("둘째 제목", lang === "ja" ? "次の見出し" : "Second headline");
  });
  const articles = [{title:"첫 제목",url:"https://example.com/a"}, {title:"둘째 제목",url:"https://example.com/b"}];
  await translator.translate(articles, "en");
  assert.equal(translator.get(articles[0].title, "en"), "First headline");
  assert.equal(translator.get(articles[1].title, "en"), "Second headline");
  assert.equal(articles[0].title, "첫 제목");
  assert.equal(articles[0].url, "https://example.com/a");
  await translator.translate(articles, "en");
  assert.equal(calls.length, 1);
  await translator.translate(articles, "ko");
  assert.equal(calls.length, 1);
  assert.equal(translator.get(articles[0].title, "ko"), articles[0].title);
  await translator.translate(articles, "ja");
  assert.equal(translator.get(articles[0].title, "ja"), "最初の見出し");
  assert.equal(translator.get(articles[0].title, "en"), "First headline");
  assert.equal(calls.length, 2);
});
test("lost batch markers fall back to individual titles, never mix article titles", async () => {
  const calls = [];
  const translator = createHeadlineTranslator(async (text) => {
    calls.push(text);
    if (text.includes("⟦")) return "invalid combined translation";
    return text === "가" ? "First" : "Second";
  });
  await translator.translate([{title:"가"}, {title:"나"}], "fr");
  assert.equal(translator.get("가", "fr"), "First");
  assert.equal(translator.get("나", "fr"), "Second");
  assert.equal(calls.length, 3);
});
test("provider failure preserves original, retries later, and stops stale jobs", async () => {
  let fail = true, calls = 0;
  const translator = createHeadlineTranslator(async (text) => {
    calls++;
    if (fail) throw Error("rate limited");
    return "Translated";
  });
  await translator.translate([{title:"속보"}], "es");
  assert.equal(translator.get("속보", "es"), "속보");
  fail = false;
  await translator.translate([{title:"속보"}], "es");
  assert.equal(translator.get("속보", "es"), "Translated");
  await translator.translate([{title:"다른 속보"}], "fr", ()=>false);
  assert.equal(translator.get("다른 속보", "fr"), "다른 속보");
  assert.equal(calls, 2);
});
