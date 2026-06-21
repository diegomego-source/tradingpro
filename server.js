const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const url = require('url');

const PORT = 8080;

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
        resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString('utf8') });
      });
    });
    req.on('error', reject);
    req.setTimeout(15000, () => { req.destroy(); reject(new Error('Timeout')); });
  });
}

async function initYahooCrumb() {
  try {
    const r1 = await rawFetch('https://fc.yahoo.com');
    const setCookie = r1.headers['set-cookie'];
    if (setCookie) yhCookie = setCookie.map(c => c.split(';')[0]).join('; ');
    const r2 = await rawFetch('https://query1.finance.yahoo.com/v1/test/getcrumb', yhCookie ? { Cookie: yhCookie } : {});
    if (r2.status === 200 && r2.body && r2.body.length < 50) {
      yhCrumb = r2.body.trim();
      console.log('  ✓ Yahoo crumb obtenido:', yhCrumb);
    }
  } catch(e) {
    console.log('  ⚠ Sin crumb:', e.message);
  }
}

async function fetchUrl(targetUrl) {
  const headers = {};
  if (yhCookie) headers['Cookie'] = yhCookie;
  const r = await rawFetch(targetUrl, headers);
  if (r.headers['set-cookie']) yhCookie = r.headers['set-cookie'].map(c => c.split(';')[0]).join('; ');
  try { return { status: r.status, body: JSON.parse(r.body) }; }
  catch(e) { return { status: r.status, body: r.body }; }
}

const MODULES = [
  'assetProfile','summaryDetail','defaultKeyStatistics','financialData',
  'incomeStatementHistory','incomeStatementHistoryQuarterly',
  'balanceSheetHistory','balanceSheetHistoryQuarterly',
  'cashflowStatementHistory','earningsHistory','earnings',
  'recommendationTrend','upgradeDowngradeHistory','insiderTransactions',
  'majorHoldersBreakdown','institutionOwnership','calendarEvents','price',
].join(',');

const server = http.createServer(async (req, res) => {
  const parsed = url.parse(req.url, true);
  const pathname = parsed.pathname;
  const q = parsed.query;

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  if (req.method === 'OPTIONS') { res.writeHead(204); res.end(); return; }

  function sendJSON(data) {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(data));
  }
  function sendErr(e) {
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: e.message }));
  }

  // /api/chart?symbol=X&interval=X&range=X
  if (pathname === '/api/chart') {
    const { symbol, interval = '1d', range = '1y' } = q;
    try {
      const target = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=${interval}&range=${range}&includeAdjustedClose=true`;
      const r = await fetchUrl(target);
      sendJSON(r.body);
    } catch(e) { sendErr(e); }
    return;
  }

  // /api/fundamentals?symbol=X
  if (pathname === '/api/fundamentals') {
    const { symbol } = q;
    const crumbParam = yhCrumb ? `&crumb=${encodeURIComponent(yhCrumb)}` : '';
    try {
      const target = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(symbol)}?modules=${MODULES}${crumbParam}`;
      const r = await fetchUrl(target);
      sendJSON(r.body);
    } catch(e) { sendErr(e); }
    return;
  }

  // /api/news?symbol=X
  if (pathname === '/api/news') {
    const { symbol } = q;
    try {
      const target = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(symbol)}&newsCount=20&quotesCount=0&enableFuzzyQuery=false`;
      const r = await fetchUrl(target);
      sendJSON(r.body);
    } catch(e) { sendErr(e); }
    return;
  }

  // /api/options?symbol=X
  if (pathname === '/api/options') {
    const { symbol } = q;
    try {
      const target = `https://query1.finance.yahoo.com/v7/finance/options/${encodeURIComponent(symbol)}`;
      const r = await fetchUrl(target);
      sendJSON(r.body);
    } catch(e) { sendErr(e); }
    return;
  }

  // /api/screener?id=X&count=X
  if (pathname === '/api/screener') {
    const { id, count = 25 } = q;
    const crumbParam = yhCrumb ? `&crumb=${encodeURIComponent(yhCrumb)}` : '';
    try {
      const target = `https://query2.finance.yahoo.com/v1/finance/screener/predefined/saved?formatted=true&scrIds=${encodeURIComponent(id)}&count=${count}&start=0${crumbParam}`;
      const r = await fetchUrl(target);
      sendJSON(r.body);
    } catch(e) { sendErr(e); }
    return;
  }

  // /api/quotes?symbols=X,Y
  if (pathname === '/api/quotes') {
    const { symbols } = q;
    const crumbParam = yhCrumb ? `&crumb=${encodeURIComponent(yhCrumb)}` : '';
    const fields = 'shortName,regularMarketPrice,regularMarketChangePercent,regularMarketVolume,marketCap,trailingPE,fiftyTwoWeekHigh,fiftyTwoWeekLow,regularMarketChange,averageDailyVolume3Month';
    try {
      const target = `https://query1.finance.yahoo.com/v7/finance/quote?symbols=${encodeURIComponent(symbols)}&fields=${fields}${crumbParam}`;
      const r = await fetchUrl(target);
      sendJSON(r.body);
    } catch(e) { sendErr(e); }
    return;
  }

  // Static files
  let filePath = pathname === '/' ? '/index.html' : pathname;
  filePath = path.join(__dirname, filePath);
  const ext = path.extname(filePath);
  const mimeTypes = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
  const contentType = mimeTypes[ext] || 'text/plain';

  fs.readFile(filePath, (err, content) => {
    if (err) { res.writeHead(404); res.end('Not found'); return; }
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(content);
  });
});

server.listen(PORT, '0.0.0.0', async () => {
  const { networkInterfaces } = require('os');
  const nets = networkInterfaces();
  let lanIP = 'localhost';
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) { lanIP = net.address; break; }
    }
  }
  console.log(`\n  ✅ TradingPro iniciado\n`);
  console.log(`  📟 Local:   http://localhost:${PORT}`);
  console.log(`  📱 Red LAN: http://${lanIP}:${PORT}\n`);
  await initYahooCrumb();
});
