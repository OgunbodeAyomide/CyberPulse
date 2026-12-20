const request = require('supertest');
const app = require('../index');
const { mockNvd } = require('./helpers');

afterEach(() => jest.restoreAllMocks());

describe('GET /api/stats', () => {
  test('returns a count for each severity, then serves it from the cache', async () => {
    const fetchSpy = mockNvd({ totalResults: 100, vulnerabilities: [] });

    const first = await request(app).get('/api/stats');

    expect(first.status).toBe(200);
    expect(first.body.counts).toEqual({ CRITICAL: 100, HIGH: 100, MEDIUM: 100, LOW: 100 });
    expect(first.body.updated).toBeDefined();
    expect(fetchSpy).toHaveBeenCalledTimes(4);
    expect(fetchSpy.mock.calls[0][0]).toContain('resultsPerPage=1');

    const second = await request(app).get('/api/stats');

    expect(second.body).toEqual(first.body);
    expect(fetchSpy).toHaveBeenCalledTimes(4);
  });
});

describe('GET /api/stats with no cache', () => {
  test('returns 502 when NVD fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});

    // Loads a fresh copy of the app so the cache is empty
    let freshApp;
    jest.isolateModules(() => {
      freshApp = require('../index');
    });
    mockNvd({}, 403);

    const res = await request(freshApp).get('/api/stats');

    expect(res.status).toBe(502);
  });
});
