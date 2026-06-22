// PeopleScope — Sidebar Controller (MV3)

let currentUser = null;
let activeDomain = '';
let activeLinkedinUrl = '';
let companyData = null;
let contacts = [];
let favorites = [];
let activeFilters = {
  department: '',
  seniority: '',
  verifiedOnly: false
};
let contactsLoaded = false;

// DOM Elements
const loadingOverlay = document.getElementById('loading-overlay');
const loadingText = document.getElementById('loading-text');
const showPeopleBtn = document.getElementById('show-people-btn');

const loginPanel = document.getElementById('login-panel');
const registerPanel = document.getElementById('register-panel');
const appView = document.getElementById('app-view');

const loginForm = document.getElementById('login-form');
const registerForm = document.getElementById('register-form');

const closeBtn = document.getElementById('close-btn');
const logoutBtn = document.getElementById('logout-btn');

// Billing & Subscriptions state
let subscriptionState = null;
let currentPlans = [];
let appliedCouponCode = '';

// DOM Elements for Upgrade Modal
const upgradeModal = document.getElementById('upgrade-modal');
const headerUpgradeBtn = document.getElementById('header-upgrade-btn');
const headerFavoritesBtn = document.getElementById('header-favorites-btn');
const closeUpgradeBtn = document.getElementById('close-upgrade-btn');
const billingIntervalToggle = document.getElementById('billing-interval-toggle');
const planPriceAmount = document.getElementById('plan-price-amount');
const planPricePeriod = document.getElementById('plan-price-period');
const monthlyToggleLabel = document.getElementById('monthly-toggle-label');
const yearlyToggleLabel = document.getElementById('yearly-toggle-label');
const couponCodeInput = document.getElementById('coupon-code-input');
const applyCouponBtn = document.getElementById('apply-coupon-btn');
const couponMessage = document.getElementById('coupon-message');
const checkoutBtn = document.getElementById('checkout-btn');

// DOM Elements for Support Modal
const supportModal = document.getElementById('support-modal');
const headerSupportBtn = document.getElementById('header-support-btn');
const closeSupportBtn = document.getElementById('close-support-btn');
const supportForm = document.getElementById('support-form');

// Start up
async function init() {
  // 1. Get active company domain / linkedinUrl from URL query params
  const urlParams = new URLSearchParams(window.location.search);
  activeDomain = urlParams.get('domain') || '';
  activeLinkedinUrl = urlParams.get('linkedinUrl') || '';
  console.log('Sidebar loaded for domain:', activeDomain, 'linkedinUrl:', activeLinkedinUrl);

  // 2. Setup event listeners
  setupListeners();
  setupUpgradeModalListeners();
  setupSupportListeners();

  // 3. Check Authentication session
  showLoader('Authenticating...');
  chrome.runtime.sendMessage({ action: 'GET_USER' }, (response) => {
    if (response && response.success) {
      currentUser = response.user;
      checkSubscription(() => {
        hideLoader();
        showApp();
        fetchPlans();
      });
    } else {
      hideLoader();
      showLogin();
    }
  });
}

// Event bindings
function setupListeners() {
  // Navigation tabs
  document.querySelectorAll('.tab').forEach(tab => {
    tab.addEventListener('click', (e) => {
      document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
      document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
      
      tab.classList.add('active');
      const targetPanel = tab.getAttribute('data-panel');
      document.getElementById(targetPanel).classList.add('active');

      if (targetPanel === 'favorites-panel') {
        loadFavorites();
        if (headerFavoritesBtn) {
          headerFavoritesBtn.style.color = '#fbbf24';
        }
      } else {
        if (headerFavoritesBtn) {
          headerFavoritesBtn.style.color = 'var(--text-secondary)';
        }
      }
    });
  });

  // Header Favorites button click listener
  if (headerFavoritesBtn) {
    headerFavoritesBtn.addEventListener('click', () => {
      if (activeLinkedinUrl) {
        // Toggle view on LinkedIn profiles without showing standard tabs
        const favoritesPanel = document.getElementById('favorites-panel');
        const linkedinPanel = document.getElementById('linkedin-profile-panel');
        
        if (favoritesPanel && favoritesPanel.classList.contains('active')) {
          favoritesPanel.classList.remove('active');
          if (linkedinPanel) linkedinPanel.classList.add('active');
          headerFavoritesBtn.style.color = 'var(--text-secondary)';
        } else {
          document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
          if (favoritesPanel) {
            favoritesPanel.classList.add('active');
            loadFavorites();
          }
          headerFavoritesBtn.style.color = '#fbbf24';
        }
      } else {
        // Ensure tabs bar is visible if it was hidden in LinkedIn panel view
        const tabsEl = document.querySelector('.tabs');
        if (tabsEl) tabsEl.style.display = 'flex';

        const favoritesTab = document.querySelector('.tab[data-panel="favorites-panel"]');
        if (favoritesTab) {
          favoritesTab.click();
        }
      }
    });
  }

  // Department filter chips
  document.querySelectorAll('.cat-chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.cat-chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      activeFilters.department = chip.getAttribute('data-dept') || '';
      contacts = [];
      contactsLoaded = false;
      renderContacts();
    });
  });

  // Seniority select
  document.getElementById('filter-seniority').addEventListener('change', (e) => {
    activeFilters.seniority = e.target.value;
    contacts = [];
    contactsLoaded = false;
    renderContacts();
  });

  // Verified Email toggle
  document.getElementById('filter-verified').addEventListener('change', (e) => {
    activeFilters.verifiedOnly = e.target.checked;
    contacts = [];
    contactsLoaded = false;
    renderContacts();
  });



  // Show People button listener
  if (showPeopleBtn) {
    showPeopleBtn.addEventListener('click', () => {
      fetchFivePeople();
    });
  }

  // Panel control actions
  closeBtn.addEventListener('click', () => {
    window.parent.postMessage({ source: 'peoplescope-sidebar', action: 'CLOSE' }, '*');
  });

  logoutBtn.addEventListener('click', () => {
    showLoader('Signing out...');
    chrome.runtime.sendMessage({ action: 'LOGOUT' }, () => {
      hideLoader();
      currentUser = null;
      subscriptionState = null;
      updateUsageCounter();
      showLogin();
    });
  });

  // Auth navigation toggles
  document.getElementById('go-to-register').addEventListener('click', () => {
    loginPanel.classList.remove('active');
    registerPanel.classList.add('active');
  });

  document.getElementById('go-to-login').addEventListener('click', () => {
    registerPanel.classList.remove('active');
    loginPanel.classList.add('active');
  });

  // Forms submit
  loginForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    showLoader('Signing in...');
    chrome.runtime.sendMessage({ action: 'LOGIN', payload: { email, password } }, (response) => {
      if (response && response.success) {
        currentUser = response.data.user;
        checkSubscription(() => {
          hideLoader();
          showApp();
          fetchPlans();
        });
      } else {
        hideLoader();
        let errorMsg = response?.error?.message || 'Invalid email or password';
        if (response?.error?.details) {
          const detailMsgs = [];
          for (const [field, msgs] of Object.entries(response.error.details)) {
            detailMsgs.push(`${field}: ${msgs.join(', ')}`);
          }
          if (detailMsgs.length > 0) {
            errorMsg += '\n\n' + detailMsgs.join('\n');
          }
        }
        showToast(errorMsg);
      }
    });
  });

  registerForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const fullName = document.getElementById('register-name').value;
    const email = document.getElementById('register-email').value;
    const password = document.getElementById('register-password').value;

    showLoader('Creating account...');
    chrome.runtime.sendMessage({ action: 'REGISTER', payload: { fullName, email, password } }, (response) => {
      if (response && response.success) {
        currentUser = response.data.user;
        checkSubscription(() => {
          hideLoader();
          showApp();
          fetchPlans();
        });
      } else {
        hideLoader();
        let errorMsg = response?.error?.message || 'Registration failed';
        if (response?.error?.details) {
          const detailMsgs = [];
          for (const [field, msgs] of Object.entries(response.error.details)) {
            detailMsgs.push(`${field}: ${msgs.join(', ')}`);
          }
          if (detailMsgs.length > 0) {
            errorMsg += '\n\n' + detailMsgs.join('\n');
          }
        }
        showToast(errorMsg);
      }
    });
  });

  // LinkedIn enrichment action
  const linkedinEnrichBtn = document.getElementById('linkedin-enrich-btn');
  if (linkedinEnrichBtn) {
    linkedinEnrichBtn.addEventListener('click', () => {
      enrichLinkedinUser();
    });
  }
}

