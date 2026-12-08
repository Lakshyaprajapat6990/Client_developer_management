const { Server } = require('socket.io');
const env = require('../config/env');
const { userFromToken } = require('../middleware/auth');
let io;
function initSocket(httpServer) {
  io = new Server(httpServer, { cors: { origin: env.clientOrigins, credentials: true } });
  io.use(async (socket, next) => {
    try { socket.user = await userFromToken(socket.handshake.auth?.token); next(); } catch { next(new Error('unauthorized')); }
  });
  io.on('connection', (socket) => {
    socket.join(`user:${socket.user._id}`);
    if (socket.user.role === 'developer') socket.join('developers');
  });
  return io;
}
const emitToUser = (userId, event, payload) => io && io.to(`user:${userId}`).emit(event, payload);
module.exports = { initSocket, emitToUser };
