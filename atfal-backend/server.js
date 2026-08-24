require('./app-global');
const config = require(`${__config}/config`),
  app = require(`${__config}/express`);
  server = require('http').Server(app);

//import db
require(`${__config}/dbConn`).connectDB();

server.listen(process.env.PORT, () => {
  console.log(`Server running on port: ${config.port}`);
});

module.exports = server;