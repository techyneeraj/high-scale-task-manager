const { createClient } = require('redis');
const config = require('./index');

let connectionFailedLogged = false;

const redisClient = createClient({
  url: config.redis.url,
  socket: {
    reconnectStrategy: (retries) => {
      // Stop trying to reconnect after the first failure to prevent event loop overhead and console spamming
      return new Error('Redis connection failed');
    },
  },
});

redisClient.on('error', (err) => {
  if (!connectionFailedLogged) {
    console.warn(`[Redis Info] Redis server not detected at ${config.redis.url}. Platform will fallback to MongoDB for caching and presence (this is normal if Redis is not installed locally).`);
    connectionFailedLogged = true;
  }
});

redisClient.on('connect', () => {
  console.log('Redis connected successfully');
});

const connectRedis = async () => {
  try {
    if (!redisClient.isOpen) {
      await redisClient.connect();
    }
  } catch (error) {
    // Silent catch since we handle fallback logic gracefully via the on('error') listener
  }
};

module.exports = {
  redisClient,
  connectRedis,
};
