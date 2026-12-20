// Fake data and mocks shared by the tests

// One vulnerability shaped like an NVD API response
function nvdItem(id, severity = 'CRITICAL', published = '2021-12-10T10:15:09.143') {
  return {
    cve: {
      id,
      published,
      lastModified: '2024-01-01T00:00:00.000',
      vulnStatus: 'Analyzed',
      descriptions: [
        { lang: 'es', value: 'Descripción' },
        { lang: 'en', value: `Description of ${id}` },
      ],
      metrics: {
        cvssMetricV31: [{ cvssData: { baseSeverity: severity, baseScore: 9.8 } }],
      },
      configurations: [
        {
          nodes: [
            {
              cpeMatch: [
                { vulnerable: true, criteria: 'cpe:2.3:a:apache:log4j:2.0:*:*:*:*:*:*:*' },
                { vulnerable: false, criteria: 'cpe:2.3:o:linux:linux_kernel:-:*:*:*:*:*:*:*' },
              ],
            },
          ],
        },
      ],
      references: [{ url: 'https://example.com/advisory' }],
    },
  };
}

// Replaces fetch so NVD returns the given body
function mockNvd(body, status = 200) {
  return jest.spyOn(global, 'fetch').mockResolvedValue({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  });
}

// Fake Supabase query: every method returns itself, and awaiting it gives `result`
function mockQuery(result) {
  const query = {};
  ['select', 'order', 'insert', 'delete', 'eq', 'single'].forEach((method) => {
    query[method] = jest.fn(() => query);
  });
  query.then = (resolve, reject) => Promise.resolve(result).then(resolve, reject);
  return query;
}

module.exports = { nvdItem, mockNvd, mockQuery };
