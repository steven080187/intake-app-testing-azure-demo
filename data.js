// Shared data module for multi-page intake form
// Handles localStorage persistence across all pages

// Storage keys
const STORAGE_KEYS = {
  intake: 'intakeData_v1',
  health: 'healthData_v1',
  snap: 'snapData',
  consent: 'consentData_v1'
};

// Consent event log (audit trail)
const CONSENT_EVENTS_KEY = 'consentEvents_v1';

// Simple, fast hash that works on any browser/context (no HTTPS requirement)
// FNV-1a 32-bit
function fnv1a32(str) {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    // h *= 16777619 with overflow
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return ('00000000' + h.toString(16)).slice(-8);
}

function _consentHashSourceText() {
  // Prefer a stable container if present
  const byId = document.getElementById('official-consent-text');
  if (byId) return (byId.innerText || byId.textContent || '').trim();
  const doc = document.querySelector('.doc');
  if (doc) return (doc.innerText || doc.textContent || '').trim();
  const wrap = document.querySelector('.wrap');
  if (wrap) return (wrap.innerText || wrap.textContent || '').trim();
  return (document.body?.innerText || document.body?.textContent || '').trim();
}

function recordConsentEvent(formId, extra = {}) {
  try {
    const events = JSON.parse(localStorage.getItem(CONSENT_EVENTS_KEY) || '[]');
    const text = _consentHashSourceText();
    const versionHash = fnv1a32(text);
    const event = {
      formId: String(formId || '').trim() || 'unknown',
      versionHash,
      acknowledgedAt: new Date().toISOString(),
      ...extra
    };
    events.push(event);
    localStorage.setItem(CONSENT_EVENTS_KEY, JSON.stringify(events));

    // Also keep a compact summary under consentData_v1 for convenience
    const consent = loadFormData(STORAGE_KEYS.consent) || {};
    consent.events = events;
    saveFormData(STORAGE_KEYS.consent, consent);

    return event;
  } catch (e) {
    console.warn('Unable to record consent event', e);
    return null;
  }
}

function getConsentEvents() {
  try {
    return JSON.parse(localStorage.getItem(CONSENT_EVENTS_KEY) || '[]');
  } catch {
    return [];
  }
}

// Read begin signature payload (saved on begin.html)
function getBeginSignature() {
  try {
    return JSON.parse(localStorage.getItem('beginData_v1') || 'null');
  } catch {
    return null;
  }
}

// Save form data to localStorage
function saveFormData(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch (e) {
    console.error('Error saving data:', e);
    return false;
  }
}

// Load form data from localStorage
function loadFormData(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    console.error('Error loading data:', e);
    return null;
  }
}

// Merge new data into existing data for a key
function mergeFormData(key, newData) {
  try {
    const existing = loadFormData(key) || {};
    const merged = { ...existing, ...newData };
    saveFormData(key, merged);
    return merged;
  } catch (e) {
    console.error('Error merging data:', e);
    return null;
  }
}

// Get all form data for PDF generation
function getAllFormData() {
  return {
    intake: loadFormData(STORAGE_KEYS.intake),
    health: loadFormData(STORAGE_KEYS.health),
    snap: loadFormData(STORAGE_KEYS.snap),
    consent: loadFormData(STORAGE_KEYS.consent)
  };
}

// Get patient name from intake data
function getPatientName() {
  const intakeData = loadFormData(STORAGE_KEYS.intake);
  if (!intakeData || !intakeData.fields) return '';
  
  const fields = intakeData.fields;
  // Try different possible field names
  for (const key in fields) {
    const lower = key.toLowerCase();
    if (lower.includes('full') && lower.includes('name')) {
      return fields[key];
    }
    if (lower === 'name' || lower === 'full name') {
      return fields[key];
    }
  }
  return '';
}

// Get current date formatted as MM/DD/YYYY
function getCurrentDate() {
  const now = new Date();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${mm}/${dd}/${yyyy}`;
}

// Auto-fill form fields with patient data
function autoFillPatientData() {
  const name = getPatientName();
  const date = getCurrentDate();
  
  // Auto-fill name fields
  const nameInputs = document.querySelectorAll('input[type="text"]');
  nameInputs.forEach(input => {
    const placeholder = (input.placeholder || '').toLowerCase();
    const id = (input.id || '').toLowerCase();
    if ((placeholder.includes('name') || id.includes('name')) && !input.value) {
      input.value = name;
    }
    if ((placeholder.includes('date') || id.includes('date')) && !input.value) {
      input.value = date;
    }
  });
}

// Navigate to next page in sequence
function navigateToPage(nextPage) {
  window.location.href = nextPage;
}

// Clear all form data (useful for testing)
function clearAllFormData() {
  Object.values(STORAGE_KEYS).forEach(key => {
    localStorage.removeItem(key);
  });
}
