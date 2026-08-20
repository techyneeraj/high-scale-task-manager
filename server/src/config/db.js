const mongoose = require('mongoose');
const config = require('./index');

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(config.mongoose.url, config.mongoose.options);
    console.log(`MongoDB Connected: ${conn.connection.host}`);
  } catch (error) {
    console.error(`MongoDB Connection Error: ${error.message}`);
    // Only exit process in production to avoid crashing in test/dev suites easily
    if (config.env === 'production') {
      process.exit(1);
    }
    throw error;
  }
};

module.exports = connectDB;
