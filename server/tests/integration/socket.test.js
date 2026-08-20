const http = require('http');
const mongoose = require('mongoose');
const ioClient = require('socket.io-client');
const app = require('../../src/app');
const { initSocket } = require('../../src/config/socket');
const User = require('../../src/models/User');
const Workspace = require('../../src/models/Workspace');
const Project = require('../../src/models/Project');
const Task = require('../../src/models/Task');
const Comment = require('../../src/models/Comment');
const Notification = require('../../src/models/Notification');
const authService = require('../../src/services/auth.service');
const taskService = require('../../src/services/task.service');
const commentService = require('../../src/services/comment.service');
const notificationService = require('../../src/services/notification.service');

const dbUrl = 'mongodb://127.0.0.1:27017/taskmanager_test';

let server, port;
let ownerUser, memberUser;
let ownerToken, memberToken;
let testWorkspace, testProject;

beforeAll(async () => {
  if (mongoose.connection.readyState === 0) {
    await mongoose.connect(dbUrl);
  }

  // Create an HTTP server bound to an ephemeral port for testing Socket.IO
  server = http.createServer(app);
  initSocket(server);
  await new Promise((resolve) => {
    server.listen(0, () => {
      port = server.address().port;
      resolve();
    });
  });
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.close();
});

beforeEach(async () => {
  await User.deleteMany({});
  await Workspace.deleteMany({});
  await Project.deleteMany({});
  await Task.deleteMany({});
  await Comment.deleteMany({});
  await Notification.deleteMany({});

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

describe('Socket.IO Integration Tests', () => {
  it('should reject connection when token is missing or invalid', (done) => {
    const socket = ioClient(`http://localhost:${port}`, {
      transports: ['websocket'],
      forceNew: true,
      auth: { token: '' }, // Empty token
    });

    socket.on('connect_error', (err) => {
      expect(err.message).toContain('Authentication error');
      socket.disconnect();
      done();
    });

    socket.on('connect', () => {
      socket.disconnect();
      done(new Error('Connection succeeded unexpectedly'));
    });
  });

  it('should authenticate successfully with valid JWT token', (done) => {
    const socket = ioClient(`http://localhost:${port}`, {
      transports: ['websocket'],
      forceNew: true,
      auth: { token: memberToken },
    });

    socket.on('connect', () => {
      expect(socket.connected).toBe(true);
      socket.disconnect();
      done();
    });

    socket.on('connect_error', (err) => {
      socket.disconnect();
      done(err);
    });
  });

  it('should receive real-time board updates and comments in subscribed rooms', (done) => {
    const socket = ioClient(`http://localhost:${port}`, {
      transports: ['websocket'],
      forceNew: true,
      auth: { token: memberToken },
    });

    socket.on('connect', async () => {
      // 1. Join project room
      socket.emit('join:project', testProject._id.toString());

      // Let's create a task programmatically
      const task = await taskService.createTask(
        testProject._id,
        { title: 'Socket Task', status: 'TODO' },
        ownerUser._id
      );

      // Listen for task:created event
      socket.once('task:created', (data) => {
        expect(data.title).toBe('Socket Task');
        expect(data.taskNumber).toBe(1);

        // 2. Join task room for comment tracking
        socket.emit('join:task', task._id.toString());

        // Update task status (triggers task:updated)
        taskService.updateTaskStatus(task._id, 'IN_PROGRESS', ownerUser._id).catch(done);
      });

      // Listen for task:updated event
      socket.once('task:updated', (data) => {
        expect(data.status).toBe('IN_PROGRESS');

        // Add a comment (triggers comment:added)
        commentService.addComment(task._id, 'Live comment!', ownerUser._id).catch(done);
      });

      // Listen for comment:added event
      socket.once('comment:added', (data) => {
        expect(data.content).toBe('Live comment!');
        socket.disconnect();
        done();
      });
    });
  });

  it('should receive real-time direct notifications in private user room', (done) => {
    const socket = ioClient(`http://localhost:${port}`, {
      transports: ['websocket'],
      forceNew: true,
      auth: { token: memberToken }, // member User is recipient
    });

    socket.on('connect', async () => {
      // Create a task and assign to Member User (triggers notification:received)
      await taskService.createTask(
        testProject._id,
        {
          title: 'Assigned Socket Task',
          assignee: memberUser._id.toString(),
        },
        ownerUser._id // Owner is sender
      );
    });

    socket.once('notification:received', (data) => {
      expect(data.type).toBe('TASK_ASSIGNED');
      expect(data.sender.name).toBe(ownerUser.name);
      expect(data.task.title).toBe('Assigned Socket Task');
      socket.disconnect();
      done();
    });
  });
});
