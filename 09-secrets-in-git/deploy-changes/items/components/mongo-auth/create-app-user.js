// Runs as the root user, once, when MongoDB starts on an empty data folder.
// The app gets its own user, with access to its own database only.
const dbName = process.env.MONGO_DB;
db.getSiblingDB(dbName).createUser({
  user: 'items',
  pwd: process.env.MONGO_APP_PASSWORD,
  roles: [{ role: 'readWrite', db: dbName }]
});
print(`user "items" created on ${dbName}`);
