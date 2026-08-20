const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../src/app');
const User = require('../../src/models/User');
const Workspace = require('../../src/models/Workspace');
const Project = require('../../src/models/Project');
const Task = require('../../src/models/Task');
const authService = require('../../src/services/auth.service');
const { redisClient } = require('../../src/config/redis');

const dbUrl = 'mongodb://127.0.0.1:27017/taskmanager_test';

let ownerUser, memberUser;
let ownerToken, memberToken;
let testWorkspace, testProject;

beforeAll(async () => {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(dbUrl);
  }
});

afterAll(async () => {
  await mongoose.connection.close();
});

beforeEach(async () => {
  await User.deleteMany({});
  await Workspace.deleteMany({});
  await Project.deleteMany({});
  await Task.deleteMany({});

  // Setup users
  const oRes = await authService.register('Owner User', 'owner@example.com', 'password123');
  ownerUser = oRes.user;
  ownerToken = oRes.tokens.accessToken;

  const mRes = await authService.register('Member User', 'member@example.com', 'password123');
  memberUser = mRes.user;
  memberToken = mRes.tokens.accessToken;

  // Create Workspace
  testWorkspace = await Workspace.create({
    name: 'Test Workspace',
    owner: ownerUser._id,
    members: [
      { user: ownerUser._id, role: 'OWNER' },
      { user: memberUser._id, role: 'MEMBER' },
    ],
  });

  // Create Project
  testProject = await Project.create({
    workspace: testWorkspace._id,
    name: 'Test Project',
    key: 'PROJ',
    createdBy: ownerUser._id,
    members: [ownerUser._id, memberUser._id],
  });
});

describe('Redis, Rate Limiting, and Presence Integration Tests', () => {
  describe('Rate Limiter', () => {
    it('should block requests and return 429 after exceeding limit on test endpoint', async () => {
      // First 3 requests should succeed
      for (let i = 0; i < 3; i++) {
        const res = await request(app).get('/api/v1/test-rate-limit');
        expect(res.status).toBe(200);
      }

      // 4th request should be blocked
      const res = await request(app).get('/api/v1/test-rate-limit');
      expect(res.status).toBe(429);
      expect(res.body.error.code).toBe('RATE_LIMIT_EXCEEDED');
    });
  });

  describe('Caching Fallback', () => {
    it('should successfully execute tasks listing even if Redis is offline (graceful fallback)', async () => {
      // Mock Redis is closed
      const isOpenSpy = jest.spyOn(redisClient, 'isOpen', 'get').mockReturnValue(false);

      // Add a test task
      await Task.create({
        project: testProject._id,
        workspace: testWorkspace._id,
        taskNumber: 1,
        title: 'Fallback test task',
        reporter: ownerUser._id,
      });

      const res = await request(app)
        .get(`/api/v1/projects/${testProject._id}/tasks`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.tasks).toHaveLength(1);
      expect(res.body.data.tasks[0].title).toBe('Fallback test task');

      // Restore original state
      isOpenSpy.mockRestore();
    });
  });

  describe('Presence Tracking', () => {
    it('should query Redis for user statuses and map them to member presence list', async () => {
      // Mock Redis status
      const originalGet = redisClient.get;

      const isOpenSpy = jest.spyOn(redisClient, 'isOpen', 'get').mockReturnValue(true);
      redisClient.get = jest.fn().mockImplementation((key) => {
        if (key.includes(ownerUser._id.toString())) {
          return Promise.resolve('online');
        }
        return Promise.resolve(null); // offline
      });

      const res = await request(app)
        .get(`/api/v1/projects/${testProject._id}/presence`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      
      const ownerPresence = res.body.data.find(p => p.userId === ownerUser._id.toString());
      expect(ownerPresence.status).toBe('online');

      const memberPresence = res.body.data.find(p => p.userId === memberUser._id.toString());
      expect(memberPresence.status).toBe('offline');

      // Restore original state
      isOpenSpy.mockRestore();
      redisClient.get = originalGet;
    });
  });
});
