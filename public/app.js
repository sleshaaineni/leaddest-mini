document.addEventListener('DOMContentLoaded', () => {
  // Navigation elements
  const navLandingBtn = document.getElementById('navLandingBtn');
  const navAdminBtn = document.getElementById('navAdminBtn');
  
  const landingView = document.getElementById('landingView');
  const loginView = document.getElementById('loginView');
  const adminDashboardView = document.getElementById('adminDashboardView');
  
  // Public Lead Form elements
  const leadForm = document.getElementById('leadForm');
  const leadName = document.getElementById('leadName');
  const leadEmail = document.getElementById('leadEmail');
  const leadBudget = document.getElementById('leadBudget');
  const leadMessage = document.getElementById('leadMessage');
  const submitLeadBtn = document.getElementById('submitLeadBtn');
  const leadSpinner = document.getElementById('leadSpinner');
  const formSuccessAlert = document.getElementById('formSuccessAlert');

  // Login elements
  const loginForm = document.getElementById('loginForm');
  const adminUsername = document.getElementById('adminUsername');
  const adminPassword = document.getElementById('adminPassword');
  const fillCredsBtn = document.getElementById('fillCredsBtn');
  const loginError = document.getElementById('loginError');
  const loginBtn = document.getElementById('loginBtn');
  const loginSpinner = document.getElementById('loginSpinner');
  
  // Admin Dashboard elements
  const logoutBtn = document.getElementById('logoutBtn');
  const adminUserDisplay = document.getElementById('adminUserDisplay');
  const statTotal = document.getElementById('statTotal');
  const statNew = document.getElementById('statNew');
  const statContacted = document.getElementById('statContacted');
  const statClosed = document.getElementById('statClosed');
  const searchInput = document.getElementById('searchInput');
  const tabBtns = document.querySelectorAll('.tab-btn');
  const leadsTableBody = document.getElementById('leadsTableBody');

  // State
  let authToken = sessionStorage.getItem('leadDeskToken') || null;
  let activeStatusFilter = 'all';
  let currentSearchQuery = '';

  // Check initial view based on auth state
  if (authToken) {
    showView('admin');
  }

  // Nav Click Handlers
  navLandingBtn.addEventListener('click', () => showView('landing'));
  navAdminBtn.addEventListener('click', () => {
    if (authToken) {
      showView('admin');
    } else {
      showView('login');
    }
  });

  function showView(viewName) {
    landingView.classList.add('hidden');
    loginView.classList.add('hidden');
    adminDashboardView.classList.add('hidden');
    navLandingBtn.classList.remove('active');
    navAdminBtn.classList.remove('active');

    if (viewName === 'landing') {
      landingView.classList.remove('hidden');
      navLandingBtn.classList.add('active');
    } else if (viewName === 'login') {
      loginView.classList.remove('hidden');
      navAdminBtn.classList.add('active');
    } else if (viewName === 'admin') {
      adminDashboardView.classList.remove('hidden');
      navAdminBtn.classList.add('active');
      fetchAdminLeads();
    }
  }

  // ----------------------------------------------------
  // PUBLIC LEAD SUBMISSION
  // ----------------------------------------------------
  leadForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearErrors();

    // Client-side validation
    let hasError = false;
    if (!leadName.value.trim() || leadName.value.trim().length < 2) {
      showFieldError('errName', 'Full name must be at least 2 characters.');
      hasError = true;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!leadEmail.value.trim() || !emailRegex.test(leadEmail.value.trim())) {
      showFieldError('errEmail', 'Please enter a valid email address.');
      hasError = true;
    }

    if (!leadBudget.value) {
      showFieldError('errBudget', 'Please select a budget range.');
      hasError = true;
    }

    if (!leadMessage.value.trim() || leadMessage.value.trim().length < 5) {
      showFieldError('errMessage', 'Message must be at least 5 characters long.');
      hasError = true;
    }

    if (hasError) return;

    // Send payload
    setLeadLoading(true);
    try {
      const response = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: leadName.value.trim(),
          email: leadEmail.value.trim(),
          budget_range: leadBudget.value,
          message: leadMessage.value.trim()
        })
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        if (data.errors) {
          if (data.errors.name) showFieldError('errName', data.errors.name);
          if (data.errors.email) showFieldError('errEmail', data.errors.email);
          if (data.errors.budget_range) showFieldError('errBudget', data.errors.budget_range);
          if (data.errors.message) showFieldError('errMessage', data.errors.message);
        } else {
          alert(data.message || 'Failed to submit lead.');
        }
        return;
      }

      // Success
      leadForm.reset();
      formSuccessAlert.classList.remove('hidden');
      setTimeout(() => formSuccessAlert.classList.add('hidden'), 5000);
    } catch (err) {
      alert('Network error submitting lead. Please try again.');
    } finally {
      setLeadLoading(false);
    }
  });

  // ----------------------------------------------------
  // ADMIN AUTHENTICATION
  // ----------------------------------------------------
  fillCredsBtn.addEventListener('click', () => {
    adminUsername.value = 'admin';
    adminPassword.value = 'AdminPass123!';
  });

  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    loginError.classList.add('hidden');

    const username = adminUsername.value.trim();
    const password = adminPassword.value;

    if (!username || !password) return;

    setLoginLoading(true);
    try {
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      const data = await response.json();

      if (!response.ok || data.error) {
        loginError.textContent = data.message || 'Invalid username or password';
        loginError.classList.remove('hidden');
        return;
      }

      authToken = data.token;
      sessionStorage.setItem('leadDeskToken', authToken);
      adminUserDisplay.textContent = data.user.username;
      showView('admin');
    } catch (err) {
      loginError.textContent = 'Server connection error during login.';
      loginError.classList.remove('hidden');
    } finally {
      setLoginLoading(false);
    }
  });

  logoutBtn.addEventListener('click', () => {
    authToken = null;
    sessionStorage.removeItem('leadDeskToken');
    showView('login');
  });

  // ----------------------------------------------------
  // ADMIN DASHBOARD & LEADS TABLE
  // ----------------------------------------------------
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeStatusFilter = btn.dataset.status;
      fetchAdminLeads();
    });
  });

  let searchDebounce = null;
  searchInput.addEventListener('input', (e) => {
    clearTimeout(searchDebounce);
    searchDebounce = setTimeout(() => {
      currentSearchQuery = e.target.value;
      fetchAdminLeads();
    }, 300);
  });

  async function fetchAdminLeads() {
    if (!authToken) return;

    const params = new URLSearchParams();
    if (activeStatusFilter !== 'all') params.append('status', activeStatusFilter);
    if (currentSearchQuery) params.append('search', currentSearchQuery);

    try {
      const response = await fetch(`/api/admin/leads?${params.toString()}`, {
        headers: { 'Authorization': `Bearer ${authToken}` }
      });

      if (response.status === 401 || response.status === 403) {
        authToken = null;
        sessionStorage.removeItem('leadDeskToken');
        showView('login');
        return;
      }

      const data = await response.json();
      if (data.success) {
        renderMetrics(data.metrics);
        renderLeadsTable(data.leads);
      }
    } catch (err) {
      console.error('Failed to fetch admin leads:', err);
    }
  }

  function renderMetrics(metrics) {
    if (!metrics) return;
    statTotal.textContent = metrics.total;
    statNew.textContent = metrics.new;
    statContacted.textContent = metrics.contacted;
    statClosed.textContent = metrics.closed;
  }

  function renderLeadsTable(leads) {
    leadsTableBody.innerHTML = '';
    if (!leads || leads.length === 0) {
      leadsTableBody.innerHTML = `
        <tr>
          <td colspan="7" class="table-empty">No lead submissions found matching your filters.</td>
        </tr>
      `;
      return;
    }

    leads.forEach(lead => {
      const tr = document.createElement('tr');
      const dateStr = new Date(lead.created_at).toLocaleString();

      tr.innerHTML = `
        <td>#${lead.id}</td>
        <td>
          <div class="lead-name-cell">${escapeHtml(lead.name)}</div>
          <div class="lead-email-cell">${escapeHtml(lead.email)}</div>
        </td>
        <td><strong>${escapeHtml(lead.budget_range)}</strong></td>
        <td style="max-width: 250px; word-break: break-word;">${escapeHtml(lead.message)}</td>
        <td><span class="badge-status ${lead.status}">${lead.status}</span></td>
        <td style="font-size: 0.8rem; color: #94a3b8;">${dateStr}</td>
        <td>
          <select class="status-select" data-id="${lead.id}">
            <option value="New" ${lead.status === 'New' ? 'selected' : ''}>New</option>
            <option value="Contacted" ${lead.status === 'Contacted' ? 'selected' : ''}>Contacted</option>
            <option value="Closed" ${lead.status === 'Closed' ? 'selected' : ''}>Closed</option>
          </select>
        </td>
      `;

      const select = tr.querySelector('.status-select');
      select.addEventListener('change', async (e) => {
        const newStatus = e.target.value;
        await updateLeadStatus(lead.id, newStatus);
      });

      leadsTableBody.appendChild(tr);
    });
  }

  async function updateLeadStatus(leadId, newStatus) {
    try {
      const response = await fetch(`/api/admin/leads/${leadId}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${authToken}`
        },
        body: JSON.stringify({ status: newStatus })
      });

      if (response.ok) {
        fetchAdminLeads();
      } else {
        alert('Failed to update lead status');
      }
    } catch (err) {
      alert('Error connecting to server to update status');
    }
  }

  // Helpers
  function showFieldError(id, msg) {
    document.getElementById(id).textContent = msg;
  }

  function clearErrors() {
    document.querySelectorAll('.field-error').forEach(el => el.textContent = '');
  }

  function setLeadLoading(isLoading) {
    submitLeadBtn.disabled = isLoading;
    if (isLoading) {
      leadSpinner.classList.remove('hidden');
      submitLeadBtn.querySelector('.btn-text').textContent = 'Submitting...';
    } else {
      leadSpinner.classList.add('hidden');
      submitLeadBtn.querySelector('.btn-text').textContent = 'Submit Lead Proposal';
    }
  }

  function setLoginLoading(isLoading) {
    loginBtn.disabled = isLoading;
    if (isLoading) {
      loginSpinner.classList.remove('hidden');
      loginBtn.querySelector('.btn-text').textContent = 'Authenticating...';
    } else {
      loginSpinner.classList.add('hidden');
      loginBtn.querySelector('.btn-text').textContent = 'Log In to Admin Dashboard';
    }
  }

  function escapeHtml(str) {
    return (str || '').replace(/[&<>"']/g, function(m) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m];
    });
  }
});
