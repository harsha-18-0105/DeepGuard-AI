/* ==========================================================
                DEEPGUARD AI DASHBOARD
========================================================== */

/* ==========================================================
                    ELEMENTS
========================================================== */
const uploadArea = document.getElementById("uploadArea");
const uploadPlaceholder = document.getElementById("uploadPlaceholder");
const imageInput = document.getElementById("imageInput");
const chooseButton = document.getElementById("chooseButton");
const imagePreview = document.getElementById("imagePreview");
const previewImage = document.getElementById("previewImage");
const fileName = document.getElementById("fileName");
const fileSize = document.getElementById("fileSize");
const removeImage = document.getElementById("removeImage");
const analyzeButton = document.getElementById("analyzeButton");
const menuToggle = document.getElementById("menuToggle");
const sidebar = document.getElementById("sidebar");

// Track current selected file object and its raw base64 data
let currentFile = null;
let currentBase64 = null;

// Backend API configuration
const BACKEND_URL = "http://127.0.0.1:5000";

/* ==========================================================
                    OPEN FILE SELECTOR
========================================================== */
if (chooseButton) {
    chooseButton.addEventListener("click", function(event){
        event.stopPropagation();
        imageInput.click();
    });
}

if (uploadArea) {
    uploadArea.addEventListener("click", function(){
        if(!imagePreview.classList.contains("show")){
            imageInput.click();
        }
    });
}

/* ==========================================================
                    FILE SELECTED
========================================================== */
if (imageInput) {
    imageInput.addEventListener("change", function(){
        if(this.files.length > 0){
            handleFile(this.files[0]);
        }
    });
}

/* ==========================================================
                    HANDLE FILE
========================================================== */
function handleFile(file){
    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if(!allowedTypes.includes(file.type)){
        alert("Please upload a JPG, PNG or WEBP image.");
        imageInput.value = "";
        currentFile = null;
        currentBase64 = null;
        return;
    }

    const maxSize = 10 * 1024 * 1024;
    if(file.size > maxSize){
        alert("Image size must be less than 10 MB.");
        imageInput.value = "";
        currentFile = null;
        currentBase64 = null;
        return;
    }

    currentFile = file;

    const reader = new FileReader();
    reader.onload = function(event){
        currentBase64 = event.target.result;
        previewImage.src = currentBase64;
        fileName.textContent = file.name;
        fileSize.textContent = formatFileSize(file.size);
        uploadPlaceholder.style.display = "none";
        imagePreview.classList.add("show");
        analyzeButton.disabled = false;
    };
    reader.readAsDataURL(file);
}

/* ==========================================================
                    FORMAT FILE SIZE
========================================================== */
function formatFileSize(bytes){
    if(bytes < 1024){
        return bytes + " Bytes";
    }
    if(bytes < 1024 * 1024){
        return (bytes / 1024).toFixed(1) + " KB";
    }
    return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

/* ==========================================================
                    REMOVE IMAGE
========================================================== */
if (removeImage) {
    removeImage.addEventListener("click", function(event){
        event.stopPropagation();
        imageInput.value = "";
        currentFile = null;
        currentBase64 = null;
        previewImage.src = "";
        fileName.textContent = "";
        fileSize.textContent = "";
        imagePreview.classList.remove("show");
        uploadPlaceholder.style.display = "block";
        analyzeButton.disabled = true;
    });
}

/* ==========================================================
                    DRAG & DROP
========================================================== */
if (uploadArea) {
    uploadArea.addEventListener("dragover", function(event){
        event.preventDefault();
        uploadArea.classList.add("dragging");
    });

    uploadArea.addEventListener("dragleave", function(){
        uploadArea.classList.remove("dragging");
    });

    uploadArea.addEventListener("drop", function(event){
        event.preventDefault();
        uploadArea.classList.remove("dragging");
        const files = event.dataTransfer.files;
        if(files.length > 0){
            handleFile(files[0]);
        }
    });
}

/* ==========================================================
          ANALYZE BUTTON (CONNECTED TO FLASK /api/verify)
========================================================== */
if (analyzeButton) {
    analyzeButton.addEventListener("click", async function(){
        if(this.disabled || !currentFile){
            return;
        }

        const originalText = analyzeButton.innerText;
        analyzeButton.innerText = "Analyzing Artifacts...";
        analyzeButton.disabled = true;

        const formData = new FormData();
        formData.append("file", currentFile);

        try {
            const response = await fetch(`${BACKEND_URL}/api/verify`, {
                method: "POST",
                body: formData
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.error || `Server responded with ${response.status}`);
            }

            const resultData = await response.json();
            // Save analysis for the currently logged-in account
UserHistory.save({
    ...resultData,
    filename: currentFile.name,
    originalPreview: currentBase64
});

           
/* Save scan result without storing the large image in sessionStorage. */
try {
    sessionStorage.setItem("originalPreview", currentBase64);
} catch (storageError) {
    console.warn(
        "Original preview is too large for sessionStorage.",
        storageError
    );
    sessionStorage.removeItem("originalPreview");
}

try {
    sessionStorage.setItem(
        "scanResult",
        JSON.stringify(resultData)
    );
} catch (storageError) {
    console.error("Unable to save scan result:", storageError);
    alert("The scan completed, but the result could not be saved in browser storage.");
    analyzeButton.innerText = originalText;
    analyzeButton.disabled = false;
    return;
}

// Redirect to result page
window.location.href = "result.html";

        } catch (error) {
            console.error("Forensic scan error:", error);
            alert(`Scan Failed: ${error.message}. Make sure the backend app.py is running on port 5000.`);
            analyzeButton.innerText = originalText;
            analyzeButton.disabled = false;
        }
    });
}

/* ==========================================================
                    MOBILE SIDEBAR
========================================================== */
if (menuToggle && sidebar) {
    menuToggle.addEventListener("click", function(){
        sidebar.classList.toggle("open");
    });
}