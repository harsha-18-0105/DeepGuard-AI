/**
 * DeepGuard AI - Authentication & Access Control System
 * Provides unified session management, route protection, and UI synchronization.
 */

const Auth = {
    USER_KEY: "deepguard_user",
    TOKEN_KEY: "deepguard_token",

    /**
     * Resolves the backend API base URL.
     */
    getApiBase() {
        if (window.location.protocol.startsWith("http") && window.location.port === "5000") {
            return "";
        }
        return "http://127.0.0.1:5000";
    },

    /**
     * Retrieves currently stored user profile from storage.
     */
    getUser() {
        try {
            const raw = localStorage.getItem(this.USER_KEY) || sessionStorage.getItem(this.USER_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (e) {
            console.error("Error reading stored user:", e);
            return null;
        }
    },

    /**
     * Retrieves stored authentication token.
     */
    getToken() {
        return localStorage.getItem(this.TOKEN_KEY) || sessionStorage.getItem(this.TOKEN_KEY);
    },

    /**
     * Checks if a user session is active.
     */
    isAuthenticated() {
        return Boolean(this.getUser() && this.getToken());
    },

    /**
     * Persists user session into localStorage (if rememberMe) or sessionStorage.
     */
    setSession(user, token, rememberMe = true) {
        const primaryStorage = rememberMe ? localStorage : sessionStorage;
        const fallbackStorage = rememberMe ? sessionStorage : localStorage;

        // Clear opposite storage to avoid mismatched stale sessions
        fallbackStorage.removeItem(this.USER_KEY);
        fallbackStorage.removeItem(this.TOKEN_KEY);

        primaryStorage.setItem(this.USER_KEY, JSON.stringify(user));
        primaryStorage.setItem(this.TOKEN_KEY, token);
    },

    /**
     * Clears session and redirects to login page.
     */
    logout() {
        localStorage.removeItem(this.USER_KEY);
        localStorage.removeItem(this.TOKEN_KEY);
        sessionStorage.removeItem(this.USER_KEY);
        sessionStorage.removeItem(this.TOKEN_KEY);
        sessionStorage.removeItem("scanResult");
        sessionStorage.removeItem("originalPreview");
        
        window.location.href = "login.html?logged_out=1";
    },

    /**
     * Guard for protected pages (e.g. dashboard.html, upload.html, history.html).
     * If user is not authenticated, redirects them to login.html.
     */
    requireAuth() {
        if (!this.isAuthenticated()) {
            const page = window.location.pathname.split("/").pop() || "dashboard.html";
            window.location.replace(`login.html?redirect=${encodeURIComponent(page)}&auth_required=1`);
            return false;
        }
        return true;
    },

    /**
     * Guard for public auth pages (login.html, register.html).
     * If user is already logged in, redirects them straight to the dashboard.
     */
    redirectIfAuthenticated(defaultPage = "dashboard.html") {
        if (this.isAuthenticated()) {
            const params = new URLSearchParams(window.location.search);
            const redirect = params.get("redirect") || defaultPage;
            window.location.replace(redirect);
            return true;
        }
        return false;
    },

    /**
     * Updates header user display, names, avatars, and wires up logout buttons.
     */
    updateUserUI() {
        const user = this.getUser();
        if (!user) return;

        // Update username elements across dashboard & pages
        document.querySelectorAll(".user-name-display, .user-details strong, #userNameDisplay").forEach(el => {
            el.textContent = user.name || "User";
        });

        // Update user email or status
        document.querySelectorAll(".user-email-display, .user-details small, #userEmailDisplay").forEach(el => {
            el.textContent = user.email || "Active User";
        });

        // Welcome greeting banner update (e.g., Welcome to DeepGuard AI -> Welcome back, John!)
        const welcomeSpan = document.querySelector(".welcome-section h1 span");
        if (welcomeSpan && user.name) {
            const firstName = user.name.split(" ")[0];
            welcomeSpan.textContent = `${firstName}!`;
        }

        // Attach logout event to all logout links / buttons
        document.querySelectorAll(".logout-link, #logoutBtn, .btn-logout").forEach(btn => {
            btn.onclick = (e) => {
                e.preventDefault();
                Auth.logout();
            };
        });
    }
};

// Auto-run UI sync on DOM readiness if user is logged in
document.addEventListener("DOMContentLoaded", () => {
    if (Auth.isAuthenticated()) {
        Auth.updateUserUI();
    }
});
