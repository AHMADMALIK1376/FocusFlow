// Blocks every request to a disabled feature's API, the same way requireCronSecret
// blocks a route with no secret set (middleware/cronSecret.js): a plain 404, before
// auth or any handler runs, so a disabled feature looks like it was never built —
// calling the endpoint directly (devtools, curl, an old bookmark) gets nothing back
// to toggle, read or write. See config/featureFlags.js for the on/off list.
const { isFeatureEnabled } = require('../config/featureFlags');

function requireFeature(id) {
    return (req, res, next) => {
        if (!isFeatureEnabled(id)) {
            return res.status(404).json({ error: 'Route not found', path: req.originalUrl.split('?')[0] });
        }
        next();
    };
}

module.exports = { requireFeature };
