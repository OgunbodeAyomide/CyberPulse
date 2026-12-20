// CyberPulse server: serves /public and the /api routes

require('dotenv').config();

const express = require('express');
const path = require('path');
const { fetchNvd, cleanCve } = require('./nvd');
const supabase = require('./supabase');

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

// Cached severity counts, refreshed at most once an hour
const CACHE_TIME = 60 * 60 * 1000;
let statsCache = { data: null, time: 0 };

// GET /api/stats
// Returns the number of CVEs for each severity level
app.get('/api/stats', async (req, res) => {
  if (statsCache.data && Date.now() - statsCache.time < CACHE_TIME) {
    return res.json(statsCache.data);
  }

  try {
    // resultsPerPage=1 since only totalResults is used
    const responses = await Promise.all(
      SEVERITIES.map((level) => fetchNvd({ cvssV3Severity: level, resultsPerPage: 1 }))
    );

    const counts = {};
    SEVERITIES.forEach((level, i) => {
      counts[level] = responses[i].totalResults;
    });

    statsCache = { data: { counts, updated: new Date().toISOString() }, time: Date.now() };
    res.json(statsCache.data);
  } catch (error) {
    console.error(error.message);

    // Falls back to the last cached counts if NVD fails
    if (statsCache.data) {
      return res.json(statsCache.data);
    }
    res.status(502).json({ error: 'Could not get stats from NVD. Please try again in a moment.' });
  }
});

// Returns a 500 error if Supabase is not set up in .env
function requireSupabase(req, res, next) {
  if (!supabase) {
    return res.status(500).json({ error: 'Supabase is not configured on the server.' });
  }
  next();
}

// GET /api/saved
// Returns all saved vulnerabilities, newest first
app.get('/api/saved', requireSupabase, async (req, res) => {
  const { data, error } = await supabase
    .from('saved_vulnerabilities')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error(error.message);
    return res.status(500).json({ error: 'Could not load saved vulnerabilities.' });
  }
  res.json(data);
});

// POST /api/saved
// Body: { cve_id, description, severity, published, note }
app.post('/api/saved', requireSupabase, async (req, res) => {
  const { cve_id, description, severity, published, note } = req.body;

  if (!cve_id || !/^CVE-\d{4}-\d{4,}$/i.test(cve_id)) {
    return res.status(400).json({ error: 'A valid cve_id is required, e.g. CVE-2021-44228' });
  }
  if (note && note.length > 500) {
    return res.status(400).json({ error: 'Note must be 500 characters or less.' });
  }

  const { data, error } = await supabase
    .from('saved_vulnerabilities')
    .insert({
      cve_id: cve_id.toUpperCase(),
      description,
      severity,
      published,
      note: note || null,
    })
    .select()
    .single();

  if (error) {
    // 23505 = unique constraint violation (cve_id already saved)
    if (error.code === '23505') {
      return res.status(409).json({ error: `${cve_id.toUpperCase()} is already saved.` });
    }
    console.error(error.message);
    return res.status(500).json({ error: 'Could not save the vulnerability.' });
  }
  res.status(201).json(data);
});

// DELETE /api/saved/:id
app.delete('/api/saved/:id', requireSupabase, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ error: 'id must be a positive whole number.' });
  }

  const { data, error } = await supabase
    .from('saved_vulnerabilities')
    .delete()
    .eq('id', id)
    .select();

  if (error) {
    console.error(error.message);
    return res.status(500).json({ error: 'Could not delete the vulnerability.' });
  }
  if (data.length === 0) {
    return res.status(404).json({ error: 'Saved vulnerability not found.' });
  }
  res.json({ deleted: id });
});

// Starts the server only when run with `node index.js`
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`CyberPulse running at http://localhost:${PORT}`);
  });
}

module.exports = app;
