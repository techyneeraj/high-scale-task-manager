const http = require('http');
const app = require('./app');
const config = require('./config');
const connectDB = require('./config/db');
const { connectRedis, redisClient } = require('./config/redis');
const { initSocket } = require('./config/socket');

const server = http.createServer(app);

// Setup Socket.IO Server
const io = initSocket(server);

// Make Socket.IO server instance accessible inside handlers
app.set('io', io);

const startServer = async () => {
  try {
    // Establish database connections
    await connectDB();
    connectRedis().catch(err => {
      console.error(`Non-critical Redis connection error on startup: ${err.message}`);
    });

    // Start listening on configured port
    server.listen(config.port, () => {
      console.log(`Server executing on port ${config.port} in [${config.env}] environment.`);
    });
  } catch (error) {
    console.error(`Bootstrap failed: ${error.message}`);
    process.exit(1);
  }
};

// Graceful shutdown procedure
const gracefulShutdown = (signal) => {
  console.log(`Received signal ${signal}. Starting graceful shutdown...`);
  server.close(async () => {
    console.log('HTTP server shutdown completed.');
    try {
      const mongoose = require('mongoose');
      await mongoose.connection.close();
      console.log('MongoDB connection terminated.');
      
      if (redisClient.isOpen) {
        await redisClient.disconnect();
        console.log('Redis client connection terminated.');
      }
      
      process.exit(0);
    } catch (err) {
      console.error('Error encountered during graceful shutdown:', err);
      process.exit(1);
    }
  });
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

startServer();
