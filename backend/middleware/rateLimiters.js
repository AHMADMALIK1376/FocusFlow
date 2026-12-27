// Request limits. Every limiter answers with { error } like the rest of the
// API, so the app shows the message as-is. They run after CORS, so the browser
// can read the 429 instead of reporting a CORS failure.
const rateLimit = require('express-rate-limit');
const { ipKeyGenerator } = rateLimit;

const MIN = 60 * 1000;

const limiter = (windowMs, limit, error, extra = {}) =>
    rateLimit({
        windowMs,
        limit,
        message: { error },
        standardHeaders: true,
        legacyHeaders: false,
        ...extra,
    });

module.exports = {
    // Everything under /api. A dashboard page makes many calls, so this only
    // stops floods; it is not meant to be felt in normal use.
    globalLimiter: limiter(15 * MIN, 2000, 'Too many requests, please slow down and try again in a few minutes.', {
        // A whole class sits behind one university address, and every open Room share page asks for news every few
        // seconds. Those are counted per student instead (roomLimiter).
        skip: (req) => req.method === 'GET' && req.originalUrl.startsWith('/api/room-share/'),
    }),

    // Wrong passwords only: a successful login does not count.
    loginLimiter: limiter(15 * MIN, 10, 'Too many login attempts. Please wait 15 minutes and try again.', { skipSuccessfulRequests: true }),

    // The outside reminder trigger (a pinger every 5 minutes) is far below this; it only stops floods.
    cronLimiter: limiter(5 * MIN, 30, 'Too many requests.'),

    // The same limit per ACCOUNT: password guessing against one email is stopped
    // however many addresses it comes from. Mounted after the body is parsed.
    loginEmailLimiter: limiter(15 * MIN, 10, 'Too many login attempts. Please wait 15 minutes and try again.', {
        skipSuccessfulRequests: true,
        keyGenerator: (req) => {
            const email = String((req.body && req.body.email) || '').trim().toLowerCase().slice(0, 200);
            return email ? `email:${email}` : ipKeyGenerator(req.ip);
        },
    }),

    // Endpoints that send an email (sign-up, resend code, forgot password).
    emailLimiter: limiter(15 * MIN, 8, 'Too many emails requested. Please wait 15 minutes and try again.'),

    // Endpoints that check a 6-digit code: stops guessing it.
    codeLimiter: limiter(15 * MIN, 10, 'Too many wrong codes. Please wait 15 minutes and try again.'),

    // Room share, per student (both run after the sign-in check). Only wrong room codes count in the second.
    roomLimiter: limiter(15 * MIN, 1500, 'Too many requests, please slow down and try again in a few minutes.', {
        keyGenerator: (req) => `user:${req.user.userId}`,
    }),
    roomCodeLimiter: limiter(15 * MIN, 5, 'Too many wrong codes. Please wait 15 minutes and try again.', {
        keyGenerator: (req) => `user:${req.user.userId}`,
        requestWasSuccessful: (req, res) => res.statusCode !== 404,
        skipSuccessfulRequests: true,
    }),
};
