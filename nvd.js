// nvd.js
// Helper functions for talking to the National Vulnerability Database (NVD) API.
// index.js uses these so the route code stays short.

const NVD_URL = 'https://services.nvd.nist.gov/rest/json/cves/2.0';

// Sends a request to NVD with the given query parameters and returns the JSON.
// params is a plain object, e.g. { keywordSearch: 'Microsoft', resultsPerPage: 10 }
async function fetchNvd(params) {
  const url = `${NVD_URL}?${new URLSearchParams(params)}`;

  // The API key is optional. If we have one, NVD lets us make more requests.
  const headers = {};
  if (process.env.NVD_API_KEY) {
    headers.apiKey = process.env.NVD_API_KEY;
  }

  // NVD can be slow, so give up after 20 seconds instead of waiting forever
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });

  if (!response.ok) {
    // NVD answers 403 or 503 when we send too many requests
    throw new Error(`NVD request failed with status ${response.status}`);
  }

  return response.json();
}

// Picks the severity rating out of a CVE's metrics.
// Newer CVEs use CVSS v3.1, some use v3.0, and very old ones only have v2.
function getSeverity(metrics = {}) {
  const metric =
    (metrics.cvssMetricV31 && metrics.cvssMetricV31[0]) ||
    (metrics.cvssMetricV30 && metrics.cvssMetricV30[0]) ||
    (metrics.cvssMetricV2 && metrics.cvssMetricV2[0]);

  if (!metric) {
    return { severity: 'UNKNOWN', score: null };
  }

  return {
    // v3 keeps the rating inside cvssData, v2 keeps it one level up
    severity: metric.cvssData.baseSeverity || metric.baseSeverity || 'UNKNOWN',
    score: metric.cvssData.baseScore,
  };
}

// Builds a short list of affected products like "apache log4j".
// NVD stores them as CPE strings, e.g. "cpe:2.3:a:apache:log4j:2.0:*:*:..."
// where part 3 is the vendor and part 4 is the product.
function getProducts(configurations = []) {
  const products = new Set(); // a Set skips duplicates for us

  configurations.forEach((config) => {
    config.nodes.forEach((node) => {
      node.cpeMatch.forEach((match) => {
        // Some entries are only "running on" a platform, not vulnerable themselves
        if (!match.vulnerable) return;

        const parts = match.criteria.split(':');
        products.add(`${parts[3]} ${parts[4]}`.replace(/_/g, ' '));
      });
    });
  });

  return [...products].slice(0, 10);
}

// Turns one raw NVD vulnerability into the small object our frontend needs.
function cleanCve(item) {
  const cve = item.cve;

  // Descriptions come in several languages; we only want English
  const english = cve.descriptions.find((d) => d.lang === 'en');

  const { severity, score } = getSeverity(cve.metrics);

  return {
    id: cve.id,
    description: english ? english.value : 'No description available.',
    severity,
    score,
    published: cve.published,
    lastModified: cve.lastModified,
    status: cve.vulnStatus,
    products: getProducts(cve.configurations),
    references: (cve.references || []).slice(0, 5).map((ref) => ref.url),
  };
}

module.exports = { fetchNvd, cleanCve };
