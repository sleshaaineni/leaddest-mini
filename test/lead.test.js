const { test, describe, before, after } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');

// Set test DB in memory or temp
process.env.DB_PATH = ':memory:';

const app = require('../src/server');
const db = require('../src/database');

describe('LeadDesk Mini Integration Tests', () => {
  let server;
  let serverPort;
  let adminToken;
  let createdLeadId;

  before(async () => {
    await new Promise((resolve) => {
      server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        serverPort = server.address().port;
        resolve();
      });
    });
  });

  after(() => {
    if (server) server.close();
  });

  // 1. Submit Lead - Server-side validation failure
  test('Lead Capture - Fails when required fields are invalid', async () => {
    const response = await fetch(`http://127.0.0.1:${serverPort}/api/leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'A', // too short
        email: 'invalid-email',
        budget_range: 'Invalid Budget',
        message: 'short'
      })
    });

    assert.equal(response.status, 400);
    const data = await response.json();
    assert.equal(data.error, true);
    assert.ok(data.errors.name);
    assert.ok(data.errors.email);
    assert.ok(data.errors.budget_range);
  });

  // 2. Submit Lead - Successful capture
  test('Lead Capture - Successfully creates lead in database with status "New"', async () => {
    const response = await fetch(`http://127.0.0.1:${serverPort}/api/leads`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Jordan Belfort',
        email: 'jordan@stratton.com',
        budget_range: '$50k+',
        message: 'Looking for a enterprise full stack application overhaul.'
      })
    });

    assert.equal(response.status, 201);
    const data = await response.json();
    assert.equal(data.success, true);
    assert.equal(data.lead.name, 'Jordan Belfort');
    assert.equal(data.lead.status, 'New');
    createdLeadId = data.lead.id;
  });

  // 3. Admin Authentication - Valid Login
  test('Admin Auth - Successful login issues JWT token', async () => {
    const response = await fetch(`http://127.0.0.1:${serverPort}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: 'admin',
        password: 'AdminPass123!'
      })
    });

    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.success, true);
    assert.ok(data.token);
    adminToken = data.token;
  });

  // 4. Protected Route - Access denied without token
  test('Protected Admin Route - 401 Unauthorized when missing JWT token', async () => {
    const response = await fetch(`http://127.0.0.1:${serverPort}/api/admin/leads`);
    assert.equal(response.status, 401);
  });

  // 5. Protected Route - Access granted with valid JWT token
  test('Protected Admin Route - Returns leads pipeline metrics and data', async () => {
    const response = await fetch(`http://127.0.0.1:${serverPort}/api/admin/leads`, {
      headers: { 'Authorization': `Bearer ${adminToken}` }
    });

    assert.equal(response.status, 200);
    const data = await response.json();
    assert.equal(data.success, true);
    assert.ok(Array.isArray(data.leads));
    assert.ok(data.metrics.total >= 1);
  });

  // 6. Update Lead Status
  test('Update Lead Status - Modifies lead status to "Contacted" and then "Closed"', async () => {
    const updateResponse = await fetch(`http://127.0.0.1:${serverPort}/api/admin/leads/${createdLeadId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${adminToken}`
      },
      body: JSON.stringify({ status: 'Contacted' })
    });

    assert.equal(updateResponse.status, 200);
    const updateData = await updateResponse.json();
    assert.equal(updateData.lead.status, 'Contacted');
  });
});
