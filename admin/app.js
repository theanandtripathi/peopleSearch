// ─────────────────────────────────────────────────────────────────────────────
// ScopeAdmin — Frontend Application Controller (SPA)
// ─────────────────────────────────────────────────────────────────────────────

const API_BASE_URL = `${window.location.origin}/api/v1`;

// Application State
let state = {
  token: localStorage.getItem('admin_token') || null,
  user: JSON.parse(localStorage.getItem('admin_user')) || null,
  activeTab: 'dashboard',
  users: [],
  supportQueries: [],
  plans: [],
  coupons: [],
};

// DOM Cache
const dom = {
  toast: document.getElementById('toast'),
  loginContainer: document.getElementById('login-container'),
  loginForm: document.getElementById('login-form'),
  loginEmail: document.getElementById('login-email'),
  loginPassword: document.getElementById('login-password'),
  appContainer: document.getElementById('app-container'),
  logoutBtn: document.getElementById('logout-btn'),
  refreshBtn: document.getElementById('refresh-btn'),
  adminName: document.getElementById('admin-name'),
  adminEmail: document.getElementById('admin-email'),
  pageTitle: document.getElementById('page-title'),
  supportBadge: document.getElementById('support-badge'),

  // Tabs
  navItems: document.querySelectorAll('.nav-item'),
  tabPanels: document.querySelectorAll('.tab-panel'),

  // Stats Card Elements
  statTotalUsers: document.getElementById('stat-total-users'),
  statTotalSales: document.getElementById('stat-total-sales'),
  statPremiumUsers: document.getElementById('stat-premium-users'),
  statPendingSupport: document.getElementById('stat-pending-support'),

  // Distributions
  distFree: document.getElementById('dist-free'),
  distPro: document.getElementById('dist-pro'),
  distTeam: document.getElementById('dist-team'),
  distEnterprise: document.getElementById('dist-enterprise'),

  // Table Bodies & Collections
  recentPaymentsTbody: document.getElementById('recent-payments-tbody'),
  usersTbody: document.getElementById('users-tbody'),
  paymentsTbody: document.getElementById('payments-tbody'),
  queriesList: document.getElementById('queries-list'),

  // User Filter Controls
  userSearchInput: document.getElementById('user-search-input'),
  userPlanFilter: document.getElementById('user-plan-filter'),
  userSearchBtn: document.getElementById('user-search-btn'),

  // Support Filter Controls
  supportStatusFilter: document.getElementById('support-status-filter'),

  // User Edit Modal
  editUserModal: document.getElementById('edit-user-modal'),
  editUserForm: document.getElementById('edit-user-form'),
  editUserId: document.getElementById('edit-user-id'),
  editUserName: document.getElementById('edit-user-name'),
  editUserRole: document.getElementById('edit-user-role'),
  editUserPlan: document.getElementById('edit-user-plan'),
  editUserTokens: document.getElementById('edit-user-tokens'),
  editUserStatus: document.getElementById('edit-user-status'),
  closeModalBtn: document.getElementById('close-modal-btn'),
  cancelModalBtn: document.getElementById('cancel-modal-btn'),

  // Plan Elements
  plansTbody: document.getElementById('plans-tbody'),
  addPlanBtn: document.getElementById('add-plan-btn'),
  planModal: document.getElementById('plan-modal'),
  planForm: document.getElementById('plan-form'),
  planId: document.getElementById('plan-id'),
  planName: document.getElementById('plan-name'),
  planSlug: document.getElementById('plan-slug'),
  planSlugGroup: document.getElementById('plan-slug-group'),
  planPriceMonthly: document.getElementById('plan-price-monthly'),
  planPriceYearly: document.getElementById('plan-price-yearly'),
  planInterval: document.getElementById('plan-interval'),
  planMaxContacts: document.getElementById('plan-max-contacts'),
  planMaxAi: document.getElementById('plan-max-ai'),
  planTrial: document.getElementById('plan-trial'),
  closePlanModalBtn: document.getElementById('close-plan-modal-btn'),
  cancelPlanModalBtn: document.getElementById('cancel-plan-modal-btn'),
  planModalTitle: document.getElementById('plan-modal-title'),

  // Coupon Elements
  couponsTbody: document.getElementById('coupons-tbody'),
  addCouponBtn: document.getElementById('add-coupon-btn'),
  couponModal: document.getElementById('coupon-modal'),
  couponForm: document.getElementById('coupon-form'),
  couponId: document.getElementById('coupon-id'),
  couponCode: document.getElementById('coupon-code'),
  couponCodeGroup: document.getElementById('coupon-code-group'),
  couponDiscountType: document.getElementById('coupon-discount-type'),
  couponDiscountValue: document.getElementById('coupon-discount-value'),
  couponMaxRedemptions: document.getElementById('coupon-max-redemptions'),
  couponExpires: document.getElementById('coupon-expires'),
  couponStatus: document.getElementById('coupon-status'),
  closeCouponModalBtn: document.getElementById('close-coupon-modal-btn'),
  cancelCouponModalBtn: document.getElementById('cancel-coupon-modal-btn'),
  couponModalTitle: document.getElementById('coupon-modal-title'),
};