// Display Controls
function showLogin() {
  appView.style.display = 'none';
  registerPanel.classList.remove('active');
  loginPanel.classList.add('active');
}

function showApp() {
  loginPanel.classList.remove('active');
  registerPanel.classList.remove('active');
  appView.style.display = 'flex';
  
  if (headerFavoritesBtn) {
    headerFavoritesBtn.style.color = 'var(--text-secondary)';
  }
  
  loadFavorites();
  
  if (activeLinkedinUrl) {
    // Hide standard tabs
    const tabsEl = document.querySelector('.tabs');
    if (tabsEl) tabsEl.style.display = 'none';
    
    // Hide all panels
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    
    // Show LinkedIn panel
    const linkedinPanel = document.getElementById('linkedin-profile-panel');
    if (linkedinPanel) linkedinPanel.classList.add('active');
    
    initLinkedinPanel();
  } else {
    // Show overview panel
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    const overviewPanel = document.getElementById('overview-panel');
    if (overviewPanel) overviewPanel.classList.add('active');
    
    const tabsEl = document.querySelector('.tabs');
    if (tabsEl) tabsEl.style.display = 'flex';
    
    // Load company details immediately
    loadCompanyData();
  }
}

function showLoader(text = 'Loading...') {
  loadingText.textContent = text;
  loadingOverlay.classList.add('active');
}

function hideLoader() {
  loadingOverlay.classList.remove('active');
}

// Data Fetch Actions
function loadCompanyData() {
  if (!activeDomain) {
    const detailsView = document.getElementById('company-details-view');
    const emptyState = document.getElementById('company-empty-state');
    if (detailsView) detailsView.style.display = 'none';
    if (emptyState) emptyState.style.display = 'flex';
    return;
  }

  showLoader('Ingesting company intelligence...');

  const sendSearchMessage = (lat, lng) => {
    chrome.runtime.sendMessage({ 
      action: 'SEARCH_COMPANY', 
      payload: { 
        domain: activeDomain,
        lat: lat,
        lng: lng
      } 
    }, (response) => {
      hideLoader();
      const detailsView = document.getElementById('company-details-view');
      const emptyState = document.getElementById('company-empty-state');

      if (response && response.success && response.data?.company) {
        companyData = response.data.company;
        contacts = [];
        contactsLoaded = false;
        
        if (detailsView) detailsView.style.display = 'block';
        if (emptyState) emptyState.style.display = 'none';

        populateCompanyOverview();
        renderContacts();
      } else {
        console.error('Failed to load company details:', response?.error);
        if (detailsView) detailsView.style.display = 'none';
        if (emptyState) emptyState.style.display = 'flex';
      }
    });
  };

  if (navigator.geolocation) {
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        sendSearchMessage(lat, lng);
      },
      (error) => {
        console.warn('Geolocation error or denied:', error);
        sendSearchMessage(null, null);
      },
      { timeout: 5000 }
    );
  } else {
    console.warn('Geolocation not supported by this browser.');
    sendSearchMessage(null, null);
  }
}

function loadFavorites() {
  chrome.runtime.sendMessage({ action: 'GET_FAVORITES' }, (response) => {
    if (response && response.success) {
      favorites = response.data || [];
      renderFavorites();
      
      // Update contact card stars in case they were toggled in favorites tab
      if (contacts.length > 0) {
        renderContacts();
      }
    }
  });
}

// Renders Overview Panel
function populateCompanyOverview() {
  if (!companyData) return;

  document.getElementById('comp-name').textContent = companyData.name;
  document.getElementById('comp-domain').textContent = companyData.domain;
  document.getElementById('comp-description').textContent = companyData.description || 'No description available for this organization.';
  
  const logoEl = document.getElementById('comp-logo');
  const fallbackLogo = `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="54" height="54" viewBox="0 0 24 24" fill="none" stroke="%236366f1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21h18"></path><path d="M9 8h1a2 2 0 0 1 2 2v11"></path><path d="M5 21V6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v15"></path></svg>`;
  
  if (companyData.logoUrl) {
    logoEl.src = companyData.logoUrl;
  } else {
    logoEl.src = fallbackLogo;
  }
  
  logoEl.onerror = () => {
    logoEl.src = fallbackLogo;
  };

  // Size/Range
  document.getElementById('comp-size').textContent = companyData.employeeCount 
    ? `${companyData.employeeCount.toLocaleString()} employees`
    : (companyData.employeeRange || '-');

  // HQ
  const hqParts = [companyData.hqCity, companyData.hqState, companyData.hqCountry].filter(Boolean);
  document.getElementById('comp-hq').textContent = hqParts.join(', ') || '-';

  // Funding
  document.getElementById('comp-funding').textContent = companyData.fundingStage || '-';

  // Founded
  document.getElementById('comp-founded').textContent = companyData.foundedYear || '-';

  // Founder
  const founderVal = companyData.founderName || '-';
  const compFounderEl = document.getElementById('comp-founder');
  if (compFounderEl) {
    compFounderEl.textContent = founderVal;
  }

  // Tech tags
  const techContainer = document.getElementById('comp-tech');
  techContainer.innerHTML = '';
  const techStack = companyData.techStack || [];
  if (techStack.length === 0) {
    techContainer.innerHTML = '<span class="tag">Not detected</span>';
  } else {
    techStack.forEach(tech => {
      const span = document.createElement('span');
      span.className = 'tag';
      span.textContent = tech;
      techContainer.appendChild(span);
    });
  }
}

