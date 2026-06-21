const { fetchUrl, getCrumb } = require('./_utils');

const MODULES = [
  'assetProfile','summaryDetail','defaultKeyStatistics','financialData',
  'incomeStatementHistory','incomeStatementHistoryQuarterly',
  'balanceSheetHistory','balanceSheetHistoryQuarterly',
  'cashflowStatementHistory','earningsHistory','earnings',
  'recommendationTrend','upgradeDowngradeHistory','insiderTransactions',
  'majorHoldersBreakdown','institutionOwnership','calendarEvents','price',
].join(',');

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }

  const { symbol } = req.query;
  if (!symbol) { res.status(400).json({ error: 'symbol required' }); return; }

  try {
    const crumb = getCrumb();
    const crumbParam = crumb ? `&crumb=${encodeURIComponent(crumb)}` : '';
    const target = `https://query2.finance.yahoo.com/v10/finance/quoteSummary/${encodeURIComponent(symbol)}?modules=${MODULES}${crumbParam}`;
    const result = await fetchUrl(target);
    res.status(200).json(result.body);
  } catch(e) {
    res.status(500).json({ error: e.message });
  }
};
