const request = require('supertest');
const app = require('../index');
const { nvdItem, mockNvd } = require('./helpers');

afterEach(() => jest.restoreAllMocks());

describe('GET /api/cves', () => {
  test('returns cleaned-up CVEs, newest first', async () => {
    mockNvd({
      totalResults: 2,
      vulnerabilities: [
        nvdItem('CVE-2020-0001', 'HIGH', '2020-01-01T00:00:00.000'),
        nvdItem('CVE-2021-44228', 'CRITICAL', '2021-12-10T10:15:09.143'),
      ],
    });

    const res = await request(app).get('/api/cves?keyword=log4j');

    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.results[0]).toEqual({
      id: 'CVE-2021-44228',
      description: 'Description of CVE-2021-44228',
      severity: 'CRITICAL',
      score: 9.8,
      published: '2021-12-10T10:15:09.143',
      lastModified: '2024-01-01T00:00:00.000',
      status: 'Analyzed',
      products: ['apache log4j'],
      references: ['https://example.com/advisory'],
    });
    expect(res.body.results[1].id).toBe('CVE-2020-0001');
  });

  test('sends keyword, severity and cveId to NVD', async () => {
    const fetchSpy = mockNvd({ totalResults: 0, vulnerabilities: [] });

    await request(app).get('/api/cves?keyword=chrome&severity=high');
    expect(fetchSpy.mock.calls[0][0]).toContain('keywordSearch=chrome');
    expect(fetchSpy.mock.calls[0][0]).toContain('cvssV3Severity=HIGH');

    await request(app).get('/api/cves?cveId=cve-2021-44228');
    expect(fetchSpy.mock.calls[1][0]).toContain('cveId=CVE-2021-44228');
  });

  test('rejects invalid input with 400', async () => {
    const fetchSpy = mockNvd({});

    expect((await request(app).get('/api/cves?cveId=abc')).status).toBe(400);
    expect((await request(app).get('/api/cves?severity=huge')).status).toBe(400);
    expect((await request(app).get('/api/cves?days=500')).status).toBe(400);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  test('returns 502 when NVD fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    mockNvd({}, 503);

    const res = await request(app).get('/api/cves?keyword=test');

    expect(res.status).toBe(502);
    expect(res.body.error).toBeDefined();
  });
});
