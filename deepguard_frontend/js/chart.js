/* ==========================================================
            DEEPGUARD AI LIVE METRICS & CHARTS
========================================================== */

const API_BASE = "http://127.0.0.1:5000";

let ratioChartInstance = null;
let activityChartInstance = null;

/**
 * Initializes metrics, charts, and recent records table from SQLite history.
 */
async function initDashboardCharts() {
    try {
        const response = await fetch(`${API_BASE}/api/history`);
        if (!response.ok) {
            throw new Error(`Failed to fetch audit records: ${response.status}`);
        }

        const data = await response.json();
        const records = Array.isArray(data) ? data : (data.history || []);

        processAndRenderCharts(records);
        renderRecentAnalysisTable(records);
    } catch (err) {
        console.warn("[DeepGuard Charts] Could not load live telemetry, rendering empty states:", err);
        processAndRenderCharts([]);
    }
}

/**
 * Parses history records to calculate counts and render visualizations.
 */
function processAndRenderCharts(records) {
    let authenticCount = 0;
    let deepfakeCount = 0;
    const scansPerDay = {};

    records.forEach(r => {
        const verdict = (r.verdict || "").toUpperCase();
        if (verdict === "REAL" || verdict === "AUTHENTIC") {
            authenticCount++;
        } else {
            deepfakeCount++;
        }

        // Aggregate daily scans (e.g., 'Sep 25')
        const dateStr = r.timestamp 
            ? new Date(r.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
            : "Recent";
        
        scansPerDay[dateStr] = (scansPerDay[dateStr] || 0) + 1;
    });

    // 1. Sync Top Metric Cards
    const totalEl = document.getElementById("totalScans");
    const authEl = document.getElementById("authenticCount");
    const fakeEl = document.getElementById("deepfakeCount");

    if (totalEl) totalEl.textContent = records.length;
    if (authEl) authEl.textContent = authenticCount;
    if (fakeEl) fakeEl.textContent = deepfakeCount;

    // 2. Render Both Charts
    renderRatioDoughnut(authenticCount, deepfakeCount);
    renderActivityBarChart(scansPerDay);
}

/**
 * 1. Doughnut Chart: Authentic vs. Manipulated Ratio
 */
function renderRatioDoughnut(authCount, fakeCount) {
    const canvas = document.getElementById("ratioChart") || document.getElementById("distributionChart");
    if (!canvas) return;

    if (ratioChartInstance) {
        ratioChartInstance.destroy();
    }

    const hasData = (authCount + fakeCount) > 0;
    const chartData = hasData ? [authCount, fakeCount] : [1, 0];
    const chartColors = hasData ? ["#10b981", "#ef4444"] : ["#334155", "#1e293b"];

    ratioChartInstance = new Chart(canvas, {
        type: "doughnut",
        data: {
            labels: hasData ? ["Authentic", "Deepfake"] : ["No Telemetry", ""],
            datasets: [{
                data: chartData,
                backgroundColor: chartColors,
                borderColor: "#0f172a",
                borderWidth: 2,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: "bottom",
                    labels: {
                        color: "#94a3b8",
                        font: { family: "Poppins, sans-serif", size: 12 },
                        padding: 16
                    }
                },
                tooltip: {
                    enabled: hasData,
                    callbacks: {
                        label: function(context) {
                            const val = context.raw || 0;
                            const total = authCount + fakeCount;
                            const pct = total > 0 ? ((val / total) * 100).toFixed(1) : 0;
                            return ` ${context.label}: ${val} (${pct}%)`;
                        }
                    }
                }
            },
            cutout: "75%"
        }
    });
}

/**
 * 2. Activity Bar Chart: Daily Workload (Handles single-day scans cleanly)
 */
function renderActivityBarChart(scansMap) {
    const canvas = document.getElementById("activityChart") || document.getElementById("timelineChart");
    if (!canvas) return;

    if (activityChartInstance) {
        activityChartInstance.destroy();
    }

    const labels = Object.keys(scansMap).length > 0 ? Object.keys(scansMap) : ["No Scans"];
    const values = Object.keys(scansMap).length > 0 ? Object.values(scansMap) : [0];

    activityChartInstance = new Chart(canvas, {
        type: "bar",
        data: {
            labels: labels,
            datasets: [{
                label: "Analyses Performed",
                data: values,
                backgroundColor: "rgba(59, 130, 246, 0.4)",
                borderColor: "#3b82f6",
                borderWidth: 2,
                borderRadius: 8,
                borderSkipped: false,
                maxBarThickness: 45
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: {
                    grid: { color: "rgba(148, 163, 184, 0.08)" },
                    ticks: { color: "#94a3b8", font: { family: "Poppins, sans-serif", size: 11 } }
                },
                y: {
                    beginAtZero: true,
                    grid: { color: "rgba(148, 163, 184, 0.08)" },
                    ticks: {
                        color: "#94a3b8",
                        stepSize: 1,
                        precision: 0,
                        font: { family: "Poppins, sans-serif", size: 11 }
                    }
                }
            },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: "#1e293b",
                    titleColor: "#f8fafc",
                    bodyColor: "#94a3b8",
                    borderColor: "rgba(255, 255, 255, 0.1)",
                    borderWidth: 1,
                    callbacks: {
                        label: (ctx) => ` Analyses: ${ctx.raw}`
                    }
                }
            }
        }
    });
}

