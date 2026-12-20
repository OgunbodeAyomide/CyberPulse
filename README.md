# CyberPulse

CyberPulse is a cybersecurity vulnerability dashboard that makes public vulnerability data easier to search and understand. It pulls live data from the [National Vulnerability Database (NVD)](https://nvd.nist.gov/) and presents it in a simple, visual way for people who are not security experts.

Users can:

- See how many known vulnerabilities exist at each severity level (Critical, High, Medium, Low), with a chart of the breakdown
- Browse recently published vulnerabilities
- Search by software name, keyword, or CVE ID, and filter by severity and publish date
- Open any vulnerability to see its description, CVSS score, status, affected products, and references
- Save vulnerabilities with an optional note to review later

**Team:** Ayomikun Ogunmolasuyi, Ayomide Ogunbode (INST 377)

**Stack:** Node.js + Express backend, HTML/CSS/JavaScript frontend, Supabase database, deployed on Vercel. Chart.js and Swiper are loaded from a CDN.

## Target Browsers

CyberPulse is built for current desktop and mobile versions of:

- Google Chrome
- Mozilla Firefox
- Apple Safari (macOS and iOS)
- Microsoft Edge

The layout is responsive and works on screens from phones (about 360px wide) to desktops.

## Developer Manual

Setup instructions, the API reference, tests, known bugs, and the roadmap are in the [Developer Manual](docs/developer-manual.md).
