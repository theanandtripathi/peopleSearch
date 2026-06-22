// PeopleScope — Content Script (MV3)

let iframe = null;
let fab = null;
let isSidebarOpen = false;
let detectedDomain = null;
let detectedLinkedinUrl = null;

// Initialize
function init() {
  const host = window.location.hostname;
  const path = window.location.pathname;

  if (host.includes('linkedin.com') && path.startsWith('/in/')) {
    detectedLinkedinUrl = window.location.href;
    console.log('PeopleScope detected LinkedIn profile URL:', detectedLinkedinUrl);
  } else {
    detectedDomain = detectDomain();
    if (!detectedDomain) return;
    console.log('PeopleScope detected company domain:', detectedDomain);
  }

  createFAB();
  createSidebar();
}

// Extract company domain from URL
function detectDomain() {
  const host = window.location.hostname;
  
  if (host.includes('linkedin.com')) {
    if (window.location.pathname.startsWith('/company/')) {
      const parts = window.location.pathname.split('/');
      const handle = parts[2];
      if (handle) {
        // Fallback resolution: company handle -> handle.com
        // (In production, the backend could resolve this handle or the worker could parse page metadata)
        return `${handle.toLowerCase()}.com`;
      }
    }
    return null;
  }

  // Exclude non-company portals
  const excludes = [
    'google.com', 'google.co.in', 'bing.com', 'yahoo.com', 'facebook.com', 
    'twitter.com', 'x.com', 'instagram.com', 'youtube.com', 'github.com', 
    'localhost', 'mail.google.com', 'outlook.live.com', 'linkedin.com'
  ];
  
  const cleanHost = host.replace('www.', '').toLowerCase();
  
  if (excludes.some(ex => cleanHost === ex || cleanHost.endsWith('.' + ex))) {
    return null;
  }

  return cleanHost;
}

// Create Floating Action Button (FAB)
function createFAB() {
  if (document.getElementById('peoplescope-fab')) return;

  fab = document.createElement('div');
  fab.id = 'peoplescope-fab';
  fab.title = 'Open PeopleScope';
  
  // Custom SVG icon representing contact scope/radar
  fab.innerHTML = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="24" height="24">
      <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="4 2"/>
      <circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" stroke-width="2"/>
      <circle cx="12" cy="12" r="2" fill="currentColor"/>
      <path d="M12 2L12 6M12 18L12 22M2 12L6 12M18 12L22 12" stroke="currentColor" stroke-width="2"/>
    </svg>
    <div class="peoplescope-pulse"></div>
  `;

  // Apply FAB styling in script so it is standalone
  fab.style.setProperty('position', 'fixed', 'important');
  fab.style.setProperty('bottom', '24px', 'important');
  fab.style.setProperty('right', '24px', 'important');
  fab.style.setProperty('width', '56px', 'important');
  fab.style.setProperty('height', '56px', 'important');
  fab.style.setProperty('border-radius', '50%', 'important');
  fab.style.setProperty('background', 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)', 'important');
  fab.style.setProperty('color', '#ffffff', 'important');
  fab.style.setProperty('display', 'flex', 'important');
  fab.style.setProperty('align-items', 'center', 'important');
  fab.style.setProperty('justify-content', 'center', 'important');
  fab.style.setProperty('cursor', 'pointer', 'important');
  fab.style.setProperty('box-shadow', '0 4px 20px rgba(79, 70, 229, 0.4)', 'important');
  fab.style.setProperty('z-index', '2147483646', 'important');
  fab.style.setProperty('transition', 'all 0.3s cubic-bezier(0.175, 0.885, 0.32, 1.275)', 'important');

  // Hover animations
  fab.addEventListener('mouseenter', () => {
    fab.style.setProperty('transform', 'scale(1.1)', 'important');
    fab.style.setProperty('box-shadow', '0 6px 24px rgba(79, 70, 229, 0.6)', 'important');
  });
  fab.addEventListener('mouseleave', () => {
    fab.style.setProperty('transform', 'scale(1)', 'important');
    fab.style.setProperty('box-shadow', '0 4px 20px rgba(79, 70, 229, 0.4)', 'important');
  });

  fab.addEventListener('click', toggleSidebar);

  document.body.appendChild(fab);
}

// Create Sidebar Iframe
function createSidebar() {
  if (document.getElementById('peoplescope-sidebar-frame')) return;

  iframe = document.createElement('iframe');
  iframe.id = 'peoplescope-sidebar-frame';
  
  if (detectedLinkedinUrl) {
    iframe.src = chrome.runtime.getURL(`sidebar.html?linkedinUrl=${encodeURIComponent(detectedLinkedinUrl)}`);
  } else {
    iframe.src = chrome.runtime.getURL(`sidebar.html?domain=${encodeURIComponent(detectedDomain)}`);
  }
  
  iframe.style.setProperty('position', 'fixed', 'important');
  iframe.style.setProperty('top', '0', 'important');
  iframe.style.setProperty('right', '0', 'important');
  iframe.style.setProperty('width', '380px', 'important');
  iframe.style.setProperty('max-width', '380px', 'important');
  iframe.style.setProperty('min-width', '380px', 'important');
  iframe.style.setProperty('height', '100vh', 'important');
  iframe.style.setProperty('max-height', '100vh', 'important');
  iframe.style.setProperty('min-height', '100vh', 'important');
  iframe.style.setProperty('border', 'none', 'important');
  iframe.style.setProperty('box-shadow', '-4px 0 32px rgba(0, 0, 0, 0.15)', 'important');
  iframe.style.setProperty('z-index', '2147483647', 'important');
  iframe.style.setProperty('transform', 'translateX(100%)', 'important');
  iframe.style.setProperty('transition', 'transform 0.3s cubic-bezier(0.4, 0, 0.2, 1)', 'important');
  iframe.style.setProperty('pointer-events', 'none', 'important');
  iframe.style.setProperty('background-color', 'transparent', 'important');
  iframe.style.setProperty('display', 'block', 'important');

  document.body.appendChild(iframe);
}

// Toggle Sidebar View
function toggleSidebar() {
  isSidebarOpen = !isSidebarOpen;
  
  if (isSidebarOpen) {
    iframe.style.setProperty('transform', 'translateX(0)', 'important');
    iframe.style.setProperty('pointer-events', 'auto', 'important');
    fab.style.setProperty('right', '404px', 'important');
    fab.style.setProperty('transform', 'rotate(180deg)', 'important');
  } else {
    iframe.style.setProperty('transform', 'translateX(100%)', 'important');
    iframe.style.setProperty('pointer-events', 'none', 'important');
    fab.style.setProperty('right', '24px', 'important');
    fab.style.setProperty('transform', 'rotate(0deg)', 'important');
  }
}

// Listen for messages from inside the iframe (e.g. request to close)
window.addEventListener('message', (event) => {
  if (event.data && event.data.source === 'peoplescope-sidebar') {
    if (event.data.action === 'CLOSE') {
      toggleSidebar();
    }
  }
});

// Run
init();
