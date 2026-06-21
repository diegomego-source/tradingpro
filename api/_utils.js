const https = require('https');

let yhCookie = null;
let yhCrumb = null;

function rawFetch(targetUrl, extraHeaders = {}) {
  return new Promise((resolve, reject) => {
    const opts = {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'application/json,text/html,*/*;q=0.9',
        'Accept-Language': 'en-US,en;q=0.9',
        ...extraHeaders,
      },
    };
    const req = https.get(targetUrl, opts, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return rawFetch(res.headers.location, extraHeaders).then(resolve).catch(reject);
      }
      const chunks = [];
      res.on('data', c => chunks.push(c));
      res.on('end', () => {
        const data = Buffer.concat(chunks).toString('utf8');
        resolve({ status: res.statusCode, headers: res.headers, body: data });
      });
    });
    req.on('error', reject);
    req.setTimeout(15000, () => { req.destroy(); reject(new Error('Timeout')); });
  });
}

async function ensureCrumb() {
  if (yhCrumb) return;
  try {
    const r1 = await rawFetch('https://fc.yahoo.com');
    const setCookie = r1.headers['set-cookie'];
    if (setCookie) {
      yhCookie = setCookie.map(c => c.split(';')[0]).join('; ');
    }
    const r2 = await rawFetch('https://query1.finance.yahoo.com/v1/test/getcrumb', yhCookie ? { Cookie: yhCookie } : {});
    if (r2.status === 200 && r2.body && r2.body.length < 50) {
      yhCrumb = r2.body.trim();
    }
  } catch(e) { /* will proceed without crumb */ }
}

async function fetchUrl(targetUrl) {
  await ensureCrumb();
  const headers = {};
  if (yhCookie) headers['Cookie'] = yhCookie;
  const r = await rawFetch(targetUrl, headers);
  if (r.headers['set-cookie']) {
    yhCookie = r.headers['set-cookie'].map(c => c.split(';')[0]).join('; ');
  }
  try { return { status: r.status, body: JSON.parse(r.body) }; }
  catch(e) { return { status: r.status, body: r.body }; }
}

function getCrumb() { return yhCrumb; }

module.exports = { fetchUrl, getCrumb };
