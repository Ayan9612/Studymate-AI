// ==============================
// REGISTER
// ==============================

const registerForm = document.getElementById("registerForm");

if (registerForm) {

    const registerBtn = document.getElementById("registerBtn");
    const registerError = document.getElementById("registerError");
    const password = document.getElementById("regPassword");
    const confirmPassword = document.getElementById("regConfirmPassword");


    registerForm.addEventListener("submit", async (e) => {

        e.preventDefault();

        registerError.textContent = "";

        password.classList.remove("input-error");
        confirmPassword.classList.remove("input-error");


        // Check passwords
        if (password.value !== confirmPassword.value) {

            registerError.textContent = "Passwords do not match.";

            confirmPassword.classList.add("input-error");

            return;
        }


        const fd = new FormData(registerForm);

        const payload = {
            full_name: fd.get("full_name"),
            email: fd.get("email"),
            password: fd.get("password"),
        };


        registerBtn.disabled = true;
        registerBtn.textContent = "Creating account...";


        try {

            const res = await fetch("/api/register", {
                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(payload),
            });


            const data = await res.json();


            if (!res.ok) {

                registerError.textContent =
                    data.error || "Registration failed.";


                if (res.status === 409) {

                    const emailInput = registerForm.querySelector(
                        'input[name="email"]'
                    );

                    emailInput.classList.add("input-error");
                }

                return;
            }


            // Registration successful
            window.location.href = "/login";


        } catch (err) {

            console.error("Registration error:", err);

            registerError.textContent =
                "Something went wrong. Please try again.";

        } finally {

            registerBtn.disabled = false;
            registerBtn.textContent = "Create Account";
        }

    });
}



// ==============================
// LOGIN
// ==============================

const loginForm = document.getElementById("loginForm");

if (loginForm) {

    const loginBtn = document.getElementById("loginBtn");
    const loginError = document.getElementById("loginError");


    loginForm.addEventListener("submit", async (e) => {

        e.preventDefault();

        loginError.textContent = "";


        const fd = new FormData(loginForm);

        const payload = {
            email: fd.get("email"),
            password: fd.get("password"),
            remember: fd.get("remember") === "on"
        };


        loginBtn.disabled = true;
        loginBtn.textContent = "Logging in...";


        try {

            const res = await fetch("/api/login", {

                method: "POST",

                headers: {
                    "Content-Type": "application/json"
                },

                body: JSON.stringify(payload)
            });


            const data = await res.json();


            // Login failed
            if (!res.ok) {

                loginError.textContent =
                    data.error || "Login failed.";

                return;
            }


            // Login successful
            window.location.href = "/chat";


        } catch (err) {

            console.error("Login error:", err);

            loginError.textContent =
                "Something went wrong. Please try again.";

        } finally {

            loginBtn.disabled = false;
            loginBtn.textContent = "Log In";
        }

    });
}