/**
 * 3. Populates the Recent Analysis Table on dashboard.html
 */
function renderRecentAnalysisTable(records) {
    const tableBody = document.getElementById("recentTable");
    if (!tableBody) return;

    if (!records || records.length === 0) {
        tableBody.innerHTML = `
            <tr class="empty-row">
                <td colspan="5">
                    <div class="empty-state">
                        <i class="fa-regular fa-folder-open"></i>
                        <h3>No analysis yet</h3>
                        <p>Upload an image to begin your first verification.</p>
                    </div>
                </td>
            </tr>`;
        return;
    }

    // Display the 5 most recent records
    const latestFive = records.slice(0, 5);

    tableBody.innerHTML = latestFive.map(row => {
        const isAuth = (row.verdict || "").toUpperCase() === "AUTHENTIC" || (row.verdict || "").toUpperCase() === "REAL";
        const badgeColor = isAuth ? "#10b981" : "#ef4444";
        const badgeBg = isAuth ? "rgba(16, 185, 129, 0.15)" : "rgba(239, 68, 68, 0.15)";
        const label = isAuth ? "AUTHENTIC" : "MANIPULATED";

        const formattedDate = row.timestamp 
            ? new Date(row.timestamp).toLocaleDateString(undefined, { 
                month: 'short', 
                day: 'numeric', 
                hour: '2-digit', 
                minute: '2-digit' 
              })
            : "N/A";

        const thumbSrc = row.cropped_face || "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40' fill='%2364748b'><rect width='40' height='40'/></svg>";

        return `
            <tr style="border-bottom: 1px solid rgba(255, 255, 255, 0.05); transition: background 0.2s ease;">
                <td style="padding: 12px 16px;">
                    <img src="${thumbSrc}" 
                         alt="thumbnail" 
                         style="width: 38px; height: 38px; border-radius: 8px; object-fit: cover; border: 1px solid rgba(255, 255, 255, 0.1);" 
                         onerror="this.src='data:image/svg+xml;utf8,<svg xmlns=\\'http://www.w3.org/2000/svg\\' width=\\'38\\' height=\\'38\\' fill=\\'%23334155\\'><rect width=\\'38\\' height=\\'38\\'/></svg>'">
                </td>
                <td style="padding: 12px 16px; color: #f8fafc; font-weight: 500; font-size: 0.88rem;">
                    ${row.filename || "Uploaded_Image.jpg"}
                </td>
                <td style="padding: 12px 16px;">
                    <span style="display: inline-block; padding: 4px 10px; border-radius: 20px; font-size: 0.75rem; font-weight: 600; color: ${badgeColor}; background: ${badgeBg}; border: 1px solid ${badgeColor}33;">
                        ${label}
                    </span>
                </td>
                <td style="padding: 12px 16px; color: #94a3b8; font-weight: 600; font-size: 0.88rem;">
                    ${row.confidence ? Number(row.confidence).toFixed(1) : "0.0"}%
                </td>
                <td style="padding: 12px 16px; color: #64748b; font-size: 0.82rem;">
                    ${formattedDate}
                </td>
            </tr>
        `;
    }).join("");
}

// Auto-run when the DOM is ready
document.addEventListener("DOMContentLoaded", initDashboardCharts);