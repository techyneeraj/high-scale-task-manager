const dotenv = require('dotenv');
const path = require('path');

// Load environment variables from .env file
dotenv.config({ path: path.join(__dirname, '../../.env') });

module.exports = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  mongoose: {
    url: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/taskmanager',
    options: {}
  },
  redis: {
    url: process.env.REDIS_URL || 'redis://127.0.0.1:6379',
  },
  jwt: {
    secret: process.env.JWT_SECRET || 'super_secret_jwt_access_key_123!',
    refreshSecret: process.env.JWT_REFRESH_SECRET || 'super_secret_jwt_refresh_key_456!',
    accessExpirationMinutes: 43200, // 30 days
    refreshExpirationDays: 90,     // 90 days
  },
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  }
};
