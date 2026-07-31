const usersService = require('../../services/admin/usersService');

const getAllUsers = async (req, res) => {
  try {
    const { role, search } = req.query;
    const users = await usersService.getAllUsers({ role, search });
    res.status(200).json({ success: true, data: users });
  } catch (error) {
    console.error('Admin get users error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch users' });
  }
};

const getUserById = async (req, res) => {
  try {
    const user = await usersService.getUserById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    res.status(200).json({ success: true, data: user });
  } catch (error) {
    console.error('Admin get user error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch user' });
  }
};

const createUser = async (req, res) => {
  try {
    const { email, phone, password, role, firstName, lastName } = req.body;

    if (!email || !phone || !password || !role) {
      return res.status(400).json({ success: false, message: 'Email, phone, password, and role are required' });
    }

    const user = await usersService.createUser({
      email,
      phone,
      password,
      role,
      firstName,
      lastName,
    });

    res.status(201).json({ success: true, data: user });
  } catch (error) {
    console.error('Admin create user error:', error);
    res.status(400).json({ success: false, message: error.message || 'Failed to create user' });
  }
};

const deleteUser = async (req, res) => {
  try {
    await usersService.deleteUser(req.params.id, req.user.userId);
    res.status(200).json({ success: true, message: 'User deleted' });
  } catch (error) {
    console.error('Admin delete user error:', error);
    const status = error.message === 'User not found' ? 404 : 400;
    res.status(status).json({ success: false, message: error.message || 'Failed to delete user' });
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  createUser,
  deleteUser,
};