/* ─────────────────────────────────────────────────────────────────────────────
   INITIALIZATION & AUTHENTICATION
   ───────────────────────────────────────────────────────────────────────────── */

function init() {
  setupEventListeners();

  if (state.token && state.user && state.user.role === 'ADMIN') {
    showAppLayout();
    loadTabContent('dashboard');
  } else {
    showLoginLayout();
  }
}

function showLoginLayout() {
  dom.appContainer.classList.add('hidden');
  dom.loginContainer.classList.remove('hidden');
}

function showAppLayout() {
  dom.loginContainer.classList.add('hidden');
  dom.appContainer.classList.remove('hidden');
  dom.adminName.textContent = state.user.fullName || 'Scope Admin';
  dom.adminEmail.textContent = state.user.email || 'admin@peoplescope.com';
}

function showToast(message, isError = false) {
  dom.toast.textContent = message;
  dom.toast.classList.remove('hidden');
  dom.toast.style.borderLeftColor = isError ? 'var(--color-danger)' : 'var(--color-cyan)';

  setTimeout(() => {
    dom.toast.classList.add('hidden');
  }, 4000);
}

// Global fetch wrapper with headers and token injections
async function apiRequest(endpoint, method = 'GET', body = null) {
  const headers = {
    'Content-Type': 'application/json',
  };

  if (state.token) {
    headers['Authorization'] = `Bearer ${state.token}`;
  }

  const config = {
    method,
    headers,
    body: body ? JSON.stringify(body) : null,
  };

  try {
    const res = await fetch(`${API_BASE_URL}${endpoint}`, config);

    if (res.status === 401 || res.status === 403) {
      handleLogout();
      showToast('Session expired or access denied.', true);
      return null;
    }

    const payload = await res.json();
    if (!payload.success) {
      throw new Error(payload.error?.message || 'API request failed');
    }

    return payload.data;
  } catch (error) {
    console.error(`API Error for ${endpoint}:`, error);
    showToast(error.message || 'Network error occurred.', true);
    return null;
  }
}

async function handleLogin(e) {
  e.preventDefault();
  const email = dom.loginEmail.value;
  const password = dom.loginPassword.value;

  try {
    const res = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });

    const payload = await res.json();
    if (!res.ok || !payload.success) {
      throw new Error(payload.error?.message || 'Invalid email or password.');
    }

    const { accessToken, user } = payload.data;
    if (user.role !== 'ADMIN') {
      throw new Error('Access denied: You do not have administrator permissions.');
    }

    state.token = accessToken;
    state.user = user;
    localStorage.setItem('admin_token', accessToken);
    localStorage.setItem('admin_user', JSON.stringify(user));

    showToast('Signed in successfully!');
    showAppLayout();
    loadTabContent('dashboard');
  } catch (error) {
    showToast(error.message, true);
  }
}

function handleLogout() {
  state.token = null;
  state.user = null;
  localStorage.removeItem('admin_token');
  localStorage.removeItem('admin_user');
  showLoginLayout();
}

