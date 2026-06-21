const { fetchUrl } = require('./_utils');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }

  const { symbol } = req.query;
  if (!symbol) { res.status(400).json({ error: 'symbol required' }); return; }

  try {
    const target = `https://query1.finance.yahoo.com/v1/finance/search?q=${encodeURIComponent(symbol)}&newsCount=20&quotesCount=0&enableFuzzyQuery=false`;
    const result = await fetchUrl(target);
    res.status(200).json(result.body);
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
};
