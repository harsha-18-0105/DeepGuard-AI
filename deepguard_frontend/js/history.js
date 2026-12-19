
/* ==========================================================
       DEEPGUARD AI - ACCOUNT-WISE HISTORY CONTROLLER
       Frontend Only - No Backend Changes
========================================================== */

// HTML Elements
const searchInput = document.getElementById("searchInput");
const resultFilter = document.getElementById("resultFilter");
const sortFilter = document.getElementById("sortFilter");
const historyTable = document.getElementById("historyTable");
const noResults = document.getElementById("noResults");
const recordCount = document.getElementById("recordCount");
const menuToggle = document.getElementById("menuToggle");
const sidebar = document.getElementById("sidebar");

// Dashboard Metrics
const totalAnalyses = document.getElementById("totalAnalyses");
const authenticImages = document.getElementById("authenticImages");
const deepfakeImages = document.getElementById("deepfakeImages");
const avgConfidence = document.getElementById("avgConfidence");

// Store current account's history
let historyData = [];

/* ==========================================================
                 LOAD ACCOUNT-WISE HISTORY
========================================================== */

function loadHistory() {
    try {
        // Check login
        if (!Auth.isAuthenticated()) {
            Auth.logout();
            return;
        }

        // Get records belonging to current account
        historyData = UserHistory.getAll();

        console.log("Account-wise history loaded:", historyData);

        updateSummaryMetrics(historyData);
        renderTable(historyData);

    } catch (error) {
        console.error("History loading error:", error);

        if (recordCount) {
            recordCount.textContent = "Error loading history";
        }

        if (historyTable) {
            historyTable.innerHTML = `
                <tr>
                    <td colspan="7"
                        style="text-align:center; padding:20px; color:#ef4444;">
                        Unable to load your history.
                    </td>
                </tr>
            `;
        }
    }
}

/* ==========================================================
                 SUMMARY METRICS
========================================================== */

function updateSummaryMetrics(records) {

    const total = records.length;

    let authCount = 0;
    let fakeCount = 0;
    let confidenceSum = 0;

    records.forEach(record => {

        const verdict = (record.verdict || "").toUpperCase();

        if (
            verdict === "REAL" ||
            verdict === "AUTHENTIC"
        ) {
            authCount++;
        } else {
            fakeCount++;
        }

        confidenceSum += Number(record.confidence || 0);
    });

    if (totalAnalyses) {
        totalAnalyses.textContent = total;
    }

    if (authenticImages) {
        authenticImages.textContent = authCount;
    }

    if (deepfakeImages) {
        deepfakeImages.textContent = fakeCount;
    }

    if (avgConfidence) {
        avgConfidence.textContent =
            total > 0
                ? `${(confidenceSum / total).toFixed(1)}%`
                : "0.0%";
    }
}

/* ==========================================================
                 RENDER HISTORY TABLE
========================================================== */

function renderTable(records) {

    if (!historyTable) return;

    historyTable.innerHTML = "";

    if (records.length === 0) {

        if (recordCount) {
            recordCount.textContent = "0 Records";
        }

        if (noResults) {
            noResults.classList.add("show");
        }

        return;
    }

    if (noResults) {
        noResults.classList.remove("show");
    }

    if (recordCount) {
        recordCount.textContent = `${records.length} Records`;
    }

    records.forEach(record => {

        const tr = document.createElement("tr");

        const verdict = (record.verdict || "").toUpperCase();

        const isReal =
            verdict === "REAL" ||
            verdict === "AUTHENTIC";

        const badgeClass = isReal ? "authentic" : "deepfake";

        const badgeIcon = isReal
            ? "fa-circle-check"
            : "fa-triangle-exclamation";

        const labelText = isReal ? "Authentic" : "Deepfake";

        const filename = record.filename || "Uploaded_Image.jpg";

        const rawDate =
            record.timestamp ||
            record.frontend_saved_at ||
            record.created_at ||
            new Date().toISOString();

        const displayDate = new Date(rawDate).toLocaleString();

        // Search and filter attributes
        tr.dataset.name = filename.toLowerCase();

        tr.dataset.result = isReal ? "authentic" : "deepfake";

        tr.dataset.date = rawDate;

        // Thumbnail
        if (record.cropped_face) {

            const img = document.createElement("img");

            img.src = record.cropped_face;
            img.alt = "Analyzed image";

            img.style.width = "40px";
            img.style.height = "40px";
            img.style.borderRadius = "6px";
            img.style.objectFit = "cover";

            const td = document.createElement("td");
            td.appendChild(img);

            tr.appendChild(td);

        } else {

            const td = document.createElement("td");

            td.innerHTML =
                '<div class="history-image"><i class="fa-regular fa-image"></i></div>';

            tr.appendChild(td);
        }

        // Filename
        const filenameCell = document.createElement("td");

        const filenameStrong = document.createElement("strong");

        filenameStrong.textContent = filename;

        filenameCell.appendChild(filenameStrong);

        tr.appendChild(filenameCell);

        // Verdict
        const verdictCell = document.createElement("td");

        const badge = document.createElement("span");

        badge.className = `result-badge ${badgeClass}`;

        badge.innerHTML =
            `<i class="fa-solid ${badgeIcon}"></i> ${labelText}`;

        verdictCell.appendChild(badge);

        tr.appendChild(verdictCell);

        // Confidence
        const confidenceCell = document.createElement("td");

        const confidenceStrong = document.createElement("strong");

        confidenceStrong.className = "confidence";

        confidenceStrong.textContent =
            `${Number(record.confidence || 0).toFixed(1)}%`;

        confidenceCell.appendChild(confidenceStrong);

        tr.appendChild(confidenceCell);

        // Latency
        const latencyCell = document.createElement("td");

        latencyCell.textContent = record.latency_ms
            ? `${record.latency_ms} ms`
            : "--";

        latencyCell.style.color = "#94a3b8";

        tr.appendChild(latencyCell);

        // Timestamp
        const dateCell = document.createElement("td");

        dateCell.textContent = displayDate;

        dateCell.style.fontSize = "0.85rem";
        dateCell.style.color = "#94a3b8";

        tr.appendChild(dateCell);

        // View button
        const actionCell = document.createElement("td");

        const viewButton = document.createElement("button");

        viewButton.className = "view-button";

        viewButton.innerHTML =
            'View <i class="fa-solid fa-arrow-right"></i>';

        viewButton.style.cssText =
            "padding:6px 14px; border-radius:6px; " +
            "background:#2563eb; color:#fff; border:none; " +
            "cursor:pointer; display:inline-flex; " +
            "align-items:center; gap:6px; font-weight:500;";

        viewButton.addEventListener("click", () => {
            openHistoryResult(record);
        });

        actionCell.appendChild(viewButton);

        tr.appendChild(actionCell);

        historyTable.appendChild(tr);
    });
}

