const validIdsService = require('../../services/admin/validIdsService');

const listValidIds = async (req, res) => {
  try {
    const data = await validIdsService.listValidIds();
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error('Admin list valid IDs error:', error);
    res.status(500).json({ success: false, message: 'Failed to fetch valid IDs' });
  }
};

const createValidId = async (req, res) => {
  try {
    const { name, description, isActive } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({ success: false, message: 'Name is required' });
    }

    const data = await validIdsService.createValidId({ name, description, isActive });
    res.status(201).json({ success: true, data, message: 'Valid ID created' });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(400).json({ success: false, message: 'An ID type with this name already exists' });
    }
    console.error('Admin create valid ID error:', error);
    res.status(500).json({ success: false, message: 'Failed to create valid ID' });
  }
};

const updateValidId = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, isActive } = req.body;

    if (name !== undefined && !name.trim()) {
      return res.status(400).json({ success: false, message: 'Name cannot be empty' });
    }

    const data = await validIdsService.updateValidId(id, { name, description, isActive });
    if (!data) {
      return res.status(404).json({ success: false, message: 'Valid ID not found' });
    }

    res.status(200).json({ success: true, data, message: 'Valid ID updated' });
  } catch (error) {
    if (error.code === '23505') {
      return res.status(400).json({ success: false, message: 'An ID type with this name already exists' });
    }
    console.error('Admin update valid ID error:', error);
    res.status(500).json({ success: false, message: 'Failed to update valid ID' });
  }
};

const deleteValidId = async (req, res) => {
  try {
    const { id } = req.params;
    const data = await validIdsService.deleteValidId(id);

    if (!data) {
      return res.status(404).json({ success: false, message: 'Valid ID not found' });
    }

    res.status(200).json({ success: true, message: 'Valid ID deleted' });
  } catch (error) {
    console.error('Admin delete valid ID error:', error);
    res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to delete valid ID',
    });
  }
};

module.exports = {
  listValidIds,
  createValidId,
  updateValidId,
  deleteValidId,
};
