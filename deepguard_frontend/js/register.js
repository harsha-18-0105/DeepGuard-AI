
/* ==========================================================
              DEEPGUARD AI REGISTRATION
========================================================== */

document.addEventListener("DOMContentLoaded", () => {

    // Check whether auth.js is loaded.
    if (typeof Auth === "undefined") {
        console.error(
            "auth.js is not loaded. Check the script order in register.html."
        );
        alert("Authentication system failed to load. Please refresh.");
        return;
    }

    const registerForm = document.getElementById("registerForm");
    const fullName = document.getElementById("fullName");
    const email = document.getElementById("email");
    const password = document.getElementById("password");
    const confirmPassword = document.getElementById("confirmPassword");

    const togglePassword = document.getElementById("togglePassword");
    const toggleConfirmPassword =
        document.getElementById("toggleConfirmPassword");

    if (
        !registerForm ||
        !fullName ||
        !email ||
        !password ||
        !confirmPassword
    ) {
        console.error("One or more registration form elements are missing.");
        return;
    }

    // Show or hide password.
    function setupPasswordToggle(button, input) {
        if (!button || !input) return;

        button.addEventListener("click", (event) => {
            event.preventDefault();

            const showPassword = input.type === "password";
            input.type = showPassword ? "text" : "password";

            button.innerHTML = showPassword
                ? '<i class="fa-regular fa-eye-slash"></i>'
                : '<i class="fa-regular fa-eye"></i>';
        });
    }

    setupPasswordToggle(togglePassword, password);
    setupPasswordToggle(toggleConfirmPassword, confirmPassword);

    // Prevent accidental duplicate form submissions.
    let isSubmitting = false;

    registerForm.addEventListener("submit", async (event) => {
        event.preventDefault();

        if (isSubmitting) return;

        const nameValue = fullName.value.trim();
        const emailValue = email.value.trim();
        const passwordValue = password.value;
        const confirmPasswordValue = confirmPassword.value;

        // Validate required fields.
        if (
            !nameValue ||
            !emailValue ||
            !passwordValue ||
            !confirmPasswordValue
        ) {
            alert("Please fill in all fields.");
            return;
        }

        // Basic email validation.
        const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

        if (!emailPattern.test(emailValue)) {
            alert("Please enter a valid email address.");
            email.focus();
            return;
        }

        // Validate password length.
        if (passwordValue.length < 6) {
            alert("Password must contain at least 6 characters.");
            password.focus();
            return;
        }

        // Confirm password.
        if (passwordValue !== confirmPasswordValue) {
            alert("Passwords do not match.");
            confirmPassword.focus();
            return;
        }

        const submitButton = registerForm.querySelector(
            'button[type="submit"], input[type="submit"]'
        );

        const originalButtonHTML = submitButton
            ? submitButton.innerHTML
            : "";

        isSubmitting = true;

        if (submitButton) {
            submitButton.disabled = true;

            if (submitButton.tagName === "INPUT") {
                submitButton.value = "Creating account...";
            } else {
                submitButton.textContent = "Creating account...";
            }
        }

        try {
            // Always send registration requests to the Flask backend.
            const apiBase = "http://127.0.0.1:5000";

            const response = await fetch(
                `${apiBase}/api/auth/register`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json"
                    },
                    body: JSON.stringify({
                        name: nameValue,
                        email: emailValue,
                        password: passwordValue
                    })
                }
            );

            // Handle non-JSON responses safely.
            let data;

            try {
                data = await response.json();
            } catch {
                throw new Error(
                    "The server returned an invalid response. Please check the backend."
                );
            }

            if (!response.ok || !data.success) {
                throw new Error(
                    data.message || "Registration failed. Please try again."
                );
            }

            if (!data.user || !data.token) {
                throw new Error(
                    "Account creation response is missing user or session information."
                );
            }

            // Save the logged-in session.
            Auth.setSession(data.user, data.token, true);

            // Verify that the session was saved.
            if (!Auth.isAuthenticated()) {
                throw new Error(
                    "Account created, but the login session could not be saved."
                );
            }

            alert("Account created successfully!");

            // Redirect to the Flask-served dashboard.
            // This works whether registration was opened on port 5000 or 5500.
            window.location.replace(
                `${apiBase}/dashboard.html`
            );

        } catch (error) {
            console.error("Registration error:", error);

            if (error instanceof TypeError) {
                alert(
                    "Cannot connect to the backend. Make sure Flask is running at http://127.0.0.1:5000."
                );
            } else {
                alert(error.message || "Registration failed. Please try again.");
            }

        } finally {
            isSubmitting = false;

            if (submitButton) {
                submitButton.disabled = false;

                if (submitButton.tagName === "INPUT") {
                    submitButton.value = originalButtonHTML;
                } else {
                    submitButton.innerHTML = originalButtonHTML;
                }
            }
        }
    });
});
