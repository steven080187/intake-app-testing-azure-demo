#!/bin/bash

# Extract the complete logo base64 from begin.html
LOGO=$(sed -n '92,103p' /Users/steven/Desktop/v5/begin.html | grep -oP 'src="\K[^"]+')

# Create the fixed whoweare.html
cat > /Users/steven/Desktop/v5/whoweare.html << 'EOHTML'
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Who We Are</title>

<style>
  body {
    margin: 0;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
    background: #f4f6f8;
    color: #1f2933;
  }
  .wrap {
    max-width: 420px;
    margin: 0 auto;
    padding: 16px;
  }
  .logo {
    display: flex;
    justify-content: center;
    margin-bottom: 18px;
  }
  h1 {
    font-size: 20px;
    margin: 8px 0 12px;
    line-height: 1.25;
  }
  h2 {
    font-size: 15px;
    margin: 14px 0 6px;
  }
  p {
    font-size: 14px;
    line-height: 1.45;
    margin-bottom: 10px;
  }
  .card {
    background: #ffffff;
    border: 1px solid #d1d5db;
    border-radius: 10px;
    padding: 14px;
  }
  .checkbox-ack {
    background: #ffffff;
    border: 1px solid #d1d5db;
    border-radius: 10px;
    padding: 12px;
    margin: 16px 0;
    display: flex;
    align-items: flex-start;
    gap: 10px;
  }
  .checkbox-ack input[type="checkbox"] {
    width: 18px;
    height: 18px;
    margin-top: 2px;
    flex-shrink: 0;
  }
  .checkbox-ack label {
    font-size: 14px;
    cursor: pointer;
  }
  .sig-display {
    background: #ffffff;
    border: 1px solid #d1d5db;
    border-radius: 10px;
    padding: 12px;
    margin-bottom: 12px;
    display: none;
  }
  .sig-display.show {
    display: block;
  }
  .sig-label {
    font-size: 13px;
    color: #6b7280;
    margin-bottom: 6px;
  }
  .sig-paste {
    height: 90px;
    border: 1px solid #d1d5db;
    border-radius: 6px;
    background: #f9fafb;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .sig-paste img {
    max-width: 100%;
    max-height: 100%;
  }
  .row {
    display: flex;
    gap: 8px;
    margin-bottom: 12px;
  }
  .field {
    flex: 1;
    background: #f9fafb;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 10px;
    font-size: 14px;
  }
  .btn {
    width: 100%;
    background: #2563eb;
    color: white;
    border: none;
    border-radius: 10px;
    padding: 14px;
    font-size: 16px;
    margin-top: 16px;
  }
  .btn:disabled {
    background: #9ca3af;
    cursor: not-allowed;
  }
  .legal {
    font-size: 12px;
    color: #6b7280;
    line-height: 1.35;
    margin-top: 14px;
  }
</style>
<script src="data.js"></script>
</head>

<body>
<div class="wrap">

  <div class="logo">
    <img src="LOGO_PLACEHOLDER" alt="NCADD Logo" style="width:100%; max-width:300px; height:auto;"/>
  </div>

<h1>Who We Are</h1>

<div class="card">

<h2>Our Mission</h2>
<p>
The National Council on Alcoholism and Drug Dependence of the San Fernando Valley (NCADD-SFV)
is a nonprofit organization providing community-based education, treatment, and prevention
services to individuals and families affected by alcohol and other drug dependence.
</p>

<h2>Our Vision</h2>
<p>
We believe every person has the right to live free from alcoholism and drug dependence.
Our vision is a well-informed, healthy community where individuals and families have access
to compassionate, evidence-based services that support recovery, resilience, and long-term
well-being.
</p>

<h2>Our Focus</h2>
<p>
NCADD-SFV delivers comprehensive behavioral health services including substance use prevention,
education, counseling, behavioral modification, and referrals to appropriate community resources.
Services are provided to individuals seeking support by personal choice, family involvement,
workplace expectations, or criminal justice requirements.
</p>

<h2>Our Philosophy & Values</h2>
<p>
NCADD-SFV operates from a patient-centered philosophy that recognizes each person's unique
strengths, needs, and challenges. Services are delivered in a non-judgmental, collaborative,
and compassionate manner.
</p>

<p>
We recognize addiction as a medical condition influenced by both the individual and their
environment, and we honor the impact substance use disorders have on families and communities.
Recovery is strengthened through dignity, accountability, education, and support.
</p>

</div>

<div class="checkbox-ack">
  <input type="checkbox" id="ackCheckbox">
  <label for="ackCheckbox">
    I acknowledge that I have received information about NCADD-SFV's mission, philosophy, and
    approach to services.
  </label>
</div>

<div class="sig-display" id="sigDisplay">
  <div class="sig-label">Your Signature from Initial Page</div>
  <div class="sig-paste" id="sigPaste"></div>
</div>

<div class="row">
  <input type="text" id="patientName" class="field" placeholder="Printed Name" readonly />
  <input type="text" id="todayDate" class="field" placeholder="Date" readonly />
</div>

<button class="btn" id="continueBtn" disabled>Save &amp; Continue</button>

<div class="legal">
This acknowledgment documents that the client was informed about NCADD-SFV's mission,
values, and treatment philosophy.
</div>

</div>

<script>
document.addEventListener('DOMContentLoaded', function() {
  const checkbox = document.getElementById('ackCheckbox');
  const sigDisplay = document.getElementById('sigDisplay');
  const sigPaste = document.getElementById('sigPaste');
  const continueBtn = document.getElementById('continueBtn');
  const patientNameField = document.getElementById('patientName');
  const todayDateField = document.getElementById('todayDate');
  
  // Auto-fill patient name and date
  const patientName = getPatientName();
  const currentDate = getCurrentDate();
  
  if (patientName) patientNameField.value = patientName;
  if (currentDate) todayDateField.value = currentDate;
  
  // Get signature from begin.html
  const beginData = loadFormData('beginData_v1');
  
  // Handle checkbox change
  checkbox.addEventListener('change', function() {
    if (this.checked) {
      if (beginData && beginData.signature) {
        sigDisplay.classList.add('show');
        const img = document.createElement('img');
        img.src = beginData.signature;
        sigPaste.innerHTML = '';
        sigPaste.appendChild(img);
        continueBtn.disabled = false;
      } else {
        alert('Signature not found. Please go back to the "Before We Begin" page and sign.');
        this.checked = false;
      }
    } else {
      sigDisplay.classList.remove('show');
      continueBtn.disabled = true;
    }
  });
  
  // Save and continue
  continueBtn.addEventListener('click', function(e) {
    e.preventDefault();
    
    if (!checkbox.checked) {
      alert('Please check the acknowledgment box.');
      return;
    }
    
    const whoweareData = {
      acknowledged: true,
      patientName: patientNameField.value,
      todayDate: todayDateField.value,
      signatureRef: 'beginData_v1'
    };
    
    saveFormData('whoweareData_v1', whoweareData);
    navigateToPage('confidentiality.html');
  });
});
</script>
</body>
</html>
EOHTML

# Replace the LOGO_PLACEHOLDER with actual logo
sed -i '' "s|LOGO_PLACEHOLDER|$LOGO|" /Users/steven/Desktop/v5/whoweare.html

echo "whoweare.html has been fixed!"