// Renders Contact List View
function renderContacts() {
  const container = document.getElementById('contacts-list');
  container.innerHTML = '';

  if (!contactsLoaded) {
    if (showPeopleBtn) showPeopleBtn.style.display = 'block';
    container.innerHTML = `
      <div class="empty-state">
        <img src="empty_contacts.png" alt="No Contacts" style="width: 100px; height: 100px; margin-bottom: 12px; opacity: 0.85;">
        <h4>No Contacts Loaded</h4>
        <p>Choose a department and click "Show 5 People" to fetch contacts.</p>
      </div>
    `;
    return;
  }

  if (showPeopleBtn) showPeopleBtn.style.display = 'none';

  // Apply filters
  const filtered = contacts.filter(contact => {
    // 2. Department category filter
    if (activeFilters.department) {
      if (contact.departmentCategory !== activeFilters.department) {
        return false;
      }
    }

    // 3. Seniority level filter
    if (activeFilters.seniority) {
      if (contact.seniority !== activeFilters.seniority) {
        return false;
      }
    }

    // 4. Email Verified filter
    if (activeFilters.verifiedOnly) {
      if (!contact.emailVerified) {
        return false;
      }
    }

    return true;
  });

  if (filtered.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <img src="empty_contacts.png" alt="No Contacts Found" style="width: 100px; height: 100px; margin-bottom: 12px; opacity: 0.85;">
        <h4>No Contacts Found</h4>
        <p>Try broadening your query filter criteria.</p>
      </div>
    `;
    return;
  }

  filtered.forEach(contact => {
    const isFav = favorites.some(fav => fav.contactId === contact.id);
    const card = buildContactCard(contact, isFav);
    container.appendChild(card);
  });
}

// Renders Favorites Panel
function renderFavorites() {
  const container = document.getElementById('favorites-list');
  container.innerHTML = '';

  if (favorites.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
        </svg>
        <h4>No Favorites Yet</h4>
        <p>Star contacts in the Contacts directory to save them to your profile.</p>
      </div>
    `;
    return;
  }

  favorites.forEach(fav => {
    // Merge contact and company data
    const contact = fav.contact;
    if (!contact) return;
    
    // Add currentCompanyName if missing
    if (!contact.currentCompanyName && fav.company) {
      contact.currentCompanyName = fav.company.name;
    }

    const card = buildContactCard(contact, true);
    container.appendChild(card);
  });
}

