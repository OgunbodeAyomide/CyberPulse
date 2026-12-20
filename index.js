// CyberPulse server: serves /public and the /api routes

require('dotenv').config();

const express = require('express');
const path = require('path');
const { fetchNvd, cleanCve } = require('./nvd');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

const SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

// GET /api/cves?keyword=&severity=&cveId=&days=
// Searches NVD and returns { total, results }
app.get('/api/cves', async (req, res) => {
  const { keyword, severity, cveId, days } = req.query;
  const params = { resultsPerPage: 10 };

  if (cveId) {
    if (!/^CVE-\d{4}-\d{4,}$/i.test(cveId)) {
      return res.status(400).json({ error: 'cveId must look like CVE-2021-44228' });
    }
    params.cveId = cveId.toUpperCase();
  }

  if (keyword) {
    params.keywordSearch = keyword;
  }

  if (severity) {
    if (!SEVERITIES.includes(severity.toUpperCase())) {
      return res.status(400).json({ error: 'severity must be CRITICAL, HIGH, MEDIUM or LOW' });
    }
    params.cvssV3Severity = severity.toUpperCase();
  }

  // Limits results to CVEs published in the last N days (NVD max is 120)
  if (days) {
    const numDays = Number(days);
    if (!Number.isInteger(numDays) || numDays < 1 || numDays > 120) {
      return res.status(400).json({ error: 'days must be a whole number from 1 to 120' });
    }
    const end = new Date();
    const start = new Date(end.getTime() - numDays * 24 * 60 * 60 * 1000);
    params.pubStartDate = start.toISOString();
    params.pubEndDate = end.toISOString();
  }

  try {
    const data = await fetchNvd(params);

    // Newest first
    const results = data.vulnerabilities
      .map(cleanCve)
      .sort((a, b) => new Date(b.published) - new Date(a.published));

    res.json({ total: data.totalResults, results });
  } catch (error) {
    console.error(error.message);
    res.status(502).json({ error: 'Could not get data from NVD. Please try again in a moment.' });
  }
});

// Starts the server only when run with `node index.js`
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`CyberPulse running at http://localhost:${PORT}`);
  });
}

module.exports = app;
