/* ==========================================================
      DEEPGUARD AI UPLOAD HANDLER (Error-Free Standalone)
========================================================== */

const BACKEND_URL = "http://127.0.0.1:5000";

let targetFile = null;

document.addEventListener("DOMContentLoaded", () => {
    const dropZone = document.getElementById("dropZone");
    const fileSelector = document.getElementById("fileSelector");
    const browseBtn = document.getElementById("browseBtn");
    const placeholder = document.getElementById("uploadPlaceholder");
    const previewContainer = document.getElementById("previewContainer");
    const previewDisplay = document.getElementById("previewDisplay");
    const fileNameDisplay = document.getElementById("fileNameDisplay");
    const fileSizeDisplay = document.getElementById("fileSizeDisplay");
    const clearFileBtn = document.getElementById("clearFileBtn");
    const startVerifyBtn = document.getElementById("startVerifyBtn");

    if (!dropZone || !fileSelector) return;

    // Trigger File Picker
    browseBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        fileSelector.click();
    });

    dropZone.addEventListener("click", (e) => {
        if (!targetFile) fileSelector.click();
    });

    fileSelector.addEventListener("change", (e) => {
        if (e.target.files && e.target.files[0]) {
            loadFile(e.target.files[0]);
        }
    });

    // Drag & Drop
    dropZone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropZone.style.borderColor = "#818cf8";
        dropZone.style.backgroundColor = "rgba(99, 102, 241, 0.1)";
    });

    ["dragleave", "dragend"].forEach(evt => {
        dropZone.addEventListener(evt, () => {
            dropZone.style.borderColor = "rgba(99, 102, 241, 0.4)";
            dropZone.style.backgroundColor = "rgba(15, 23, 42, 0.5)";
        });
    });

    dropZone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropZone.style.borderColor = "rgba(99, 102, 241, 0.4)";
        dropZone.style.backgroundColor = "rgba(15, 23, 42, 0.5)";
        if (e.dataTransfer.files && e.dataTransfer.files[0]) {
            loadFile(e.dataTransfer.files[0]);
        }
    });

    // Reset / Clear
    clearFileBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        resetUpload();
    });

    function loadFile(file) {
        const validTypes = ["image/jpeg", "image/png", "image/webp"];
        if (!validTypes.includes(file.type)) {
            alert("Please choose a valid JPG, PNG, or WEBP image.");
            return;
        }

        if (file.size > 10 * 1024 * 1024) {
            alert("File is too large. Max size is 10 MB.");
            return;
        }

        targetFile = file;

        const reader = new FileReader();
        reader.onload = (ev) => {
            previewDisplay.src = ev.target.result;
            fileNameDisplay.textContent = file.name;
            fileSizeDisplay.textContent = `${(file.size / 1024).toFixed(1)} KB`;

            placeholder.style.display = "none";
            previewContainer.style.display = "flex";

            startVerifyBtn.disabled = false;
            startVerifyBtn.style.opacity = "1";
            startVerifyBtn.style.cursor = "pointer";
        };
        reader.readAsDataURL(file);
    }

    function resetUpload() {
        targetFile = null;
        fileSelector.value = "";
        previewDisplay.src = "";
        placeholder.style.display = "block";
        previewContainer.style.display = "none";

        startVerifyBtn.disabled = true;
        startVerifyBtn.style.opacity = "0.6";
        startVerifyBtn.style.cursor = "not-allowed";
    }

    // Submit Verification Request
    startVerifyBtn.addEventListener("click", async () => {
        if (!targetFile) return;

        const originalText = startVerifyBtn.innerHTML;
        startVerifyBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Running Analysis...';
        startVerifyBtn.disabled = true;

        const formData = new FormData();
        formData.append("file", targetFile);
        formData.append("model", "efficientnet");

        try {
            const res = await fetch(`${BACKEND_URL}/api/verify`, {
                method: "POST",
                body: formData
            });

            if (!res.ok) {
                const errData = await res.json().catch(() => ({}));
                throw new Error(errData.error || `Server responded with ${res.status}`);
            }

            const scanData = await res.json();
            
            // Save result to sessionStorage so result.html reads it
           const savedRecord = UserHistory.save(scanData);

sessionStorage.setItem(
    "scanResult",
    JSON.stringify(savedRecord)
);

            // Redirect to result view
            window.location.href = "result.html";

        } catch (error) {
            console.error("Analysis failed:", error);
            alert(`Analysis failed: ${error.message}`);
            startVerifyBtn.innerHTML = originalText;
            startVerifyBtn.disabled = false;
        }
    });
});