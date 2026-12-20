// index.js
// Main entry point for the CyberPulse backend.
// The server does two jobs:
//   1. Serves the frontend files (HTML/CSS/JS) from the /public folder.
//   2. Provides /api routes that the frontend calls with fetch().

// Load variables from the .env file into process.env
require('dotenv').config();

const express = require('express');
const path = require('path');
const { fetchNvd, cleanCve } = require('./nvd');

const app = express();
const PORT = process.env.PORT || 3000;

// Lets Express read JSON sent in a request body (needed for POST /api/saved later)
app.use(express.json());

// Serve everything inside /public as static files.
// Visiting http://localhost:3000/ loads public/index.html.
app.use(express.static(path.join(__dirname, 'public')));

// Simple test route so we can check the server is running.
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// The severity levels NVD accepts for cvssV3Severity
const SEVERITIES = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

// GET /api/cves
// Searches NVD and returns a cleaned-up list of vulnerabilities.
// Optional query parameters:
//   keyword  - search text, e.g. ?keyword=Microsoft
//   severity - CRITICAL, HIGH, MEDIUM or LOW
//   cveId    - one exact CVE, e.g. ?cveId=CVE-2021-44228
//   days     - only CVEs published in the last N days (1-120)
app.get('/api/cves', async (req, res) => {
  const { keyword, severity, cveId, days } = req.query;

  // Build the parameters we will send to NVD
  const params = { resultsPerPage: 10 };

  if (cveId) {
    // A CVE ID always looks like CVE-YEAR-NUMBER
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

  if (days) {
    const numDays = Number(days);
    // NVD does not allow a date range longer than 120 days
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

    // Send back only what the frontend needs, newest first
    const results = data.vulnerabilities
      .map(cleanCve)
      .sort((a, b) => new Date(b.published) - new Date(a.published));

    res.json({ total: data.totalResults, results });
  } catch (error) {
    console.error(error.message);
    res.status(502).json({ error: 'Could not get data from NVD. Please try again in a moment.' });
  }
});

// Only start listening when this file is run directly (npm start).
// When Vercel or our tests import the app, they handle the server themselves.
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`CyberPulse running at http://localhost:${PORT}`);
  });
}

// Export the app so Vercel and the Jest tests can use it
module.exports = app;
