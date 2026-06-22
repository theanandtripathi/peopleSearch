// PeopleScope — Background Service Worker (MV3)
const API_BASE_URL = 'http://localhost:4000/api/v1';

// Message Router
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('Background received message:', request.action, request.payload);

  // Use an IIFE to support async/await in listeners
  (async () => {
    try {
      switch (request.action) {
        case 'REGISTER':
          const regRes = await apiRequest('/auth/register', 'POST', request.payload, false);
          if (regRes.success) {
            await saveTokens(regRes.data.accessToken, regRes.data.refreshToken, regRes.data.user);
          }
          sendResponse(regRes);
          break;

        case 'LOGIN':
          const loginRes = await apiRequest('/auth/login', 'POST', request.payload, false);
          if (loginRes.success) {
            await saveTokens(loginRes.data.accessToken, loginRes.data.refreshToken, loginRes.data.user);
          }
          sendResponse(loginRes);
          break;

        case 'LOGOUT':
          await chrome.storage.local.remove(['accessToken', 'refreshToken', 'user']);
          sendResponse({ success: true });
          break;

        case 'GET_USER':
          const userData = await chrome.storage.local.get(['user', 'accessToken']);
          sendResponse({ success: !!userData.accessToken, user: userData.user || null });
          break;

        case 'SEARCH_COMPANY':
          const searchRes = await apiRequest('/companies/search', 'POST', { 
            domain: request.payload.domain,
            lat: request.payload.lat,
            lng: request.payload.lng
          });
          sendResponse(searchRes);
          break;

        case 'GET_FAVORITES':
          const favRes = await apiRequest('/favorites', 'GET');
          sendResponse(favRes);
          break;

        case 'ADD_FAVORITE':
          const addFavRes = await apiRequest('/favorites', 'POST', { contactId: request.payload.contactId });
          sendResponse(addFavRes);
          break;

        case 'DELETE_FAVORITE':
          const delFavRes = await apiRequest(`/favorites/${request.payload.contactId}`, 'DELETE');
          sendResponse(delFavRes);
          break;

        case 'FILTER_CONTACTS':
          const queryParams = new URLSearchParams(request.payload).toString();
          const filterRes = await apiRequest(`/contacts?${queryParams}`, 'GET');
          sendResponse(filterRes);
          break;

        case 'ENRICH_LINKEDIN':
          const enrichRes = await apiRequest('/contacts/enrich-linkedin', 'POST', {
            linkedinUrl: request.payload.linkedinUrl
          });
          sendResponse(enrichRes);
          break;

        case 'VALIDATE_SUBSCRIPTION':
          const subValidateRes = await apiRequest('/subscriptions/validate', 'POST');
          sendResponse(subValidateRes);
          break;

        case 'GET_PLANS':
          const plansRes = await apiRequest('/plans', 'GET', null, false);
          sendResponse(plansRes);
          break;

        case 'CREATE_CHECKOUT':
          const checkoutRes = await apiRequest('/payments/create-checkout', 'POST', request.payload);
          sendResponse(checkoutRes);
          break;

        case 'VERIFY_PAYMENT':
          const verifyRes = await apiRequest('/payments/verify', 'POST', request.payload);
          sendResponse(verifyRes);
          break;

        case 'CREATE_PORTAL':
          const portalRes = await apiRequest('/payments/create-portal', 'POST', request.payload);
          sendResponse(portalRes);
          break;

        case 'VALIDATE_COUPON':
          const couponRes = await apiRequest('/coupons/validate', 'POST', request.payload);
          sendResponse(couponRes);
          break;

        case 'SUBMIT_SUPPORT':
          const supportRes = await apiRequest('/support', 'POST', request.payload);
          sendResponse(supportRes);
          break;

        default:
          sendResponse({ success: false, error: { message: `Unknown action: ${request.action}` } });
      }
    } catch (err) {
      console.error('Error handling background action:', request.action, err);
      sendResponse({ success: false, error: { message: err.message || 'Background worker error' } });
    }
  })();

  return true; // Keep message channel open for async sendResponse
});

// Helper: Secure local token persistence
async function saveTokens(access, refresh, user) {
  await chrome.storage.local.set({
    accessToken: access,
    refreshToken: refresh,
    user: user
  });
}

// Helper: Authenticated API Request with Auto-Refresh Retries
async function apiRequest(endpoint, method = 'GET', body = null, requireToken = true) {
  let token = null;

  if (requireToken) {
    const storage = await chrome.storage.local.get(['accessToken']);
    token = storage.accessToken;
    if (!token) {
      return { success: false, error: { code: 'UNAUTHORIZED', message: 'No session found. Please sign in.' } };
    }
  }

  const url = `${API_BASE_URL}${endpoint}`;
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const config = {
    method,
    headers,
    body: body ? JSON.stringify(body) : null
  };

  try {
    let response = await fetch(url, config);

    // If unauthorized, attempt token refresh rotation
    if (response.status === 401 && requireToken) {
      console.log('Access token expired. Attempting refresh...');
      const refreshSuccess = await attemptTokenRefresh();
      
      if (refreshSuccess) {
        // Retry original request with fresh token
        const freshStorage = await chrome.storage.local.get(['accessToken']);
        config.headers['Authorization'] = `Bearer ${freshStorage.accessToken}`;
        response = await fetch(url, config);
      } else {
        return { success: false, error: { code: 'UNAUTHORIZED', message: 'Session expired. Please sign in again.' } };
      }
    }

    const data = await response.json();
    return data;
  } catch (err) {
    console.error(`API Request failed for ${url}:`, err);
    return { success: false, error: { message: 'Failed to connect to backend server. Ensure it is running.' } };
  }
}

// Helper: Refresh Token Rotation flow
async function attemptTokenRefresh() {
  const storage = await chrome.storage.local.get(['refreshToken']);
  const refresh = storage.refreshToken;

  if (!refresh) return false;

  try {
    const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: refresh })
    });

    if (!res.ok) {
      throw new Error('Refresh endpoint rejected token');
    }

    const payload = await res.json();
    if (payload.success && payload.data) {
      await chrome.storage.local.set({
        accessToken: payload.data.accessToken,
        refreshToken: payload.data.refreshToken
      });
      console.log('Token successfully refreshed.');
      return true;
    }
    return false;
  } catch (err) {
    console.error('Error during token refresh:', err);
    await chrome.storage.local.remove(['accessToken', 'refreshToken', 'user']);
    return false;
  }
}
