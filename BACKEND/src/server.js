require('dotenv').config();
const http = require('http');
const app = require('./app');
const pool = require('./config/db');
const { getConnectionMode } = require('./config/db');
const { initializeSocket } = require('./config/socket');

const PORT = parseInt(process.env.PORT || '3000', 10);
const SOCKET_PORT = parseInt(process.env.SOCKET_PORT || '3001', 10);
// Render (and most PaaS hosts) only expose one port — API + socket must share it.
const useSinglePort =
  process.env.USE_SINGLE_PORT === 'true' ||
  process.env.RENDER === 'true' ||
  SOCKET_PORT === PORT;

pool.query('SELECT NOW()', (err) => {
  if (err) {
    console.error('Database connection error:', err.message);
  } else {
    console.log(`Database connected (${getConnectionMode()})`);
  }
});

if (useSinglePort) {
  const server = http.createServer(app);
  initializeSocket(server);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`API + Socket.io server running on port ${PORT}`);
  });
} else {
  const server = http.createServer(app);
  initializeSocket(server);
  server.listen(SOCKET_PORT, '0.0.0.0', () => {
    console.log(`Socket.io server running on port ${SOCKET_PORT}`);
  });
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`API server running on port ${PORT}`);
  });
}
