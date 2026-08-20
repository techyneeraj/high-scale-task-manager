const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../src/app');
const User = require('../../src/models/User');
const Workspace = require('../../src/models/Workspace');
const Project = require('../../src/models/Project');
const Task = require('../../src/models/Task');
const authService = require('../../src/services/auth.service');

const dbUrl = 'mongodb://127.0.0.1:27017/taskmanager_test';

let ownerUser, memberUser, viewerUser, nonMemberUser;
let ownerToken, memberToken, viewerToken, nonMemberToken;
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

  // Create Project (only owner and member are project members; viewer is workspace viewer but not in project members)
  testProject = await Project.create({
    workspace: testWorkspace._id,
    name: 'Test Project',
    key: 'PROJ',
    createdBy: ownerUser._id,
    members: [ownerUser._id, memberUser._id],
  });
});

describe('Task Endpoints Integration Tests', () => {
  describe('POST /api/v1/projects/:projectId/tasks', () => {
    it('should successfully create a task with incrementing taskNumber and position spacing', async () => {
      // Create first task
      const res1 = await request(app)
        .post(`/api/v1/projects/${testProject._id}/tasks`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          title: 'First Task',
          description: 'Define requirements',
          status: 'TODO',
          priority: 'HIGH',
          assignee: memberUser._id.toString(),
        });

      expect(res1.status).toBe(201);
      expect(res1.body.success).toBe(true);
      expect(res1.body.data.taskNumber).toBe(1);
      expect(res1.body.data.position).toBe(1000);
      expect(res1.body.data.reporter.toString()).toBe(memberUser._id.toString());

      // Create second task in same status
      const res2 = await request(app)
        .post(`/api/v1/projects/${testProject._id}/tasks`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          title: 'Second Task',
          status: 'TODO',
        });

      expect(res2.status).toBe(201);
      expect(res2.body.data.taskNumber).toBe(2);
      expect(res2.body.data.position).toBe(2000); // 1000 + 1000
    });

    it('should forbid assignee who is not a project member', async () => {
      const res = await request(app)
        .post(`/api/v1/projects/${testProject._id}/tasks`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          title: 'Task for non-member',
          assignee: nonMemberUser._id.toString(),
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('INVALID_ASSIGNEE');
    });

    it('should create subtask under parent and enforce parent task constraints', async () => {
      const parentTask = await Task.create({
        project: testProject._id,
        workspace: testWorkspace._id,
        taskNumber: 1,
        title: 'Parent Task',
        reporter: ownerUser._id,
      });

      const res = await request(app)
        .post(`/api/v1/projects/${testProject._id}/tasks`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          title: 'Subtask 1',
          parentTask: parentTask._id.toString(),
        });

      expect(res.status).toBe(201);
      expect(res.body.data.parentTask.toString()).toBe(parentTask._id.toString());

      // Attempt to nest a subtask under a subtask (should throw conflict)
      const subtaskDoc = await Task.findById(res.body.data._id);
      const resNested = await request(app)
        .post(`/api/v1/projects/${testProject._id}/tasks`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          title: 'Nested Subtask',
          parentTask: subtaskDoc._id.toString(),
        });

      expect(resNested.status).toBe(409);
      expect(resNested.body.error.code).toBe('INVALID_PARENT_TASK');
    });

    it('should forbid VIEWER from creating tasks', async () => {
      const res = await request(app)
        .post(`/api/v1/projects/${testProject._id}/tasks`)
        .set('Authorization', `Bearer ${viewerToken}`)
        .send({
          title: 'Viewer Attempt',
        });

      expect(res.status).toBe(403);
    });
  });

  describe('GET /api/v1/projects/:projectId/tasks (Searching, Filtering & Paginated)', () => {
    beforeEach(async () => {
      // Create test tasks
      await Task.create([
        {
          project: testProject._id,
          workspace: testWorkspace._id,
          taskNumber: 1,
          title: 'Backend authentication config',
          description: 'Use jsonwebtoken',
          status: 'IN_PROGRESS',
          priority: 'URGENT',
          assignee: memberUser._id,
          reporter: ownerUser._id,
          labels: ['backend', 'security'],
          position: 1000,
        },
        {
          project: testProject._id,
          workspace: testWorkspace._id,
          taskNumber: 2,
          title: 'Frontend login page mockup',
          description: 'React design',
          status: 'TODO',
          priority: 'MEDIUM',
          assignee: memberUser._id,
          reporter: ownerUser._id,
          labels: ['frontend'],
          position: 2000,
        },
        {
          project: testProject._id,
          workspace: testWorkspace._id,
          taskNumber: 3,
          title: 'Database indexing verification',
          description: 'Index compound fields',
          status: 'IN_REVIEW',
          priority: 'HIGH',
          assignee: ownerUser._id,
          reporter: memberUser._id,
          labels: ['database'],
          position: 3000,
        },
      ]);
    });

    it('should list all tasks in project with default sorting', async () => {
      const res = await request(app)
        .get(`/api/v1/projects/${testProject._id}/tasks`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.tasks).toHaveLength(3);
      expect(res.body.data.total).toBe(3);
      expect(res.body.data.page).toBe(1);
    });

    it('should search for text in task title and description', async () => {
      const res = await request(app)
        .get(`/api/v1/projects/${testProject._id}/tasks?search=login`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.tasks).toHaveLength(1);
      expect(res.body.data.tasks[0].title).toContain('login');
    });

    it('should filter by status, priority, and assignee', async () => {
      const res = await request(app)
        .get(`/api/v1/projects/${testProject._id}/tasks?status=IN_PROGRESS&priority=URGENT`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.tasks).toHaveLength(1);
      expect(res.body.data.tasks[0].status).toBe('IN_PROGRESS');
      expect(res.body.data.tasks[0].priority).toBe('URGENT');
    });

    it('should support pagination limits', async () => {
      const res = await request(app)
        .get(`/api/v1/projects/${testProject._id}/tasks?page=1&limit=2`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.tasks).toHaveLength(2);
      expect(res.body.data.totalPages).toBe(2);
    });
  });

  describe('Task Operations', () => {
    let task;

    beforeEach(async () => {
      task = await Task.create({
        project: testProject._id,
        workspace: testWorkspace._id,
        taskNumber: 1,
        title: 'Original Task',
        reporter: ownerUser._id,
        status: 'TODO',
        priority: 'LOW',
        position: 1000,
      });
    });

    it('should get task details successfully', async () => {
      const res = await request(app)
        .get(`/api/v1/tasks/${task._id}`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.title).toBe('Original Task');
    });

    it('should update task details', async () => {
      const res = await request(app)
        .patch(`/api/v1/tasks/${task._id}`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          title: 'Modified Task title',
          priority: 'HIGH',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.title).toBe('Modified Task title');
      expect(res.body.data.priority).toBe('HIGH');
    });

    it('should assign a member to the task', async () => {
      const res = await request(app)
        .patch(`/api/v1/tasks/${task._id}/assign`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ assigneeId: memberUser._id.toString() });

      expect(res.status).toBe(200);
      expect(res.body.data.assignee._id.toString()).toBe(memberUser._id.toString());
    });

    it('should update status and calculate next column position', async () => {
      const res = await request(app)
        .patch(`/api/v1/tasks/${task._id}/status`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ status: 'IN_PROGRESS' });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('IN_PROGRESS');
      expect(res.body.data.position).toBe(1000); // 0 + 1000 since column is empty
    });

    it('should update priority level', async () => {
      const res = await request(app)
        .patch(`/api/v1/tasks/${task._id}/priority`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ priority: 'URGENT' });

      expect(res.status).toBe(200);
      expect(res.body.data.priority).toBe('URGENT');
    });

    it('should support move (Kanban Drag and Drop reorder)', async () => {
      const res = await request(app)
        .patch(`/api/v1/tasks/${task._id}/move`)
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ status: 'DONE', position: 1500 });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('DONE');
      expect(res.body.data.position).toBe(1500);
    });

    it('should delete task and cascade delete its subtasks', async () => {
      const subtask = await Task.create({
        project: testProject._id,
        workspace: testWorkspace._id,
        taskNumber: 2,
        title: 'Child Subtask',
        parentTask: task._id,
        reporter: ownerUser._id,
      });

      const res = await request(app)
        .delete(`/api/v1/tasks/${task._id}`)
        .set('Authorization', `Bearer ${memberToken}`);

      expect(res.status).toBe(200);

      // Verify task is deleted
      const taskExists = await Task.findById(task._id);
      expect(taskExists).toBeNull();

      // Verify subtask is deleted
      const subExists = await Task.findById(subtask._id);
      expect(subExists).toBeNull();
    });
  });
});
