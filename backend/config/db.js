// config/db.js — MongoDB connection with Mongoose
const mongoose = require('mongoose');

// Track connection state globally so routes can check it
let isConnected = false;

const connectDB = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/ai-learning-orchestrator';

  // Reduce timeout so startup is faster when Mongo is offline
  const options = { serverSelectionTimeoutMS: 3000 };

  try {
    const conn = await mongoose.connect(uri, options);
    isConnected = true;
    console.log(`✅ MongoDB Connected: ${conn.connection.host}`);

    mongoose.connection.on('disconnected', () => {
      isConnected = false;
      console.warn('⚠️  MongoDB disconnected. Attempting to reconnect...');
    });

    mongoose.connection.on('reconnected', () => {
      isConnected = true;
      console.log('✅ MongoDB reconnected');
    });

  } catch (err) {
    isConnected = false;
    console.error(`\n🔴 MongoDB connection failed: ${err.message}`);
    console.warn('⚠️  Server starting WITHOUT MongoDB.');
    console.warn('   → Install MongoDB: https://www.mongodb.com/try/download/community');
    console.warn('   → Or use Atlas:    https://mongodb.com/atlas (free tier)');
    console.warn('   → Then set MONGODB_URI in backend/.env and restart.\n');
    // Do NOT exit — server runs in degraded mode
    // All DB routes will return a clear error message
  }
};

const getConnectionStatus = () => isConnected;

module.exports = connectDB;
module.exports.getConnectionStatus = getConnectionStatus;