/* ─────────────────────────────────────────────────────────────────────────────
   TAB LOADING ROUTERS
   ───────────────────────────────────────────────────────────────────────────── */

function handleTabClick(e) {
  const tabName = e.currentTarget.getAttribute('data-tab');
  if (tabName === state.activeTab) return;

  dom.navItems.forEach((btn) => btn.classList.remove('active'));
  e.currentTarget.classList.add('active');

  dom.tabPanels.forEach((panel) => panel.classList.add('hidden'));
  document.getElementById(`tab-${tabName}`).classList.remove('hidden');

  state.activeTab = tabName;
  dom.pageTitle.textContent = getTabTitle(tabName);

  loadTabContent(tabName);
}

function getTabTitle(tabName) {
  switch (tabName) {
    case 'dashboard': return 'Dashboard Overview';
    case 'users': return 'Manage Users List';
    case 'subscriptions': return 'Payment Logs & Tiers';
    case 'plans': return 'Manage Subscription Plans';
    case 'coupons': return 'Manage Discount Coupons';
    case 'support': return 'Support Help Desk';
    default: return 'Administrative Panel';
  }
}

function loadTabContent(tabName) {
  switch (tabName) {
    case 'dashboard':
      loadStats();
      break;
    case 'users':
      loadUsers();
      break;
    case 'subscriptions':
      loadPayments();
      break;
    case 'plans':
      loadPlans();
      break;
    case 'coupons':
      loadCoupons();
      break;
    case 'support':
      loadSupportQueries();
      break;
  }
}

/* ─────────────────────────────────────────────────────────────────────────────
   TAB 1: DASHBOARD LOGIC
   ───────────────────────────────────────────────────────────────────────────── */

async function loadStats() {
  const data = await apiRequest('/admin/stats');
  if (!data) return;

  // Stats Card figures
  dom.statTotalUsers.textContent = data.totalUsers;
  dom.statTotalSales.textContent = `₹${data.totalSales.toLocaleString('en-IN')}`;
  dom.statPendingSupport.textContent = data.unresolvedSupportCount;

  // Premium user count
  const premiumCount = (data.planDistribution.PRO || 0) + (data.planDistribution.TEAM || 0) + (data.planDistribution.ENTERPRISE || 0);
  dom.statPremiumUsers.textContent = premiumCount;

  // Support alert badge
  if (data.unresolvedSupportCount > 0) {
    dom.supportBadge.textContent = data.unresolvedSupportCount;
    dom.supportBadge.classList.remove('hidden');
  } else {
    dom.supportBadge.classList.add('hidden');
  }

  // Distribution chart/list
  dom.distFree.textContent = data.planDistribution.FREE || 0;
  dom.distPro.textContent = data.planDistribution.PRO || 0;
  dom.distTeam.textContent = data.planDistribution.TEAM || 0;
  dom.distEnterprise.textContent = data.planDistribution.ENTERPRISE || 0;

  // Render recent transactions table
  renderRecentPayments(data.recentPayments);
}

function renderRecentPayments(payments) {
  if (!payments || payments.length === 0) {
    dom.recentPaymentsTbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted">No transactions registered.</td></tr>`;
    return;
  }

  dom.recentPaymentsTbody.innerHTML = payments.map((p) => `
    <tr>
      <td><span class="user-meta-name">${p.userName}</span></td>
      <td><span class="text-muted">${p.userEmail}</span></td>
      <td class="user-meta-name">₹${p.amount}</td>
      <td><span class="badge ${p.type === 'SUBSCRIPTION' ? 'badge-violet' : 'badge-amber'}">${p.type}</span></td>
      <td><span class="badge ${p.status === 'SUCCEEDED' ? 'badge-success' : 'badge-danger'}">${p.status}</span></td>
      <td class="text-muted">${new Date(p.createdAt).toLocaleDateString()}</td>
    </tr>
  `).join('');
}

/* ─────────────────────────────────────────────────────────────────────────────
   TAB 2: USERS CRUD LOGIC
   ───────────────────────────────────────────────────────────────────────────── */

