const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../src/app');
const User = require('../../src/models/User');
const Workspace = require('../../src/models/Workspace');
const Project = require('../../src/models/Project');
const Task = require('../../src/models/Task');
const Comment = require('../../src/models/Comment');
const authService = require('../../src/services/auth.service');

const dbUrl = 'mongodb://127.0.0.1:27017/taskmanager_test';

let ownerUser, memberUser, otherMemberUser, viewerUser;
let ownerToken, memberToken, otherMemberToken, viewerToken;
let testWorkspace, testProject, testTask;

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
  await Comment.deleteMany({});

  // Setup users
  const oRes = await authService.register('Owner User', 'owner@example.com', 'password123');
  ownerUser = oRes.user;
  ownerToken = oRes.tokens.accessToken;

  const mRes = await authService.register('Member User', 'member@example.com', 'password123');
  memberUser = mRes.user;
  memberToken = mRes.tokens.accessToken;

  const omRes = await authService.register('Other Member', 'other@example.com', 'password123');
  otherMemberUser = omRes.user;
  otherMemberToken = omRes.tokens.accessToken;

  const vRes = await authService.register('Viewer User', 'viewer@example.com', 'password123');
  viewerUser = vRes.user;
  viewerToken = vRes.tokens.accessToken;

  // Create Workspace
  testWorkspace = await Workspace.create({
    name: 'Test Workspace',
    owner: ownerUser._id,
    members: [
      { user: ownerUser._id, role: 'OWNER' },
      { user: memberUser._id, role: 'MEMBER' },
      { user: otherMemberUser._id, role: 'MEMBER' },
      { user: viewerUser._id, role: 'VIEWER' },
    ],
  });

  // Create Project
  testProject = await Project.create({
    workspace: testWorkspace._id,
    name: 'Test Project',
    key: 'PROJ',
    createdBy: ownerUser._id,
    members: [ownerUser._id, memberUser._id, otherMemberUser._id],
  });

  // Create Task
  testTask = await Task.create({
    project: testProject._id,
    workspace: testWorkspace._id,
    taskNumber: 1,
    title: 'Review specifications',
    reporter: ownerUser._id,
  });
});

describe('Comment Endpoints Integration Tests', () => {
  describe('POST /api/v1/tasks/:taskId/comments', () => {
    it('should successfully add a comment to a task', async () => {
      const res = await request(app)
        .post(`/api/v1/tasks/${testTask._id}/comments`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ content: 'Looks great! Approved.' });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.content).toBe('Looks great! Approved.');
      expect(res.body.data.user.name).toBe(memberUser.name);
    });

    it('should fail with 422 for empty content', async () => {
      const res = await request(app)
        .post(`/api/v1/tasks/${testTask._id}/comments`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ content: '' });

      expect(res.status).toBe(422);
    });

    it('should forbid VIEWER from adding comments', async () => {
      const res = await request(app)
        .post(`/api/v1/tasks/${testTask._id}/comments`)
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({ content: 'Viewer comment' });

      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/v1/tasks/:taskId/comments', () => {
    beforeEach(async () => {
      await Comment.create({ task: testTask._id, user: memberUser._id, content: 'Comment one' });
      await Comment.create({ task: testTask._id, user: otherMemberUser._id, content: 'Comment two' });
    });

    it('should retrieve chronological comments for task', async () => {
      const res = await request(app)
        .get(`/api/v1/tasks/${testTask._id}/comments`)
        .set('Authorization', `Bearer ${viewerToken}`); // VIEWER can read comments

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.data[0].content).toBe('Comment one');
      expect(res.body.data[1].content).toBe('Comment two');
    });
  });

  describe('PATCH /api/v1/comments/:id', () => {
    let comment;

    beforeEach(async () => {
      comment = await Comment.create({
        task: testTask._id,
        user: memberUser._id,
        content: 'Original comment text',
      });
    });

    it('should allow creator to update comment and set edited flag to true', async () => {
      const res = await request(app)
        .patch(`/api/v1/comments/${comment._id}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ content: 'Updated comment text' });

      expect(res.status).toBe(200);
      expect(res.body.data.content).toBe('Updated comment text');
      expect(res.body.data.edited).toBe(true);
    });

    it('should forbid non-creators from editing comments with 403', async () => {
      const res = await request(app)
        .patch(`/api/v1/comments/${comment._id}`)
        .set('Authorization', `Bearer ${otherMemberToken}`)
        .send({ content: 'Vandalizing comment text' });

      expect(res.status).toBe(403);
    });
  });

  describe('DELETE /api/v1/comments/:id', () => {
    let comment;

    beforeEach(async () => {
      comment = await Comment.create({
        task: testTask._id,
        user: memberUser._id,
        content: 'I might regret this comment',
      });
    });

    it('should allow creator to delete comment', async () => {
      const res = await request(app)
        .delete(`/api/v1/comments/${comment._id}`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.status).toBe(200);
      const exists = await Comment.findById(comment._id);
      expect(exists).toBeNull();
    });

    it('should allow workspace OWNER to delete comment (moderation)', async () => {
      const res = await request(app)
        .delete(`/api/v1/comments/${comment._id}`)
        .set('Authorization', `Bearer ${ownerToken}`);

      expect(res.status).toBe(200);
    });

    it('should forbid other general MEMBERS from deleting comments', async () => {
      const res = await request(app)
        .delete(`/api/v1/comments/${comment._id}`)
        .set('Authorization', `Bearer ${otherMemberToken}`);

      expect(res.status).toBe(403);
    });
  });
});
