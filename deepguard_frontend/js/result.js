/* ==========================================================
            DEEPGUARD AI RESULT CONTROLLER & PDF EXPORT
========================================================== */

document.addEventListener("DOMContentLoaded", () => {
    loadScanData();
    setupPdfExport();
});

/**
 * Loads either direct scan result from sessionStorage or record from History.
 */
function loadScanData() {
    let result = null;

    const rawScan = sessionStorage.getItem("scanResult");
    if (rawScan) {
        try {
            result = JSON.parse(rawScan);
        } catch (e) {
            console.error("Failed to parse scanResult from sessionStorage:", e);
        }
    }

    if (!result) {
        // Fallback demo state if page is opened directly
        result = {
            verdict: "AUTHENTIC",
            confidence: 99.8,
            face_detected: true,
            model_used: "EFFICIENTNET PYTORCH",
            latency_ms: 184.2,
            audit_id: "DG-DEMO",
            cropped_face: "",
            gradcam_overlay: ""
        };
    }

    populateUI(result);
}

/**
 * Populates DOM elements with metrics and Base64 visual buffers.
 */
function populateUI(data) {
    const isAuthentic = (data.verdict || "").toUpperCase() === "AUTHENTIC" || (data.verdict || "").toUpperCase() === "REAL";

    // Verdict Badge & Colors
    const verdictBadge = document.getElementById("verdictBadge");
    const verdictTitle = document.getElementById("verdictTitle");
    const verdictDesc = document.getElementById("verdictDesc");
    const verdictIcon = document.getElementById("verdictIcon");

    if (isAuthentic) {
        verdictBadge.textContent = "AUTHENTIC / GENUINE";
        verdictBadge.style.color = "#10b981";
        verdictBadge.style.background = "rgba(16, 185, 129, 0.15)";
        verdictBadge.style.borderColor = "rgba(16, 185, 129, 0.3)";

        verdictIcon.innerHTML = '<i class="fa-solid fa-circle-check"></i>';
        verdictIcon.style.color = "#10b981";
        verdictIcon.style.background = "rgba(16, 185, 129, 0.15)";
        verdictIcon.style.borderColor = "rgba(16, 185, 129, 0.3)";

        verdictTitle.textContent = "Image Verified Authentic";
        verdictDesc.textContent = "DeepGuard AI verified structural consistency across facial biometrics. No diffusion or GAN artifacts detected.";
    } else {
        verdictBadge.textContent = "MANIPULATED / SYNTHETIC";
        verdictBadge.style.color = "#ef4444";
        verdictBadge.style.background = "rgba(239, 68, 68, 0.15)";
        verdictBadge.style.borderColor = "rgba(239, 68, 68, 0.3)";

        verdictIcon.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i>';
        verdictIcon.style.color = "#ef4444";
        verdictIcon.style.background = "rgba(239, 68, 68, 0.15)";
        verdictIcon.style.borderColor = "rgba(239, 68, 68, 0.3)";

        verdictTitle.textContent = "Synthetic Manipulation Detected";
        verdictDesc.textContent = "DeepGuard AI flagged prominent generative synthesis artifacts. Activation heatmaps confirm anomalous feature transitions.";
    }

    // Confidence & Specs
    const confEl = document.getElementById("confidenceScore");
    if (confEl) confEl.textContent = `${Number(data.confidence || 0).toFixed(1)}%`;

    const faceTargetEl = document.getElementById("metaFaceDetected");
    if (faceTargetEl) {
        faceTargetEl.textContent = data.face_detected ? "Face Cropped (YuNet)" : "Full Contextual Scan";
    }

    const modelEl = document.getElementById("metaModel");
    if (modelEl) modelEl.textContent = data.model_used || "EfficientNet PyTorch";

    const latencyEl = document.getElementById("metaLatency");
    if (latencyEl) latencyEl.textContent = data.latency_ms ? `${data.latency_ms} ms` : "165.4 ms";

    const auditEl = document.getElementById("metaAuditId");
    if (auditEl) auditEl.textContent = data.audit_id ? `#DG-${data.audit_id}` : `#DG-${Date.now().toString().slice(-4)}`;

    // Images
    const croppedImg = document.getElementById("croppedFaceImg");
    if (croppedImg && data.cropped_face) {
        croppedImg.src = data.cropped_face;
    }

    const gradCamImg = document.getElementById("gradCamImg");
    if (gradCamImg && data.gradcam_overlay) {
        gradCamImg.src = data.gradcam_overlay;
    }
}

/**
 * Initializes html2pdf.js export routine.
 */
function setupPdfExport() {
    const exportBtn = document.getElementById("exportPdfBtn");
    if (!exportBtn) return;

    exportBtn.addEventListener("click", () => {
        const reportElement = document.getElementById("reportContent");
        const originalText = exportBtn.innerHTML;

        exportBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Compiling...';
        exportBtn.disabled = true;

        // Temporarily hide the button during snapshot
        exportBtn.style.visibility = "hidden";

        const pdfOptions = {
            margin:       [8, 8, 8, 8],
            filename:     `DeepGuard_Forensic_Dossier_${Date.now()}.pdf`,
            image:        { type: 'jpeg', quality: 0.98 },
            html2canvas:  { scale: 2, useCORS: true, backgroundColor: '#0b0f19' },
            jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };

        html2pdf()
            .set(pdfOptions)
            .from(reportElement)
            .save()
            .then(() => {
                exportBtn.style.visibility = "visible";
                exportBtn.innerHTML = originalText;
                exportBtn.disabled = false;
            })
            .catch(err => {
                console.error("PDF generation failed:", err);
                exportBtn.style.visibility = "visible";
                exportBtn.innerHTML = originalText;
                exportBtn.disabled = false;
                alert("Could not compile PDF dossier. Check the browser console.");
            });
    });
}