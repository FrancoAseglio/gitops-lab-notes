const fs       = require('fs');
const mongoose = require('mongoose');

const {
  MONGO_USERNAME,
  MONGO_PASSWORD_FILE,
  MONGO_HOST,
  MONGO_PORT,
  MONGO_DB
} = process.env;

// The password comes from a file (a Compose secret, Session 10) when
// MONGO_PASSWORD_FILE is set, otherwise from MONGO_PASSWORD.
const MONGO_PASSWORD = MONGO_PASSWORD_FILE
  ? fs.readFileSync(MONGO_PASSWORD_FILE, 'utf8').trim()
  : process.env.MONGO_PASSWORD;

// Without credentials (Sessions 2-9): mongodb://host:port/db
// With credentials (Session 10, MongoDB with --auth): user:password@...,
// checked against the users of the app's own database (authSource).
const credentials = MONGO_USERNAME
  ? `${encodeURIComponent(MONGO_USERNAME)}:${encodeURIComponent(MONGO_PASSWORD)}@`
  : '';
const options  = MONGO_USERNAME ? `?authSource=${MONGO_DB}` : '';
const mongoUri = `mongodb://${credentials}${MONGO_HOST}:${MONGO_PORT}/${MONGO_DB}${options}`;

const connectDB = async () => {
  try {
    await mongoose.connect(mongoUri);
    console.log(`Connected to MongoDB database: ${MONGO_DB}`);
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
    process.exit(1);
  }
};

module.exports = connectDB;
