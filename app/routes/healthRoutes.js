const express  = require('express');
const mongoose = require('mongoose');

const router = express.Router();

// For probes: 200 only when the database connection is up.
router.get('/healthz', (req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({ status: dbUp ? 'ok' : 'database unavailable' });
});

// Which build is running: set at build time (docker build --build-arg APP_VERSION=1.1).
router.get('/version', (req, res) => {
  res.json({ version: process.env.APP_VERSION || 'dev' });
});

module.exports = router;
