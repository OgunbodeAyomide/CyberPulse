# CyberPulse Developer Manual

This manual is for developers who will take over or extend CyberPulse. It assumes you know JavaScript, Node.js, and basic web development, but not this project.

## Contents

1. [How the System Works](#how-the-system-works)
2. [Project Structure](#project-structure)
3. [Installation](#installation)
4. [Running Locally](#running-locally)
5. [Running Tests](#running-tests)
6. [Deploying to Vercel](#deploying-to-vercel)
7. [API Reference](#api-reference)
8. [Known Bugs and Limitations](#known-bugs-and-limitations)
9. [Roadmap](#roadmap)

## How the System Works

```
Browser (public/*.html + js)
        │  fetch()
        ▼
Express server (index.js)
   ├──► NVD CVE API 2.0   (vulnerability data, via nvd.js)
   └──► Supabase          (saved vulnerabilities, via supabase.js)
```

The frontend never calls NVD or Supabase directly. Every request goes through the Express server, which keeps the Supabase key private and lets the server clean up and cache NVD data.

## Project Structure

| Path | Purpose |
|---|---|
| `index.js` | Express server: serves `public/` and defines every `/api` route |
| `nvd.js` | Calls the NVD API (`fetchNvd`) and converts raw CVEs into a smaller object (`cleanCve`) |
| `supabase.js` | Creates the Supabase client from `.env` (`null` if keys are missing) |
| `public/` | Frontend: `index.html`, `vulnerabilities.html`, `about.html`, `help.html`, `style.css` |
| `public/js/utils.js` | Shared helpers: `getJson`, `escapeHtml`, `formatDate`, `severityBadge`, `truncate` |
| `public/js/home.js` | Home page: stat cards, Chart.js chart, Swiper carousel |
| `public/js/vulnerabilities.js` | Search, details popup, save form, saved list |
| `sql/saved_vulnerabilities.sql` | Creates the Supabase table |
| `tests/` | Jest + supertest tests for every endpoint |
| `vercel.json` | Runs the Express app on Vercel |
| `.env.example` | Template for the environment variables |

## Installation

### Requirements

- [Node.js](https://nodejs.org/) 18 or newer (Node 18 added the built-in `fetch` the server uses)
- npm (comes with Node.js)
- A free [Supabase](https://supabase.com/) account
- Optional: a free [NVD API key](https://nvd.nist.gov/developers/request-an-api-key)

### Steps

1. Clone the repository and install dependencies:

   ```bash
   git clone https://github.com/OgunbodeAyomide/CyberPulse.git
   cd CyberPulse
   npm install
   ```

2. Set up the database:
   1. Create a new project in Supabase.
   2. Open **SQL Editor**, paste in the contents of `sql/saved_vulnerabilities.sql`, and click **Run**.

3. Create your environment file:

   ```bash
   cp .env.example .env
   ```

   Fill in the values:

   | Variable | Required | Where to find it |
   |---|---|---|
   | `SUPABASE_URL` | Yes | Supabase → Project Settings → API Keys → Project URL |
   | `SUPABASE_KEY` | Yes | Supabase → Project Settings → API Keys → **secret** key (`service_role` on older projects) |
   | `NVD_API_KEY` | No | Emailed to you after requesting one from NVD. Raises the rate limit from 5 to 50 requests per 30 seconds. |
   | `PORT` | No | Defaults to `3000` |

   Use the secret key, not the publishable/anon key. The table has Row Level Security turned on with no policies, so only the server's secret key can read or write it. `.env` is in `.gitignore` and must never be committed.

## Running Locally

```bash
npm run dev     # restarts automatically when a file changes
# or
npm start       # runs once
```

Then open http://localhost:3000.

To check that the server is up without loading a page, open http://localhost:3000/api/health. It should return `{"status":"ok"}`.

If you see `EADDRINUSE`, another process is already using port 3000. Stop it, or set a different `PORT` in `.env`.

## Running Tests

```bash
npm test
```

The test suite has 18 tests in 4 files:

| File | What it covers |
|---|---|
| `tests/cves.test.js` | `/api/cves`: response format, sorting, filters passed to NVD, input validation, NVD errors |
| `tests/stats.test.js` | `/api/stats`: severity counts, 1-hour cache, NVD errors |
| `tests/saved.test.js` | `/api/saved` GET/POST/DELETE, including 400, 404, 409 and 500 responses |
| `tests/no-supabase.test.js` | All saved routes when Supabase keys are missing |

The tests do **not** call the real NVD API or Supabase. `tests/helpers.js` replaces `fetch` and the Supabase client with fakes, so the tests run in a few seconds, need no `.env`, and never hit the NVD rate limit.

## Deploying to Vercel

1. Push the repository to GitHub.
2. In Vercel, click **Add New → Project** and import the repository. No build settings are needed; `vercel.json` handles them.
3. Under **Settings → Environment Variables**, add `SUPABASE_URL`, `SUPABASE_KEY`, and optionally `NVD_API_KEY`.
4. Deploy. Pushes to `main` redeploy automatically.

`vercel.json` sends every request to `index.js`, which serves both the pages in `public/` and the `/api` routes.

## API Reference

All endpoints return JSON. Errors always have the shape `{ "error": "message" }`.

### `GET /api/health`

Checks that the server is running.

```json
{ "status": "ok" }
```

### `GET /api/cves`

Searches NVD and returns up to 10 vulnerabilities, newest first.

| Query parameter | Description | Example |
|---|---|---|
| `keyword` | Search text (software name, vendor, etc.) | `keyword=chrome` |
| `severity` | `CRITICAL`, `HIGH`, `MEDIUM` or `LOW` (case-insensitive) | `severity=high` |
| `cveId` | One exact CVE | `cveId=CVE-2021-44228` |
| `days` | Only CVEs published in the last N days (1–120) | `days=7` |

All parameters are optional and can be combined. With none, NVD returns its oldest CVEs, so the frontend sends `days=3` to show recent ones.

**Example:** `GET /api/cves?cveId=CVE-2021-44228`

```json
{
  "total": 1,
  "results": [
    {
      "id": "CVE-2021-44228",
      "description": "Apache Log4j2 2.0-beta9 through 2.15.0 ...",
      "severity": "CRITICAL",
      "score": 10,
      "published": "2021-12-10T10:15:09.143",
      "lastModified": "2026-08-11T19:33:44.513",
      "status": "Analyzed",
      "products": ["apache log4j", "siemens capital", "..."],
      "references": ["http://packetstormsecurity.com/files/165225/..."]
    }
  ]
}
```

| Field | Notes |
|---|---|
| `total` | Total matches in NVD (not just the 10 returned) |
| `severity` | From CVSS v3.1, then v3.0, then v2. `UNKNOWN` if NVD has not scored it |
| `score` | CVSS base score, or `null` |
| `products` | Up to 10 vulnerable products as `"vendor product"`, from NVD's CPE data |
| `references` | Up to 5 URLs |

**Responses:** `200` success · `400` invalid `cveId`, `severity`, or `days` · `502` NVD failed, timed out (20 s), or rate-limited

### `GET /api/stats`

Returns the number of vulnerabilities at each severity level. It makes four NVD requests (one per severity, with `resultsPerPage=1`) and reads `totalResults` from each. Results are cached in memory for 1 hour.

```json
{
  "counts": { "CRITICAL": 30934, "HIGH": 77828, "MEDIUM": 84901, "LOW": 3375 },
  "updated": "2026-12-20T05:42:59.297Z"
}
```

`updated` is when the counts were fetched from NVD.

**Responses:** `200` success (if NVD fails but older cached counts exist, those are returned) · `502` NVD failed and nothing is cached

### `GET /api/saved`

Returns all saved vulnerabilities, newest first.

```json
[
  {
    "id": 1,
    "cve_id": "CVE-2021-44228",
    "description": "Apache Log4j2 2.0-beta9 ...",
    "severity": "CRITICAL",
    "published": "2021-12-10T10:15:09.143+00:00",
    "note": "Check our servers",
    "created_at": "2026-12-20T06:00:00.000+00:00"
  }
]
```

**Responses:** `200` success · `500` Supabase error or not configured

### `POST /api/saved`

Saves a vulnerability. Send a JSON body:

```json
{
  "cve_id": "CVE-2021-44228",
  "description": "Apache Log4j2 2.0-beta9 ...",
  "severity": "CRITICAL",
  "published": "2021-12-10T10:15:09.143",
  "note": "Check our servers"
}
```

| Field | Required | Rules |
|---|---|---|
| `cve_id` | Yes | Must look like `CVE-YYYY-NNNN`; stored in uppercase |
| `note` | No | 500 characters or less |
| `description`, `severity`, `published` | No | Copied from the `/api/cves` result |

Returns the saved row (same shape as `GET /api/saved` items).

**Responses:** `201` saved · `400` invalid `cve_id` or note too long · `409` that CVE is already saved · `500` Supabase error or not configured

### `DELETE /api/saved/:id`

Removes one saved vulnerability by its `id` (not its CVE ID).

```json
{ "deleted": 1 }
```

**Responses:** `200` deleted · `400` `id` is not a positive whole number · `404` no row with that `id` · `500` Supabase error or not configured

## Known Bugs and Limitations

- **NVD rate limit.** Without an API key, NVD allows 5 requests per 30 seconds. Loading the Home page with an empty stats cache uses all 5 (4 for stats + 1 for recent CVEs), so a search right after can fail with a `502`. Adding `NVD_API_KEY` fixes this.
- **Slow responses.** NVD can take 10–20 seconds to respond. The server gives up after 20 seconds.
- **Oldest results first.** NVD returns matches in ascending publish order. A keyword search with "Any time" can show CVEs from years ago, and "Recently Published" shows the oldest CVEs within the last 3 days. Choosing a Published range helps.
- **Only 10 results.** There is no pagination yet; the page shows "Showing 10 of N".
- **The stats cache resets on Vercel.** The 1-hour cache lives in server memory. Vercel can shut down idle servers, so the first visit after that fetches fresh counts and is slower.
- **Affected products can be noisy.** For CVEs that affect many products (for example Log4Shell), the first 10 listed may be from one vendor.
- **Saved items are shared.** There are no user accounts, so everyone sees and can remove the same saved list.

## Roadmap

- Pagination ("Load more") on the Vulnerabilities page, using NVD's `startIndex`
- Show the newest matches first by requesting the last page of results from NVD
- Short-term caching of `/api/cves` responses to reduce NVD requests
- User accounts with Supabase Auth so each user has a private saved list
- Edit notes on saved vulnerabilities (a `PATCH /api/saved/:id` endpoint)
- Store a persistent stats cache in Supabase so it survives server restarts
- Watch lists: email alerts when a new CVE matches a saved software name
- Light mode toggle
