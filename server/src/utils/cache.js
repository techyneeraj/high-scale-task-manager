const { redisClient } = require('../config/redis');
const config = require('../config');

/**
 * Check if Redis connection is active and ready
 */
const isRedisActive = () => {
  return redisClient && redisClient.isOpen;
};

/**
 * Retrieve parsed data from Redis cache
 */
const getCache = async (key) => {
  if (!isRedisActive()) return null;
  try {
    const val = await redisClient.get(key);
    return val ? JSON.parse(val) : null;
  } catch (err) {
    if (config.env !== 'test') {
      console.error(`[Redis GET Cache Error] key [${key}]: ${err.message}`);
    }
    return null;
  }
};

/**
 * Set value in Redis cache with custom TTL
 */
const setCache = async (key, value, ttlSeconds = 300) => {
  if (!isRedisActive()) return;
  try {
    await redisClient.set(key, JSON.stringify(value), {
      EX: ttlSeconds,
    });
  } catch (err) {
    if (config.env !== 'test') {
      console.error(`[Redis SET Cache Error] key [${key}]: ${err.message}`);
    }
  }
};

/**
 * Invalidate all cached task listings inside a project (wildcard pattern)
 */
const invalidateProjectCache = async (projectId) => {
  if (!isRedisActive()) return;
  try {
    const pattern = `cache:project:${projectId}:tasks:*`;
    const keys = await redisClient.keys(pattern);
    if (keys && keys.length > 0) {
      await redisClient.del(keys);
    }
  } catch (err) {
    if (config.env !== 'test') {
      console.error(`[Redis Invalidate Cache Error] project [${projectId}]: ${err.message}`);
    }
  }
};

module.exports = {
  getCache,
  setCache,
  invalidateProjectCache,
};
