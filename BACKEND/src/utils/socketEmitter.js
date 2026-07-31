let ioInstance = null;

const setIO = (io) => {
  ioInstance = io;
};

const getIO = () => ioInstance;

const emitToAdmins = (event, data) => {
  ioInstance?.to('role:admin').emit(event, data);
};

const emitToUser = (userId, event, data) => {
  ioInstance?.to(`user:${userId}`).emit(event, data);
};

const emitToRole = (role, event, data) => {
  ioInstance?.to(`role:${role}`).emit(event, data);
};

const notifyAdminActivity = (type, action, payload = {}) => {
  emitToAdmins('admin:activity', {
    type,
    action,
    payload,
    timestamp: Date.now(),
  });
};

module.exports = {
  setIO,
  getIO,
  emitToAdmins,
  emitToUser,
  emitToRole,
  notifyAdminActivity,
};
