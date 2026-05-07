require('dotenv').config();

// Load the exact same database string used by the app, but formatted for sequelize-cli
module.exports = {
  development: {
    url: process.env.DATABASE_URL || 'mysql://root:password@localhost:3306/myapp',
    dialect: 'mysql',
  },
  test: {
    url: process.env.DATABASE_URL,
    dialect: 'mysql',
  },
  production: {
    url: process.env.DATABASE_URL,
    dialect: 'mysql',
  }
};
