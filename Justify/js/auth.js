// js/auth.js
document.addEventListener('DOMContentLoaded', () => {
    const authForm = document.getElementById('auth-form');
    const toggleAuth = document.getElementById('toggle-auth');
    const authTitle = document.getElementById('auth-title');
    const googleBtn = document.getElementById('google-signin');
    const authMessage = document.getElementById('auth-message');
    const identifierInput = document.getElementById('auth-identifier');
    const passwordInput = document.getElementById('auth-password');
    const otpInput = document.getElementById('auth-otp');
    const passwordSection = document.getElementById('password-section');
    const otpSection = document.getElementById('otp-section');
    const submitBtn = authForm.querySelector('.auth-btn');
    const verifyOtpBtn = document.getElementById('verify-otp-btn');

    let isLogin = true;
    let confirmationResult = null;

    // Detection Logic: Email or Phone
    const getIdentifierType = (val) => {
        const cleanVal = val.trim();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        // Check for 10 digit number or already formatted phone number
        const phoneRegex = /^(\+?\d{1,14})$/;

        if (emailRegex.test(cleanVal)) return 'email';
        if (/^\d{10}$/.test(cleanVal) || phoneRegex.test(cleanVal)) return 'phone';
        return null;
    };

    identifierInput.addEventListener('input', (e) => {
        const val = e.target.value.trim();
        const type = getIdentifierType(val);

        if (type === 'phone') {
            passwordSection.style.display = 'none';
            passwordInput.required = false;
        } else {
            passwordSection.style.display = 'block';
            passwordInput.required = true;
        }
    });

    toggleAuth.addEventListener('click', () => {
        isLogin = !isLogin;
        const currentLang = localStorage.getItem('justify_lang') || 'en';
        const t = i18n[currentLang] || i18n.en;

        authTitle.textContent = isLogin ? t.welcomeBack : t.createAccount;
        toggleAuth.textContent = isLogin ? t.toggleCreate : t.toggleSignIn;
        submitBtn.textContent = isLogin ? t.signIn : t.signUp;
        document.querySelector('.auth-toggle span:first-child').textContent = isLogin ? t.noAccount : t.hasAccount;
    });

    const showMessage = (msg, type = 'error') => {
        if (msg.includes('billing-not-enabled')) {
            msg = "SMS verification is limited. Please use Google Sign-in or Email method, or contact admin to enable billing.";
        }
        authMessage.textContent = msg;
        authMessage.style.color = type === 'error' ? '#ff4d4d' : '#2ecc71';
        authMessage.style.display = 'block';
    };

    // Unified Redirection Logic (Firestore-Backed with Resilient Fallback)
    const handleRedirect = async () => {
        const { auth, db, doc, getDoc } = window.fbAuth;
        const user = auth.currentUser;

        if (!user) {
            window.location.href = 'auth.html';
            return;
        }

        // 1. Local Check (High Priority Fallback)
        const localOnboarded = localStorage.getItem('justify_user_onboarded') === 'true';

        // 2. Cloud Check (Syncing)
        try {
            const userDoc = await getDoc(doc(db, "users", user.uid));
            if (userDoc.exists() && userDoc.data().onboarding_completed) {
                localStorage.setItem('justify_user_onboarded', 'true');
                window.location.href = 'dashboard.html';
                return;
            }
        } catch (error) {
            console.warn("Cloud Persistence Check Failed (Resilient Fallback Active):", error.message);
            // If cloud fails but local says we are onboarded, trust local.
            if (localOnboarded) {
                window.location.href = 'dashboard.html';
                return;
            }
        }

        // Default to onboarding if neither cloud nor local confirms completion
        if (localOnboarded) {
            window.location.href = 'dashboard.html';
        } else {
            window.location.href = 'onboarding.html';
        }
    };

    // Google Sign-In
    googleBtn.addEventListener('click', async () => {
        const { auth, googleProvider, signInWithPopup } = window.fbAuth;
        try {
            const result = await signInWithPopup(auth, googleProvider);
            const user = result.user;
            localStorage.setItem('justify_user_name', user.displayName || 'Google User');
            handleRedirect();
        } catch (error) {
            showMessage(error.message);
        }
    });

    // Hybrid Auth Form Submit
    authForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const { auth, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendEmailVerification, RecaptchaVerifier, signInWithPhoneNumber } = window.fbAuth;

        let identifier = identifierInput.value.trim();
        const type = getIdentifierType(identifier);

        if (!type) {
            showMessage("Please enter a valid email or phone number");
            return;
        }

        // Normalize Phone Number (Add +91 if missing and is 10 digits)
        if (type === 'phone' && /^\d{10}$/.test(identifier)) {
            identifier = '+91' + identifier;
        } else if (type === 'phone' && !identifier.startsWith('+')) {
            identifier = '+' + identifier;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = 'Processing...';

        try {
            if (type === 'email') {
                const password = passwordInput.value;
                if (isLogin) {
                    const cred = await signInWithEmailAndPassword(auth, identifier, password);
                    if (!cred.user.emailVerified) {
                        showMessage("Please verify your email. A verification link has been sent.", "info");
                        await sendEmailVerification(cred.user);
                    } else {
                        handleRedirect();
                    }
                } else {
                    const cred = await createUserWithEmailAndPassword(auth, identifier, password);
                    await sendEmailVerification(cred.user);
                    showMessage("Account created! Please verify your email.", "info");
                }
            } else if (type === 'phone') {
                // Initialize Recaptcha
                if (!window.recaptchaVerifier) {
                    window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
                        'size': 'invisible'
                    });
                }

                confirmationResult = await signInWithPhoneNumber(auth, identifier, window.recaptchaVerifier);
                otpSection.style.display = 'block';
                submitBtn.style.display = 'none';
                verifyOtpBtn.style.display = 'block';
                showMessage("OTP Sent to " + identifier, "info");
            }
        } catch (error) {
            showMessage(error.message);
            submitBtn.disabled = false;
            submitBtn.textContent = isLogin ? 'Sign In' : 'Sign Up';
        }
    });

    // OTP Verification
    verifyOtpBtn.addEventListener('click', async () => {
        const otp = otpInput.value;
        if (!otp || otp.length < 6) {
            showMessage("Enter a valid 6-digit OTP");
            return;
        }

        try {
            const result = await confirmationResult.confirm(otp);
            localStorage.setItem('justify_user_name', result.user.phoneNumber || 'Phone User');
            handleRedirect();
        } catch (error) {
            showMessage("Invalid OTP. Try again.");
        }
    });

    // Global Auth Guard logic
    const { onAuthStateChanged } = window.fbAuth;
    onAuthStateChanged(auth, (user) => {
        if (user && window.location.pathname.includes('auth.html')) {
            handleRedirect();
        }
    });
});
