import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
        import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged, sendEmailVerification, GoogleAuthProvider, signInWithPopup, applyActionCode, deleteUser, reauthenticateWithCredential, EmailAuthProvider, reauthenticateWithPopup } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
        import { getFirestore, setLogLevel, collection, addDoc, query, where, onSnapshot, serverTimestamp, doc, deleteDoc, updateDoc, getDoc, setDoc, getDocs } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
        import { getStorage, ref, uploadBytesResumable, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-storage.js";
        import { httpsCallable } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-functions.js";
        import { initMediaView } from './views/mediaView.js';
        import { auth, db, storage, functions } from './firebase-config.js';
        import { showConfirmModal } from './utils/modals.js';
        import { translations } from './utils/translations.js';
        import { initPlaylistsView } from './views/playlistsView.js';
        import { initScreensView } from './views/screensView.js'; 
        import { initMusicPlaylistsView } from './views/musicPlaylistsView.js';
        import { initGroupsView } from './views/groupsView.js';
        import { initRouter, showPage, showMandatoryPage } from './utils/router.js';
        import { initAdminView } from './views/adminView.js';
        import { createMediaCard } from './components/mediaCard.js';
        import { initChatbot } from './utils/chatbot.js';
        import { LOCATION_DATA } from './utils/locationData.js';
        import { escapeHtml } from './utils/sanitize.js';
        import { initAnalytics, trackEvent } from './utils/analytics.js';
        
        /**
         * Lógica de White-Labeling (Marca Personalizada).
         * Se ejecuta al inicio para aplicar logos personalizados si se accede desde un customDomain.
         */
        async function applyWhiteLabeling() {
            const currentHostname = window.location.hostname;
            
            // Solo buscamos marca blanca si no es un subdominio estándar de Firebase o el dominio oficial
            const isDefaultDomain = currentHostname.includes('web.app') || 
                                    currentHostname.includes('firebaseapp.com') || 
                                    currentHostname.includes('nexusreplay.com') ||
                                    currentHostname === 'localhost';

            if (!isDefaultDomain) {
                const usersRef = collection(db, "users");
                const q = query(usersRef, where("customDomain", "==", currentHostname), where("role", "==", "reseller"));
                const querySnapshot = await getDocs(q);
        
                if (!querySnapshot.empty) {
                    const resellerData = querySnapshot.docs[0].data();
                    if (resellerData.customLogoUrl) {
                        document.querySelectorAll('img[alt="NexusPlay Logo"]').forEach(img => img.src = resellerData.customLogoUrl);
                        document.getElementById('favicon').href = resellerData.customLogoUrl;
                    }
                }
            }
        }
        
        document.addEventListener('DOMContentLoaded', async () => {
            // Inicializar analítica condicionada al consentimiento de cookies
            initAnalytics();

            // Inicializar el Chatbot de IA
            initChatbot();

            // Inicializar la geolocalización de moneda para Stripe
            detectUserCurrency();

            // --- EVENT LISTENER DELEGADO PARA FORMULARIOS DE PERFIL ---
            document.body.addEventListener('submit', async (e) => {
                if (e.target.id === 'account-form' || e.target.id === 'complete-profile-form') {
                    e.preventDefault();
                    const form = e.target;
                    const user = auth.currentUser;
                    if (!user) return;

                    const phoneCodeSelect = form.querySelector('#profile-phoneCode');
                    const phoneCode = phoneCodeSelect ? phoneCodeSelect.value : '';
                    const phoneRaw = form.querySelector('#profile-phone').value.trim();
                    const fullPhone = phoneCode ? `${phoneCode} ${phoneRaw}` : phoneRaw;

                    const profileData = {
                        fullName: form.querySelector('#profile-fullName').value.trim(),
                        taxId: form.querySelector('#profile-taxId').value.trim().toUpperCase(),
                        phone: fullPhone,
                        phoneCode: phoneCode,
                        phoneRaw: phoneRaw,
                        address: form.querySelector('#profile-address').value.trim(),
                        country: form.querySelector('#profile-country').value,
                        city: form.querySelector('#profile-city').value,
                        profileComplete: true
                    };
                    await saveProfileData(user, profileData, form.id);
                }
            });
            const hamburgerBtn = document.getElementById('hamburger-btn');
            const sidebar = document.getElementById('sidebar');
            const sidebarOverlay = document.getElementById('sidebar-overlay');

            if (hamburgerBtn && sidebar && sidebarOverlay) {
                // Función para abrir/cerrar el menú
                const toggleSidebar = () => {
                    sidebar.classList.toggle('-translate-x-full');
                    sidebarOverlay.classList.toggle('hidden');
                };

                // Eventos para el botón y el fondo oscuro
                hamburgerBtn.addEventListener('click', toggleSidebar);
                sidebarOverlay.addEventListener('click', toggleSidebar);
            }
        const loader = document.getElementById('loader');
        const authContainer = document.getElementById('auth-container');
        const dashboardContainer = document.getElementById('dashboard-container');
        const userInfo = document.getElementById('user-info');
        const logoutButton = document.getElementById('logout-button');
        if (logoutButton) {
            logoutButton.addEventListener('click', () => {
                auth.signOut();
            });
        }
        const messageBox = document.getElementById('message-box');
        const loginFormContainer = document.getElementById('login-form-container');
        const registerFormContainer = document.getElementById('register-form-container');
        const showRegisterLink = document.getElementById('show-register');
        const showLoginLink = document.getElementById('show-login');
        const loginForm = document.getElementById('login-form');
        const registerForm = document.getElementById('register-form');
        const verifyContainer = document.getElementById('verify-email-container');
        const registerTerms = document.getElementById('register-terms');
        const registerSubmitBtn = document.getElementById('register-submit-btn');

        // --- VALIDACIÓN DE REGISTRO Y CONTRASEÑA SEGURA EN TIEMPO REAL ---
        const registerEmailInput = document.getElementById('register-email');
        const registerPasswordInput = document.getElementById('register-password');
        const togglePasswordBtn = document.getElementById('toggle-register-password');

        if (togglePasswordBtn && registerPasswordInput) {
            const eyeShow = document.getElementById('eye-icon-show');
            const eyeHide = document.getElementById('eye-icon-hide');
            togglePasswordBtn.addEventListener('click', () => {
                const isPassword = registerPasswordInput.type === 'password';
                registerPasswordInput.type = isPassword ? 'text' : 'password';
                if (eyeShow && eyeHide) {
                    eyeShow.classList.toggle('hidden', isPassword);
                    eyeHide.classList.toggle('hidden', !isPassword);
                }
            });
        }

        const loginPasswordInput = document.getElementById('login-password');
        const toggleLoginPasswordBtn = document.getElementById('toggle-login-password');
        if (toggleLoginPasswordBtn && loginPasswordInput) {
            const loginEyeShow = document.getElementById('login-eye-show');
            const loginEyeHide = document.getElementById('login-eye-hide');
            toggleLoginPasswordBtn.addEventListener('click', () => {
                const isPassword = loginPasswordInput.type === 'password';
                loginPasswordInput.type = isPassword ? 'text' : 'password';
                if (loginEyeShow && loginEyeHide) {
                    loginEyeShow.classList.toggle('hidden', isPassword);
                    loginEyeHide.classList.toggle('hidden', !isPassword);
                }
            });
        }

        const updatePasswordChecklist = (password) => {
            const hasLength = password.length >= 8;
            const hasUpper = /[A-Z]/.test(password);
            const hasLower = /[a-z]/.test(password);
            const hasNumber = /[0-9]/.test(password);
            const hasSymbol = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?~`]/.test(password);

            const setReq = (id, isValid) => {
                const el = document.getElementById(id);
                if (!el) return;
                const icon = el.querySelector('.req-icon');
                if (isValid) {
                    el.classList.remove('text-neutral-400');
                    el.classList.add('text-emerald-400');
                    if (icon) icon.textContent = '🟢';
                } else {
                    el.classList.remove('text-emerald-400');
                    el.classList.add('text-neutral-400');
                    if (icon) icon.textContent = '⚪';
                }
            };

            setReq('req-length', hasLength);
            setReq('req-uppercase', hasUpper);
            setReq('req-lowercase', hasLower);
            setReq('req-number', hasNumber);
            setReq('req-symbol', hasSymbol);

            return hasLength && hasUpper && hasLower && hasNumber && hasSymbol;
        };

        const validateRegistrationForm = () => {
            if (!registerForm || !registerSubmitBtn) return false;
            const email = (registerEmailInput?.value || '').trim();
            const password = registerPasswordInput?.value || '';
            const termsChecked = registerTerms ? registerTerms.checked : false;

            const isEmailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
            const isPasswordValid = updatePasswordChecklist(password);

            const errEmail = document.getElementById('err-register-email');
            if (errEmail) {
                const isTouched = registerEmailInput?.dataset?.touched === 'true';
                if (!isEmailValid && isTouched) {
                    errEmail.classList.remove('hidden');
                } else {
                    errEmail.classList.add('hidden');
                }
            }

            const allValid = isEmailValid && isPasswordValid && termsChecked;
            registerSubmitBtn.disabled = !allValid;
            return allValid;
        };

        if (registerEmailInput && registerPasswordInput && registerTerms) {
            [registerEmailInput, registerPasswordInput].forEach(input => {
                input.addEventListener('input', validateRegistrationForm);
                input.addEventListener('blur', () => {
                    input.dataset.touched = 'true';
                    validateRegistrationForm();
                });
            });
            registerTerms.addEventListener('change', validateRegistrationForm);
        }
    
        
        // --- State Variables ---
        let userMediaData = [];
        let userPlaylistsData = [];
        let userMusicPlaylistsData = [];
        let userScreensData = [];
        let userGroupsData = [];
        let unsubscribeMedia = null;
        let playlistsViewInstance = null;
        let unsubscribeMusicPlaylists = null;
        let screensViewInstance = null;
        let currentUserId = null;
        let currentUserData = null; // Para tener acceso a los límites en todo el script
        let groupsViewInstance = null;
        let adminViewInstance = null;
        let activePlaylistId = null;
        let currentScreenForQr = null;
        let draggedItem = null;
        let unsubscribeSubscription = null;
        let userCurrency = 'USD';
        let userCountry = '';

        const STRIPE_PRICE_ID = 'price_1U3LQtPHbAjVNc104qN7XA2r';

        const CURRENCY_CONFIGS = {
            USD: { symbol: '$', tier1: 15.99, tier2: 9.99, code: 'USD' },
            BRL: { symbol: 'R$', tier1: 79.99, tier2: 49.99, code: 'BRL' },
            CLP: { symbol: '$', tier1: 14279, tier2: 9500, code: 'CLP' },
            MXN: { symbol: '$', tier1: 270.78, tier2: 180.00, code: 'MXN' },
            EUR: { symbol: '€', tier1: 13.58, tier2: 9.00, code: 'EUR' },
            ARS: { symbol: '$', tier1: 22853.86, tier2: 15000.00, code: 'ARS' },
            COP: { symbol: '$', tier1: 53187.27, tier2: 35000.00, code: 'COP' }
        };

        

        const langSelectors = document.querySelectorAll('.lang-selector');
        let currentLang = localStorage.getItem('preferredLang') || 'es';

        function updateUpgradeBannersContent() {
            const sidebarUpgradeCard = document.getElementById('sidebar-upgrade-card');
            const screensUpgradeBanner = document.getElementById('screens-upgrade-banner');
            const mediaUpgradeBanner = document.getElementById('media-upgrade-banner');

            if (!currentUserData) return;

            const isReseller = currentUserData.role === 'reseller';
            // Si el límite de pantallas es mayor a 0, significa que tiene un plan de pago o corporativo activo
            const isPaidOrCorporate = currentUserData.screenLimit > 0;
            
            if (isReseller) {
                if (sidebarUpgradeCard) sidebarUpgradeCard.classList.add('hidden');
                if (screensUpgradeBanner) screensUpgradeBanner.classList.add('hidden');
                if (mediaUpgradeBanner) mediaUpgradeBanner.classList.add('hidden');
            } else {
                if (sidebarUpgradeCard) {
                    sidebarUpgradeCard.classList.remove('hidden');
                    
                    const titleEl = sidebarUpgradeCard.querySelector('[data-lang="sidebarUpgradeTitle"], [data-lang="sidebarUpgradePaidTitle"]');
                    const descEl = sidebarUpgradeCard.querySelector('[data-lang="sidebarUpgradeDesc"], [data-lang="sidebarUpgradePaidDesc"]');
                    const btnTextEl = sidebarUpgradeCard.querySelector('[data-lang="sidebarUpgradeBtn"], [data-lang="sidebarUpgradePaidBtn"]');
                    
                    if (isPaidOrCorporate) {
                        if (titleEl) {
                            titleEl.setAttribute('data-lang', 'sidebarUpgradePaidTitle');
                            titleEl.textContent = translations[currentLang].sidebarUpgradePaidTitle;
                        }
                        if (descEl) {
                            descEl.setAttribute('data-lang', 'sidebarUpgradePaidDesc');
                            descEl.textContent = translations[currentLang].sidebarUpgradePaidDesc;
                        }
                        if (btnTextEl) {
                            btnTextEl.setAttribute('data-lang', 'sidebarUpgradePaidBtn');
                            btnTextEl.textContent = translations[currentLang].sidebarUpgradePaidBtn;
                        }
                    } else {
                        if (titleEl) {
                            titleEl.setAttribute('data-lang', 'sidebarUpgradeTitle');
                            titleEl.textContent = translations[currentLang].sidebarUpgradeTitle;
                        }
                        if (descEl) {
                            descEl.setAttribute('data-lang', 'sidebarUpgradeDesc');
                            descEl.textContent = translations[currentLang].sidebarUpgradeDesc;
                        }
                        if (btnTextEl) {
                            btnTextEl.setAttribute('data-lang', 'sidebarUpgradeBtn');
                            btnTextEl.textContent = translations[currentLang].sidebarUpgradeBtn;
                        }
                    }
                }
                
                if (screensUpgradeBanner) {
                    screensUpgradeBanner.classList.remove('hidden');
                    
                    const titleEl = screensUpgradeBanner.querySelector('[data-lang="screensUpgradeBannerTitle"], [data-lang="screensUpgradeBannerPaidTitle"]');
                    const descEl = screensUpgradeBanner.querySelector('[data-lang="screensUpgradeBannerDesc"], [data-lang="screensUpgradeBannerPaidDesc"]');
                    const btnTextEl = screensUpgradeBanner.querySelector('[data-lang="screensUpgradeBannerBtn"], [data-lang="screensUpgradeBannerPaidBtn"]');
                    
                    if (isPaidOrCorporate) {
                        if (titleEl) {
                            titleEl.setAttribute('data-lang', 'screensUpgradeBannerPaidTitle');
                            titleEl.textContent = translations[currentLang].screensUpgradeBannerPaidTitle;
                        }
                        if (descEl) {
                            descEl.setAttribute('data-lang', 'screensUpgradeBannerPaidDesc');
                            descEl.textContent = translations[currentLang].screensUpgradeBannerPaidDesc;
                        }
                        if (btnTextEl) {
                            btnTextEl.setAttribute('data-lang', 'screensUpgradeBannerPaidBtn');
                            btnTextEl.textContent = translations[currentLang].screensUpgradeBannerPaidBtn;
                        }
                    } else {
                        if (titleEl) {
                            titleEl.setAttribute('data-lang', 'screensUpgradeBannerTitle');
                            titleEl.textContent = translations[currentLang].screensUpgradeBannerTitle;
                        }
                        if (descEl) {
                            descEl.setAttribute('data-lang', 'screensUpgradeBannerDesc');
                            descEl.textContent = translations[currentLang].screensUpgradeBannerDesc;
                        }
                        if (btnTextEl) {
                            btnTextEl.setAttribute('data-lang', 'screensUpgradeBannerBtn');
                            btnTextEl.textContent = translations[currentLang].screensUpgradeBannerBtn;
                        }
                    }
                }
                
                if (mediaUpgradeBanner) {
                    mediaUpgradeBanner.classList.remove('hidden');
                    
                    const titleEl = mediaUpgradeBanner.querySelector('[data-lang="mediaUpgradeBannerTitle"], [data-lang="mediaUpgradeBannerPaidTitle"]');
                    const descEl = mediaUpgradeBanner.querySelector('[data-lang="mediaUpgradeBannerDesc"], [data-lang="mediaUpgradeBannerPaidDesc"]');
                    const btnTextEl = mediaUpgradeBanner.querySelector('[data-lang="sidebarUpgradeBtn"], [data-lang="sidebarUpgradePaidBtn"]');
                    
                    if (isPaidOrCorporate) {
                        if (titleEl) {
                            titleEl.setAttribute('data-lang', 'mediaUpgradeBannerPaidTitle');
                            const limitMB = Math.round(currentUserData.storageLimit / (1024 * 1024));
                            titleEl.textContent = translations[currentLang].mediaUpgradeBannerPaidTitle.replace('{qty}', limitMB);
                        }
                        if (descEl) {
                            descEl.setAttribute('data-lang', 'mediaUpgradeBannerPaidDesc');
                            descEl.textContent = translations[currentLang].mediaUpgradeBannerPaidDesc;
                        }
                        if (btnTextEl) {
                            btnTextEl.setAttribute('data-lang', 'sidebarUpgradePaidBtn');
                            btnTextEl.textContent = translations[currentLang].sidebarUpgradePaidBtn;
                        }
                    } else {
                        if (titleEl) {
                            titleEl.setAttribute('data-lang', 'mediaUpgradeBannerTitle');
                            titleEl.textContent = translations[currentLang].mediaUpgradeBannerTitle;
                        }
                        if (descEl) {
                            descEl.setAttribute('data-lang', 'mediaUpgradeBannerDesc');
                            descEl.textContent = translations[currentLang].mediaUpgradeBannerDesc;
                        }
                        if (btnTextEl) {
                            btnTextEl.setAttribute('data-lang', 'sidebarUpgradeBtn');
                            btnTextEl.textContent = translations[currentLang].sidebarUpgradeBtn;
                        }
                    }
                }
            }
        }

        function setLanguage(lang) {
            if (!translations[lang]) lang = 'es';
            currentLang = lang;
            document.documentElement.lang = lang;
            try {
                localStorage.setItem('preferredLang', lang);
            } catch (e) {}

            document.querySelectorAll('[data-lang]').forEach(el => {
                const key = el.getAttribute('data-lang');
                // Ignorar traducción general para los banners dinámicos, se maneja en updateUpgradeBannersContent
                if (key.startsWith('sidebarUpgrade') || key.startsWith('screensUpgrade') || key.startsWith('mediaUpgrade')) {
                    return;
                }
                if (translations[lang] && translations[lang][key]) {
                    el.textContent = translations[lang][key];
                }
            });

            document.querySelectorAll('[data-lang-placeholder]').forEach(el => {
                const key = el.getAttribute('data-lang-placeholder');
                if (translations[lang] && translations[lang][key]) {
                    el.placeholder = translations[lang][key];
                }
            });

            langSelectors.forEach(selector => {
                selector.querySelectorAll('img').forEach(img => {
                    img.classList.toggle('active', img.dataset.langId === lang);
                });
            });

            // Re-render views that depend on language
            if (activePlaylistId && typeof selectPlaylist === 'function') selectPlaylist(activePlaylistId, currentLang);
            if (screensViewInstance && typeof screensViewInstance.rerender === 'function') screensViewInstance.rerender();
            if (currentUserData) {
                updateDashboardCards(); // Actualiza el dashboard al cambiar idioma
                updateUpgradeBannersContent(); // Actualizar el idioma de los banners
            }
        }

        langSelectors.forEach(selector => {
            selector.addEventListener('click', (e) => {
                if (e.target.tagName === 'IMG') {
                    const langId = e.target.dataset.langId;
                    if (langId) {
                        setLanguage(langId);
                    }
                }
            });
        });


        const googleSignInBtns = document.querySelectorAll('#google-signin-btn, .google-auth-btn');
        googleSignInBtns.forEach((btn) => {
            btn.addEventListener('click', () => {
                const provider = new GoogleAuthProvider();
                
                signInWithPopup(auth, provider)
                    .then((result) => {
                        console.log("Usuario autenticado con Google:", result.user);
                    }).catch((error) => {
                        console.error("Error con el popup de Google:", error);
                        showMessage(translations[currentLang].googleSignInError || "Hubo un error al iniciar sesión con Google.", true);
                    });
            });
        });

        // --- Authentication Logic ---
        onAuthStateChanged(auth, async (user) => {
    loader.style.display = 'flex';
    
    // Ocultamos únicamente la pantalla de verificación previa si existía
    const verifyEmailContainer = document.getElementById('verify-email-container');
    if (verifyEmailContainer) verifyEmailContainer.style.display = 'none';

    if (user) { // Usuario ha iniciado sesión
        currentUserId = user.uid;
        const userDocRef = doc(db, "users", user.uid);
        const userDoc = await getDoc(userDocRef);

        // Forzar recarga del token por si verificó en otro dispositivo o pestaña
        if (!user.emailVerified) {
            try { await user.reload(); } catch (e) { console.error(e); }
        }

        if (!user.emailVerified) {
            // CASO 1: Usuario logueado PERO NO VERIFICADO -> Muestra el mensaje
            authContainer.style.display = 'flex';
            dashboardContainer.style.display = 'none';
            if (verifyEmailContainer) verifyEmailContainer.style.display = 'block';
            const logoutVerificationBtn = document.getElementById('logout-verification-button');
            if (logoutVerificationBtn) {
                logoutVerificationBtn.onclick = () => auth.signOut();
            }

            const checkVerificationBtn = document.getElementById('check-verification-button');
            if (checkVerificationBtn) {
                checkVerificationBtn.onclick = async () => {
                    const originalText = checkVerificationBtn.textContent;
                    checkVerificationBtn.textContent = 'Comprobando...';
                    await user.reload(); // Obligamos a Firebase a preguntar al servidor
                    if (auth.currentUser.emailVerified) {
                        window.location.reload(); // Si ya verificó, recargamos para que entre
                    } else {
                        showMessage("Tu cuenta aún no está verificada. Revisa tu correo.", true);
                        checkVerificationBtn.textContent = originalText;
                    }
                };
            }
        } else {
            // CASO 2 y 3: Usuario VERIFICADO (perfil completo o incompleto)
            if (window.location.pathname.includes('landing')) {
                window.location.href = '/app.html';
            } else if (userDoc.exists() && userDoc.data().profileComplete) {
                // CASO 2: Ya estamos en app.html y el perfil está COMPLETO -> Carga la app
                console.log("Perfil completo. Cargando app...");
                authContainer.style.display = 'none';
                dashboardContainer.style.display = 'flex';
                const safeEmail = escapeHtml(user.email || '');
                const safeInitial = escapeHtml((user.email || '?').charAt(0).toUpperCase());
                userInfo.innerHTML = `<div class="w-10 h-10 bg-violet-600 rounded-full flex items-center justify-center font-bold text-white mr-3 flex-shrink-0 pointer-events-none">${safeInitial}</div><span class="text-sm font-medium text-white truncate pointer-events-none" title="${safeEmail}">${safeEmail}</span>`;
                initializeAppForUser(user, userDoc.data());
            } else if (!window.location.pathname.includes('landing')) {
                // CASO 3: Ya estamos en app.html y el perfil está INCOMPLETO -> Muestra formulario obligatorio
                console.log("Perfil incompleto. Mostrando formulario obligatorio.");
                authContainer.style.display = 'none';
                dashboardContainer.style.display = 'none';
                showMandatoryPage('complete-profile-section');
                setupProfileForms(user);
            }
        }
    } else {
        // CASO 4: Usuario NO logueado (o acaba de cerrar sesión) -> Muestra el login
        document.body.classList.add('auth-bg');
        currentUserId = null;
        currentUserData = null;
        authContainer.style.display = 'flex';
        dashboardContainer.style.display = 'none';
        
        const sliderCard = document.getElementById('authSliderCard');
        const lfc = document.getElementById('login-form-container');
        const rfc = document.getElementById('register-form-container');
        
        if (window.innerWidth < 768) {
            if (window.location.hash === '#register') {
                if (sliderCard) sliderCard.classList.add('right-panel-active');
                if (lfc) lfc.style.display = 'none';
                if (rfc) rfc.style.display = 'block';
            } else {
                if (sliderCard) sliderCard.classList.remove('right-panel-active');
                if (lfc) lfc.style.display = 'block';
                if (rfc) rfc.style.display = 'none';
            }
        } else {
            // En desktop ambos contenedores deben estar disponibles para que CSS gestione las transiciones
            if (lfc) lfc.style.display = '';
            if (rfc) rfc.style.display = '';
            if (window.location.hash === '#register') {
                if (sliderCard) sliderCard.classList.add('right-panel-active');
            } else {
                if (sliderCard) sliderCard.classList.remove('right-panel-active');
            }
        }

        if (unsubscribeMedia) unsubscribeMedia();
        if (playlistsViewInstance) playlistsViewInstance.unsubscribe();
        if (unsubscribeMusicPlaylists) unsubscribeMusicPlaylists();
        if (screensViewInstance) screensViewInstance.unsubscribe();
        if (groupsViewInstance) groupsViewInstance.unsubscribe();
        if (adminViewInstance) adminViewInstance.unsubscribe();
        if (unsubscribeSubscription) { unsubscribeSubscription(); unsubscribeSubscription = null; }
    }
    
    loader.style.display = 'none';
    const activeLang = localStorage.getItem('preferredLang') || currentLang || 'es';
    setLanguage(activeLang);

    // Inicializamos el router DESPUÉS de que la lógica de autenticación haya decidido qué mostrar.
    if (dashboardContainer.style.display !== 'none') initRouter();
});
        
        const showMessage = (message, isError = false) => {
            messageBox.textContent = message;
            messageBox.classList.remove('hidden', 'bg-red-500', 'bg-emerald-500');
            messageBox.classList.add(isError ? 'bg-red-500' : 'bg-emerald-500');
            setTimeout(() => messageBox.classList.add('hidden'), 5000);
        };

        const getVerificationActionCodeSettings = () => {
            const origin = window.location.origin.replace(/\/$/, '');
            return {
                url: `${origin}/app.html`,
                handleCodeInApp: true,
            };
        };

    // --- Manejo de enlaces de acción de Firebase (Verificación de correo) ---
    const urlParams = new URLSearchParams(window.location.search);
    const mode = urlParams.get('mode');
    const oobCode = urlParams.get('oobCode');

    if (mode === 'verifyEmail' && oobCode) {
        loader.style.display = 'flex'; // Muestra el loader para evitar parpadeos visuales
        applyActionCode(auth, oobCode).then(async () => {
            // Limpiamos la URL para que no quede el código largo visible
            window.history.replaceState(null, '', window.location.pathname);
            
            if (auth.currentUser) {
                await auth.currentUser.reload(); // Actualiza el estado interno del usuario
                window.location.reload(); // Recarga la página para entrar a la app directamente
            } else {
                loader.style.display = 'none';
                showMessage("¡Cuenta verificada con éxito! Ya puedes iniciar sesión.", false);
                // Aseguramos que se muestre el formulario de inicio de sesión
                document.getElementById('verify-email-container').style.display = 'none';
                document.getElementById('login-form-container').style.display = 'block';
            }
        }).catch((error) => {
            loader.style.display = 'none';
            console.error("Error al verificar código:", error);
            showMessage("El enlace de verificación es inválido o ha expirado.", true);
        });
    }

        loginForm.addEventListener('submit', (e) => { 
            e.preventDefault(); 
            const emailInput = document.getElementById('login-email') || loginForm['login-email'];
            const passwordInput = document.getElementById('login-password') || loginForm['login-password'];
            const email = (emailInput?.value || '').trim().toLowerCase();
            const password = (passwordInput?.value || '').trim();

            if (!email || !password) {
                showMessage(translations[currentLang].loginError, true);
                return;
            }

            signInWithEmailAndPassword(auth, email, password)
                .catch(() => showMessage(translations[currentLang].loginError, true)); 
        });

        registerForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const emailInput = document.getElementById('register-email') || registerForm['register-email'];
            const passInput = document.getElementById('register-password') || registerForm['register-password'];
            const email = (emailInput?.value || '').trim().toLowerCase();
            const pass = (passInput?.value || '').trim();

            if (registerTerms && !registerTerms.checked) {
                showMessage("Debes aceptar los Términos de Servicio y la Política de Privacidad.", true);
                return;
            }

            if (!validateRegistrationForm()) {
                showMessage("Por favor asegúrate de que la contraseña cumpla con todos los requisitos de seguridad (Mayúscula, Minúscula, Número, Signo y mín. 8 caracteres).", true);
                return;
            }

            createUserWithEmailAndPassword(auth, email, pass)
        .then((userCredential) => {
            const user = userCredential.user;

            // --- ESTA ES LA PARTE NUEVA ---
            // Creamos un documento para el nuevo usuario en la colección 'users'
            const userDocRef = doc(db, "users", user.uid);
            setDoc(userDocRef, {
                email: user.email,
                createdAt: serverTimestamp(),
                role: 'client', // Rol por defecto para nuevos registros
                ownerId: null, // Es una cuenta principal, no pertenece a un reseller
                status: 'active', // Estado inicial
                screenLimit: 0, // Límite de pantallas por defecto a 0
                storageLimit: 0, // 0 MB de almacenamiento inicial por defecto
                profileComplete: false, // ¡CLAVE! Marcamos el perfil como incompleto.
                termsAcceptedAt: serverTimestamp(), // VITAL para respaldo legal
                termsVersion: '1.0' // Versión de los términos aceptada
            }).then(() => {
                trackEvent('sign_up', { method: 'email' });
                // Una vez creado el perfil, enviamos el email de verificación
                sendEmailVerification(user, getVerificationActionCodeSettings())
                    .then(() => {
                        showMessage(translations[currentLang].accountCreated, false);
                        auth.signOut();
                    });
            });

        })
        .catch((error) => {
            // Manejo de errores (ej. el correo ya existe)
            console.error("Error en registro:", error);
            showMessage(translations[currentLang].registerError, true);
        });
});
        // --- Lógica de Alternancia entre Login y Registro (Dual Slider) ---
        const authSliderCard = document.getElementById('authSliderCard');
        const overlayBtnRegister = document.getElementById('overlay-btn-register');
        const overlayBtnLogin = document.getElementById('overlay-btn-login');

        function switchToRegister(updateHash = true) {
            if (authSliderCard) {
                authSliderCard.classList.add('right-panel-active');
            }
            if (verifyContainer) verifyContainer.style.display = 'none';
            if (registerForm) registerForm.reset();
            if (registerSubmitBtn) registerSubmitBtn.disabled = true;
            if (window.innerWidth < 768) {
                if (loginFormContainer) loginFormContainer.style.display = 'none';
                if (registerFormContainer) registerFormContainer.style.display = 'block';
            } else {
                if (loginFormContainer) loginFormContainer.style.display = '';
                if (registerFormContainer) registerFormContainer.style.display = '';
            }
            if (updateHash && window.location.hash !== '#register') {
                history.replaceState(null, '', '#register');
            }
        }

        function switchToLogin(updateHash = true) {
            if (authSliderCard) {
                authSliderCard.classList.remove('right-panel-active');
            }
            if (verifyContainer) verifyContainer.style.display = 'none';
            if (window.innerWidth < 768) {
                if (registerFormContainer) registerFormContainer.style.display = 'none';
                if (loginFormContainer) loginFormContainer.style.display = 'block';
            } else {
                if (loginFormContainer) loginFormContainer.style.display = '';
                if (registerFormContainer) registerFormContainer.style.display = '';
            }
            if (updateHash && window.location.hash === '#register') {
                history.replaceState(null, '', '#login');
            }
        }

        if (showRegisterLink) {
            showRegisterLink.addEventListener('click', (e) => {
                e.preventDefault();
                switchToRegister();
            });
        }
        if (overlayBtnRegister) {
            overlayBtnRegister.addEventListener('click', (e) => {
                e.preventDefault();
                switchToRegister();
            });
        }

        if (showLoginLink) {
            showLoginLink.addEventListener('click', (e) => {
                e.preventDefault();
                switchToLogin();
            });
        }
        if (overlayBtnLogin) {
            overlayBtnLogin.addEventListener('click', (e) => {
                e.preventDefault();
                switchToLogin();
            });
        }

        // Sincronización con el hash de la URL
        if (window.location.hash === '#register') {
            switchToRegister(false);
        }
        window.addEventListener('hashchange', () => {
            if (window.location.hash === '#register') {
                switchToRegister(false);
            } else {
                switchToLogin(false);
            }
        });

        window.addEventListener('resize', () => {
            if (window.innerWidth >= 768) {
                if (loginFormContainer) loginFormContainer.style.display = '';
                if (registerFormContainer) registerFormContainer.style.display = '';
            } else {
                const isReg = authSliderCard && authSliderCard.classList.contains('right-panel-active');
                if (loginFormContainer) loginFormContainer.style.display = isReg ? 'none' : 'block';
                if (registerFormContainer) registerFormContainer.style.display = isReg ? 'block' : 'none';
            }
        });

        async function detectUserCurrency() {
            // Intento 1: Geolocalización por IP
            try {
                const response = await fetch('https://ipapi.co/json/');
                const data = await response.json();
                if (data && data.currency) {
                    if (CURRENCY_CONFIGS[data.currency]) {
                        userCurrency = data.currency;
                        userCountry = data.country_name || '';
                        console.log(`[Stripe] GeoIP detectó: ${userCountry}, Moneda: ${userCurrency}`);
                        updatePricePreview();
                        return;
                    }
                }
            } catch (err) {
                console.warn("[Stripe] GeoIP falló o fue bloqueado. Usando fallback por locale del navegador...", err);
            }

            // Intento 2: Fallback por idioma del navegador (no bloqueable por AdBlock)
            const locale = navigator.language || 'en-US';
            if (locale.includes('BR') || locale.startsWith('pt')) {
                userCurrency = 'BRL';
                userCountry = 'Brasil (Browser Locale)';
            } else if (locale.includes('CL')) {
                userCurrency = 'CLP';
                userCountry = 'Chile (Browser Locale)';
            } else if (locale.includes('MX')) {
                userCurrency = 'MXN';
                userCountry = 'México (Browser Locale)';
            } else if (locale.includes('AR')) {
                userCurrency = 'ARS';
                userCountry = 'Argentina (Browser Locale)';
            } else if (locale.includes('CO')) {
                userCurrency = 'COP';
                userCountry = 'Colombia (Browser Locale)';
            } else {
                userCurrency = 'USD';
                userCountry = 'Internacional / Default';
            }
            console.log(`[Stripe] Locale detectó: ${userCountry}, Moneda: ${userCurrency}`);
            updatePricePreview();
        }

        function updatePricePreview() {
            const qtyInput = document.getElementById('checkout-screens-qty');
            const previewEl = document.getElementById('checkout-price-preview');
            if (!qtyInput || !previewEl) return;

            const qty = parseInt(qtyInput.value) || 1;
            const config = CURRENCY_CONFIGS[userCurrency] || CURRENCY_CONFIGS['USD'];
            
            const pricePerUnit = qty >= 6 ? config.tier2 : config.tier1;
            const total = qty * pricePerUnit;

            let formattedTotal;
            if (userCurrency === 'CLP' || userCurrency === 'COP') {
                formattedTotal = Math.round(total).toLocaleString();
            } else {
                formattedTotal = total.toFixed(2);
            }

            previewEl.textContent = `= ${config.symbol}${formattedTotal} ${config.code}`;
        }

        function listenToSubscription(userId) {
            if (unsubscribeSubscription) unsubscribeSubscription();
            
            const q = query(
                collection(db, "customers", userId, "subscriptions"),
                where("status", "in", ["active", "trialing"])
            );

            unsubscribeSubscription = onSnapshot(q, async (snapshot) => {
                const currentPlanName = document.getElementById('current-plan-name');
                const checkoutPricingContainer = document.getElementById('checkout-pricing-container');
                const manageSubscriptionContainer = document.getElementById('manage-subscription-container');
                
                const userDocRef = doc(db, 'users', userId);
                const userDocSnap = await getDoc(userDocRef);
                const userData = userDocSnap.exists() ? userDocSnap.data() : {};
                const hasAiAgent = userData.hasAiAgent || false;

                if (snapshot.empty) {
                    if (userData.role === 'reseller') {
                        if (currentPlanName) {
                            currentPlanName.textContent = "Plan Distribuidor (Reseller)";
                            currentPlanName.className = "font-bold text-violet-600";
                        }
                        if (checkoutPricingContainer) checkoutPricingContainer.classList.add('hidden');
                        if (manageSubscriptionContainer) manageSubscriptionContainer.classList.add('hidden');
                    } else if (userData.role === 'client' && userData.ownerId && userData.screenLimit > 0) {
                        // Plan Corporativo / Asignado manualmente por un distribuidor
                        if (currentPlanName) {
                            currentPlanName.textContent = translations[currentLang].assignedPlan
                                ? translations[currentLang].assignedPlan.replace('{qty}', userData.screenLimit)
                                : `Plan Corporativo (${userData.screenLimit} TV(s))`;
                            currentPlanName.className = "font-bold text-violet-600";
                        }
                        if (checkoutPricingContainer) checkoutPricingContainer.classList.add('hidden');
                        if (manageSubscriptionContainer) manageSubscriptionContainer.classList.add('hidden');
                    } else if (userData.role === 'client' && !userData.stripeId && userData.screenLimit > 0) {
                        // Plan Especial / Asignado manualmente por el administrador
                        if (currentPlanName) {
                            currentPlanName.textContent = translations[currentLang].assignedPlan
                                ? translations[currentLang].assignedPlan.replace('{qty}', userData.screenLimit)
                                : `Plan Corporativo (${userData.screenLimit} TV(s))`;
                            currentPlanName.className = "font-bold text-violet-600";
                        }
                        if (checkoutPricingContainer) checkoutPricingContainer.classList.add('hidden');
                        if (manageSubscriptionContainer) manageSubscriptionContainer.classList.add('hidden');
                        
                        if (currentUserData) {
                            currentUserData.screenLimit = userData.screenLimit;
                            currentUserData.storageLimit = userData.storageLimit || (userData.screenLimit * 100 * 1024 * 1024);
                        }
                    } else {
                        // Plan Gratuito (O usuario de Stripe cancelado)
                        if (currentPlanName) {
                            currentPlanName.textContent = hasAiAgent 
                                ? `${translations[currentLang].navScreens}: 1 TV + Agente IA`
                                : translations[currentLang].none || "Plan Gratuito (0 TVs / 0MB)";
                            currentPlanName.className = "font-bold text-gray-500";
                        }
                        if (checkoutPricingContainer) checkoutPricingContainer.classList.remove('hidden');
                        if (manageSubscriptionContainer) manageSubscriptionContainer.classList.add('hidden');
                        
                        const targetScreenLimit = hasAiAgent ? 1 : 0;
                        const targetStorageLimit = hasAiAgent ? (100 * 1024 * 1024) : 0;
                        
                        if (currentUserData) {
                            currentUserData.screenLimit = targetScreenLimit;
                            currentUserData.storageLimit = targetStorageLimit;
                        }

                        if (userData.screenLimit !== targetScreenLimit || userData.storageLimit !== targetStorageLimit) {
                            try {
                                await updateDoc(userDocRef, {
                                    screenLimit: targetScreenLimit,
                                    storageLimit: targetStorageLimit
                                });
                            } catch (err) {
                                console.warn("Fallo al actualizar límites por defecto en Firestore:", err);
                            }
                        }
                    }
                } else {
                    const subscription = snapshot.docs[0].data();
                    const quantity = subscription.items[0].quantity;
                    
                    if (currentPlanName) {
                        currentPlanName.textContent = `${translations[currentLang].navScreens}: ${quantity} TV(s)`;
                        currentPlanName.className = "font-bold text-emerald-600";
                    }
                    if (checkoutPricingContainer) checkoutPricingContainer.classList.add('hidden');
                    if (manageSubscriptionContainer) manageSubscriptionContainer.classList.remove('hidden');
                    
                    const targetScreenLimit = Math.max(quantity, hasAiAgent ? 1 : 0);
                    const targetStorageLimit = targetScreenLimit * 100 * 1024 * 1024;

                    if (currentUserData) {
                        currentUserData.screenLimit = targetScreenLimit;
                        currentUserData.storageLimit = targetStorageLimit;
                    }

                    if (userData.screenLimit !== targetScreenLimit || userData.storageLimit !== targetStorageLimit) {
                        try {
                            await updateDoc(userDocRef, {
                                screenLimit: targetScreenLimit,
                                storageLimit: targetStorageLimit
                            });
                        } catch (err) {
                            console.warn("Fallo al actualizar límites de suscripción en Firestore:", err);
                        }
                    }
                }
                
                updateDashboardCards();

                // Actualizar y controlar visibilidad de los banners de actualización (siempre visibles para clientes)
                updateUpgradeBannersContent();
            }, (error) => {
                console.error("[Stripe] Error en listener de suscripciones:", error);
            });
        }


        function formatTimeAgo(date, lang) {
            const now = new Date();
            const seconds = Math.floor((now - date) / 1000);
            let interval = seconds / 31536000;
            if (interval > 1) return lang === 'es' ? `hace ${Math.floor(interval)} años` : ` ${Math.floor(interval)} years ago`;
            interval = seconds / 2592000;
            if (interval > 1) return lang === 'es' ? `hace ${Math.floor(interval)} meses` : ` ${Math.floor(interval)} months ago`;
            interval = seconds / 86400;
            if (interval > 1) return lang === 'es' ? `hace ${Math.floor(interval)} días` : ` ${Math.floor(interval)} days ago`;
            interval = seconds / 3600;
            if (interval > 1) return lang === 'es' ? `hace ${Math.floor(interval)} horas` : ` ${Math.floor(interval)} hours ago`;
            interval = seconds / 60;
            if (interval > 1) return lang === 'es' ? `hace ${Math.floor(interval)} minutos` : ` ${Math.floor(interval)} minutes ago`;
            return lang === 'es' ? 'justo ahora' : 'just now';
        }

        function updateDashboardCards() {
            // Card de Medios
            const mediaCountEl = document.getElementById('media-count');
            if (mediaCountEl) mediaCountEl.textContent = userMediaData.length;

            // --- NUEVO: Calcular el espacio de almacenamiento usado ---
            if (currentUserData) {
                const usedBytes = userMediaData.reduce((sum, m) => sum + (m.size || 0), 0);
                const limitBytes = currentUserData.role === 'reseller' 
                    ? (currentUserData.totalStorageLimit ?? currentUserData.storageLimit ?? (100 * 1024 * 1024))
                    : (currentUserData.storageLimit ?? (100 * 1024 * 1024)); // 100MB default
                
                const usedMB = (usedBytes / (1024 * 1024)).toFixed(1);
                const limitMB = (limitBytes / (1024 * 1024)).toFixed(0);
                const percent = limitBytes > 0 ? Math.min((usedBytes / limitBytes) * 100, 100) : 100;

                const storageBar = document.getElementById('dashboard-storage-bar');
                const storageUsedEl = document.getElementById('dashboard-storage-used');
                const storageLimitEl = document.getElementById('dashboard-storage-limit');

                if (storageBar) {
                    storageBar.style.width = `${percent}%`;
                    storageBar.className = percent > 90 ? 'bg-red-500 h-1.5 rounded-full' : 'bg-pink-600 h-1.5 rounded-full';
                }
                if (storageUsedEl) storageUsedEl.textContent = `${usedMB} MB`;
                if (storageLimitEl) storageLimitEl.textContent = `${limitMB} MB`;
            }

            // Card de Playlists
            const visualPlaylistCountEl = document.getElementById('visual-playlist-count');
            if (visualPlaylistCountEl) visualPlaylistCountEl.textContent = userPlaylistsData.length;
            
            const musicPlaylistCountEl = document.getElementById('music-playlist-count');
            if (musicPlaylistCountEl) musicPlaylistCountEl.textContent = userMusicPlaylistsData.length;

            // Card de Estado de Pantallas
            const onlineCountEl = document.getElementById('online-count');
            const offlineCountEl = document.getElementById('offline-count');
            if (onlineCountEl && offlineCountEl) {
                let onlineCount = 0;
                userScreensData.forEach(screen => {
                    const lastSeen = screen.lastSeen?.toDate();
                    const isOnline = lastSeen && (new Date().getTime() - lastSeen.getTime()) < 150000; // 2.5 minutos
                    if (isOnline) onlineCount++;
                });
                onlineCountEl.textContent = onlineCount;
                offlineCountEl.textContent = userScreensData.length - onlineCount;
            }

            // Card de Archivos Recientes
            const recentUploadsContainer = document.getElementById('recent-uploads-container');
            if (recentUploadsContainer) {
                const sortedMedia = [...userMediaData].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
                const recentMedia = sortedMedia.slice(0, 3);

                recentUploadsContainer.innerHTML = '';
                if (recentMedia.length > 0) {
                    recentMedia.forEach(media => {
                        const isVideo = media.type.startsWith('video');
                        const isAudio = media.type.startsWith('audio');
                        
                        if (isAudio) {
                            const thumb = document.createElement('div');
                            thumb.className = 'recent-upload-thumb flex items-center justify-center bg-gray-800 text-gray-500 rounded-md overflow-hidden';
                            thumb.title = media.name;
                            thumb.innerHTML = `<svg class="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z"></path></svg>`;
                            recentUploadsContainer.appendChild(thumb);
                        } else {
                            const thumb = document.createElement(isVideo ? 'video' : 'img');
                            thumb.src = isVideo ? `${media.url.split('&token=')[0]}&token=${media.url.split('&token=')[1]}#t=0.5` : media.url;
                            thumb.title = media.name;
                            thumb.className = 'recent-upload-thumb object-cover';
                            if (isVideo) thumb.muted = true;
                            thumb.onerror = () => { thumb.src = 'https://placehold.co/100x60/EEE/31343C?text=Error'; };
                            recentUploadsContainer.appendChild(thumb);
                        }
                    });
                } else {
                    recentUploadsContainer.innerHTML = `<p class="text-xs text-gray-400 col-span-3 text-center" data-lang="dashboardNoRecentUploads">${translations[currentLang].dashboardNoRecentUploads || 'No hay archivos recientes.'}</p>`;
                }
            }

            // Card de Actividad Reciente
            const recentActivityContainer = document.getElementById('recent-activity-container');
            if (recentActivityContainer) {
                const recentScreens = userScreensData
                    .filter(s => s.lastScheduledAt)
                    .map(s => ({ ...s, type: 'screen' }));

                const recentGroups = userGroupsData
                    .filter(g => g.lastScheduledAt)
                    .map(g => ({ ...g, type: 'group' }));

                const allActivities = [...recentScreens, ...recentGroups]
                    .sort((a, b) => b.lastScheduledAt.seconds - a.lastScheduledAt.seconds)
                    .slice(0, 4); // Mostramos las 4 más recientes

                recentActivityContainer.innerHTML = '';
                if (allActivities.length > 0) {
                    allActivities.forEach(activity => {
                        const activityEl = document.createElement('div');
                        activityEl.className = 'flex items-center text-sm p-3 bg-neutral-950/60 border border-white/10 rounded-xl hover:bg-white/[0.04] transition-colors';
                        const icon = activity.type === 'screen' 
                            ? `<svg class="w-5 h-5 mr-3 text-violet-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path></svg>`
                            : `<svg class="w-5 h-5 mr-3 text-cyan-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.653-.124-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.653.124-1.283.356-1.857m0 0a3.002 3.002 0 013.292-2.296M12 10a4 4 0 110-8 4 4 0 010 8zm0 0a2 2 0 100-4 2 2 0 000 4z"></path></svg>`;
                        
                        const timeAgo = formatTimeAgo(activity.lastScheduledAt.toDate(), currentLang);

                        activityEl.innerHTML = `
                            ${icon}
                            <div class="flex-grow min-w-0">
                                <p class="font-semibold truncate text-white">${escapeHtml(activity.name)}</p>
                                <p class="text-xs text-neutral-400 mt-0.5">${timeAgo}</p>
                            </div>
                        `;
                        recentActivityContainer.appendChild(activityEl);
                    });
                } else {
                    recentActivityContainer.innerHTML = `<p class="text-xs text-neutral-400 text-center" data-lang="dashboardNoRecentActivity">${translations[currentLang].dashboardNoRecentActivity || 'No hay actividad reciente.'}</p>`;
                }
            }
        }

        /**
         * Inicializa la validación en tiempo real y desplegables en cascada para los formularios de perfil.
         */
        function initProfileFormValidation(formElement, userData) {
            if (!formElement) return;

            const countrySelect = formElement.querySelector('#profile-country');
            const citySelect = formElement.querySelector('#profile-city');
            const phoneCodeSelect = formElement.querySelector('#profile-phoneCode');
            const fullNameInput = formElement.querySelector('#profile-fullName');
            const taxIdInput = formElement.querySelector('#profile-taxId');
            const phoneInput = formElement.querySelector('#profile-phone');
            const addressInput = formElement.querySelector('#profile-address');
            const submitBtn = formElement.querySelector('#profile-submit-btn');

            if (!countrySelect || !citySelect || !phoneCodeSelect || !fullNameInput || !taxIdInput || !phoneInput || !addressInput) return;

            // 1. Poblar los selectores de Países y Prefijos Telefónicos
            phoneCodeSelect.innerHTML = '';
            countrySelect.innerHTML = '<option value="" disabled selected>Selecciona tu país...</option>';

            Object.keys(LOCATION_DATA).forEach(countryName => {
                const item = LOCATION_DATA[countryName];
                
                const optCountry = document.createElement('option');
                optCountry.value = countryName;
                optCountry.textContent = `${item.flag} ${countryName}`;
                countrySelect.appendChild(optCountry);

                const optPhone = document.createElement('option');
                optPhone.value = item.phoneCode;
                optPhone.textContent = `${item.flag} ${item.phoneCode}`;
                phoneCodeSelect.appendChild(optPhone);
            });

            // 2. Función para poblar Estados/Regiones en cascada
            const updateCities = (selectedCountryName, savedCity = '') => {
                citySelect.innerHTML = '<option value="" disabled selected>Selecciona tu estado/región...</option>';
                const countryInfo = LOCATION_DATA[selectedCountryName];

                if (countryInfo && countryInfo.states) {
                    countryInfo.states.forEach(stateName => {
                        const optState = document.createElement('option');
                        optState.value = stateName;
                        optState.textContent = stateName;
                        citySelect.appendChild(optState);
                    });
                    citySelect.disabled = false;
                } else {
                    citySelect.disabled = true;
                }

                if (savedCity && Array.from(citySelect.options).some(o => o.value === savedCity)) {
                    citySelect.value = savedCity;
                }
            };

            // 3. Cargar datos previos del usuario si existen
            if (userData.country && LOCATION_DATA[userData.country]) {
                countrySelect.value = userData.country;
                if (userData.phoneCode) {
                    phoneCodeSelect.value = userData.phoneCode;
                } else if (LOCATION_DATA[userData.country].phoneCode) {
                    phoneCodeSelect.value = LOCATION_DATA[userData.country].phoneCode;
                }
                updateCities(userData.country, userData.city || '');
            } else {
                countrySelect.value = "Chile";
                phoneCodeSelect.value = "+56";
                updateCities("Chile");
            }

            if (userData.phoneRaw) {
                phoneInput.value = userData.phoneRaw;
            } else if (userData.phone) {
                const parts = userData.phone.split(' ');
                if (parts.length > 1 && parts[0].startsWith('+')) {
                    phoneInput.value = parts.slice(1).join(' ');
                } else {
                    phoneInput.value = userData.phone;
                }
            }

            // 4. Lógica de Validación Estricta por campo
            const validateField = (inputEl, errorEl, isValidFn) => {
                const isValid = isValidFn();
                const isTouched = inputEl.dataset.touched === 'true';

                if (isValid) {
                    inputEl.classList.remove('border-red-500', 'focus:ring-red-500');
                    inputEl.classList.add('border-emerald-500', 'focus:ring-emerald-500');
                    if (errorEl) errorEl.classList.add('hidden');
                } else {
                    inputEl.classList.remove('border-emerald-500', 'focus:ring-emerald-500');
                    if (isTouched) {
                        inputEl.classList.add('border-red-500', 'focus:ring-red-500');
                        if (errorEl) errorEl.classList.remove('hidden');
                    }
                }
                return isValid;
            };

            const isFullNameValid = () => {
                const val = fullNameInput.value.trim();
                return val.length >= 3 && /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s.']{3,60}$/.test(val);
            };

            const isTaxIdValid = () => {
                const val = taxIdInput.value.trim();
                return val.length >= 5 && /^[a-zA-Z0-9.\-\/]{5,20}$/.test(val);
            };

            const isPhoneValid = () => {
                const val = phoneInput.value.replace(/\s+/g, '');
                return /^[0-9]{7,12}$/.test(val);
            };

            const isAddressValid = () => {
                const val = addressInput.value.trim();
                return val.length >= 7;
            };

            const isCountryValid = () => {
                return countrySelect.value && countrySelect.value !== '';
            };

            const isCityValid = () => {
                return citySelect.value && citySelect.value !== '';
            };

            const checkFormValidity = () => {
                const validName = validateField(fullNameInput, formElement.querySelector('#err-fullName'), isFullNameValid);
                const validTax = validateField(taxIdInput, formElement.querySelector('#err-taxId'), isTaxIdValid);
                const validPhone = validateField(phoneInput, formElement.querySelector('#err-phone'), isPhoneValid);
                const validAddr = validateField(addressInput, formElement.querySelector('#err-address'), isAddressValid);
                const validCountry = validateField(countrySelect, formElement.querySelector('#err-country'), isCountryValid);
                const validCity = validateField(citySelect, formElement.querySelector('#err-city'), isCityValid);

                const allValid = validName && validTax && validPhone && validAddr && validCountry && validCity;
                if (submitBtn) {
                    submitBtn.disabled = !allValid;
                }
                return allValid;
            };

            [fullNameInput, taxIdInput, phoneInput, addressInput, countrySelect, citySelect].forEach(field => {
                if (!field) return;
                field.addEventListener('blur', () => {
                    field.dataset.touched = 'true';
                    checkFormValidity();
                });
                field.addEventListener('input', () => {
                    checkFormValidity();
                });
                field.addEventListener('change', () => {
                    field.dataset.touched = 'true';
                    checkFormValidity();
                });
            });

            countrySelect.addEventListener('change', (e) => {
                const countryVal = e.target.value;
                if (LOCATION_DATA[countryVal]) {
                    phoneCodeSelect.value = LOCATION_DATA[countryVal].phoneCode;
                    updateCities(countryVal);
                }
                checkFormValidity();
            });

            checkFormValidity();
        }

        /**
         * Configura los formularios de perfil (obligatorio y "Mi Cuenta").
         * @param {object} user - El objeto de usuario de Firebase Auth.
         */
        async function setupProfileForms(user) {
            const template = document.getElementById('account-form-template').content.cloneNode(true);
            const accountForm = document.getElementById('account-form');
            const completeProfileForm = document.getElementById('complete-profile-form');

            const userDoc = await getDoc(doc(db, 'users', user.uid));
            const userData = userDoc.exists() ? userDoc.data() : {};

            const configureForm = (formElement) => {
                if (!formElement) return;

                formElement.innerHTML = '';
                formElement.appendChild(template.cloneNode(true));

                formElement.querySelector('#profile-email').value = user.email;
                formElement.querySelector('#profile-fullName').value = userData.fullName || '';
                formElement.querySelector('#profile-taxId').value = userData.taxId || '';
                formElement.querySelector('#profile-address').value = userData.address || '';

                const lang = currentLang;
                formElement.querySelector('#profile-fullName').placeholder = translations[lang].formFullName;
                formElement.querySelector('#profile-taxId').placeholder = translations[lang].formTaxId;
                formElement.querySelector('#profile-email').placeholder = translations[lang].emailPlaceholder;
                formElement.querySelector('#profile-address').placeholder = translations[lang].formAddress;

                initProfileFormValidation(formElement, userData);
            };

            configureForm(accountForm);
            configureForm(completeProfileForm);
        }

        /**
         * Guarda los datos del perfil en Firestore y maneja la UI.
         * @param {object} user - El objeto de usuario de Firebase.
         * @param {object} profileData - Los datos a guardar.
         * @param {string} formId - El ID del formulario que se envió.
         */
        async function saveProfileData(user, profileData, formId) {
            const form = document.getElementById(formId);
            const saveBtn = form.querySelector('button[type="submit"]');
            const saveBtnText = saveBtn.querySelector('span');
            const saveBtnIcon = saveBtn.querySelector('#save-btn-icon');
            
            const originalBtnText = saveBtnText.textContent;
            const originalBtnIconHTML = saveBtnIcon.innerHTML;

            saveBtn.disabled = true;
            saveBtnText.textContent = translations[currentLang].saving;
            // Opcional: Cambiar a un icono de "cargando"
            saveBtnIcon.innerHTML = `<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h5M20 20v-5h-5"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 9a9 9 0 0114.13-6.36M20 15a9 9 0 01-14.13 6.36"></path>`;
            saveBtnIcon.classList.add('animate-spin');

            try {
                await updateDoc(doc(db, 'users', user.uid), profileData);

                if (formId === 'complete-profile-form') {
                    window.location.reload(); // Recarga para que la app se inicie
                } else {
                    // --- LÓGICA DE FEEDBACK VISUAL ---
                    saveBtn.classList.remove('bg-violet-600', 'hover:bg-violet-700');
                    saveBtn.classList.add('bg-emerald-500'); // Color verde de éxito
                    saveBtnIcon.classList.remove('animate-spin');
                    saveBtnIcon.innerHTML = `<path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"></path>`; // Icono de check
                    saveBtnText.textContent = translations[currentLang].saved;

                    // Después de 2 segundos, restauramos el botón a su estado original
                    setTimeout(() => {
                        saveBtn.disabled = false;
                        saveBtnText.textContent = originalBtnText;
                        saveBtnIcon.innerHTML = originalBtnIconHTML;
                        saveBtn.classList.add('bg-violet-600', 'hover:bg-violet-700');
                        saveBtn.classList.remove('bg-emerald-500');
                    }, 2000);
                }
            } catch (error) {
                console.error("Error al guardar el perfil:", error);
                showMessage(translations[currentLang].saveProfileError, true);
                // Restauramos el botón inmediatamente si hay un error
                saveBtn.disabled = false;
                saveBtnText.textContent = originalBtnText;
                saveBtnIcon.innerHTML = originalBtnIconHTML;
                saveBtnIcon.classList.remove('animate-spin');
            }
        }
        
        function loadInitialData(userId, userRole) {
            unsubscribeMedia = initMediaView(userId, () => currentLang, (media) => {
                userMediaData = media;
                if (playlistsViewInstance) {
                    playlistsViewInstance.rerenderLibrary();
                } 
                updateDashboardCards();
            });
            playlistsViewInstance = initPlaylistsView(userId, () => currentLang, (playlists) => {
                userPlaylistsData = playlists;
                if (screensViewInstance) screensViewInstance.rerender();
                updateDashboardCards();
            }, () => userMediaData, (qrId) => { currentScreenForQr = qrId; }); // Pasamos la función para setear el QR
            unsubscribeMusicPlaylists = initMusicPlaylistsView(userId, () => currentLang, (musicPlaylists) => {
                userMusicPlaylistsData = musicPlaylists;
                if (screensViewInstance) screensViewInstance.rerender();
                updateDashboardCards();
            }, () => userMediaData);
            screensViewInstance = initScreensView(userId, () => userPlaylistsData, () => userMusicPlaylistsData, () => currentLang, () => userMediaData, (screens) => {
                userScreensData = screens;
                updateDashboardCards(); 
            }, () => userGroupsData, (screenId) => { currentScreenForQr = screenId; }); // Pasamos la función para setear el QR
            groupsViewInstance = initGroupsView(userId, () => currentLang, () => userScreensData, () => userPlaylistsData, () => userMusicPlaylistsData, (groups) => {
                userGroupsData = groups;
                updateDashboardCards();
            });

            // Cargar la vista de admin solo si el usuario es un reseller
            if (userRole === 'reseller') {
                adminViewInstance = initAdminView(userId, () => currentLang);
            }
        }

        async function initializeAppForUser(user, userData) {
            currentUserData = userData; // Guardamos la data globalmente
            setupProfileForms(user); // Prepara el formulario de "Mi Cuenta" en segundo plano

            const adminNavLink = document.getElementById('admin-nav-link');
            
            if (userData.role === 'reseller') {
                adminNavLink.classList.remove('hidden');
                // Solo aplicamos la marca blanca si el usuario es un reseller.
                await applyWhiteLabeling();
            } else {
                adminNavLink.classList.add('hidden');
            }

            loadInitialData(user.uid, userData.role);
            
            // Iniciar el listener de suscripción en tiempo real de Stripe
            listenToSubscription(user.uid);
        }

        // Listener para abrir el modal de QR desde playlistsView
        document.addEventListener('openQrContentModal', async (e) => {
            const qrMenuId = e.detail.qrMenuId;
            const qrContentRef = doc(db, 'qrMenus', qrMenuId);
            const qrContentSnap = await getDoc(qrContentRef);
            const existingIds = qrContentSnap.exists() ? qrContentSnap.data().items : [];

            const visualMedia = userMediaData.filter(media => !media.type.startsWith('audio/'));
            const qrContentMediaLibrary = document.getElementById('qr-content-media-library');
            qrContentMediaLibrary.innerHTML = '';
            visualMedia.forEach(media => {
                const isSelected = existingIds.includes(media.id);
                const card = createMediaCard(media, { isDraggable: false });
                // Añadimos una clase específica para el modal de QR
                card.classList.add('qr-media-card-selectable'); 
                if (isSelected) card.classList.add('selected');
                qrContentMediaLibrary.appendChild(card);
            });
        });

        // Listener para la selección de items en el modal de QR
        const qrContentMediaLibrary = document.getElementById('qr-content-media-library');
        const qrContentSaveBtn = document.getElementById('qr-content-save');
        const qrContentCancelBtn = document.getElementById('qr-content-cancel');
        const qrContentModal = document.getElementById('qr-content-modal');

        qrContentMediaLibrary.addEventListener('click', (e) => {
            const card = e.target.closest('.qr-media-card-selectable');
            if (card) {
                card.classList.toggle('selected');
            }
        });

        qrContentCancelBtn.addEventListener('click', () => qrContentModal.classList.remove('active'));

        qrContentSaveBtn.addEventListener('click', async () => {
            if (!currentScreenForQr) return;
        
            const selectedIds = [];
            qrContentMediaLibrary.querySelectorAll('.qr-media-card-selectable.selected').forEach(card => {
                const checkbox = card.querySelector('input[type="checkbox"]');
                if (checkbox) selectedIds.push(checkbox.dataset.mediaId);
            });
        
            if (currentScreenForQr.startsWith('qr_')) {
                const qrContentRef = doc(db, 'qrMenus', currentScreenForQr);
                await setDoc(qrContentRef, { items: selectedIds, userId: currentUserId }, { merge: true });
            } else {
                const screenRef = doc(db, 'screens', currentScreenForQr);
                await updateDoc(screenRef, { qrCodeItems: selectedIds });
            }
            qrContentModal.classList.remove('active');
        });

    // --- Quick Actions Logic ---
    const quickAddScreenBtn = document.getElementById('quick-add-screen');
    if (quickAddScreenBtn) {
        quickAddScreenBtn.addEventListener('click', () => {
            document.getElementById('add-screen-modal').classList.add('active');
        });
    }

    const quickAddPlaylistBtn = document.getElementById('quick-add-playlist');
    if (quickAddPlaylistBtn) {
        quickAddPlaylistBtn.addEventListener('click', () => {
            document.getElementById('add-playlist-modal').classList.add('active');
        });
    }

    // --- Lógica de Facturación y Stripe ---
    const qtyInput = document.getElementById('checkout-screens-qty');
    if (qtyInput) {
        qtyInput.addEventListener('input', updatePricePreview);
        qtyInput.addEventListener('change', updatePricePreview);
    }

    const checkoutBtn = document.getElementById('checkout-btn');
    if (checkoutBtn) {
        checkoutBtn.addEventListener('click', async () => {
            const user = auth.currentUser;
            if (!user) return;

            const qty = parseInt(qtyInput ? qtyInput.value : 1) || 1;

            checkoutBtn.disabled = true;
            const originalText = checkoutBtn.innerHTML;
            checkoutBtn.innerHTML = `<span>${translations[currentLang].redirectingToStripe || 'Redirigiendo a Stripe...'}</span>`;

            try {
                const checkoutSessionRef = await addDoc(
                    collection(db, "customers", user.uid, "checkout_sessions"),
                    {
                        price: STRIPE_PRICE_ID,
                        quantity: qty,
                        success_url: window.location.origin + "/app.html?session=success",
                        cancel_url: window.location.origin + "/app.html?session=cancel",
                    }
                );
                trackEvent('begin_checkout', { quantity: qty, currency: userCurrency });

                const unsubCheckout = onSnapshot(checkoutSessionRef, (snap) => {
                    const data = snap.data();
                    if (data) {
                        const { error, url } = data;
                        if (error) {
                            console.error("Error de Stripe Checkout:", error);
                            alert(`Error: ${error.message}`);
                            checkoutBtn.disabled = false;
                            checkoutBtn.innerHTML = originalText;
                            unsubCheckout();
                        }
                        if (url) {
                            unsubCheckout();
                            window.location.assign(url);
                        }
                    }
                }, (error) => {
                    console.error("[Stripe] Error de permisos en checkout session:", error);
                    alert("Error de permisos al iniciar el pago.");
                    checkoutBtn.disabled = false;
                    checkoutBtn.innerHTML = originalText;
                });
            } catch (error) {
                console.error("Error al iniciar checkout:", error);
                alert("Error al iniciar el pago.");
                checkoutBtn.disabled = false;
                checkoutBtn.innerHTML = originalText;
            }
        });
    }

    const manageBillingBtn = document.getElementById('manage-billing-btn');
    if (manageBillingBtn) {
        manageBillingBtn.addEventListener('click', async () => {
            const user = auth.currentUser;
            if (!user) return;

            manageBillingBtn.disabled = true;
            const originalText = manageBillingBtn.innerHTML;
            manageBillingBtn.innerHTML = `<span>${translations[currentLang].redirectingToStripe || 'Redirigiendo a Stripe...'}</span>`;

            try {
                const createPortalLink = httpsCallable(functions, "ext-firestore-stripe-payments-createPortalLink");
                const response = await createPortalLink({
                    returnUrl: window.location.origin + "/app.html",
                });
                
                const { url } = response.data;
                if (url) {
                    window.location.assign(url);
                } else {
                    throw new Error("No se devolvió ninguna URL para el portal.");
                }
            } catch (error) {
                console.error("[Stripe] Error al iniciar portal de Stripe:", error);
                alert(`Error al acceder al portal de facturación: ${error.message}`);
                manageBillingBtn.disabled = false;
                manageBillingBtn.innerHTML = originalText;
            }
        });
    }

    // --- Lógica de Eliminación de Cuenta ---
    const deleteAccountBtn = document.getElementById('delete-account-btn');
    const reauthModal = document.getElementById('reauth-modal');
    const reauthForm = document.getElementById('reauth-form');
    const reauthCancelBtn = document.getElementById('reauth-cancel');
    const reauthPasswordInput = document.getElementById('reauth-password');

    if (deleteAccountBtn) {
        deleteAccountBtn.addEventListener('click', () => {
            showConfirmModal(
                translations[currentLang].deleteAccountConfirmTitle || "Confirmar Eliminación de Cuenta",
                translations[currentLang].deleteAccountConfirmMsg || "Esta acción es irreversible y borrará todo tu contenido. ¿Seguro que deseas eliminar tu cuenta permanentemente?",
                async () => {
                    const user = auth.currentUser;
                    if (!user) return;
                    
                    // Mostrar loader
                    loader.style.display = 'flex';

                    try {
                        // Intentamos realizar la eliminación directamente
                        await purgeUserDataAndAuth(user);
                    } catch (error) {
                        loader.style.display = 'none';
                        if (error.code === 'auth/requires-recent-login') {
                            // Si requiere login reciente, intentamos manejarlo
                            const providerId = user.providerData[0]?.providerId;
                            if (providerId === 'google.com') {
                                try {
                                    loader.style.display = 'flex';
                                    const provider = new GoogleAuthProvider();
                                    await reauthenticateWithPopup(user, provider);
                                    await purgeUserDataAndAuth(user);
                                } catch (reauthErr) {
                                    loader.style.display = 'none';
                                    console.error("Error al re-autenticar con Google:", reauthErr);
                                    showMessage(translations[currentLang].deleteAccountError || "Error al eliminar la cuenta.", true);
                                }
                            } else {
                                // Para email/contraseña, abrimos el modal
                                if (reauthModal) {
                                    reauthPasswordInput.value = '';
                                    reauthModal.classList.add('active');
                                }
                            }
                        } else {
                            console.error("Error al eliminar cuenta:", error);
                            showMessage(translations[currentLang].deleteAccountError || "Error al eliminar la cuenta.", true);
                        }
                    }
                }
            );
        });
    }

    if (reauthCancelBtn && reauthModal) {
        reauthCancelBtn.addEventListener('click', () => {
            reauthModal.classList.remove('active');
        });
    }

    if (reauthForm) {
        reauthForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const password = reauthPasswordInput.value;
            const user = auth.currentUser;
            if (!user) return;

            reauthModal.classList.remove('active');
            loader.style.display = 'flex';

            try {
                const credential = EmailAuthProvider.credential(user.email, password);
                await reauthenticateWithCredential(user, credential);
                await purgeUserDataAndAuth(user);
            } catch (error) {
                loader.style.display = 'none';
                console.error("Error de re-autenticación:", error);
                showMessage(translations[currentLang].loginError || "Contraseña incorrecta.", true);
            }
        });
    }

    // Función interna para borrar los datos del usuario en Firestore y Storage, y luego borrar el usuario de Auth
    async function purgeUserDataAndAuth(user) {
        const userId = user.uid;

        // 1. Borrar archivos de Storage y docs de 'media'
        try {
            console.log("Iniciando purga de 'media' y Storage...");
            const mediaQuery = query(collection(db, 'media'), where('userId', '==', userId));
            const mediaDocs = await getDocs(mediaQuery);
            for (const mediaDoc of mediaDocs.docs) {
                const data = mediaDoc.data();
                if (data.storagePath) {
                    try {
                        await deleteObject(ref(storage, data.storagePath));
                    } catch (storageErr) {
                        console.warn(`No se pudo borrar el archivo de Storage: ${data.storagePath}`, storageErr);
                    }
                }
                await deleteDoc(doc(db, 'media', mediaDoc.id));
            }
            console.log("Purga de 'media' completada.");
        } catch (err) {
            console.error("Fallo al purgar 'media':", err);
        }

        // 2. Borrar 'playlists' y extraer 'qrMenuId's para borrarlos uno a uno
        try {
            console.log("Iniciando purga de 'playlists' y 'qrMenus' asociados...");
            const playlistsQuery = query(collection(db, 'playlists'), where('userId', '==', userId));
            const playlistsDocs = await getDocs(playlistsQuery);
            for (const playlistDoc of playlistsDocs.docs) {
                const items = playlistDoc.data().items || [];
                // Borrar los qrMenus referenciados en esta playlist
                for (const item of items) {
                    if (item.qrMenuId) {
                        try {
                            await deleteDoc(doc(db, 'qrMenus', item.qrMenuId));
                            console.log(`qrMenu ${item.qrMenuId} eliminado.`);
                        } catch (qrErr) {
                            console.warn(`No se pudo eliminar qrMenu ${item.qrMenuId}:`, qrErr);
                        }
                    }
                }
                await deleteDoc(doc(db, 'playlists', playlistDoc.id));
            }
            console.log("Purga de 'playlists' completada.");
        } catch (err) {
            console.error("Fallo al purgar 'playlists':", err);
        }

        // 3. Borrar 'musicPlaylists'
        try {
            console.log("Iniciando purga de 'musicPlaylists'...");
            const musicQuery = query(collection(db, 'musicPlaylists'), where('userId', '==', userId));
            const musicDocs = await getDocs(musicQuery);
            for (const musicDoc of musicDocs.docs) {
                await deleteDoc(doc(db, 'musicPlaylists', musicDoc.id));
            }
            console.log("Purga de 'musicPlaylists' completada.");
        } catch (err) {
            console.error("Fallo al purgar 'musicPlaylists':", err);
        }

        // 4. Borrar 'screens' (propios y asociados por pairedUserId)
        try {
            console.log("Iniciando purga de 'screens'...");
            const screensQuery = query(collection(db, 'screens'), where('userId', '==', userId));
            const screensDocs = await getDocs(screensQuery);
            for (const screenDoc of screensDocs.docs) {
                await deleteDoc(doc(db, 'screens', screenDoc.id));
            }

            const screensQuery2 = query(collection(db, 'screens'), where('pairedUserId', '==', userId));
            const screensDocs2 = await getDocs(screensQuery2);
            for (const doc2 of screensDocs2.docs) {
                await deleteDoc(doc(db, 'screens', doc2.id));
            }
            console.log("Purga de 'screens' completada.");
        } catch (err) {
            console.error("Fallo al purgar 'screens':", err);
        }

        // 5. Borrar 'groups'
        try {
            console.log("Iniciando purga de 'groups'...");
            const groupsQuery = query(collection(db, 'groups'), where('userId', '==', userId));
            const groupsDocs = await getDocs(groupsQuery);
            for (const groupDoc of groupsDocs.docs) {
                await deleteDoc(doc(db, 'groups', groupDoc.id));
            }
            console.log("Purga de 'groups' completada.");
        } catch (err) {
            console.error("Fallo al purgar 'groups':", err);
        }

        // 6. Borrar documento del perfil de usuario en 'users'
        try {
            console.log("Iniciando eliminación del perfil en 'users'...");
            await deleteDoc(doc(db, 'users', userId));
            console.log("Perfil en 'users' eliminado.");
        } catch (err) {
            console.error("Fallo al eliminar perfil en 'users' (puede ser restricción de reglas de Firestore):", err);
        }

        // 7. Eliminar el usuario de Firebase Auth
        console.log("Eliminando usuario de Firebase Auth...");
        await deleteUser(user);
        console.log("Usuario de Firebase Auth eliminado con éxito.");

        loader.style.display = 'none';
        window.location.href = 'landing/index.html';
    }

});
