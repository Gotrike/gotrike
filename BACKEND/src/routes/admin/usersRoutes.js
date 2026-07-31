const express = require('express');
const usersController = require('../../controllers/admin/usersController');

const router = express.Router();

router.get('/', usersController.getAllUsers);
router.post('/', usersController.createUser);
router.get('/:id', usersController.getUserById);
router.delete('/:id', usersController.deleteUser);

module.exports = router;