// Build contact DOM card utility
function buildContactCard(contact, isFav) {
  const card = document.createElement('div');
  card.className = 'contact-card';

  // Get initials
  const firstInit = contact.firstName ? contact.firstName.charAt(0) : '';
  const lastInit = contact.lastName ? contact.lastName.charAt(0) : '';
  const initials = (firstInit + lastInit) || 'C';

  // Badges block
  let badgeHTML = '';
  if (contact.seniority) {
    badgeHTML += `<span class="badge badge-seniority">${contact.seniority.replace('_', '-')}</span>`;
  }
  if (contact.departmentCategory) {
    badgeHTML += `<span class="badge badge-dept">${contact.departmentCategory}</span>`;
  }
  if (contact.emailVerified) {
    badgeHTML += `
      <span class="badge badge-verified">
        <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        Verified
      </span>
    `;
  }

  // Location display
  const city = contact.city || '';
  const country = contact.countryCode || contact.country || '';
  const location = [city, country].filter(Boolean).join(', ');

  // Calculate more details HTML content
  let moreDetailsHTML = '';

  // Tenure/Experience
  const tenure = contact.yearsAtCompany ? Number(contact.yearsAtCompany) : null;
  const exp = contact.totalYearsExp ? Number(contact.totalYearsExp) : null;
  if (tenure || exp) {
    let expText = '';
    if (exp) expText += `Total Exp: ${exp} yrs`;
    if (tenure) {
      if (expText) expText += ' • ';
      expText += `Tenure: ${tenure} yrs`;
    }
    moreDetailsHTML += `
      <div class="detail-row" style="margin-bottom: 6px;">
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <polyline points="12 6 12 12 16 14"></polyline>
        </svg>
        <span>${expText}</span>
      </div>
    `;
  }

  // Alternate Emails
  if (contact.emailWork && contact.emailWork !== contact.emailPrimary) {
    moreDetailsHTML += `
      <div class="detail-row" style="margin-bottom: 6px;">
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
          <polyline points="22,6 12,13 2,6"></polyline>
        </svg>
        <span>Work: <a href="mailto:${contact.emailWork}">${contact.emailWork}</a></span>
      </div>
    `;
  }
  if (contact.emailPersonal && contact.emailPersonal !== contact.emailPrimary) {
    moreDetailsHTML += `
      <div class="detail-row" style="margin-bottom: 6px;">
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
          <polyline points="22,6 12,13 2,6"></polyline>
        </svg>
        <span>Personal: <a href="mailto:${contact.emailPersonal}">${contact.emailPersonal}</a></span>
      </div>
    `;
  }

  // Alternate Phones
  if (contact.phoneDirect && contact.phoneDirect !== contact.phonePrimary) {
    moreDetailsHTML += `
      <div class="detail-row" style="margin-bottom: 6px;">
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
        </svg>
        <span>Direct: ${contact.phoneDirect}</span>
      </div>
    `;
  }
  if (contact.phoneMobile && contact.phoneMobile !== contact.phonePrimary) {
    moreDetailsHTML += `
      <div class="detail-row" style="margin-bottom: 6px;">
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
        </svg>
        <span>Mobile: ${contact.phoneMobile}</span>
      </div>
    `;
  }

  // Socials row
  if (contact.twitterHandle || contact.githubUsername || contact.websiteUrl) {
    let socialHTML = `<div class="detail-row socials-row" style="display:flex; gap:12px; margin-top:8px; margin-bottom:8px;">`;
    if (contact.twitterHandle) {
      socialHTML += `
        <a href="https://twitter.com/${contact.twitterHandle}" target="_blank" title="Twitter Profile" style="color:var(--text-secondary); display:flex; align-items:center; gap:4px; font-size:0.7rem;">
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z"></path>
          </svg>
          Twitter
        </a>
      `;
    }
    if (contact.githubUsername) {
      socialHTML += `
        <a href="https://github.com/${contact.githubUsername}" target="_blank" title="GitHub Profile" style="color:var(--text-secondary); display:flex; align-items:center; gap:4px; font-size:0.7rem;">
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"></path>
          </svg>
          GitHub
        </a>
      `;
    }
    if (contact.websiteUrl) {
      socialHTML += `
        <a href="${contact.websiteUrl}" target="_blank" title="Personal Website" style="color:var(--text-secondary); display:flex; align-items:center; gap:4px; font-size:0.7rem;">
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="2" y1="12" x2="22" y2="12"></line>
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
          </svg>
          Website
        </a>
      `;
    }
    socialHTML += `</div>`;
    moreDetailsHTML += socialHTML;
  }

  // Skills
  if (contact.skills && contact.skills.length > 0) {
    let skillsHTML = `
      <div style="margin-top:8px; border-top:1px solid var(--border-color); padding-top:6px; width:100%;">
        <span style="font-size:0.7rem; color:var(--text-muted); display:block; margin-bottom:4px;">Skills</span>
        <div class="tag-list" style="display:flex; flex-wrap:wrap; gap:3px;">
    `;
    contact.skills.forEach(skill => {
      skillsHTML += `<span class="badge" style="background-color:var(--bg-secondary); color:var(--text-primary); font-size:0.6rem; padding:1px 4px; border-radius:3px;">${skill}</span>`;
    });
    skillsHTML += `</div></div>`;
    moreDetailsHTML += skillsHTML;
  }

  // Notable Past Companies
  if (contact.notablePastCompanies && contact.notablePastCompanies.length > 0) {
    let pastHTML = `
      <div style="margin-top:8px; border-top:1px solid var(--border-color); padding-top:6px; width:100%;">
        <span style="font-size:0.7rem; color:var(--text-muted); display:block; margin-bottom:4px;">Notable Past Companies</span>
        <div class="tag-list" style="display:flex; flex-wrap:wrap; gap:3px;">
    `;
    contact.notablePastCompanies.forEach(comp => {
      pastHTML += `<span class="badge" style="background-color:var(--bg-secondary); color:var(--text-secondary); font-size:0.6rem; padding:1px 4px; border-radius:3px;">${comp}</span>`;
    });
    pastHTML += `</div></div>`;
    moreDetailsHTML += pastHTML;
  }

  // Append Rich Timeline and Company Intel
  const richHTML = buildRichDataHTML(contact);
  if (richHTML) {
    moreDetailsHTML += richHTML;
  }

  card.innerHTML = `
    <div class="contact-header">
      <div class="contact-avatar">${initials}</div>
      <div class="contact-title-container">
        <div class="contact-name">${contact.fullName || 'Anonymous'}</div>
        <div class="contact-role">${contact.title || 'Professional'}</div>
      </div>
      <button class="star-btn ${isFav ? 'active' : ''}" title="Favorite Contact">
        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="${isFav ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
        </svg>
      </button>
    </div>
    
    <div class="contact-badges">
      ${badgeHTML}
    </div>

    <div class="contact-details">
      ${contact.emailPrimary ? `
        <div class="detail-row">
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
            <polyline points="22,6 12,13 2,6"></polyline>
          </svg>
          <a href="mailto:${contact.emailPrimary}">${contact.emailPrimary}</a>
        </div>
      ` : ''}
      
      ${contact.phonePrimary ? `
        <div class="detail-row">
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
          </svg>
          <span>${contact.phonePrimary}</span>
        </div>
      ` : ''}

      ${location ? `
        <div class="detail-row">
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
            <circle cx="12" cy="10" r="3"></circle>
          </svg>
          <span>${location}</span>
        </div>
      ` : ''}

      ${contact.linkedinUrl ? `
        <div class="detail-row" style="margin-top: 4px;">
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="none">
            <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z"/>
          </svg>
          <a href="${contact.linkedinUrl}" target="_blank">LinkedIn Profile</a>
        </div>
      ` : ''}
    </div>

    <div class="contact-more-details" style="display: none; border-top: 1px solid var(--border-color); margin-top: 8px; padding-top: 8px;">
    </div>
    
    <div class="card-expand-toggle" style="text-align: center; margin-top: 6px; font-size: 0.7rem; color: var(--text-muted); cursor: pointer; user-select: none;">
      Show Details ▾
    </div>
  `;

  // Favorite toggle listener
  card.querySelector('.star-btn').addEventListener('click', (e) => {
    e.stopPropagation();
    if (isFav) {
      chrome.runtime.sendMessage({ action: 'DELETE_FAVORITE', payload: { contactId: contact.id } }, (res) => {
        if (res && res.success) {
          loadFavorites();
        }
      });
    } else {
      chrome.runtime.sendMessage({ action: 'ADD_FAVORITE', payload: { contactId: contact.id } }, (res) => {
        if (res && res.success) {
          loadFavorites();
        } else {
          showToast(res?.error?.message || 'Failed to add favorite.');
        }
      });
    }
  });

  // Expand / collapse details toggler
  const toggleBtn = card.querySelector('.card-expand-toggle');
  const detailsDiv = card.querySelector('.contact-more-details');
  if (toggleBtn && detailsDiv) {
    if (!moreDetailsHTML) {
      toggleBtn.style.display = 'none';
    } else {
      detailsDiv.innerHTML = moreDetailsHTML;
      toggleBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const isCollapsed = detailsDiv.style.display === 'none';
        detailsDiv.style.display = isCollapsed ? 'block' : 'none';
        toggleBtn.textContent = isCollapsed ? 'Hide Details ▴' : 'Show Details ▾';
      });
    }
  }

  return card;
}