/* ==========================================================
                 OPEN PREVIOUS ANALYSIS
========================================================== */

function openHistoryResult(record) {

    // Clear previous result data
    sessionStorage.removeItem("scanResult");

    sessionStorage.removeItem("originalPreview");

    const faceImg = record.cropped_face || "";

    const gradImg =
        record.gradcam_overlay ||
        record.gradcam ||
        faceImg;

    const originalImg = record.originalPreview || "";

    const verdict = (record.verdict || "").toUpperCase();

    const confidence = Number(record.confidence || 0);

    const payload = {

        verdict: record.verdict,

        confidence: confidence,

        fake_prob:
            record.fake_prob !== undefined
                ? record.fake_prob
                : (
                    verdict === "FAKE" || verdict === "MANIPULATED"
                        ? confidence
                        : 100 - confidence
                ),

        real_prob:
            record.real_prob !== undefined
                ? record.real_prob
                : (
                    verdict === "REAL" || verdict === "AUTHENTIC"
                        ? confidence
                        : 100 - confidence
                ),

        latency_ms: record.latency_ms,

        face_detected:
            record.face_detected !== undefined
                ? record.face_detected
                : true,

        cropped_face: faceImg,

        gradcam_overlay: gradImg,

        filename: record.filename
    };

    sessionStorage.setItem(
        "scanResult",
        JSON.stringify(payload)
    );

    if (originalImg) {
        sessionStorage.setItem(
            "originalPreview",
            originalImg
        );
    } else if (faceImg) {
        sessionStorage.setItem(
            "originalPreview",
            faceImg
        );
    }

    window.location.href = "result.html?from=history";
}

/* ==========================================================
                 SEARCH AND FILTER
========================================================== */

function filterHistory() {

    const searchTerm = searchInput
        ? searchInput.value.toLowerCase().trim()
        : "";

    const selectedResult = resultFilter
        ? resultFilter.value
        : "all";

    let filteredRecords = historyData.filter(record => {

        const filename = (
            record.filename || ""
        ).toLowerCase();

        const verdict = (
            record.verdict || ""
        ).toUpperCase();

        const isReal =
            verdict === "REAL" ||
            verdict === "AUTHENTIC";

        const result = isReal ? "authentic" : "deepfake";

        const matchesSearch =
            filename.includes(searchTerm);

        const matchesResult =
            selectedResult === "all" ||
            selectedResult === result;

        return matchesSearch && matchesResult;
    });

    // Sorting
    const sortOrder = sortFilter
        ? sortFilter.value
        : "newest";

    filteredRecords.sort((a, b) => {

        const dateA = new Date(
            a.timestamp || a.frontend_saved_at || a.created_at || 0
        ).getTime();

        const dateB = new Date(
            b.timestamp || b.frontend_saved_at || b.created_at || 0
        ).getTime();

        return sortOrder === "newest"
            ? dateB - dateA
            : dateA - dateB;
    });

    renderTable(filteredRecords);
}

/* ==========================================================
                 EVENT LISTENERS
========================================================== */

if (searchInput) {
    searchInput.addEventListener("input", filterHistory);
}

if (resultFilter) {
    resultFilter.addEventListener("change", filterHistory);
}

if (sortFilter) {
    sortFilter.addEventListener("change", filterHistory);
}

/* ==========================================================
                 SIDEBAR
========================================================== */

if (menuToggle && sidebar) {

    menuToggle.addEventListener("click", () => {

        sidebar.classList.toggle("open");

    });
}

/* ==========================================================
                 INITIAL LOAD
========================================================== */

document.addEventListener("DOMContentLoaded", loadHistory);
