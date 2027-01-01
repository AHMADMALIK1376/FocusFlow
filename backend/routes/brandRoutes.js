// The app icon, the reminders' banners and the install file in a student's own colours (services/brandArt.js).
// Public: the browser and the phone fetch these without the sign-in. ?t= holds colour codes only.
const express = require('express');
const router = express.Router();
const { brandPicture, isPainted, mayPaint, themeOfCode, themeCode } = require('../services/brandArt');
const { emailPalette } = require('../services/emailTheme');

const WEEK = 'public, max-age=604800';

router.get('/manifest.json', (req, res) => {
  const theme = themeOfCode(req.query.t);
  if (!theme) return res.status(404).json({ error: 'Not found' });
  const P = emailPalette(theme);
  const icon = (name, sizes, more) => ({ src: `/api/brand/${name}.png?t=${themeCode(theme)}`, sizes, type: 'image/png', ...more });
  // Same id, start and scope as frontend/public/manifest.json, so it stays the same installed app.
  res.set('Cache-Control', WEEK).type('application/manifest+json').send(JSON.stringify({
    short_name: 'FocusFlow',
    name: 'FocusFlow - Student Productivity',
    icons: [icon('icon-192', '192x192'), icon('icon-512', '512x512'), icon('maskable-512', '512x512', { purpose: 'maskable' })],
    id: '/dashboard',
    start_url: '/dashboard',
    scope: '/',
    display: 'standalone',
    theme_color: P.coral,
    background_color: P.canvas,
  }));
});

router.get('/:name.png', (req, res) => {
  const theme = themeOfCode(req.query.t);
  try {
    if (!theme) throw new Error('No theme');
    if (!isPainted(req.params.name, theme) && !mayPaint()) return res.set('Cache-Control', 'no-store').status(429).json({ error: 'Busy, try again in a minute' });
    res.set('Cache-Control', WEEK).type('png').send(brandPicture(req.params.name, theme));
  } catch {
    res.removeHeader('Cache-Control');
    res.status(404).json({ error: 'Not found' });
  }
});

module.exports = router;
