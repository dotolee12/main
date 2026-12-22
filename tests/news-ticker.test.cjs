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
