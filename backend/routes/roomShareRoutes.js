const express = require('express');
const router = express.Router();
const controller = require('../controllers/roomShareController');
const authMiddleware = require('../middleware/auth');
const { roomLimiter, roomCodeLimiter } = require('../middleware/rateLimiters');

router.use(authMiddleware, roomLimiter);

// The person sharing
router.get('/mine', controller.mine);
router.put('/mine', controller.save);
router.post('/mine/open', controller.open);
router.delete('/mine', controller.close);
router.post('/mine/people', controller.answer);

// Everyone else
router.post('/join', roomCodeLimiter, controller.join);
router.get('/rooms/:roomId', controller.room);
router.post('/rooms/:roomId/leave', controller.leave);
router.get('/rooms/:roomId/items/:itemId/link', controller.link);
router.post('/rooms/:roomId/items/:itemId/add', controller.addCards);
router.post('/rooms/:roomId/report', controller.report);

module.exports = router;
