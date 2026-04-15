// Final submission: send saved intake + SNAP + medical + consents + signature to Vercel API (/api/submit)

function _safeJsonParse(raw, fallback) {
  try {
    const v = JSON.parse(raw);
    return v === null ? fallback : v;
  } catch {
    return fallback;
  }
}

function _getSubmitEndpoint() {
  return localStorage.getItem('submitEndpoint') || '/api/submit';
}

function _setSubmitEndpoint(url) {
  localStorage.setItem('submitEndpoint', url);
}

function _guessPatientSummary(intakeData, beginData, healthData) {
  const out = { fullName: '', dob: '', phone: '' };

  // begin page has patientName + todayDate + signature
  if (beginData?.patientName) out.fullName = beginData.patientName;

  // intake stores fields by "screenId::placeholder"
  const fields = intakeData?.fields || {};
  const byKey = (needle) => {
    const n = needle.toLowerCase();
    for (const k of Object.keys(fields)) {
      if (k.toLowerCase().includes(n) && fields[k]) return fields[k];
    }
    return '';
  };
  out.fullName = out.fullName || byKey('full name') || byKey('name');
  out.phone = byKey('phone') || byKey('mobile');
  out.dob = byKey('date of birth') || byKey('dob');

  // medical meta sometimes holds name/dob
  if (!out.fullName && healthData?.meta?.name) out.fullName = healthData.meta.name;
  if (!out.dob && healthData?.meta?.dob) out.dob = healthData.meta.dob;

  return out;
}

async function submitAllData({ endpoint } = {}) {
  const ep = endpoint || _getSubmitEndpoint();

  const intakeData = _safeJsonParse(localStorage.getItem('intakeData_v1'), null);
  const snapData = _safeJsonParse(localStorage.getItem('snapData'), null);
  const healthData = _safeJsonParse(localStorage.getItem('healthData_v1'), null);
  const beginData = _safeJsonParse(localStorage.getItem('beginData_v1'), null);
  const consentEvents = (typeof getConsentEvents === 'function') ? getConsentEvents() : _safeJsonParse(localStorage.getItem('consentEvents_v1'), []);

  // Collect per-consent saved data (optional but helpful)
  const consentKeys = [
    'beginData_v1',
    'whoweareData_v1',
    'personalrightsData_v1',
    'billofrightsData_v1',
    'confidentialityData_v1',
    'paymentData_v1',
    'abuseData_v1',
    'privacyData_v1',
    'toxicologyData_v1',
    'telehealthData_v1',
    'grievanceData_v1',
    'codesofconductData_v1',
    'educationData_v1',
    'aiData_v1',
    'followupData_v1',
    'handbookData_v1'
  ];

  const consentDataByForm = {};
  for (const k of consentKeys) {
    const v = _safeJsonParse(localStorage.getItem(k), null);
    if (v) consentDataByForm[k] = v;
  }

  const patient = _guessPatientSummary(intakeData, beginData, healthData);

  const payload = {
    meta: {
      appVersion: 'v7-2',
      submittedAt: new Date().toISOString(),
      userAgent: navigator.userAgent,
      href: window.location.href
    },
    patient,
    sections: {
      intake: intakeData,
      snap: snapData,
      medical: healthData
    },
    signature: {
      dataUrl: beginData?.signature || '',
      capturedAt: beginData?.todayDate || '',
      patientName: beginData?.patientName || ''
    },
    consents: {
      events: consentEvents,
      dataByForm: consentDataByForm
    }
  };

  // Step 1: Upload to Blob storage
  const resp = await fetch(ep, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  });

  const out = await resp.json().catch(() => ({}));
  if (!resp.ok || !out.ok) {
    const msg = out?.error || `Submit failed (${resp.status})`;
    throw new Error(msg);
  }

  // Step 2: Save metadata to Supabase
  // Extract email from intake data
  const fields = intakeData?.fields || {};
  const getField = (needle) => {
    const n = needle.toLowerCase();
    for (const k of Object.keys(fields)) {
      if (k.toLowerCase().includes(n) && fields[k]) return fields[k];
    }
    return '';
  };

  const intakeRadios = intakeData?.radios || {};
  const location = intakeRadios?.location || getField('location') || '';

  const intakePayload = {
    submitted_full_name: patient.fullName || '',
    submitted_dob: patient.dob || '',
    submitted_phone: patient.phone || '',
    submitted_email: getField('email'),
    submitted_location: location,
    raw_json_path: out.wrote?.patientIntakePath || out.wrote?.submissionsPath || '',
    pdf_path: '', // PDF generation happens separately if needed
    raw_json: payload
  };

   return out;
}

// Expose helpers for UI pages
window.IntakeSubmit = {
  submitAllData,
  getEndpoint: _getSubmitEndpoint,
  setEndpoint: _setSubmitEndpoint
};