async function loadUsers() {
  dom.usersTbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted">Querying users list...</td></tr>`;

  const search = dom.userSearchInput.value;
  const plan = dom.userPlanFilter.value;
  let endpoint = '/admin/users';
  
  const queryParams = [];
  if (search) queryParams.push(`search=${encodeURIComponent(search)}`);
  if (plan) queryParams.push(`plan=${plan}`);
  if (queryParams.length > 0) {
    endpoint += `?${queryParams.join('&')}`;
  }

  const users = await apiRequest(endpoint);
  if (!users) return;

  state.users = users;
  renderUsersTable(users);
}

function renderUsersTable(users) {
  if (users.length === 0) {
    dom.usersTbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted">No users match the search filters.</td></tr>`;
    return;
  }

  dom.usersTbody.innerHTML = users.map((u) => {
    const avatarLetter = u.fullName ? u.fullName.charAt(0).toUpperCase() : '?';
    const dateStr = u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString() : 'Never';
    const ipStr = u.lastIpAddress || 'None';
    
    return `
      <tr>
        <td>
          <div class="user-meta-td">
            <div class="user-meta-avatar">${avatarLetter}</div>
            <div class="user-meta-info">
              <span class="user-meta-name">${u.fullName}</span>
              <span class="user-meta-email">${u.email}</span>
            </div>
          </div>
        </td>
        <td><span class="badge ${u.role === 'ADMIN' ? 'badge-danger' : 'badge-success'}">${u.role}</span></td>
        <td><span class="badge badge-violet">${u.plan}</span></td>
        <td class="user-meta-name">${u.lookupsRemaining}</td>
        <td class="text-muted">${ipStr}</td>
        <td class="text-muted">${dateStr}</td>
        <td>
          <span class="badge ${u.isActive ? 'badge-success' : 'badge-danger'}">
            ${u.isActive ? 'Active' : 'Suspended'}
          </span>
        </td>
        <td class="text-right">
          <div class="header-actions" style="justify-content: flex-end;">
            <button class="btn btn-outline edit-user-btn" data-id="${u.id}">Edit</button>
            <button class="btn btn-danger delete-user-btn" data-id="${u.id}">Delete</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  // Attach dynamic table event listeners
  document.querySelectorAll('.edit-user-btn').forEach((btn) => {
    btn.addEventListener('click', openEditUserModal);
  });
  document.querySelectorAll('.delete-user-btn').forEach((btn) => {
    btn.addEventListener('click', handleDeleteUser);
  });
}

function openEditUserModal(e) {
  const userId = e.target.getAttribute('data-id');
  const user = state.users.find((u) => u.id === userId);
  if (!user) return;

  dom.editUserId.value = user.id;
  dom.editUserName.value = user.fullName;
  dom.editUserRole.value = user.role;
  dom.editUserPlan.value = user.plan;
  dom.editUserTokens.value = user.lookupsRemaining;
  dom.editUserStatus.value = user.isActive.toString();

  dom.editUserModal.classList.remove('hidden');
}

function closeEditUserModal() {
  dom.editUserModal.classList.add('hidden');
  dom.editUserForm.reset();
}

async function handleEditUserSubmit(e) {
  e.preventDefault();
  const userId = dom.editUserId.value;
  const body = {
    fullName: dom.editUserName.value,
    role: dom.editUserRole.value,
    plan: dom.editUserPlan.value,
    lookupsRemaining: parseInt(dom.editUserTokens.value, 10),
    isActive: dom.editUserStatus.value === 'true',
  };

  const updated = await apiRequest(`/admin/users/${userId}`, 'PATCH', body);
  if (updated) {
    showToast('User preferences updated successfully!');
    closeEditUserModal();
    loadUsers();
  }
}

async function handleDeleteUser(e) {
  const userId = e.target.getAttribute('data-id');
  const user = state.users.find((u) => u.id === userId);
  if (!user) return;

  if (confirm(`Are you absolutely sure you want to deactivate/delete user ${user.fullName} (${user.email})?`)) {
    const success = await apiRequest(`/admin/users/${userId}`, 'DELETE');
    if (success) {
      showToast('User deactivated/soft-deleted successfully.');
      loadUsers();
    }
  }
}

/* ─────────────────────────────────────────────────────────────────────────────
   TAB 3: PAYMENTS LOGIC
   ───────────────────────────────────────────────────────────────────────────── */

async function loadPayments() {
  dom.paymentsTbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted">Reading payment transactions...</td></tr>`;

  const data = await apiRequest('/admin/stats');
  if (!data) return;

  const payments = data.recentPayments;

  if (!payments || payments.length === 0) {
    dom.paymentsTbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted">No transactions exist in database logs.</td></tr>`;
    return;
  }

  dom.paymentsTbody.innerHTML = payments.map((p) => `
    <tr>
      <td class="text-muted" style="font-family: monospace;">${p.id}</td>
      <td class="user-meta-name">${p.userName}</td>
      <td class="text-muted">${p.userEmail}</td>
      <td class="user-meta-name">₹${p.amount}</td>
      <td><span class="badge badge-violet">${p.type}</span></td>
      <td><span class="badge ${p.status === 'SUCCEEDED' ? 'badge-success' : 'badge-danger'}">${p.status}</span></td>
      <td class="text-muted">${new Date(p.createdAt).toLocaleString()}</td>
    </tr>
  `).join('');
}

/* ─────────────────────────────────────────────────────────────────────────────
   TAB 4: SUPPORT TICKETS LOGIC
   ───────────────────────────────────────────────────────────────────────────── */

async function loadSupportQueries() {
  dom.queriesList.innerHTML = `<div class="text-center text-muted py-5">Loading support requests...</div>`;

  const filter = dom.supportStatusFilter.value;
  let endpoint = '/admin/support';
  if (filter !== 'all') {
    endpoint += `?resolved=${filter}`;
  }

  const queries = await apiRequest(endpoint);
  if (!queries) return;

  state.supportQueries = queries;
  renderSupportQueries(queries);
}

function renderSupportQueries(queries) {
  if (queries.length === 0) {
    dom.queriesList.innerHTML = `<div class="text-center text-muted py-5">No support queries found matching this filter status.</div>`;
    return;
  }

  dom.queriesList.innerHTML = queries.map((q) => {
    const dateStr = new Date(q.createdAt).toLocaleString();
    const resolutionBadge = q.resolved 
      ? `<span class="badge badge-success">Resolved</span>`
      : `<span class="badge badge-amber">Unresolved</span>`;
    
    return `
      <div class="query-card ${q.resolved ? 'resolved' : 'unresolved'}">
        <div class="query-card-header">
          <div class="query-user-details">
            <h4>${q.userName} <span class="text-muted">(${q.email})</span></h4>
            <p>Customer Plan: <strong style="color: var(--color-violet);">${q.userPlan}</strong> • Sent: ${dateStr}</p>
          </div>
          <div>${resolutionBadge}</div>
        </div>
        <div class="query-card-body">
          <h3>Subject: ${q.subject}</h3>
          <p>${q.message}</p>
        </div>
        <div class="query-card-actions">
          <button class="btn btn-outline toggle-query-btn" data-id="${q.id}" data-resolved="${q.resolved}">
            ${q.resolved ? 'Mark Unresolved' : 'Mark Resolved'}
          </button>
          <button class="btn btn-danger delete-query-btn" data-id="${q.id}">Delete</button>
        </div>
      </div>
    `;
  }).join('');

  // Attach dynamic event listeners
  document.querySelectorAll('.toggle-query-btn').forEach((btn) => {
    btn.addEventListener('click', handleToggleQueryResolution);
  });
  document.querySelectorAll('.delete-query-btn').forEach((btn) => {
    btn.addEventListener('click', handleDeleteQuery);
  });
}

async function handleToggleQueryResolution(e) {
  const queryId = e.target.getAttribute('data-id');
  const isCurrentlyResolved = e.target.getAttribute('data-resolved') === 'true';
  const newResolutionStatus = !isCurrentlyResolved;

  const result = await apiRequest(`/admin/support/${queryId}`, 'PATCH', {
    resolved: newResolutionStatus,
  });

  if (result) {
    showToast(`Ticket status marked as ${newResolutionStatus ? 'Resolved' : 'Unresolved'}.`);
    loadSupportQueries();
  }
}

async function handleDeleteQuery(e) {
  const queryId = e.target.getAttribute('data-id');
  
  if (confirm('Are you sure you want to permanently delete this support query from database?')) {
    const success = await apiRequest(`/admin/support/${queryId}`, 'DELETE');
    if (success) {
      showToast('Support query ticket deleted.');
      loadSupportQueries();
    }
  }
}

/* ─────────────────────────────────────────────────────────────────────────────
   TAB: PLANS LOGIC
   ───────────────────────────────────────────────────────────────────────────── */

async function loadPlans() {
  dom.plansTbody.innerHTML = `<tr><td colspan="9" class="text-center text-muted">Reading plans...</td></tr>`;

  const plans = await apiRequest('/admin/plans');
  if (!plans) return;

  state.plans = plans;
  renderPlansTable(plans);
}

function renderPlansTable(plans) {
  if (plans.length === 0) {
    dom.plansTbody.innerHTML = `<tr><td colspan="9" class="text-center text-muted">No subscription plans found.</td></tr>`;
    return;
  }

  dom.plansTbody.innerHTML = plans.map((p) => `
    <tr>
      <td class="user-meta-name">${p.name}</td>
      <td style="font-family: monospace;" class="text-muted">${p.slug}</td>
      <td>₹${Number(p.priceMonthly).toFixed(2)}</td>
      <td>₹${Number(p.priceYearly).toFixed(2)}</td>
      <td><span class="badge badge-success">${p.billingInterval}</span></td>
      <td>${p.maxContacts}</td>
      <td>${p.maxAiRequests}</td>
      <td>${p.trialDays} days</td>
      <td class="text-right">
        <div class="header-actions" style="justify-content: flex-end;">
          <button class="btn btn-outline edit-plan-btn" data-id="${p.id}">Edit</button>
          <button class="btn btn-danger delete-plan-btn" data-id="${p.id}">Delete</button>
        </div>
      </td>
    </tr>
  `).join('');

  document.querySelectorAll('.edit-plan-btn').forEach((btn) => {
    btn.addEventListener('click', openEditPlanModal);
  });
  document.querySelectorAll('.delete-plan-btn').forEach((btn) => {
    btn.addEventListener('click', handleDeletePlan);
  });
}

function openAddPlanModal() {
  dom.planId.value = '';
  dom.planForm.reset();
  dom.planSlugGroup.style.display = 'block';
  dom.planSlug.required = true;
  dom.planModalTitle.textContent = 'Create New Plan';
  dom.planModal.classList.remove('hidden');
}

function openEditPlanModal(e) {
  const planId = e.target.getAttribute('data-id');
  const plan = state.plans.find((p) => p.id === planId);
  if (!plan) return;

  dom.planId.value = plan.id;
  dom.planName.value = plan.name;
  dom.planSlug.value = plan.slug;
  dom.planSlugGroup.style.display = 'none'; // Slug cannot be changed once created
  dom.planSlug.required = false;
  dom.planPriceMonthly.value = plan.priceMonthly;
  dom.planPriceYearly.value = plan.priceYearly;
  dom.planInterval.value = plan.billingInterval;
  dom.planMaxContacts.value = plan.maxContacts;
  dom.planMaxAi.value = plan.maxAiRequests;
  dom.planTrial.value = plan.trialDays;

  dom.planModalTitle.textContent = 'Edit Plan';
  dom.planModal.classList.remove('hidden');
}

function closePlanModal() {
  dom.planModal.classList.add('hidden');
  dom.planForm.reset();
}

async function handlePlanFormSubmit(e) {
  e.preventDefault();
  const planId = dom.planId.value;
  const isEdit = !!planId;

  const body = {
    name: dom.planName.value,
    priceMonthly: parseFloat(dom.planPriceMonthly.value),
    priceYearly: parseFloat(dom.planPriceYearly.value),
    billingInterval: dom.planInterval.value,
    maxContacts: parseInt(dom.planMaxContacts.value, 10),
    maxAiRequests: parseInt(dom.planMaxAi.value, 10),
    trialDays: parseInt(dom.planTrial.value, 10)
  };

  if (!isEdit) {
    body.slug = dom.planSlug.value;
  }

  const endpoint = isEdit ? `/admin/plans/${planId}` : '/admin/plans';
  const method = isEdit ? 'PATCH' : 'POST';

  const result = await apiRequest(endpoint, method, body);
  if (result) {
    showToast(`Plan ${isEdit ? 'updated' : 'created'} successfully!`);
    closePlanModal();
    loadPlans();
  }
}

async function handleDeletePlan(e) {
  const planId = e.target.getAttribute('data-id');
  const plan = state.plans.find((p) => p.id === planId);
  if (!plan) return;

  if (confirm(`Are you sure you want to permanently delete plan "${plan.name}"? This might fail if users are subscribed.`)) {
    const success = await apiRequest(`/admin/plans/${planId}`, 'DELETE');
    if (success) {
      showToast('Plan deleted successfully.');
      loadPlans();
    }
  }
}

/* ─────────────────────────────────────────────────────────────────────────────
   TAB: COUPONS LOGIC
   ───────────────────────────────────────────────────────────────────────────── */

async function loadCoupons() {
  dom.couponsTbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted">Reading coupons...</td></tr>`;

  const coupons = await apiRequest('/admin/coupons');
  if (!coupons) return;

  state.coupons = coupons;
  renderCouponsTable(coupons);
}

function renderCouponsTable(coupons) {
  if (coupons.length === 0) {
    dom.couponsTbody.innerHTML = `<tr><td colspan="8" class="text-center text-muted">No coupon codes found.</td></tr>`;
    return;
  }

  dom.couponsTbody.innerHTML = coupons.map((c) => {
    const expiresStr = c.expiresAt ? new Date(c.expiresAt).toLocaleString() : 'Never';
    const limitStr = c.maxRedemptions ? c.maxRedemptions : 'Unlimited';
    const discountValStr = c.discountType === 'PERCENTAGE' ? `${c.discountValue}%` : `₹${Number(c.discountValue).toFixed(2)}`;
    
    return `
      <tr>
        <td style="font-family: monospace;" class="user-meta-name">${c.code}</td>
        <td><span class="badge ${c.discountType === 'PERCENTAGE' ? 'badge-violet' : 'badge-amber'}">${c.discountType}</span></td>
        <td class="user-meta-name">${discountValStr}</td>
        <td class="text-muted">${expiresStr}</td>
        <td>${limitStr}</td>
        <td>${c.timesRedeemed}</td>
        <td>
          <span class="badge ${c.isActive ? 'badge-success' : 'badge-danger'}">
            ${c.isActive ? 'Active' : 'Inactive'}
          </span>
        </td>
        <td class="text-right">
          <div class="header-actions" style="justify-content: flex-end;">
            <button class="btn btn-outline edit-coupon-btn" data-id="${c.id}">Edit</button>
            <button class="btn btn-danger delete-coupon-btn" data-id="${c.id}">Delete</button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  document.querySelectorAll('.edit-coupon-btn').forEach((btn) => {
    btn.addEventListener('click', openEditCouponModal);
  });
  document.querySelectorAll('.delete-coupon-btn').forEach((btn) => {
    btn.addEventListener('click', handleDeleteCoupon);
  });
}

function openAddCouponModal() {
  dom.couponId.value = '';
  dom.couponForm.reset();
  dom.couponCodeGroup.style.display = 'block';
  dom.couponCode.required = true;
  dom.couponModalTitle.textContent = 'Create New Coupon';
  dom.couponModal.classList.remove('hidden');
}

function openEditCouponModal(e) {
  const couponId = e.target.getAttribute('data-id');
  const coupon = state.coupons.find((c) => c.id === couponId);
  if (!coupon) return;

  dom.couponId.value = coupon.id;
  dom.couponCode.value = coupon.code;
  dom.couponCodeGroup.style.display = 'none'; // Code cannot be changed once created
  dom.couponCode.required = false;
  dom.couponDiscountType.value = coupon.discountType;
  dom.couponDiscountValue.value = coupon.discountValue;
  dom.couponMaxRedemptions.value = coupon.maxRedemptions || '';
  
  if (coupon.expiresAt) {
    const d = new Date(coupon.expiresAt);
    const localISO = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    dom.couponExpires.value = localISO;
  } else {
    dom.couponExpires.value = '';
  }

  dom.couponStatus.value = coupon.isActive.toString();

  dom.couponModalTitle.textContent = 'Edit Coupon';
  dom.couponModal.classList.remove('hidden');
}

function closeCouponModal() {
  dom.couponModal.classList.add('hidden');
  dom.couponForm.reset();
}

async function handleCouponFormSubmit(e) {
  e.preventDefault();
  const couponId = dom.couponId.value;
  const isEdit = !!couponId;

  const maxRed = dom.couponMaxRedemptions.value;
  const body = {
    discountValue: parseFloat(dom.couponDiscountValue.value),
    expiresAt: dom.couponExpires.value ? new Date(dom.couponExpires.value) : null,
    maxRedemptions: maxRed ? parseInt(maxRed, 10) : null,
    isActive: dom.couponStatus.value === 'true'
  };

  if (!isEdit) {
    body.code = dom.couponCode.value;
    body.discountType = dom.couponDiscountType.value;
  }

  const endpoint = isEdit ? `/admin/coupons/${couponId}` : '/admin/coupons';
  const method = isEdit ? 'PATCH' : 'POST';

  const result = await apiRequest(endpoint, method, body);
  if (result) {
    showToast(`Coupon ${isEdit ? 'updated' : 'created'} successfully!`);
    closeCouponModal();
    loadCoupons();
  }
}

async function handleDeleteCoupon(e) {
  const couponId = e.target.getAttribute('data-id');
  const coupon = state.coupons.find((c) => c.id === couponId);
  if (!coupon) return;

  if (confirm(`Are you sure you want to permanently delete coupon "${coupon.code}"?`)) {
    const success = await apiRequest(`/admin/coupons/${couponId}`, 'DELETE');
    if (success) {
      showToast('Coupon deleted successfully.');
      loadCoupons();
    }
  }
}

/* ─────────────────────────────────────────────────────────────────────────────
   GLOBAL EVENT LISTENERS & STARTUP
   ───────────────────────────────────────────────────────────────────────────── */

function setupEventListeners() {
  // Re-query dynamically in case we updated navigation items or tables
  dom.navItems = document.querySelectorAll('.nav-item');
  dom.tabPanels = document.querySelectorAll('.tab-panel');

  // Login Form
  dom.loginForm.addEventListener('submit', handleLogin);

  // Logout & Refresh
  dom.logoutBtn.addEventListener('click', handleLogout);
  dom.refreshBtn.addEventListener('click', () => loadTabContent(state.activeTab));

  // Tab buttons
  dom.navItems.forEach((btn) => {
    btn.addEventListener('click', handleTabClick);
  });

  // User search/filter buttons
  dom.userSearchBtn.addEventListener('click', loadUsers);
  dom.userSearchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') loadUsers();
  });
  dom.userPlanFilter.addEventListener('change', loadUsers);

  // Support query filter
  dom.supportStatusFilter.addEventListener('change', loadSupportQueries);

  // Modal actions
  dom.closeModalBtn.addEventListener('click', closeEditUserModal);
  dom.cancelModalBtn.addEventListener('click', closeEditUserModal);
  dom.editUserForm.addEventListener('submit', handleEditUserSubmit);

  // Plans Event Listeners
  dom.addPlanBtn.addEventListener('click', openAddPlanModal);
  dom.closePlanModalBtn.addEventListener('click', closePlanModal);
  dom.cancelPlanModalBtn.addEventListener('click', closePlanModal);
  dom.planForm.addEventListener('submit', handlePlanFormSubmit);

  // Coupons Event Listeners
  dom.addCouponBtn.addEventListener('click', openAddCouponModal);
  dom.closeCouponModalBtn.addEventListener('click', closeCouponModal);
  dom.cancelCouponModalBtn.addEventListener('click', closeCouponModal);
  dom.couponForm.addEventListener('submit', handleCouponFormSubmit);
}

// Run app init
window.addEventListener('DOMContentLoaded', init);
