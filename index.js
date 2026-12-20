// index.js
// Main entry point for the CyberPulse backend.
// The server does two jobs:
//   1. Serves the frontend files (HTML/CSS/JS) from the /public folder.
//   2. Provides /api routes that the frontend calls with fetch().

// Load variables from the .env file into process.env
require('dotenv').config();

const express = require('express');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Lets Express read JSON sent in a request body (needed for POST /api/saved later)
app.use(express.json());

// Serve everything inside /public as static files.
// Visiting http://localhost:3000/ loads public/index.html.
app.use(express.static(path.join(__dirname, 'public')));

// Simple test route so we can check the server is running.
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

// Only start listening when this file is run directly (npm start).
// When Vercel or our tests import the app, they handle the server themselves.
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`CyberPulse running at http://localhost:${PORT}`);
  });
}

// Export the app so Vercel and the Jest tests can use it
module.exports = app;
