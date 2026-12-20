const request = require('supertest');

// Empty values stop dotenv from loading the real keys from .env
process.env.SUPABASE_URL = '';
process.env.SUPABASE_KEY = '';
const app = require('../index');

describe('/api/saved when Supabase is not configured', () => {
  test.each([
    ['get', '/api/saved'],
    ['post', '/api/saved'],
    ['delete', '/api/saved/1'],
  ])('%s %s returns 500 with a clear message', async (method, url) => {
    const res = await request(app)[method](url);

    expect(res.status).toBe(500);
    expect(res.body.error).toBe('Supabase is not configured on the server.');
  });
});
