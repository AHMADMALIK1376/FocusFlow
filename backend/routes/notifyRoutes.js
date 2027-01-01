const express = require('express');
const router = express.Router();
const controller = require('../controllers/notifyController');
const inbox = require('../controllers/inboxController');
const authMiddleware = require('../middleware/auth');

router.get('/settings', authMiddleware, controller.getSettings);
router.put('/settings', authMiddleware, controller.updateSettings);
router.post('/subscribe', authMiddleware, controller.subscribe);
router.post('/unsubscribe', authMiddleware, controller.unsubscribe);
router.post('/test', authMiddleware, controller.sendTest);
router.get('/status', authMiddleware, controller.getStatus);

// The notifications page
router.get('/inbox', authMiddleware, inbox.list);
router.put('/inbox/read', authMiddleware, inbox.setRead);
router.put('/inbox/read-all', authMiddleware, inbox.readAll);
router.post('/inbox/answer', authMiddleware, inbox.answer);

// Questions answered from email/WhatsApp links or the phone notification
// ("Did you attend?", "Did you submit?", quiz marks). The signed token in the
// link identifies the student, so no login is needed.
router.get('/answer', controller.answerPage);
router.post('/answer', controller.answer);
// The logo on those pages, served from here so they don't depend on the frontend.
router.get('/logo.png', controller.logo);

module.exports = router;