function buildRichDataHTML(contact) {
  let html = '';
  const raw = contact.rawProviderData || {};

  // 1. Employment History
  const history = raw.employment_history || [];
  if (history.length > 0) {
    html += `
      <div class="rich-section employment-section">
        <h5 class="rich-section-title">Work Experience</h5>
        <div class="rich-timeline">
    `;
    history.forEach(job => {
      const title = job.title || 'Role';
      const company = job.organization_name || 'Unknown Company';
      
      const formatDate = (dateStr) => {
        if (!dateStr) return '';
        try {
          const date = new Date(dateStr);
          if (isNaN(date.getTime())) return dateStr;
          const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
          return `${months[date.getMonth()]} ${date.getFullYear()}`;
        } catch (e) {
          return dateStr;
        }
      };

      const start = formatDate(job.start_date);
      const end = job.current ? 'Present' : formatDate(job.end_date);
      const dateText = [start, end].filter(Boolean).join(' – ') || '';

      html += `
        <div class="rich-timeline-item">
          <div class="rich-timeline-dot"></div>
          <div class="rich-timeline-content">
            <div class="rich-job-title">${title}</div>
            <div class="rich-job-company">${company}</div>
            ${dateText ? `<div class="rich-job-dates">${dateText}</div>` : ''}
          </div>
        </div>
      `;
    });
    html += `
        </div>
      </div>
    `;
  }

  // 2. Company Intelligence
  const org = raw.organization || {};
  if (org.name) {
    const desc = org.short_description || org.description || '';
    const size = org.estimated_num_employees || org.employee_count || '';
    const funding = org.total_funding_printed || org.total_funding || '';
    const founded = org.founded_year || '';
    const tech = org.technology_names || org.tech_stack || [];

    html += `
      <div class="rich-section company-intel-section">
        <h5 class="rich-section-title">Company Intelligence</h5>
        <div class="rich-company-card">
          <div class="rich-company-header">
            ${org.logo_url ? `<img src="${org.logo_url}" class="rich-company-logo" onerror="this.style.display='none'">` : ''}
            <div>
              <div class="rich-company-name">${org.name}</div>
              <div class="rich-company-domain">${org.primary_domain || org.domain || ''}</div>
            </div>
          </div>
          ${desc ? `<p class="rich-company-desc">${desc}</p>` : ''}
          <div class="rich-company-meta">
            ${size ? `<div><strong>Size:</strong> ${size.toLocaleString()} employees</div>` : ''}
            ${funding ? `<div><strong>Funding:</strong> $${funding}</div>` : ''}
            ${founded ? `<div><strong>Founded:</strong> ${founded}</div>` : ''}
          </div>
          ${tech.length > 0 ? `
            <div class="rich-company-tech">
              <strong>Tech Stack:</strong>
              <div class="rich-tech-tags">
                ${tech.slice(0, 10).map(t => `<span class="rich-tech-tag">${t}</span>`).join('')}
                ${tech.length > 10 ? `<span class="rich-tech-tag-more">+${tech.length - 10} more</span>` : ''}
              </div>
            </div>
          ` : ''}
        </div>
      </div>
    `;
  }

  return html;
}

function fetchFivePeople() {
  if (!companyData) return;

  showLoader('Searching contacts...');

  const payload = {
    companyId: companyData.id,
    departmentCategory: activeFilters.department || undefined,
    seniority: activeFilters.seniority || undefined,
    emailVerified: activeFilters.verifiedOnly ? true : undefined,
    limit: 5
  };

  chrome.runtime.sendMessage({
    action: 'FILTER_CONTACTS',
    payload: payload
  }, (response) => {
    hideLoader();
    if (response && response.success) {
      contacts = response.data || [];
      contactsLoaded = true;
      renderContacts();
      checkSubscription();
    } else {
      console.error('Failed to retrieve contacts:', response?.error);
      handleApiError(response?.error);
    }
  });
}

