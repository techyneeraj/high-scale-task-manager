const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const config = require('./index');
const User = require('../models/User');

let ioInstance = null;

/**
 * Initialize Socket.IO Server with CORS and Authentication
 */
const initSocket = (server) => {
  ioInstance = new Server(server, {
    cors: {
      origin: config.cors.origin,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
      credentials: true,
    },
  });

  // Socket Connection Authentication Middleware
  ioInstance.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token || socket.handshake.query?.token;
      if (!token) {
        return next(new Error('Authentication error: Token is required'));
      }

      // Verify JWT token signature
      const decoded = jwt.verify(token, config.jwt.secret);

      // Verify user existence in database
      const user = await User.findById(decoded.id).select('-password');
      if (!user) {
        return next(new Error('Authentication error: User not found'));
      }

      // Bind user context to socket
      socket.user = user;
      next();
    } catch (error) {
      return next(new Error('Authentication error: Invalid token'));
    }
  });

  // Handle Client Connections
  ioInstance.on('connection', (socket) => {
    const userId = socket.user._id.toString();

    if (config.env !== 'test') {
      console.log(`Socket authenticated & connected: ${socket.id} (user: ${userId})`);
    }

    // Automatically subscribe client to their personal user room for direct alerts (notifications)
    socket.join(`user:${userId}`);

    // Join Project Board room for real-time task board updates
    socket.on('join:project', (projectId) => {
      socket.join(`project:${projectId}`);
      if (config.env !== 'test') {
        console.log(`Socket ${socket.id} joined project room: project:${projectId}`);
      }
    });

    // Leave Project Board room
    socket.on('leave:project', (projectId) => {
      socket.leave(`project:${projectId}`);
      if (config.env !== 'test') {
        console.log(`Socket ${socket.id} left project room: project:${projectId}`);
      }
    });

    // Join Task details room for real-time comment streams
    socket.on('join:task', (taskId) => {
      socket.join(`task:${taskId}`);
      if (config.env !== 'test') {
        console.log(`Socket ${socket.id} joined task room: task:${taskId}`);
      }
    });

    // Leave Task details room
    socket.on('leave:task', (taskId) => {
      socket.leave(`task:${taskId}`);
      if (config.env !== 'test') {
        console.log(`Socket ${socket.id} left task room: task:${taskId}`);
      }
    });

    // Disconnect event handler
    socket.on('disconnect', () => {
      if (config.env !== 'test') {
        console.log(`Socket disconnected: ${socket.id}`);
      }
    });
  });

  return ioInstance;
};

/**
 * Fetch initialized Socket.IO server instance
 */
const getIO = () => {
  if (!ioInstance) {
    throw new Error('Socket.IO is not initialized yet.');
  }
  return ioInstance;
};

/**
 * Emit event to a project room
 */
const emitToProject = (projectId, event, data) => {
  if (ioInstance) {
    ioInstance.to(`project:${projectId}`).emit(event, data);
  }
};

/**
 * Emit event to a task room
 */
const emitToTask = (taskId, event, data) => {
  if (ioInstance) {
    ioInstance.to(`task:${taskId}`).emit(event, data);
  }
};

/**
 * Emit event to a specific user room
 */
const emitToUser = (userId, event, data) => {
  if (ioInstance) {
    ioInstance.to(`user:${userId}`).emit(event, data);
  }
};

module.exports = {
  initSocket,
  getIO,
  emitToProject,
  emitToTask,
  emitToUser,
};
