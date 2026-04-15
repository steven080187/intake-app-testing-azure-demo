// Render-based PDF packet builder
// Creates a single PDF that matches what the patient saw on-screen.
// Works without any .pdf template files.

const INTAKE_KEY = "intakeData_v1";
const HEALTH_KEY = "healthData_v1";
const SNAP_KEY   = "snapData";

const CONSENT_KEYS = [
  "beginData_v1",
  "whoweareData_v1",
  "confidentialityData_v1",
  "paymentData_v1",
  "abuseData_v1",
  "telehealthData_v1",
  "billofrightsData_v1",
  "personalrightsData_v1",
  "codesofconductData_v1",
  "grievanceData_v1",
  "privacyData_v1",
  "educationData_v1",
  "toxicologyData_v1",
  "followupData_v1",
  "aiData_v1",
  "handbookData_v1"
];

// Exact render order for consent pages
const CONSENT_PAGES = [
  { url: "begin.html",            key: "beginData_v1" },
  { url: "whoweare.html",         key: "whoweareData_v1" },
  { url: "confidentiality.html",  key: "confidentialityData_v1" },
  { url: "payment.html",          key: "paymentData_v1" },
  { url: "abuse.html",            key: "abuseData_v1" },
  { url: "telehealth.html",       key: "telehealthData_v1" },
  { url: "billofrights.html",     key: "billofrightsData_v1" },
  { url: "personalrights.html",   key: "personalrightsData_v1" },
  { url: "codesofconduct.html",   key: "codesofconductData_v1" },
  { url: "grievance.html",        key: "grievanceData_v1" },
  { url: "privacy.html",          key: "privacyData_v1" },
  { url: "education.html",        key: "educationData_v1" },
  { url: "toxicology.html",       key: "toxicologyData_v1" },
  { url: "followup.html",         key: "followupData_v1" },
  { url: "ai.html",               key: "aiData_v1" },
  { url: "handbook.html",         key: "handbookData_v1" },
];

function sleep(ms){
  return new Promise(r => setTimeout(r, ms));
}

function ensureLibs(){
  if (!window.html2canvas) throw new Error("Missing html2canvas. Ensure final.html includes it.");
  if (!window.jspdf || !window.jspdf.jsPDF) throw new Error("Missing jsPDF. Ensure final.html includes jspdf.umd.min.js.");
}

async function renderUrlToCanvas(url){
  // Hidden iframe so the page loads and auto-fills from localStorage.
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.left = '-10000px';
  iframe.style.top = '0';
  iframe.style.width = '430px';
  iframe.style.height = '932px';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  iframe.setAttribute('aria-hidden', 'true');
  document.body.appendChild(iframe);

  const loaded = new Promise((resolve, reject) => {
    iframe.onload = () => resolve();
    iframe.onerror = () => reject(new Error('Iframe failed to load: ' + url));
  });

  iframe.src = url;
  await loaded;

  const w = iframe.contentWindow;
  const d = iframe.contentDocument;
  if (!w || !d) {
    iframe.remove();
    throw new Error('Could not access iframe content for: ' + url);
  }

  // Give the page a moment to finish DOM updates (populate fields, draw signatures, etc.)
  await sleep(350);

  // Prefer .wrap (your consistent page container), fallback to body
  let target = d.querySelector('.wrap') || d.body;
  if (!target) {
    iframe.remove();
    throw new Error('No render target found on: ' + url);
  }

  // Force the capture to include full scroll area
  const rect = target.getBoundingClientRect();
  const width  = Math.max(target.scrollWidth, rect.width);
  const height = Math.max(target.scrollHeight, rect.height);

  const canvas = await window.html2canvas(target, {
    backgroundColor: '#ffffff',
    useCORS: true,
    allowTaint: true,
    scale: 2,
    width,
    height,
    windowWidth: width,
    windowHeight: height,
  });

  iframe.remove();
  return canvas;
}

function addCanvasToJsPdf(doc, canvas, isFirstPage){
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  // We scale to fit width
  const imgW = pageW;
  const imgH = (canvas.height * imgW) / canvas.width;

  // How many pixels of the original canvas correspond to one PDF page height?
  const pageSlicePx = Math.floor((pageH * canvas.width) / pageW);

  let y = 0;
  let pageIndex = 0;

  while (y < canvas.height) {
    const sliceH = Math.min(pageSlicePx, canvas.height - y);

    const sliceCanvas = document.createElement('canvas');
    sliceCanvas.width = canvas.width;
    sliceCanvas.height = sliceH;

    const ctx = sliceCanvas.getContext('2d');
    ctx.drawImage(canvas, 0, y, canvas.width, sliceH, 0, 0, canvas.width, sliceH);

    const dataUrl = sliceCanvas.toDataURL('image/png');
    const sliceImgH = (sliceH * imgW) / canvas.width;

    if (!isFirstPage || pageIndex > 0) {
      doc.addPage();
    }

    doc.addImage(dataUrl, 'PNG', 0, 0, imgW, sliceImgH);

    y += sliceH;
    pageIndex += 1;
  }
}

async function generateRenderedPacketPDF(){
  ensureLibs();

  const { jsPDF } = window.jspdf;
  // Letter portrait (works well for auditors, printing, etc.)
  const doc = new jsPDF({ orientation: 'p', unit: 'pt', format: 'letter' });

  const pages = [
    { url: 'intake.html',  label: 'Section 1: Intake' },
    { url: 'SNAP.html',    label: 'Section 2: SNAP' },
    { url: 'medical.html', label: 'Section 3: Medical' },
    ...CONSENT_PAGES.map(p => ({ url: p.url, label: 'Consent: ' + p.url }))
  ];

  console.log('Rendering packet pages:', pages.map(p => p.url));

  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    console.log(`Rendering (${i+1}/${pages.length}):`, p.url);

    const canvas = await renderUrlToCanvas(p.url);
    addCanvasToJsPdf(doc, canvas, i === 0);
  }

  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'NCADD_Intake_Packet_Filled.pdf';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

// Called by final.html Submit button
async function submitAll(){
  console.log('=== SUBMIT CLICKED ===');
  try {
    console.log('Starting rendered PDF generation...');
    await generateRenderedPacketPDF();
    console.log('Rendered PDF generation completed!');

    // Clear stored data so next person starts fresh
    try {
      localStorage.removeItem(INTAKE_KEY);
      localStorage.removeItem(HEALTH_KEY);
      localStorage.removeItem(SNAP_KEY);
      CONSENT_KEYS.forEach(k => localStorage.removeItem(k));
    } catch(e) {}

    // Let download kick off before we bounce back to intake
    setTimeout(() => { window.location.href = 'intake.html'; }, 1000);
  } catch (err) {
    console.error(err);
    alert('Could not generate the PDF packet. Open the browser console for details.\n\n' + (err && err.message ? err.message : ''));
  }
}
