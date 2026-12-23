# GILOA Naver News ticker deployment

## Files
- `worker.js`: Cloudflare Worker proxy. Naver credentials stay in Worker secrets.
- `wrangler.toml`: Worker project settings.
- `news-ticker.js` / `news-ticker.css`: isolated UI module.

## 1. Create Worker
Create a Worker named `giloa-news` in Cloudflare and paste `worker.js`, or deploy this folder with Wrangler.

## 2. Add secrets
In Worker > Settings > Variables and Secrets, add these as **Secret** values:
- `NAVER_CLIENT_ID`
- `NAVER_CLIENT_SECRET`

Never put either value in GitHub, website JavaScript, or chat.

## 3. Naver API
Enable NAVER API HUB Search API / News search. The Worker calls:
`https://naverapihub.apigw.ntruss.com/search/v1/news`
with `X-NCP-APIGW-API-KEY-ID` and `X-NCP-APIGW-API-KEY` headers.

## 4. Connect frontend
After deployment, replace the `API_URL` value at the top of `news-ticker.js` with:
`https://YOUR-WORKER.workers.dev/api/news`
Then rebuild the bundles and deploy the site.

## Notes
- Seven topic queries are combined and deduplicated.
- Worker cache duration is 20 minutes; the browser refreshes every 20 minutes.
- The UI labels support Korean, English, Japanese, Chinese, and Spanish. Naver headlines remain in their original language.
- This module does not read or write GPS, map, photo, or journey storage.
