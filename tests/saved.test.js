const request = require('supertest');
const { mockQuery } = require('./helpers');

// Replaces the real Supabase client with a fake one
jest.mock('../supabase', () => ({ from: jest.fn() }));
const supabase = require('../supabase');
const app = require('../index');

const savedRow = {
  id: 1,
  cve_id: 'CVE-2021-44228',
  description: 'Log4Shell',
  severity: 'CRITICAL',
  published: '2021-12-10T10:15:09.143',
  note: 'Check our servers',
  created_at: '2026-12-20T00:00:00.000Z',
};

beforeEach(() => {
  jest.clearAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe('GET /api/saved', () => {
  test('returns saved vulnerabilities', async () => {
    supabase.from.mockReturnValue(mockQuery({ data: [savedRow], error: null }));

    const res = await request(app).get('/api/saved');

    expect(res.status).toBe(200);
    expect(res.body).toEqual([savedRow]);
    expect(supabase.from).toHaveBeenCalledWith('saved_vulnerabilities');
  });

  test('returns 500 when Supabase fails', async () => {
    supabase.from.mockReturnValue(mockQuery({ data: null, error: { message: 'down' } }));

    const res = await request(app).get('/api/saved');

    expect(res.status).toBe(500);
  });
});

describe('POST /api/saved', () => {
  test('saves a vulnerability and returns 201', async () => {
    const query = mockQuery({ data: savedRow, error: null });
    supabase.from.mockReturnValue(query);

    const res = await request(app).post('/api/saved').send({
      cve_id: 'cve-2021-44228',
      description: 'Log4Shell',
      severity: 'CRITICAL',
      published: '2021-12-10T10:15:09.143',
      note: 'Check our servers',
    });

    expect(res.status).toBe(201);
    expect(res.body).toEqual(savedRow);
    expect(query.insert).toHaveBeenCalledWith(expect.objectContaining({ cve_id: 'CVE-2021-44228' }));
  });

  test('rejects a missing or invalid cve_id with 400', async () => {
    expect((await request(app).post('/api/saved').send({})).status).toBe(400);
    expect((await request(app).post('/api/saved').send({ cve_id: 'abc' })).status).toBe(400);
    expect(supabase.from).not.toHaveBeenCalled();
  });

  test('rejects a note over 500 characters with 400', async () => {
    const res = await request(app)
      .post('/api/saved')
      .send({ cve_id: 'CVE-2021-44228', note: 'a'.repeat(501) });

    expect(res.status).toBe(400);
  });

  test('returns 409 when the CVE is already saved', async () => {
    supabase.from.mockReturnValue(mockQuery({ data: null, error: { code: '23505', message: 'duplicate' } }));

    const res = await request(app).post('/api/saved').send({ cve_id: 'CVE-2021-44228' });

    expect(res.status).toBe(409);
  });
});

describe('DELETE /api/saved/:id', () => {
  test('deletes a saved vulnerability', async () => {
    const query = mockQuery({ data: [savedRow], error: null });
    supabase.from.mockReturnValue(query);

    const res = await request(app).delete('/api/saved/1');

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ deleted: 1 });
    expect(query.eq).toHaveBeenCalledWith('id', 1);
  });

  test('returns 404 when the id does not exist', async () => {
    supabase.from.mockReturnValue(mockQuery({ data: [], error: null }));

    expect((await request(app).delete('/api/saved/999')).status).toBe(404);
  });

  test('rejects an invalid id with 400', async () => {
    expect((await request(app).delete('/api/saved/abc')).status).toBe(400);
  });
});
