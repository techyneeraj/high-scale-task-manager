const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../src/app');
const User = require('../../src/models/User');
const Workspace = require('../../src/models/Workspace');
const authService = require('../../src/services/auth.service');

const dbUrl = 'mongodb://127.0.0.1:27017/taskmanager_test';

let ownerUser, adminUser, memberUser, viewerUser, nonMemberUser;
let ownerToken, adminToken, memberToken, viewerToken, nonMemberToken;
let testWorkspace;

beforeAll(async () => {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(dbUrl);
  }
});

afterAll(async () => {
  await mongoose.connection.close();
});

beforeEach(async () => {
  // Clear databases
  await User.deleteMany({});
  await Workspace.deleteMany({});

  // Setup users
  const oRes = await authService.register('Owner User', 'owner@example.com', 'password123');
  ownerUser = oRes.user;
  ownerToken = oRes.tokens.accessToken;

  const aRes = await authService.register('Admin User', 'admin@example.com', 'password123');
  adminUser = aRes.user;
  adminToken = aRes.tokens.accessToken;

  const mRes = await authService.register('Member User', 'member@example.com', 'password123');
  memberUser = mRes.user;
  memberToken = mRes.tokens.accessToken;

  const vRes = await authService.register('Viewer User', 'viewer@example.com', 'password123');
  viewerUser = vRes.user;
  viewerToken = vRes.tokens.accessToken;

  const nmRes = await authService.register('Non Member', 'nonmember@example.com', 'password123');
  nonMemberUser = nmRes.user;
  nonMemberToken = nmRes.tokens.accessToken;

  // Create base workspace owned by ownerUser
  testWorkspace = await Workspace.create({
    name: 'Test Workspace',
    description: 'Initial workspace details',
    owner: ownerUser._id,
    members: [
      { user: ownerUser._id, role: 'OWNER' },
      { user: adminUser._id, role: 'ADMIN' },
      { user: memberUser._id, role: 'MEMBER' },
      { user: viewerUser._id, role: 'VIEWER' },
    ],
  });
});

