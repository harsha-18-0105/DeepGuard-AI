let currentBlob = null;

let webcamStream = null;



const video = document.getElementById('webcamView');

const canvas = document.getElementById('hiddenCanvas');

const snapBtn = document.getElementById('snapBtn');

const camToggleBtn = document.getElementById('camToggleBtn');

const filePicker = document.getElementById('filePicker');

const dropZone = document.getElementById('dropZone');

const dropText = document.getElementById('dropText');



function openFilePicker() {

  filePicker.click();

}



function handleFileSelected(e) {

  if (e.target.files && e.target.files.length > 0) {

    currentBlob = e.target.files[0];

    dropText.innerText = `Loaded: ${currentBlob.name} (${(currentBlob.size / 1024).toFixed(1)} KB)`;

    dropZone.style.borderColor = '#38bdf8';

    stopWebcam();

  }

}



dropZone.addEventListener('dragover', (e) => {

  e.preventDefault();

  e.stopPropagation();

  dropZone.style.borderColor = '#38bdf8';

  dropZone.style.backgroundColor = 'rgba(56, 189, 248, 0.05)';

});



dropZone.addEventListener('dragleave', (e) => {

  e.preventDefault();

  e.stopPropagation();

  dropZone.style.borderColor = 'var(--border)';

  dropZone.style.backgroundColor = 'transparent';

});



dropZone.addEventListener('drop', (e) => {

  e.preventDefault();

  e.stopPropagation();

  dropZone.style.borderColor = '#38bdf8';

  dropZone.style.backgroundColor = 'transparent';



  if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {

    currentBlob = e.dataTransfer.files[0];

    dropText.innerText = `Loaded: ${currentBlob.name} (${(currentBlob.size / 1024).toFixed(1)} KB)`;

    stopWebcam();

  }

});



async function toggleWebcam() {

  if (webcamStream) {

    stopWebcam();

  } else {

    try {

      webcamStream = await navigator.mediaDevices.getUserMedia({ video: true });

      video.srcObject = webcamStream;

      video.style.display = 'block';

      snapBtn.style.display = 'inline-block';

      camToggleBtn.innerText = '⏹️ Stop Camera';

    } catch (err) {

      alert('Camera access denied or unavailable: ' + err);

    }

  }

}



function stopWebcam() {

  if (webcamStream) {

    webcamStream.getTracks().forEach(t => t.stop());

    webcamStream = null;

    video.style.display = 'none';

    snapBtn.style.display = 'none';

    camToggleBtn.innerText = '📷 Live Camera';

  }

}



function captureSnapshot() {

  canvas.width = video.videoWidth;

  canvas.height = video.videoHeight;

  canvas.getContext('2d').drawImage(video, 0, 0);

  canvas.toBlob(blob => {

    currentBlob = blob;

    dropText.innerText = 'Captured live frame from camera.';

    dropZone.style.borderColor = '#38bdf8';

    stopWebcam();

  }, 'image/jpeg');

}



async function executeVerification() {

  if (!currentBlob) {

    alert('Please upload an image or capture a webcam photo first.');

    return;

  }



  const verifyBtn = document.getElementById('verifyBtn');

  verifyBtn.disabled = true;

  verifyBtn.innerText = 'Extracting Artifacts & Computing Grad-CAM...';



  const formData = new FormData();

  formData.append('file', currentBlob);

  formData.append('model', document.getElementById('modelSelect').value);



  try {

    const res = await fetch('http://localhost:5000/api/verify', {

      method: 'POST',

      body: formData

    });

    const data = await res.json();

    if (!res.ok) throw new Error(data.error || 'Server error occurred');



    renderResults(data);

    loadAuditHistory();

  } catch (err) {

    alert('Verification Error: ' + err.message);

  } finally {

    verifyBtn.disabled = false;

    verifyBtn.innerText = 'Run Forensic Scan';

  }

}



function renderResults(data) {

  document.getElementById('placeholderMsg').style.display = 'none';

  const content = document.getElementById('resultsContent');

  content.style.display = 'block';



  const banner = document.getElementById('verdictBanner');

  const isFake = data.verdict === 'Fake';

  banner.className = `verdict-banner ${isFake ? 'verdict-fake' : 'verdict-real'}`;

  document.getElementById('verdictTag').innerText = isFake ? '⚠️ MANIPULATED / SYNTHETIC' : '✅ AUTHENTIC / GENUINE';

  document.getElementById('confidenceTag').innerText = `${data.confidence}% Confidence`;



  document.getElementById('fakeProb').innerText = `${data.fake_prob}%`;

  document.getElementById('realProb').innerText = `${data.real_prob}%`;

  document.getElementById('latencyVal').innerText = `${data.latency_ms} ms`;

  document.getElementById('faceDetectStatus').innerText = data.face_detected ? 'Yes (Haar Cascade Cropped)' : 'Fallback (Full Image)';



  document.getElementById('croppedFaceImg').src = data.cropped_face;

  document.getElementById('gradcamImg').src = data.gradcam_overlay;

}



async function loadAuditHistory() {

  try {

    const res = await fetch('http://localhost:5000/api/history');

    const data = await res.json();

    const tbody = document.getElementById('auditTableBody');

    tbody.innerHTML = '';



    if (!data.history || data.history.length === 0) {

      tbody.innerHTML = '<tr><td colspan="5" style="text-align:center;">No verification sessions logged yet.</td></tr>';

      return;

    }



    data.history.forEach(log => {

      const row = document.createElement('tr');

      row.innerHTML = `

        <td>${log.timestamp}</td>

        <td><code>${log.model}</code></td>

        <td style="color:${log.verdict === 'Fake' ? '#ef4444' : '#10b981'}; font-weight:bold;">${log.verdict}</td>

        <td>${log.confidence}%</td>

        <td>${log.latency_ms} ms</td>

      `;

      tbody.appendChild(row);

    });

  } catch (e) {

    console.error('Audit log load failed:', e);

  }

}



loadAuditHistory();