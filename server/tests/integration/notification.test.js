const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../src/app');
const User = require('../../src/models/User');
const Workspace = require('../../src/models/Workspace');
const Project = require('../../src/models/Project');
const Task = require('../../src/models/Task');
const Notification = require('../../src/models/Notification');
const Comment = require('../../src/models/Comment');
const authService = require('../../src/services/auth.service');

const dbUrl = 'mongodb://127.0.0.1:27017/taskmanager_test';

let ownerUser, memberUser, otherMemberUser;
let ownerToken, memberToken, otherMemberToken;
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
  await Notification.deleteMany({});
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

  // Create Workspace
  testWorkspace = await Workspace.create({
    name: 'Test Workspace',
    owner: ownerUser._id,
    members: [
      { user: ownerUser._id, role: 'OWNER' },
      { user: memberUser._id, role: 'MEMBER' },
      { user: otherMemberUser._id, role: 'MEMBER' },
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
});

describe('Notification Endpoints & Triggers Integration Tests', () => {
  it('should successfully trigger notifications and support read status management', async () => {
    // 1. Trigger TASK_ASSIGNED notification
    // Owner creates a task and assigns it to Member User
    const taskRes = await request(app)
      .post(`/api/v1/projects/${testProject._id}/tasks`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        title: 'Assigned Task',
        assignee: memberUser._id.toString(),
        status: 'TODO',
      });

    expect(taskRes.status).toBe(201);
    const taskId = taskRes.body.data._id;

    // Verify Member User has 1 notification of type TASK_ASSIGNED
    const n1 = await Notification.findOne({ recipient: memberUser._id });
    expect(n1).toBeDefined();
    expect(n1.type).toBe('TASK_ASSIGNED');
    expect(n1.sender.toString()).toBe(ownerUser._id.toString());
    expect(n1.isRead).toBe(false);

    // 2. Trigger STATUS_CHANGED notification
    // Owner updates task status to IN_PROGRESS
    const statusRes = await request(app)
      .patch(`/api/v1/tasks/${taskId}/status`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ status: 'IN_PROGRESS' });

    expect(statusRes.status).toBe(200);

    // Verify Member User has a STATUS_CHANGED notification
    const n2 = await Notification.findOne({ recipient: memberUser._id, type: 'STATUS_CHANGED' });
    expect(n2).toBeDefined();
    expect(n2.metadata.oldStatus).toBe('TODO');
    expect(n2.metadata.newStatus).toBe('IN_PROGRESS');

    // 3. Trigger COMMENT_ADDED notification
    // Other Member adds a comment
    const commentRes = await request(app)
      .post(`/api/v1/tasks/${taskId}/comments`)
      .set('Authorization', `Bearer ${otherMemberToken}`)
      .send({ content: 'I commented on this task' });

    expect(commentRes.status).toBe(201);

    // Member User (assignee) and Owner User (reporter) should receive notifications
    // excluding Other Member User (author)
    const assigneeNotif = await Notification.findOne({ recipient: memberUser._id, type: 'COMMENT_ADDED' });
    expect(assigneeNotif).toBeDefined();
    expect(assigneeNotif.sender.toString()).toBe(otherMemberUser._id.toString());

    const reporterNotif = await Notification.findOne({ recipient: ownerUser._id, type: 'COMMENT_ADDED' });
    expect(reporterNotif).toBeDefined();
    expect(reporterNotif.sender.toString()).toBe(otherMemberUser._id.toString());

    const authorNotif = await Notification.findOne({ recipient: otherMemberUser._id, type: 'COMMENT_ADDED' });
    expect(authorNotif).toBeNull(); // Self comment should not generate notification

    // 4. Test GET /api/v1/notifications (Listing user's notifications)
    const listRes = await request(app)
      .get('/api/v1/notifications?isRead=false')
      .set('Authorization', `Bearer ${memberToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data.notifications.length).toBe(3); // TASK_ASSIGNED, STATUS_CHANGED, COMMENT_ADDED
    expect(listRes.body.data.total).toBe(3);

    // 5. Test PATCH /api/v1/notifications/:id/read (Mark single notification as read)
    // Owner User attempts to mark Member User's notification as read (should fail)
    const blockRes = await request(app)
      .patch(`/api/v1/notifications/${n1._id}/read`)
      .set('Authorization', `Bearer ${ownerToken}`);

    expect(blockRes.status).toBe(403);

    // Member User marks their notification as read (should succeed)
    const readRes = await request(app)
      .patch(`/api/v1/notifications/${n1._id}/read`)
      .set('Authorization', `Bearer ${memberToken}`);

    expect(readRes.status).toBe(200);
    expect(readRes.body.data.isRead).toBe(true);

    // List unread notifications again (should be 2)
    const unreadListRes = await request(app)
      .get('/api/v1/notifications?isRead=false')
      .set('Authorization', `Bearer ${memberToken}`);

    expect(unreadListRes.body.data.notifications.length).toBe(2);

    // 6. Test PATCH /api/v1/notifications/read-all (Mark all user notifications as read)
    const readAllRes = await request(app)
      .patch('/api/v1/notifications/read-all')
      .set('Authorization', `Bearer ${memberToken}`);

    expect(readAllRes.status).toBe(200);

    const emptyUnreadRes = await request(app)
      .get('/api/v1/notifications?isRead=false')
      .set('Authorization', `Bearer ${memberToken}`);

    expect(emptyUnreadRes.body.data.notifications.length).toBe(0);

    // 7. Verify Task Deletion cascading cleanups
    // Delete the task
    const delRes = await request(app)
      .delete(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${memberToken}`);

    expect(delRes.status).toBe(200);

    // All notifications linked to this task should be deleted
    const linkedNotifsCount = await Notification.countDocuments({ task: taskId });
    expect(linkedNotifsCount).toBe(0);
  });
});
