const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../src/app');
const User = require('../../src/models/User');
const RefreshToken = require('../../src/models/RefreshToken');

const dbUrl = 'mongodb://127.0.0.1:27017/taskmanager_test';

beforeAll(async () => {
  // Establish connection to test database before running tests
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(dbUrl);
  }
});

afterAll(async () => {
  // Tear down database connection
  await mongoose.connection.close();
});

beforeEach(async () => {
  // Clear collections to avoid test pollution
  await User.deleteMany({});
  await RefreshToken.deleteMany({});
});

describe('Authentication Endpoints Integration Tests', () => {
  const testUser = {
    name: 'John Doe',
    email: 'john.doe@example.com',
    password: 'securePassword123',
  };

  describe('POST /api/v1/auth/register', () => {
    it('should successfully register a new user and return tokens and user details', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send(testUser);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user).toBeDefined();
      expect(res.body.data.user.name).toBe(testUser.name);
      expect(res.body.data.user.email).toBe(testUser.email);
      expect(res.body.data.user.passwordHash).toBeUndefined(); // Verify hash leakage is prevented
      expect(res.body.data.tokens.accessToken).toBeDefined();
      expect(res.body.data.tokens.refreshToken).toBeDefined();
    });

    it('should return 409 conflict when email is already registered', async () => {
      // First registration
      await request(app).post('/api/v1/auth/register').send(testUser);

      // Duplicate registration
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send(testUser);

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
    });

    it('should return 422 validation error for malformed email values', async () => {
      const badUser = {
        name: 'John Doe',
        email: 'not-an-email',
        password: 'securePassword123',
      };

      const res = await request(app)
        .post('/api/v1/auth/register')
        .send(badUser);

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details.email).toBeDefined();
    });
  });

  describe('POST /api/v1/auth/login', () => {
    beforeEach(async () => {
      // Populate database
      await request(app).post('/api/v1/auth/register').send(testUser);
    });

    it('should successfully login with correct credentials', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: testUser.email,
          password: testUser.password,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.tokens.accessToken).toBeDefined();
      expect(res.body.data.tokens.refreshToken).toBeDefined();
    });

    it('should fail with 401 when sending wrong password', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({
          email: testUser.email,
          password: 'incorrectPassword',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });
  });

  describe('GET /api/v1/auth/me', () => {
    let token;

    beforeEach(async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send(testUser);
      token = res.body.data.tokens.accessToken;
    });

    it('should retrieve current user details when authorized', async () => {
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.user.email).toBe(testUser.email);
    });

    it('should fail with 401 when missing access token', async () => {
      const res = await request(app).get('/api/v1/auth/me');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('MISSING_ACCESS_TOKEN');
    });

    it('should fail with 401 when access token is malformed', async () => {
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', 'Bearer invalid-token-mock');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_ACCESS_TOKEN');
    });
  });

  describe('POST /api/v1/auth/refresh', () => {
    let refreshToken;

    beforeEach(async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send(testUser);
      refreshToken = res.body.data.tokens.refreshToken;
    });

    it('should successfully refresh session and rotate refresh token', async () => {
      const res = await request(app)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.tokens.accessToken).toBeDefined();
      expect(res.body.data.tokens.refreshToken).toBeDefined();

      // Check that the old refresh token was deleted (rotation)
      const oldToken = await RefreshToken.findOne({ token: refreshToken });
      expect(oldToken).toBeNull();
    });

    it('should reject already rotated refresh tokens with 401', async () => {
      // First refresh (uses and revokes/deletes the token)
      await request(app).post('/api/v1/auth/refresh').send({ refreshToken });

      // Second refresh attempt with the same token (simulate replay attack)
      const res = await request(app)
        .post('/api/v1/auth/refresh')
        .send({ refreshToken });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_REFRESH_TOKEN');
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    let refreshToken;

    beforeEach(async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send(testUser);
      refreshToken = res.body.data.tokens.refreshToken;
    });

    it('should successfully log out and remove refresh token from database', async () => {
      const res = await request(app)
        .post('/api/v1/auth/logout')
        .send({ refreshToken });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const tokenDoc = await RefreshToken.findOne({ token: refreshToken });
      expect(tokenDoc).toBeNull();
    });
  });
});
