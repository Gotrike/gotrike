const express = require('express');
const validIdsController = require('../../controllers/admin/validIdsController');

const router = express.Router();

router.get('/', validIdsController.listValidIds);
router.post('/', validIdsController.createValidId);
router.patch('/:id', validIdsController.updateValidId);
router.delete('/:id', validIdsController.deleteValidId);

module.exports = router;
