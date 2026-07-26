const express = require('express');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcryptjs');
const db = require('./database');
const { authenticateToken, generateToken } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3001;

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Server-side lead validation helper
function validateLeadInput(data) {
  const errors = {};
  const { name, email, budget_range, message } = data || {};

  if (!name || typeof name !== 'string' || name.trim().length < 2) {
    errors.name = 'Full name must be at least 2 characters long.';
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!email || typeof email !== 'string' || !emailRegex.test(email.trim())) {
    errors.email = 'A valid email address is required.';
  }

  const validBudgets = ['$1k - $5k', '$5k - $15k', '$15k - $50k', '$50k+'];
  if (!budget_range || !validBudgets.includes(budget_range)) {
    errors.budget_range = 'Please select a valid budget range.';
  }

  if (!message || typeof message !== 'string' || message.trim().length < 5) {
    errors.message = 'Project message must be at least 5 characters long.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors
  };
}

// ----------------------------------------------------
// PUBLIC ENDPOINTS
// ----------------------------------------------------

// Submit Lead Form
app.post('/api/leads', (req, res) => {
  const validation = validateLeadInput(req.body);
  if (!validation.isValid) {
    return res.status(400).json({
      error: true,
      code: 'VALIDATION_FAILED',
      message: 'Invalid submission data',
      errors: validation.errors
    });
  }

  const { name, email, budget_range, message } = req.body;
  const cleanName = name.trim();
  const cleanEmail = email.trim().toLowerCase();
  const cleanMessage = message.trim();

  try {
    const stmt = db.prepare(`
      INSERT INTO leads (name, email, budget_range, message, status)
      VALUES (?, ?, ?, ?, 'New')
    `);
    const info = stmt.run(cleanName, cleanEmail, budget_range, cleanMessage);

    const createdLead = db.prepare('SELECT * FROM leads WHERE id = ?').get(info.lastInsertRowid);

    return res.status(201).json({
      success: true,
      message: 'Lead captured successfully',
      lead: createdLead
    });
  } catch (err) {
    console.error('Database error on lead capture:', err);
    return res.status(500).json({
      error: true,
      code: 'DATABASE_ERROR',
      message: 'Internal server error while saving lead.'
    });
  }
});

// Admin Login
app.post('/api/auth/login', (req, res) => {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res.status(400).json({
      error: true,
      code: 'MISSING_CREDENTIALS',
      message: 'Username and password are required.'
    });
  }

  try {
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
    if (!user) {
      return res.status(401).json({
        error: true,
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid username or password.'
      });
    }

    const isValidPassword = bcrypt.compareSync(password, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({
        error: true,
        code: 'INVALID_CREDENTIALS',
        message: 'Invalid username or password.'
      });
    }

    const token = generateToken({ id: user.id, username: user.username });
    return res.status(200).json({
      success: true,
      token,
      user: { id: user.id, username: user.username }
    });
  } catch (err) {
    console.error('Auth login error:', err);
    return res.status(500).json({
      error: true,
      code: 'AUTH_ERROR',
      message: 'Internal server error during authentication.'
    });
  }
});

// ----------------------------------------------------
// PROTECTED ADMIN ENDPOINTS
// ----------------------------------------------------

// Get All Leads (with search & filter)
app.get('/api/admin/leads', authenticateToken, (req, res) => {
  const search = req.query.search ? `%${req.query.search.trim()}%` : '%';
  const status = req.query.status;

  try {
    let query = 'SELECT * FROM leads WHERE (name LIKE ? OR email LIKE ? OR message LIKE ?)';
    const params = [search, search, search];

    if (status && ['New', 'Contacted', 'Closed'].includes(status)) {
      query += ' AND status = ?';
      params.push(status);
    }

    query += ' ORDER BY created_at DESC';

    const leads = db.prepare(query).all(...params);

    // Calculate Summary Metrics
    const totalCount = db.prepare('SELECT COUNT(*) as cnt FROM leads').get().cnt;
    const newCount = db.prepare("SELECT COUNT(*) as cnt FROM leads WHERE status = 'New'").get().cnt;
    const contactedCount = db.prepare("SELECT COUNT(*) as cnt FROM leads WHERE status = 'Contacted'").get().cnt;
    const closedCount = db.prepare("SELECT COUNT(*) as cnt FROM leads WHERE status = 'Closed'").get().cnt;

    return res.status(200).json({
      success: true,
      metrics: {
        total: totalCount,
        new: newCount,
        contacted: contactedCount,
        closed: closedCount
      },
      leads
    });
  } catch (err) {
    console.error('Error fetching leads:', err);
    return res.status(500).json({
      error: true,
      code: 'FETCH_ERROR',
      message: 'Failed to retrieve lead records.'
    });
  }
});

// Update Lead Status
app.patch('/api/admin/leads/:id/status', authenticateToken, (req, res) => {
  const leadId = req.params.id;
  const { status } = req.body || {};

  const validStatuses = ['New', 'Contacted', 'Closed'];
  if (!status || !validStatuses.includes(status)) {
    return res.status(400).json({
      error: true,
      code: 'INVALID_STATUS',
      message: `Status must be one of: ${validStatuses.join(', ')}`
    });
  }

  try {
    const existing = db.prepare('SELECT * FROM leads WHERE id = ?').get(leadId);
    if (!existing) {
      return res.status(404).json({
        error: true,
        code: 'NOT_FOUND',
        message: 'Lead not found.'
      });
    }

    db.prepare('UPDATE leads SET status = ? WHERE id = ?').run(status, leadId);
    const updatedLead = db.prepare('SELECT * FROM leads WHERE id = ?').get(leadId);

    return res.status(200).json({
      success: true,
      message: `Lead status updated to ${status}`,
      lead: updatedLead
    });
  } catch (err) {
    console.error('Error updating lead status:', err);
    return res.status(500).json({
      error: true,
      code: 'UPDATE_ERROR',
      message: 'Failed to update lead status.'
    });
  }
});

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'LeadDesk Mini API', timestamp: new Date().toISOString() });
});

// Catch-all route to serve SPA frontend
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Start Server
if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`🚀 LeadDesk Mini server running on http://localhost:${PORT}`);
  });
}

module.exports = app;
