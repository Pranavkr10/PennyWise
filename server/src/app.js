const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { env } = require('./config/env');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/error.middleware');

const app = express();

app.set('trust proxy', 1); // Render/Railway sit behind a proxy (needed for rate limiting)
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser clients (no Origin header) and the configured frontends.
      if (!origin || env.CLIENT_URL.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
  }),
);
app.use(express.json({ limit: '20kb' }));
if (!env.isTest) app.use(morgan(env.isProduction ? 'combined' : 'dev'));

app.get('/', (req, res) => res.json({ success: true, data: { name: 'PennyWise API' } }));
app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
