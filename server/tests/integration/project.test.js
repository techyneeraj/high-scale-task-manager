const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../src/app');
const User = require('../../src/models/User');
const Workspace = require('../../src/models/Workspace');
const Project = require('../../src/models/Project');
const authService = require('../../src/services/auth.service');

const dbUrl = 'mongodb://127.0.0.1:27017/taskmanager_test';

let ownerUser, memberUser, nonMemberUser;
let ownerToken, memberToken, nonMemberToken;
let testWorkspace1, testWorkspace2;
let testProject;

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

  // Setup users
  const oRes = await authService.register('Owner User', 'owner@example.com', 'password123');
  ownerUser = oRes.user;
  ownerToken = oRes.tokens.accessToken;

  const mRes = await authService.register('Member User', 'member@example.com', 'password123');
  memberUser = mRes.user;
  memberToken = mRes.tokens.accessToken;

  const nmRes = await authService.register('Non Member', 'nonmember@example.com', 'password123');
  nonMemberUser = nmRes.user;
  nonMemberToken = nmRes.tokens.accessToken;

  // Create Workspace 1 (ownerUser + memberUser)
  testWorkspace1 = await Workspace.create({
    name: 'Workspace One',
    owner: ownerUser._id,
    members: [
      { user: ownerUser._id, role: 'OWNER' },
      { user: memberUser._id, role: 'MEMBER' },
    ],
  });

  // Create Workspace 2 (ownerUser only)
  testWorkspace2 = await Workspace.create({
    name: 'Workspace Two',
    owner: ownerUser._id,
    members: [{ user: ownerUser._id, role: 'OWNER' }],
  });

  // Create Project in Workspace 1
  testProject = await Project.create({
    workspace: testWorkspace1._id,
    name: 'Workspace 1 project',
    key: 'PROJONE',
    createdBy: ownerUser._id,
    members: [ownerUser._id],
  });
});

describe('Project Endpoints Integration Tests', () => {
  describe('POST /api/v1/workspaces/:workspaceId/projects', () => {
    it('should successfully create a project in workspace and add creator to project members', async () => {
      const res = await request(app)
        .post(`/api/v1/workspaces/${testWorkspace1._id}/projects`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Mobile App Project',
          key: 'MAPP',
          description: 'Building mobile platform',
          members: [memberUser._id.toString()],
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Mobile App Project');
      expect(res.body.data.key).toBe('MAPP');
      expect(res.body.data.workspace.toString()).toBe(testWorkspace1._id.toString());
      expect(res.body.data.members).toContain(ownerUser._id.toString());
      expect(res.body.data.members).toContain(memberUser._id.toString());
    });

    it('should enforce unique project keys inside the same workspace', async () => {
      const res = await request(app)
        .post(`/api/v1/workspaces/${testWorkspace1._id}/projects`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Cloned Project',
          key: 'PROJONE', // Duplicate of testProject
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('DUPLICATE_PROJECT_KEY');
    });

    it('should allow the same project key in different workspaces', async () => {
      const res = await request(app)
        .post(`/api/v1/workspaces/${testWorkspace2._id}/projects`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Workspace 2 project',
          key: 'PROJONE', // Duplicate of testProject key but in testWorkspace2
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
    });

    it('should fail with 422 for lowercase key', async () => {
      const res = await request(app)
        .post(`/api/v1/workspaces/${testWorkspace1._id}/projects`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Sample Project',
          key: 'proj1',
        });

      expect(res.status).toBe(422);
    });

    it('should fail with 409 if a specified member does not belong to the workspace', async () => {
      const res = await request(app)
        .post(`/api/v1/workspaces/${testWorkspace1._id}/projects`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Exclusive Project',
          key: 'EXCL',
          members: [nonMemberUser._id.toString()], // nonMemberUser is not in testWorkspace1
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('INVALID_PROJECT_MEMBERS');
    });

    it('should forbid MEMBER from creating projects', async () => {
      const res = await request(app)
        .post(`/api/v1/workspaces/${testWorkspace1._id}/projects`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          name: 'Member Attempt',
          key: 'MEMB',
        });

      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/v1/workspaces/:workspaceId/projects', () => {
    it('should allow a workspace member to list all projects in the workspace', async () => {
      const res = await request(app)
        .get(`/api/v1/workspaces/${testWorkspace1._id}/projects`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].key).toBe('PROJONE');
    });

    it('should block non-members from listing projects with 403', async () => {
      const res = await request(app)
        .get(`/api/v1/workspaces/${testWorkspace1._id}/projects`)
        .set('Authorization', `Bearer ${nonMemberToken}`);

      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/v1/projects/:id', () => {
    it('should allow workspace member to retrieve project details', async () => {
      const res = await request(app)
        .get(`/api/v1/projects/${testProject._id}`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Workspace 1 project');
      expect(res.body.data.createdBy.email).toBe(ownerUser.email);
    });

    it('should block non-members from fetching project details with 403', async () => {
      const res = await request(app)
        .get(`/api/v1/projects/${testProject._id}`)
        .set('Authorization', `Bearer ${nonMemberToken}`);

      expect(res.status).toBe(403);
    });
  });

  describe('PATCH /api/v1/projects/:id', () => {
    it('should allow OWNER to update project details', async () => {
      const res = await request(app)
        .patch(`/api/v1/projects/${testProject._id}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          name: 'Renamed Project',
          description: 'New Description',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Renamed Project');
      expect(res.body.data.description).toBe('New Description');
    });

    it('should fail with 409 if trying to add an invalid user to project members', async () => {
      const res = await request(app)
        .patch(`/api/v1/projects/${testProject._id}`)
        .set('Authorization', `Bearer ${ownerToken}`)
        .send({
          members: [nonMemberUser._id.toString()],
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('INVALID_PROJECT_MEMBERS');
    });

    it('should forbid workspace MEMBER from updating project details', async () => {
      const res = await request(app)
        .patch(`/api/v1/projects/${testProject._id}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ name: 'Hack Update' });

      expect(res.status).toBe(403);
    });
  });

  describe('DELETE /api/v1/projects/:id', () => {
    it('should allow OWNER to delete project', async () => {
      const res = await request(app)
        .delete(`/api/v1/projects/${testProject._id}`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const exists = await Project.findById(testProject._id);
      expect(exists).toBeNull();
    });

    it('should forbid MEMBER from deleting project', async () => {
      const res = await request(app)
        .delete(`/api/v1/projects/${testProject._id}`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.status).toBe(403);
    });
  });
});
