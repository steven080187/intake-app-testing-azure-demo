
// ------------------------------------------------------------
// NEW PACKET BUILDER (NO TEMPLATE PDFs REQUIRED)
// Renders the actual HTML pages (intake/SNAP/medical/consents)
// into a single PDF, so the PDF matches what the patient saw.
// Requires:
//   - jspdf.umd.min.js
//   - html2canvas (loaded in final.html)
// ------------------------------------------------------------

function sleep(ms){ return new Promise(r=>setTimeout(r, ms)); }

function ensureLibs(){
  if (!window.html2canvas) throw new Error('Missing html2canvas. Ensure final.html includes it.');
  if (!window.jspdf || !window.jspdf.jsPDF) throw new Error('Missing jsPDF. Ensure final.html includes jspdf.umd.min.js.');
}

async function renderUrlToCanvas(url, captureSelector){
  // Hidden iframe so we can render full page with localStorage-filled values
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.left = '-10000px';
  iframe.style.top = '0';
  iframe.style.width = '430px'; // iPhone-ish width
  iframe.style.height = '932px'; // iPhone-ish height
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  iframe.setAttribute('aria-hidden','true');
  document.body.appendChild(iframe);

  const loaded = new Promise((resolve, reject)=>{
    iframe.onload = ()=>resolve();
    iframe.onerror = ()=>reject(new Error('Iframe failed to load: ' + url));
  });

  iframe.src = url;
  await loaded;

  const w = iframe.contentWindow;
  const d = iframe.contentDocument;
  if (!w || !d) {
    iframe.remove();
    throw new Error('Could not access iframe content for: ' + url);
  }

  // Let any page scripts populate fields from localStorage
  await sleep(500);

  // Try to ensure signatures / dynamic elements finish drawing
  await sleep(300);

  const target = captureSelector ? d.querySelector(captureSelector) : d.body;
  if (!target) {
    iframe.remove();
    throw new Error('Capture target not found (' + captureSelector + ') for: ' + url);
  }

  // Make sure the iframe is tall enough to include full content
  const scrollH = Math.max(
    target.scrollHeight,
    d.body.scrollHeight,
    d.documentElement.scrollHeight
  );
  iframe.style.height = Math.min(Math.max(scrollH, 932), 2000) + 'px';

  // html2canvas must be called in the parent window, but can render the iframe's DOM
  const canvas = await window.html2canvas(target, {
    backgroundColor: '#ffffff',
    scale: 2,
    useCORS: true,
    allowTaint: false,
    logging: false,
    windowWidth: 430,
    windowHeight: scrollH,
    scrollX: 0,
    scrollY: 0
  });

  iframe.remove();
  return canvas;
}

function addCanvasToPdfMultiPage(doc, canvas){
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  const imgW = pageW;
  const imgH = (canvas.height * imgW) / canvas.width;

  // If it fits, add it as a single page
  if (imgH <= pageH) {
    const imgData = canvas.toDataURL('image/jpeg', 0.92);
    doc.addImage(imgData, 'JPEG', 0, 0, imgW, imgH);
    return;
  }

  // Otherwise slice the canvas into page-sized chunks
  const pxPerPt = canvas.width / pageW; // pixels per PDF point
  const pagePxH = Math.floor(pageH * pxPerPt);

  let y = 0;
  const imgDataFull = canvas.toDataURL('image/jpeg', 0.92);

  while (y < canvas.height) {
    const sliceH = Math.min(pagePxH, canvas.height - y);

    // Create a slice canvas
    const slice = document.createElement('canvas');
    slice.width = canvas.width;
    slice.height = sliceH;
    const ctx = slice.getContext('2d');
    ctx.drawImage(canvas, 0, y, canvas.width, sliceH, 0, 0, canvas.width, sliceH);

    const sliceImg = slice.toDataURL('image/jpeg', 0.92);

    if (y > 0) doc.addPage();

    const sliceImgH = (slice.height * imgW) / slice.width;
    doc.addImage(sliceImg, 'JPEG', 0, 0, imgW, sliceImgH);

    y += sliceH;
  }
}

async function generateRenderedPacketPDF(){
  ensureLibs();

  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'pt', format: 'letter' });

  const pages = [
    { url: 'intake.html', selector: '.wrap, .container, body' },
    { url: 'SNAP.html', selector: '.wrap, .container, body' },
    { url: 'health.html', selector: '.wrap, .container, body' },

    // Consent pages in order
    { url: 'begin.html', selector: '.wrap, .container, body' },
    { url: 'whoweare.html', selector: '.wrap, .container, body' },
    { url: 'confidentiality.html', selector: '.wrap, .container, body' },
    { url: 'payment.html', selector: '.wrap, .container, body' },
    { url: 'abuse.html', selector: '.wrap, .container, body' },
    { url: 'telehealth.html', selector: '.wrap, .container, body' },
    { url: 'billofrights.html', selector: '.wrap, .container, body' },
    { url: 'personalrights.html', selector: '.wrap, .container, body' },
    { url: 'codesofconduct.html', selector: '.wrap, .container, body' },
    { url: 'grievance.html', selector: '.wrap, .container, body' },
    { url: 'privacy.html', selector: '.wrap, .container, body' },
    { url: 'education.html', selector: '.wrap, .container, body' },
    { url: 'toxicology.html', selector: '.wrap, .container, body' },
    { url: 'followup.html', selector: '.wrap, .container, body' },
    { url: 'ai.html', selector: '.wrap, .container, body' },
    { url: 'handbook.html', selector: '.wrap, .container, body' },
  ];

  // We started with a blank page; we'll overwrite it with the first render.
  let first = true;

  for (const p of pages) {
    console.log('Rendering:', p.url);

    // Try selectors in order until one exists
    const selectors = (p.selector || 'body').split(',').map(s=>s.trim());
    let canvas = null;
    let lastErr = null;

    for (const sel of selectors) {
      try {
        canvas = await renderUrlToCanvas(p.url, sel === 'body' ? null : sel);
        break;
      } catch (e) {
        lastErr = e;
      }
    }

    if (!canvas) throw lastErr || new Error('Failed to render ' + p.url);

    if (!first) doc.addPage();
    first = false;

    addCanvasToPdfMultiPage(doc, canvas);
  }

  doc.save('NCADD_Intake_Packet_Filled.pdf');
}

// Called by final.html Submit button
async function submitAll() {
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
      CONSENT_KEYS.forEach(key => localStorage.removeItem(key));
    } catch(e) {}

    setTimeout(()=>{ window.location.href = 'intake.html'; }, 1000);
  } catch (err) {
    console.error(err);
    alert('Could not generate the PDF packet. Open the browser console for details.\n\n' + (err && err.message ? err.message : ''));
  }
}
