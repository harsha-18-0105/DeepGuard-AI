/* ==========================================================
                    DEEPGUARD AI LOGIN
========================================================== */

document.addEventListener("DOMContentLoaded", () => {
    if (typeof Auth === "undefined") {
        console.error("auth.js is not loaded.");
        return;
    }

    const loginForm = document.getElementById("loginForm");
    const email = document.getElementById("email");
    const password = document.getElementById("password");
    const togglePassword = document.getElementById("togglePassword");

    if (!loginForm) return;

    // Show/hide password.
    if (togglePassword && password) {
        togglePassword.addEventListener("click", () => {
            const showPassword = password.type === "password";
            password.type = showPassword ? "text" : "password";

            togglePassword.innerHTML = showPassword
                ? '<i class="fa-regular fa-eye-slash"></i>'
                : '<i class="fa-regular fa-eye"></i>';
        });
    }

    loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        const emailValue = email.value.trim();
        const passwordValue = password.value;

        if (!emailValue || !passwordValue) {
            alert("Please enter your email and password.");
            return;
        }

        const submitButton =
            loginForm.querySelector('button[type="submit"]');

        const originalButtonHTML = submitButton
            ? submitButton.innerHTML
            : "";

        if (submitButton) {
            submitButton.disabled = true;
            submitButton.innerHTML = "Signing in...";
        }

        try {
            const response = await fetch(
                `${Auth.getApiBase()}/api/auth/login`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        email: emailValue,
                        password: passwordValue
                    })
                }
            );

            const data = await response.json();

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Invalid email or password."
                );
            }

            if (!data.user || !data.token) {
                throw new Error(
                    "Login succeeded, but session data is missing."
                );
            }

            // Save the session using your existing auth.js.
            Auth.setSession(data.user, data.token, true);

            alert(`Welcome, ${data.user.name || "User"}!`);

            // Open dashboard after successful login.
            window.location.replace("dashboard.html");

        } catch (error) {
            console.error("Login error:", error);

            alert(
                error.message ||
                "Unable to log in. Check whether the backend is running."
            );
        } finally {
            if (submitButton) {
                submitButton.disabled = false;
                submitButton.innerHTML = originalButtonHTML;
            }
        }
    });
});