// Helper functions for the NVD CVE API

const NVD_URL = 'https://services.nvd.nist.gov/rest/json/cves/2.0';

// Sends a GET request to NVD with the given query params and returns the JSON
async function fetchNvd(params) {
  const url = `${NVD_URL}?${new URLSearchParams(params)}`;

  const headers = {};
  if (process.env.NVD_API_KEY) {
    headers.apiKey = process.env.NVD_API_KEY;
  }

  // Times out after 20 seconds
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(20000) });

  if (!response.ok) {
    throw new Error(`NVD request failed with status ${response.status}`);
  }

  return response.json();
}

// Returns the severity and score, checking CVSS v3.1, then v3.0, then v2
function getSeverity(metrics = {}) {
  const metric =
    (metrics.cvssMetricV31 && metrics.cvssMetricV31[0]) ||
    (metrics.cvssMetricV30 && metrics.cvssMetricV30[0]) ||
    (metrics.cvssMetricV2 && metrics.cvssMetricV2[0]);

  if (!metric) {
    return { severity: 'UNKNOWN', score: null };
  }

  return {
    // v3 stores baseSeverity in cvssData, v2 stores it on the metric
    severity: metric.cvssData.baseSeverity || metric.baseSeverity || 'UNKNOWN',
    score: metric.cvssData.baseScore,
  };
}

// Returns up to 10 affected products as "vendor product"
// CPE format: cpe:2.3:part:vendor:product:version:...
function getProducts(configurations = []) {
  const products = new Set();

  configurations.forEach((config) => {
    config.nodes.forEach((node) => {
      node.cpeMatch.forEach((match) => {
        if (!match.vulnerable) return;

        const parts = match.criteria.split(':');
        products.add(`${parts[3]} ${parts[4]}`.replace(/_/g, ' '));
      });
    });
  });

  return [...products].slice(0, 10);
}

// Converts one NVD vulnerability into the object sent to the frontend
function cleanCve(item) {
  const cve = item.cve;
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
