const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../src/app');
const User = require('../../src/models/User');
const Workspace = require('../../src/models/Workspace');
const Project = require('../../src/models/Project');
const Task = require('../../src/models/Task');
const Activity = require('../../src/models/Activity');
const Comment = require('../../src/models/Comment');
const authService = require('../../src/services/auth.service');

const dbUrl = 'mongodb://127.0.0.1:27017/taskmanager_test';

let ownerUser, memberUser, viewerUser, nonMemberUser;
let ownerToken, memberToken, viewerToken, nonMemberToken;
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
  await User.deleteMany({});
  await Workspace.deleteMany({});
  await Project.deleteMany({});
  await Task.deleteMany({});
  await Activity.deleteMany({});
  await Comment.deleteMany({});

  // Setup users
  const oRes = await authService.register('Owner User', 'owner@example.com', 'password123');
  ownerUser = oRes.user;
  ownerToken = oRes.tokens.accessToken;

  const mRes = await authService.register('Member User', 'member@example.com', 'password123');
  memberUser = mRes.user;
  memberToken = mRes.tokens.accessToken;

  const vRes = await authService.register('Viewer User', 'viewer@example.com', 'password123');
  viewerUser = vRes.user;
  viewerToken = vRes.tokens.accessToken;

  const nmRes = await authService.register('Non Member', 'nonmember@example.com', 'password123');
  nonMemberUser = nmRes.user;
  nonMemberToken = nmRes.tokens.accessToken;

  // Create Workspace
  testWorkspace = await Workspace.create({
    name: 'Test Workspace',
    owner: ownerUser._id,
    members: [
      { user: ownerUser._id, role: 'OWNER' },
      { user: memberUser._id, role: 'MEMBER' },
      { user: viewerUser._id, role: 'VIEWER' },
    ],
  });
});

describe('Activity Logging Integration Tests', () => {
  it('should successfully log activity triggers and retrieve project and task feeds', async () => {
    // 1. PROJECT_CREATED activity trigger
    const projectRes = await request(app)
      .post(`/api/v1/workspaces/${testWorkspace._id}/projects`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        name: 'Alpha Project',
        key: 'ALPH',
        description: 'First project',
        members: [ownerUser._id.toString(), memberUser._id.toString()],
      });

    expect(projectRes.status).toBe(201);
    const projectId = projectRes.body.data._id;

    // Check project creation activity exists
    const projActivities = await Activity.find({ project: projectId, type: 'PROJECT_CREATED' });
    expect(projActivities).toHaveLength(1);
    expect(projActivities[0].metadata.projectKey).toBe('ALPH');

    // 2. TASK_CREATED activity trigger
    const taskRes = await request(app)
      .post(`/api/v1/projects/${projectId}/tasks`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({
        title: 'Activity task',
        description: 'Logging details',
        status: 'TODO',
        priority: 'MEDIUM',
      });

    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.data._id;

    // 3. STATUS_CHANGED & position update activity trigger
    const statusRes = await request(app)
      .patch(`/api/v1/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ status: 'IN_PROGRESS' });

    expect(statusRes.status).toBe(200);

    // 4. TASK_ASSIGNED activity trigger
    const assignRes = await request(app)
      .patch(`/api/v1/tasks/${taskId}/assign`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ assigneeId: ownerUser._id.toString() });

    expect(assignRes.status).toBe(200);

    // 5. COMMENT_ADDED activity trigger
    const commentRes = await request(app)
      .post(`/api/v1/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ content: 'Comment on this logging task' });

    expect(commentRes.status).toBe(201);

    // Verify all logs in database
    const allLogs = await Activity.find({ project: projectId }).sort({ createdAt: -1 });
    // Expecting: PROJECT_CREATED, TASK_CREATED, STATUS_CHANGED, TASK_ASSIGNED, COMMENT_ADDED
    expect(allLogs.length).toBeGreaterThanOrEqual(5);

    // 6. Test GET /api/v1/projects/:projectId/activities (Project Activity Feed)
    const feedRes = await request(app)
      .get(`/api/v1/projects/${projectId}/activities`)
      .set('Authorization', `Bearer ${viewerToken}`); // Viewer has read-only access to feed

    expect(feedRes.status).toBe(200);
    expect(feedRes.body.data.length).toBeGreaterThanOrEqual(5);
    // Ordered descending by default (latest first)
    expect(feedRes.body.data[0].type).toBe('COMMENT_ADDED');
    expect(feedRes.body.data[1].type).toBe('TASK_ASSIGNED');

    // 7. Test GET /api/v1/tasks/:taskId/activities (Task Activity Feed)
    const taskFeedRes = await request(app)
      .get(`/api/v1/tasks/${taskId}/activities`)
      .set('Authorization', `Bearer ${viewerToken}`);

    expect(taskFeedRes.status).toBe(200);
    // Task feed should not include PROJECT_CREATED
    const types = taskFeedRes.body.data.map((l) => l.type);
    expect(types).toContain('TASK_CREATED');
    expect(types).toContain('STATUS_CHANGED');
    expect(types).toContain('TASK_ASSIGNED');
    expect(types).toContain('COMMENT_ADDED');
    expect(types).not.toContain('PROJECT_CREATED');

    // 8. Test authorization blocks non-members
    const blockRes = await request(app)
      .get(`/api/v1/projects/${projectId}/activities`)
      .set('Authorization', `Bearer ${nonMemberToken}`);

    expect(blockRes.status).toBe(403);
  });
});
