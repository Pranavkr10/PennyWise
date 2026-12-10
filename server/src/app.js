const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const { env } = require('./config/env');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middleware/error.middleware');
const { requireCsrfHeader } = require('./middleware/csrf.middleware');

const app = express();

app.set('trust proxy', env.TRUST_PROXY); // proxy hops in front of us, for real client IPs
app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // Allow non-browser clients (no Origin header) and the configured frontends.
      if (!origin || env.CLIENT_URL.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
    credentials: true, // allow the session cookie when the API is on another origin
  }),
);
app.use(express.json({ limit: '20kb' }));
app.use(cookieParser());
if (!env.isTest) app.use(morgan(env.isProduction ? 'combined' : 'dev'));

app.get('/', (req, res) => res.json({ success: true, data: { name: 'PennyWise API' } }));
app.use('/api', requireCsrfHeader, routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