function initLinkedinPanel() {
  if (!activeLinkedinUrl) return;

  const match = activeLinkedinUrl.match(/\/in\/([^\/\?#]+)/i);
  const handle = match ? match[1] : 'member';

  // Format handle to initials and full name for preview
  const nameParts = handle.split(/[-_]/).map(s => s.charAt(0).toUpperCase() + s.slice(1));
  const firstName = nameParts[0] || 'LinkedIn';
  const lastName = nameParts[1] || 'Member';
  const fullName = `${firstName} ${lastName}`.trim() || 'LinkedIn Member';

  const initials = ((firstName.charAt(0) || '') + (lastName.charAt(0) || '')).toUpperCase() || 'LI';

  document.getElementById('linkedin-name').textContent = fullName;
  document.getElementById('linkedin-avatar').textContent = initials;
  document.getElementById('linkedin-headline').textContent = 'LinkedIn Professional Profile';

  // Hide details and badges initially
  document.getElementById('linkedin-details').style.display = 'none';
  document.getElementById('linkedin-badges').style.display = 'none';

  // Show button
  document.getElementById('linkedin-actions').style.display = 'flex';
}

function enrichLinkedinUser() {
  if (!activeLinkedinUrl) return;

  showLoader('Retrieving contact details...');

  chrome.runtime.sendMessage({
    action: 'ENRICH_LINKEDIN',
    payload: { linkedinUrl: activeLinkedinUrl }
  }, (response) => {
    hideLoader();
    if (response && response.success) {
      const contact = response.data;
      displayEnrichedLinkedinDetails(contact);
      checkSubscription();
    } else {
      console.error('Failed to enrich LinkedIn user:', response?.error);
      handleApiError(response?.error);
    }
  });
}

function displayEnrichedLinkedinDetails(contact) {
  // Update name and title/headline
  document.getElementById('linkedin-name').textContent = contact.fullName || 'Anonymous';
  document.getElementById('linkedin-headline').textContent = contact.title || contact.headline || 'LinkedIn User';

  // Create initials
  const initials = ((contact.firstName?.charAt(0) || '') + (contact.lastName?.charAt(0) || '')).toUpperCase() || 'LI';
  document.getElementById('linkedin-avatar').textContent = initials;

  // Setup Favorite Star Button
  const starBtn = document.getElementById('linkedin-star-btn');
  if (starBtn) {
    starBtn.style.display = 'block';
    
    // Replace listener cleanly by cloning the button (removes previous click listeners)
    const newStarBtn = starBtn.cloneNode(true);
    starBtn.parentNode.replaceChild(newStarBtn, starBtn);
    
    let isCurrentlyFav = favorites.some(fav => fav.contactId === contact.id);
    
    const updateLinkedinStarState = (favState) => {
      if (favState) {
        newStarBtn.classList.add('active');
        newStarBtn.querySelector('svg').setAttribute('fill', 'currentColor');
      } else {
        newStarBtn.classList.remove('active');
        newStarBtn.querySelector('svg').setAttribute('fill', 'none');
      }
    };
    
    updateLinkedinStarState(isCurrentlyFav);
    
    newStarBtn.addEventListener('click', () => {
      isCurrentlyFav = favorites.some(fav => fav.contactId === contact.id);
      if (isCurrentlyFav) {
        chrome.runtime.sendMessage({ action: 'DELETE_FAVORITE', payload: { contactId: contact.id } }, (res) => {
          if (res && res.success) {
            favorites = favorites.filter(fav => fav.contactId !== contact.id);
            updateLinkedinStarState(false);
            renderFavorites();
          }
        });
      } else {
        chrome.runtime.sendMessage({ action: 'ADD_FAVORITE', payload: { contactId: contact.id } }, (res) => {
          if (res && res.success) {
            chrome.runtime.sendMessage({ action: 'GET_FAVORITES' }, (getRes) => {
              if (getRes && getRes.success) {
                favorites = getRes.data || [];
                updateLinkedinStarState(true);
                renderFavorites();
              }
            });
          } else {
            showToast(res?.error?.message || 'Failed to add favorite.');
          }
        });
      }
    });
  }

  // Show badges
  const badgesContainer = document.getElementById('linkedin-badges');
  badgesContainer.innerHTML = '';
  badgesContainer.style.display = 'flex';

  if (contact.seniority) {
    badgesContainer.innerHTML += `<span class="badge badge-seniority">${contact.seniority.replace('_', '-')}</span>`;
  }
  if (contact.departmentCategory) {
    badgesContainer.innerHTML += `<span class="badge badge-dept">${contact.departmentCategory}</span>`;
  }
  if (contact.emailVerified) {
    badgesContainer.innerHTML += `
      <span class="badge badge-verified">
        <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
        Verified
      </span>
    `;
  }
  // Add a special LinkedIn Badge
  badgesContainer.innerHTML += `
    <span class="badge linkedin-enrich-badge">
      LinkedIn Match
    </span>
  `;

  // Populate details
  const detailsContainer = document.getElementById('linkedin-details');
  detailsContainer.style.display = 'flex';
  detailsContainer.innerHTML = '';

  // Email row
  if (contact.emailPrimary) {
    detailsContainer.innerHTML += `
      <div class="detail-row">
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
          <polyline points="22,6 12,13 2,6"></polyline>
        </svg>
        <a href="mailto:${contact.emailPrimary}">${contact.emailPrimary}</a>
      </div>
    `;
  } else {
    detailsContainer.innerHTML += `
      <div class="detail-row" style="color: var(--text-muted);">
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
          <polyline points="22,6 12,13 2,6"></polyline>
        </svg>
        <span>No email available</span>
      </div>
    `;
  }

  // Work / Personal Emails (if distinct from primary)
  if (contact.emailWork && contact.emailWork !== contact.emailPrimary) {
    detailsContainer.innerHTML += `
      <div class="detail-row">
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
          <polyline points="22,6 12,13 2,6"></polyline>
        </svg>
        <span>Work: <a href="mailto:${contact.emailWork}">${contact.emailWork}</a></span>
      </div>
    `;
  }
  if (contact.emailPersonal && contact.emailPersonal !== contact.emailPrimary) {
    detailsContainer.innerHTML += `
      <div class="detail-row">
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
          <polyline points="22,6 12,13 2,6"></polyline>
        </svg>
        <span>Personal: <a href="mailto:${contact.emailPersonal}">${contact.emailPersonal}</a></span>
      </div>
    `;
  }

  // Phone row
  if (contact.phonePrimary) {
    detailsContainer.innerHTML += `
      <div class="detail-row">
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
        </svg>
        <span>${contact.phonePrimary}</span>
      </div>
    `;
  } else {
    detailsContainer.innerHTML += `
      <div class="detail-row" style="color: var(--text-muted);">
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
        </svg>
        <span>No phone number available</span>
      </div>
    `;
  }

  // Direct / Mobile Phones (if distinct from primary)
  if (contact.phoneDirect && contact.phoneDirect !== contact.phonePrimary) {
    detailsContainer.innerHTML += `
      <div class="detail-row">
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
        </svg>
        <span>Direct: ${contact.phoneDirect}</span>
      </div>
    `;
  }
  if (contact.phoneMobile && contact.phoneMobile !== contact.phonePrimary) {
    detailsContainer.innerHTML += `
      <div class="detail-row">
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"></path>
        </svg>
        <span>Mobile: ${contact.phoneMobile}</span>
      </div>
    `;
  }

  // Current Company row
  if (contact.currentCompanyName) {
    detailsContainer.innerHTML += `
      <div class="detail-row">
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
          <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
        </svg>
        <span>Company: ${contact.currentCompanyName}</span>
      </div>
    `;
  }

  // Location row
  const city = contact.city || '';
  const country = contact.countryCode || contact.country || '';
  const location = [city, country].filter(Boolean).join(', ');
  if (location) {
    detailsContainer.innerHTML += `
      <div class="detail-row">
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path>
          <circle cx="12" cy="10" r="3"></circle>
        </svg>
        <span>${location}</span>
      </div>
    `;
  }

  // Tenure/Experience
  const tenure = contact.yearsAtCompany ? Number(contact.yearsAtCompany) : null;
  const exp = contact.totalYearsExp ? Number(contact.totalYearsExp) : null;
  if (tenure || exp) {
    let expText = '';
    if (exp) expText += `Total Exp: ${exp} yrs`;
    if (tenure) {
      if (expText) expText += ' • ';
      expText += `Tenure: ${tenure} yrs`;
    }
    detailsContainer.innerHTML += `
      <div class="detail-row">
        <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10"></circle>
          <polyline points="12 6 12 12 16 14"></polyline>
        </svg>
        <span>${expText}</span>
      </div>
    `;
  }

  // Socials row
  if (contact.twitterHandle || contact.githubUsername || contact.websiteUrl) {
    let socialHTML = `<div class="detail-row socials-row" style="display:flex; gap:12px; margin-top:8px; margin-bottom:8px;">`;
    if (contact.twitterHandle) {
      socialHTML += `
        <a href="https://twitter.com/${contact.twitterHandle}" target="_blank" title="Twitter Profile" style="color:var(--text-secondary); display:flex; align-items:center; gap:4px; font-size:0.75rem;">
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z"></path>
          </svg>
          Twitter
        </a>
      `;
    }
    if (contact.githubUsername) {
      socialHTML += `
        <a href="https://github.com/${contact.githubUsername}" target="_blank" title="GitHub Profile" style="color:var(--text-secondary); display:flex; align-items:center; gap:4px; font-size:0.75rem;">
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"></path>
          </svg>
          GitHub
        </a>
      `;
    }
    if (contact.websiteUrl) {
      socialHTML += `
        <a href="${contact.websiteUrl}" target="_blank" title="Personal Website" style="color:var(--text-secondary); display:flex; align-items:center; gap:4px; font-size:0.75rem;">
          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="2" y1="12" x2="22" y2="12"></line>
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
          </svg>
          Website
        </a>
      `;
    }
    socialHTML += `</div>`;
    detailsContainer.innerHTML += socialHTML;
  }

  // Skills
  if (contact.skills && contact.skills.length > 0) {
    let skillsHTML = `
      <div style="margin-top:12px; border-top:1px solid var(--border-color); padding-top:8px; width:100%;">
        <span style="font-size:0.75rem; color:var(--text-muted); display:block; margin-bottom:6px;">Skills</span>
        <div class="tag-list" style="display:flex; flex-wrap:wrap; gap:4px;">
    `;
    contact.skills.forEach(skill => {
      skillsHTML += `<span class="badge" style="background-color:var(--bg-secondary); color:var(--text-primary); font-size:0.65rem;">${skill}</span>`;
    });
    skillsHTML += `</div></div>`;
    detailsContainer.innerHTML += skillsHTML;
  }

  // Notable Past Companies
  if (contact.notablePastCompanies && contact.notablePastCompanies.length > 0) {
    let pastHTML = `
      <div style="margin-top:10px; border-top:1px solid var(--border-color); padding-top:8px; width:100%;">
        <span style="font-size:0.75rem; color:var(--text-muted); display:block; margin-bottom:6px;">Notable Past Companies</span>
        <div class="tag-list" style="display:flex; flex-wrap:wrap; gap:4px;">
    `;
    contact.notablePastCompanies.forEach(comp => {
      pastHTML += `<span class="badge" style="background-color:var(--bg-secondary); color:var(--text-secondary); font-size:0.65rem;">${comp}</span>`;
    });
    pastHTML += `</div></div>`;
    detailsContainer.innerHTML += pastHTML;
  }

  const richHTML = buildRichDataHTML(contact);
  if (richHTML) {
    detailsContainer.innerHTML += richHTML;
  }

  // Hide action button container
  document.getElementById('linkedin-actions').style.display = 'none';
}

// ── UPGRADE MODAL & BILLING PORTAL LISTENERS ─────────────────────────
function setupUpgradeModalListeners() {
  if (headerUpgradeBtn) {
    headerUpgradeBtn.addEventListener('click', () => {
      const isPro = subscriptionState && subscriptionState.isActive && subscriptionState.plan !== 'free';
      if (isPro) {
        showLoader('Opening billing portal...');
        chrome.runtime.sendMessage({
          action: 'CREATE_PORTAL',
          payload: { returnUrl: window.location.href }
        }, (response) => {
          hideLoader();
          if (response && response.success && response.data?.url) {
            window.open(response.data.url, '_blank');
          } else {
            showToast('Failed to generate billing portal link. Please contact support.');
          }
        });
      } else {
        upgradeModal.classList.add('active');
      }
    });
  }

  if (closeUpgradeBtn) {
    closeUpgradeBtn.addEventListener('click', () => {
      upgradeModal.classList.remove('active');
    });
  }

  const bannerUpgradeBtn = document.getElementById('banner-upgrade-btn');
  if (bannerUpgradeBtn) {
    bannerUpgradeBtn.addEventListener('click', () => {
      if (upgradeModal) {
        upgradeModal.classList.add('active');
      }
    });
  }

  if (billingIntervalToggle) {
    billingIntervalToggle.addEventListener('change', (e) => {
      const isYearly = e.target.checked;
      if (isYearly) {
        planPricePeriod.textContent = '/year';
        monthlyToggleLabel.classList.remove('active');
        yearlyToggleLabel.classList.add('active');
      } else {
        planPricePeriod.textContent = '/month';
        monthlyToggleLabel.classList.add('active');
        yearlyToggleLabel.classList.remove('active');
      }
      updatePricingDisplay();
      resetCoupon();
    });
  }

  if (applyCouponBtn) {
    applyCouponBtn.addEventListener('click', () => {
      const code = couponCodeInput.value.trim();
      if (!code) {
        showCouponMsg('Please enter a coupon code.', 'error');
        return;
      }

      const isYearly = billingIntervalToggle ? billingIntervalToggle.checked : false;
      const targetSlug = isYearly ? 'pro_yearly' : 'pro_monthly';
      const targetPlan = currentPlans.find(p => p.slug === targetSlug);

      if (!targetPlan) {
        showCouponMsg('Plan information not loaded. Please try again.', 'error');
        return;
      }

      showCouponMsg('Validating coupon...', 'success');
      chrome.runtime.sendMessage({
        action: 'VALIDATE_COUPON',
        payload: { code, planId: targetPlan.id }
      }, (response) => {
        if (response && response.success && response.data?.valid) {
          const coupon = response.data.coupon;
          appliedCouponCode = code;
          
          let successText = `Coupon applied! `;
          const valNum = Number(coupon.discountValue);
          if (coupon.discountType === 'PERCENTAGE') {
            successText += `${valNum}% discount.`;
          } else {
            successText += `₹${valNum} off.`;
          }
          
          if (response.data.discountedPrice) {
            planPriceAmount.textContent = response.data.discountedPrice;
          } else {
            const origPrice = targetPlan ? parseFloat(isYearly ? targetPlan.priceYearly : targetPlan.priceMonthly) : (isYearly ? 99.00 : 9.99);
            const newPrice = coupon.discountType === 'PERCENTAGE'
              ? (origPrice * (1 - valNum / 100)).toFixed(2)
              : Math.max(0, origPrice - valNum).toFixed(2);
            planPriceAmount.textContent = newPrice;
          }
          showCouponMsg(successText, 'success');
        } else {
          appliedCouponCode = '';
          showCouponMsg(response?.error?.message || response?.data?.error || 'Invalid coupon code.', 'error');
          updatePricingDisplay();
        }
      });
    });
  }

  if (checkoutBtn) {
    checkoutBtn.addEventListener('click', () => {
      const isYearly = billingIntervalToggle ? billingIntervalToggle.checked : false;
      const targetSlug = isYearly ? 'pro_yearly' : 'pro_monthly';
      const targetPlan = currentPlans.find(p => p.slug === targetSlug);

      if (!targetPlan) {
        showToast('Plan info not found. Please reload extension.');
        return;
      }

      showLoader('Initiating secure checkout...');
      chrome.runtime.sendMessage({
        action: 'CREATE_CHECKOUT',
        payload: {
          planId: targetPlan.id,
          billingInterval: isYearly ? 'YEARLY' : 'MONTHLY',
          couponCode: appliedCouponCode || undefined,
          successUrl: 'https://example.com/checkout-success',
          cancelUrl: 'https://example.com/checkout-cancel'
        }
      }, (response) => {
        hideLoader();
        if (response && response.success && response.data?.checkoutUrl) {
          window.open(response.data.checkoutUrl, '_blank');
        } else {
          showToast(response?.error?.message || 'Failed to initiate checkout session.');
        }
      });
    });
  }
}

function setupSupportListeners() {
  if (headerSupportBtn) {
    headerSupportBtn.addEventListener('click', () => {
      if (supportModal) {
        supportModal.classList.add('active');
        const supportEmailInput = document.getElementById('support-email');
        if (supportEmailInput && currentUser && currentUser.email) {
          supportEmailInput.placeholder = currentUser.email;
        }
      }
    });
  }

  if (closeSupportBtn) {
    closeSupportBtn.addEventListener('click', () => {
      if (supportModal) {
        supportModal.classList.remove('active');
        resetSupportForm();
      }
    });
  }

  if (supportForm) {
    supportForm.addEventListener('submit', (e) => {
      e.preventDefault();
      
      const subject = document.getElementById('support-subject').value.trim();
      const emailVal = document.getElementById('support-email').value.trim();
      const message = document.getElementById('support-message').value.trim();

      const payload = {
        subject,
        message
      };

      if (emailVal) {
        payload.email = emailVal;
      }

      showLoader('Submitting support request...');
      chrome.runtime.sendMessage({
        action: 'SUBMIT_SUPPORT',
        payload
      }, (response) => {
        hideLoader();
        if (response && response.success) {
          showToast('Support request submitted successfully! We will get back to you soon.', 'success');
          if (supportModal) {
            supportModal.classList.remove('active');
          }
          resetSupportForm();
        } else {
          showToast(response?.error?.message || 'Failed to submit support request. Please try again.');
        }
      });
    });
  }
}

function resetSupportForm() {
  if (supportForm) {
    supportForm.reset();
  }
}

function resetCoupon() {
  appliedCouponCode = '';
  if (couponCodeInput) couponCodeInput.value = '';
  if (couponMessage) {
    couponMessage.textContent = '';
    couponMessage.className = 'coupon-message';
    couponMessage.style.display = 'none';
  }
}

function showCouponMsg(text, type) {
  if (!couponMessage) return;
  couponMessage.textContent = text;
  couponMessage.className = `coupon-message ${type}`;
  couponMessage.style.display = 'block';
}

function checkSubscription(callback) {
  chrome.runtime.sendMessage({ action: 'VALIDATE_SUBSCRIPTION' }, (response) => {
    if (response && response.success) {
      subscriptionState = response.data;
      console.log('Subscription validated:', subscriptionState);
      updateUpgradeButtonState();
      updateUsageCounter();
    }
    if (callback) callback(response);
  });
}

function updatePricingDisplay() {
  if (!planPriceAmount || !billingIntervalToggle) return;
  const isYearly = billingIntervalToggle.checked;
  const planSlug = isYearly ? 'pro_yearly' : 'pro_monthly';
  const plan = currentPlans.find(p => p.slug === planSlug);
  
  if (plan) {
    const priceVal = isYearly ? plan.priceYearly : plan.priceMonthly;
    planPriceAmount.textContent = parseFloat(priceVal).toString();
    
    const featuresList = document.getElementById('plan-features-list');
    if (featuresList) {
      const maxContacts = plan.maxContacts || 500;
      const periodLabel = isYearly ? 'mo' : 'mo'; // or isYearly ? 'yr' : 'mo', but let's match /mo or /yr depending on pricing interval
      featuresList.innerHTML = `
        <li>✓ ${maxContacts} Verified Contact Lookups/${isYearly ? 'yr' : 'mo'}</li>
        <li>✓ Unlimited Company Profiles</li>
        <li>✓ Priority email support</li>
      `;
    }
  } else {
    planPriceAmount.textContent = isYearly ? '99.00' : '9.99';
  }
}

function fetchPlans() {
  chrome.runtime.sendMessage({ action: 'GET_PLANS' }, (response) => {
    if (response && response.success) {
      currentPlans = response.data.plans;
      console.log('Available plans:', currentPlans);
      updatePricingDisplay();
    }
  });
}

function updateUpgradeButtonState() {
  if (!headerUpgradeBtn) return;
  const isPro = subscriptionState && subscriptionState.isActive && subscriptionState.plan !== 'free';

  const upgradeBanner = document.getElementById('sidebar-upgrade-banner');
  if (upgradeBanner) {
    upgradeBanner.style.display = isPro ? 'none' : 'flex';
  }

  if (isPro) {
    headerUpgradeBtn.title = 'Manage Subscription';
    headerUpgradeBtn.style.color = 'var(--accent)';
    headerUpgradeBtn.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M2 4l3 12h14l3-12-6 7-4-7-4 7-6-7z"></path>
        <path d="M3 20h18"></path>
      </svg>
    `;
  } else {
    headerUpgradeBtn.title = 'Upgrade Plan';
    headerUpgradeBtn.style.color = 'var(--text-secondary)';
    headerUpgradeBtn.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M2 4l3 12h14l3-12-6 7-4-7-4 7-6-7z"></path>
        <path d="M3 20h18"></path>
      </svg>
    `;
  }
}

function updateUsageCounter() {
  const usageCounterBar = document.getElementById('usage-counter-bar');
  const counterPlanBadge = document.getElementById('counter-plan-badge');
  const counterRemainingText = document.getElementById('counter-remaining-text');
  const usageProgressBar = document.getElementById('usage-progress-bar');
  
  if (!usageCounterBar) return;
  
  if (!currentUser || !subscriptionState) {
    usageCounterBar.style.display = 'none';
    return;
  }
  
  usageCounterBar.style.display = 'flex';
  
  const planName = subscriptionState.plan || 'free';
  counterPlanBadge.textContent = planName.replace('_', ' ');
  
  // Find feature usage: look for CONTACT_VIEW or APOLLO_REQUEST
  const usage = subscriptionState.usage || {};
  let featureUsage = usage['APOLLO_REQUEST'] || usage['CONTACT_VIEW'];
  
  if (!featureUsage) {
    // Fallback if none exists yet
    const isFree = planName === 'free';
    featureUsage = {
      used: 0,
      limit: isFree ? 5 : 500,
      remaining: isFree ? 5 : 500
    };
  }
  
  const used = featureUsage.used || 0;
  const limit = featureUsage.limit || 0;
  const remaining = Math.max(0, limit - used);
  
  counterRemainingText.textContent = `Remaining: ${remaining}/${limit} lookups`;
  
  // Calculate percentage
  let pct = 0;
  if (limit > 0) {
    pct = (remaining / limit) * 100;
  }
  
  if (usageProgressBar) {
    usageProgressBar.style.width = `${pct}%`;
    
    // Change progress bar color based on remaining lookups
    if (pct <= 20) {
      usageProgressBar.style.background = 'var(--danger)';
    } else {
      usageProgressBar.style.background = 'linear-gradient(90deg, var(--primary) 0%, var(--accent) 100%)';
    }
  }
}

function handleApiError(error) {
  const isLimitError = error && (
    error.code === 'SUBSCRIPTION_REQUIRED' ||
    error.code === 'USAGE_LIMIT_EXCEEDED' ||
    (error.message && (
      error.message.toLowerCase().includes('limit reached') ||
      error.message.toLowerCase().includes('upgrade')
    ))
  );

  if (isLimitError) {
    showToast(error.message || 'Access restricted. Please upgrade your subscription to use this feature.');
    if (upgradeModal) {
      upgradeModal.classList.add('active');
    }
  } else {
    showToast(error?.message || 'An unexpected error occurred.');
  }
}

function showToast(message, type = 'error') {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  
  // Format long message with linebreaks
  const formattedMsg = message.replace(/\n/g, '<br>');
  
  toast.innerHTML = `
    <div class="toast-content">${formattedMsg}</div>
    <button class="toast-close">&times;</button>
  `;
  
  // Close on click close button
  toast.querySelector('.toast-close').addEventListener('click', () => {
    removeToast(toast);
  });
  
  container.appendChild(toast);
  
  // Auto remove after 5 seconds
  setTimeout(() => {
    removeToast(toast);
  }, 5000);
}

function removeToast(toast) {
  toast.style.animation = 'toast-out 0.3s cubic-bezier(0.16, 1, 0.3, 1) forwards';
  toast.addEventListener('animationend', () => {
    toast.remove();
  });
}

// Run initialisation
init();
