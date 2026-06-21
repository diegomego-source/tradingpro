const { fetchUrl } = require('./_utils');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }

  const { symbol, interval = '1d', range = '1y' } = req.query;
  if (!symbol) { res.status(400).json({ error: 'symbol required' }); return; }

  try {
    const target = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=${interval}&range=${range}&includeAdjustedClose=true`;
    const result = await fetchUrl(target);
    res.status(200).json(result.body);
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
};
