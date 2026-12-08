const express = require('express');
const router = express.Router();
const controller = require('../controllers/calendarOverrideController');
const authMiddleware = require('../middleware/auth');

router.get('/', authMiddleware, controller.list);
router.post('/', authMiddleware, controller.create);
router.post('/import-holidays', authMiddleware, controller.importHolidays);
router.delete('/:id', authMiddleware, controller.remove);

module.exports = router;
