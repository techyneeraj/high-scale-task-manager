const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const config = require('./config');
const errorHandler = require('./middleware/errorHandler');
const { NotFoundError } = require('./utils/errors');
const { sendSuccess } = require('./utils/response');

const app = express();

// Secure Express app by setting various HTTP headers
app.use(helmet());

// Enable CORS
app.use(
  cors({
    origin: config.cors.origin,
    credentials: true,
  })
);

// Parse JSON request bodies
app.use(express.json());

// Parse URL-encoded request bodies
app.use(express.urlencoded({ extended: true }));

// HTTP request logger middleware
if (config.env !== 'test') {
  app.use(morgan('dev'));
}

// Health check endpoint
app.get('/health', (req, res) => {
  sendSuccess(res, 200, 'Server health check passed', { uptime: process.uptime() });
});

app.get('/api/v1/health', (req, res) => {
  sendSuccess(res, 200, 'API health check passed', { version: '1.0.0' });
});

// Import future API routes here
const authRoutes = require('./routes/v1/auth.route');
const workspaceRoutes = require('./routes/v1/workspace.route');
const projectRoutes = require('./routes/v1/project.route');
const taskRoutes = require('./routes/v1/task.route');
const commentRoutes = require('./routes/v1/comment.route');
const notificationRoutes = require('./routes/v1/notification.route');
const { apiLimiter } = require('./middleware/rateLimiter');

// Apply general API rate limiting
app.use('/api/v1', apiLimiter);

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/workspaces', workspaceRoutes);
app.use('/api/v1/projects', projectRoutes);
app.use('/api/v1/tasks', taskRoutes);
app.use('/api/v1/comments', commentRoutes);
app.use('/api/v1/notifications', notificationRoutes);

// Isolated test rate limit endpoint for integration tests
if (process.env.NODE_ENV === 'test') {
  const rateLimit = require('express-rate-limit');
  const { RateLimitError } = require('./utils/errors');
  const testLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 3,
    handler: (req, res, next) => {
      next(new RateLimitError('Test rate limit exceeded'));
    },
  });
  app.get('/api/v1/test-rate-limit', testLimiter, (req, res) => {
    res.status(200).json({ success: true });
  });
}

// Catch-all route handler for non-existent resources
app.use((req, res, next) => {
  next(new NotFoundError(`Cannot find ${req.method} ${req.originalUrl}`));
});

// Centralized error handler
app.use(errorHandler);

module.exports = app;