describe('Workspace & RBAC Endpoints Integration Tests', () => {
  describe('POST /api/v1/workspaces', () => {
    it('should successfully create a workspace and make creator the OWNER', async () => {
      const res = await request(app)
        .post('/api/v1/workspaces')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'New Dev Workspace',
          description: 'Team projects',
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('New Dev Workspace');
      expect(res.body.data.owner.toString()).toBe(ownerUser._id.toString());
      expect(res.body.data.members).toHaveLength(1);
      expect(res.body.data.members[0].role).toBe('OWNER');
    });

    it('should return 422 for missing name', async () => {
      const res = await request(app)
        .post('/api/v1/workspaces')
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          description: 'No Name',
        });

      expect(res.status).toBe(422);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/workspaces', () => {
    it('should retrieve all workspaces current user belongs to', async () => {
      const res = await request(app)
        .get('/api/v1/workspaces')
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].name).toBe('Test Workspace');
    });
  });

  describe('GET /api/v1/workspaces/:id', () => {
    it('should allow any workspace member to retrieve workspace details', async () => {
      const res = await request(app)
        .get(`/api/v1/workspaces/${testWorkspace._id}`)
        .set('Authorization', `Bearer ${viewerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe(testWorkspace.name);
    });

    it('should block non-members from retrieving details with 403', async () => {
      const res = await request(app)
        .get(`/api/v1/workspaces/${testWorkspace._id}`)
        .set('Authorization', `Bearer ${nonMemberToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN_WORKSPACE_ACCESS');
    });
  });

  describe('PATCH /api/v1/workspaces/:id', () => {
    it('should allow OWNER to update workspace details', async () => {
      const res = await request(app)
        .patch(`/api/v1/workspaces/${testWorkspace._id}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ name: 'Updated Workspace Name' });

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Updated Workspace Name');
    });

    it('should allow ADMIN to update workspace details', async () => {
      const res = await request(app)
        .patch(`/api/v1/workspaces/${testWorkspace._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Updated Workspace by Admin' });

      expect(res.status).toBe(200);
    });

    it('should forbid MEMBER from updating details with 403', async () => {
      const res = await request(app)
        .patch(`/api/v1/workspaces/${testWorkspace._id}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ name: 'Hack Name' });

      expect(res.status).toBe(403);
    });
  });

  describe('DELETE /api/v1/workspaces/:id', () => {
    it('should allow OWNER to delete the workspace', async () => {
      const res = await request(app)
        .delete(`/api/v1/workspaces/${testWorkspace._id}`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const exists = await Workspace.findById(testWorkspace._id);
      expect(exists).toBeNull();
    });

    it('should forbid ADMIN from deleting workspace', async () => {
      const res = await request(app)
        .delete(`/api/v1/workspaces/${testWorkspace._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(403);
    });
  });

  describe('POST /api/v1/workspaces/:id/members', () => {
    it('should allow ADMIN to add a new MEMBER', async () => {
      const res = await request(app)
        .post(`/api/v1/workspaces/${testWorkspace._id}/members`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: 'nonmember@example.com',
          role: 'MEMBER',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.members.some((m) => m.user.email === 'nonmember@example.com')).toBe(true);
    });

    it('should forbid ADMIN from adding an ADMIN member', async () => {
      const res = await request(app)
        .post(`/api/v1/workspaces/${testWorkspace._id}/members`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          email: 'nonmember@example.com',
          role: 'ADMIN',
        });

      expect(res.status).toBe(403); // Only owner can add admins
    });

    it('should allow OWNER to add an ADMIN member', async () => {
      const res = await request(app)
        .post(`/api/v1/workspaces/${testWorkspace._id}/members`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          email: 'nonmember@example.com',
          role: 'ADMIN',
        });

      expect(res.status).toBe(200);
    });

    it('should throw 409 conflict when adding existing member', async () => {
      const res = await request(app)
        .post(`/api/v1/workspaces/${testWorkspace._id}/members`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          email: 'member@example.com',
          role: 'MEMBER',
        });

      expect(res.status).toBe(409);
    });
  });

  describe('PATCH /api/v1/workspaces/:id/members/:userId', () => {
    it('should allow OWNER to change ADMIN role to MEMBER', async () => {
      const res = await request(app)
        .patch(`/api/v1/workspaces/${testWorkspace._id}/members/${adminUser._id}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({ role: 'MEMBER' });

      expect(res.status).toBe(200);
      const target = res.body.data.members.find((m) => m.user._id === adminUser._id.toString());
      expect(target.role).toBe('MEMBER');
    });

    it('should forbid ADMIN from promoting someone to ADMIN role', async () => {
      const res = await request(app)
        .patch(`/api/v1/workspaces/${testWorkspace._id}/members/${memberUser._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'ADMIN' });

      expect(res.status).toBe(403);
    });

    it('should forbid ADMIN from modifying OWNER role', async () => {
      const res = await request(app)
        .patch(`/api/v1/workspaces/${testWorkspace._id}/members/${ownerUser._id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ role: 'ADMIN' });

      expect(res.status).toBe(403);
    });
  });

  describe('DELETE /api/v1/workspaces/:id/members/:userId', () => {
    it('should allow a MEMBER to leave the workspace (delete self)', async () => {
      const res = await request(app)
        .delete(`/api/v1/workspaces/${testWorkspace._id}/members/${memberUser._id}`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.members.some((m) => m.user._id === memberUser._id.toString())).toBe(false);
    });

    it('should allow ADMIN to remove a MEMBER', async () => {
      const res = await request(app)
        .delete(`/api/v1/workspaces/${testWorkspace._id}/members/${memberUser._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
    });

    it('should forbid ADMIN from removing another ADMIN', async () => {
      // Add second admin first by owner
      const tempUser = await User.create({ name: 'Temp Admin', email: 'temp@ex.com', passwordHash: 'hash' });
      await Workspace.findByIdAndUpdate(testWorkspace._id, {
        $push: { members: { user: tempUser._id, role: 'ADMIN' } }
      });

      const res = await request(app)
        .delete(`/api/v1/workspaces/${testWorkspace._id}/members/${tempUser._id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(403);
    });

    it('should forbid MEMBER from removing another MEMBER', async () => {
      const res = await request(app)
        .delete(`/api/v1/workspaces/${testWorkspace._id}/members/${viewerUser._id}`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.status).toBe(403);
    });
  });
});
