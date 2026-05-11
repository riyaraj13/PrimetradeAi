process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-1234567890';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-key';
process.env.JWT_EXPIRE = '1h';
process.env.MONGODB_URI = 'mongodb://localhost:27017/primetrade-test';

const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../src/app');
const User = require('../src/models/User');
const Task = require('../src/models/Task');

let userToken, adminToken, userId, adminId, taskId;

beforeAll(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  await User.deleteMany({});
  await Task.deleteMany({});
});

afterAll(async () => {
  await User.deleteMany({});
  await Task.deleteMany({});
  await mongoose.connection.close();
});

// ── Auth Tests ─────────────────────────────────────────────────────────────────

describe('POST /api/v1/auth/register', () => {
  test('registers a new user successfully', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Test User', email: 'user@test.com', password: 'Test1234!' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.user.role).toBe('user');
    userToken = res.body.data.accessToken;
    userId = res.body.data.user._id;
  });

  test('rejects duplicate email', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Dup User', email: 'user@test.com', password: 'Test1234!' });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  test('rejects weak password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/register')
      .send({ name: 'Weak User', email: 'weak@test.com', password: 'abc' });

    expect(res.status).toBe(400);
    expect(res.body.errors).toBeDefined();
  });

  test('creates admin user directly in DB', async () => {
    const admin = await User.create({
      name: 'Admin User',
      email: 'admin@test.com',
      password: 'Admin1234!',
      role: 'admin',
    });
    adminId = admin._id.toString();

    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@test.com', password: 'Admin1234!' });

    adminToken = res.body.data.accessToken;
    expect(res.body.data.user.role).toBe('admin');
  });
});

describe('POST /api/v1/auth/login', () => {
  test('logs in with valid credentials', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'user@test.com', password: 'Test1234!' });

    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.user.password).toBeUndefined();
  });

  test('rejects invalid password', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'user@test.com', password: 'WrongPass1!' });

    expect(res.status).toBe(401);
  });

  test('rejects unknown email', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@test.com', password: 'Test1234!' });

    expect(res.status).toBe(401);
  });
});

describe('GET /api/v1/auth/me', () => {
  test('returns profile with valid token', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe('user@test.com');
  });

  test('rejects request without token', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
  });

  test('rejects malformed token', async () => {
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer invalid.token.here');
    expect(res.status).toBe(401);
  });
});

// ── Task Tests ─────────────────────────────────────────────────────────────────

describe('POST /api/v1/tasks', () => {
  test('creates a task as authenticated user', async () => {
    const res = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'My First Task', description: 'Test task', priority: 'high' });

    expect(res.status).toBe(201);
    expect(res.body.data.task.owner).toBeDefined();
    taskId = res.body.data.task._id;
  });

  test('rejects task creation without auth', async () => {
    const res = await request(app)
      .post('/api/v1/tasks')
      .send({ title: 'No Auth Task' });

    expect(res.status).toBe(401);
  });

  test('validates title length', async () => {
    const res = await request(app)
      .post('/api/v1/tasks')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'Hi' }); // too short

    expect(res.status).toBe(400);
  });
});

describe('GET /api/v1/tasks', () => {
  test('returns user own tasks', async () => {
    const res = await request(app)
      .get('/api/v1/tasks')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toBeInstanceOf(Array);
    expect(res.body.pagination).toBeDefined();
  });

  test('admin sees all tasks', async () => {
    const res = await request(app)
      .get('/api/v1/tasks')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(1);
  });
});

describe('PUT /api/v1/tasks/:id', () => {
  test('updates own task', async () => {
    const res = await request(app)
      .put(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ status: 'in_progress', priority: 'low' });

    expect(res.status).toBe(200);
    expect(res.body.data.task.status).toBe('in_progress');
  });

  test('rejects invalid status value', async () => {
    const res = await request(app)
      .put(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${userToken}`)
      .send({ status: 'not-a-status' });

    expect(res.status).toBe(400);
  });
});

describe('DELETE /api/v1/tasks/:id', () => {
  test('deletes own task', async () => {
    const res = await request(app)
      .delete(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(200);
  });

  test('returns 404 for already-deleted task', async () => {
    const res = await request(app)
      .delete(`/api/v1/tasks/${taskId}`)
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(404);
  });
});

// ── Admin Tests ────────────────────────────────────────────────────────────────

describe('Admin RBAC', () => {
  test('admin can access dashboard', async () => {
    const res = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.stats).toBeDefined();
  });

  test('user cannot access admin dashboard', async () => {
    const res = await request(app)
      .get('/api/v1/admin/dashboard')
      .set('Authorization', `Bearer ${userToken}`);

    expect(res.status).toBe(403);
  });

  test('admin can list users', async () => {
    const res = await request(app)
      .get('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(2);
  });
});
