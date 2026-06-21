const { fetchUrl, getCrumb } = require('./_utils');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }

  const { id, count = 25 } = req.query;
  if (!id) { res.status(400).json({ error: 'id required' }); return; }

  try {
    const crumb = getCrumb();
    const crumbParam = crumb ? `&crumb=${encodeURIComponent(crumb)}` : '';
    const target = `https://query2.finance.yahoo.com/v1/finance/screener/predefined/saved?formatted=true&scrIds=${encodeURIComponent(id)}&count=${count}&start=0${crumbParam}`;
    const result = await fetchUrl(target);
    res.status(200).json(result.body);
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
};
