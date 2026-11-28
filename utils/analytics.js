// utils/analytics.js
// Gestor centralizado de analítica (GA4, Microsoft Clarity y Meta Pixel)
// condicionado estrictamente al consentimiento explícito de cookies.

const GA4_MEASUREMENT_ID = 'G-WDGLWE6FMD';
const CLARITY_PROJECT_ID = 'zkfd6e75bv';
const META_PIXEL_ID = '4549835142011731';
const CONSENT_STORAGE_KEY = 'nexus_cookie_consent';

let trackersLoaded = false;
let landingEventsBound = false;

const META_EVENT_MAP = {
    generate_lead: 'Lead',
    sign_up: 'CompleteRegistration',
    begin_checkout: 'InitiateCheckout',
    contact: 'Contact',
};

/**
 * Devuelve el estado de consentimiento guardado ('accepted', 'rejected' o null).
 */
export function getConsentStatus() {
    try {
        const value = localStorage.getItem(CONSENT_STORAGE_KEY);
        return value === 'accepted' || value === 'rejected' ? value : null;
    } catch {
        return null;
    }
}

/**
 * Guarda la decisión de cookies ('accepted' o 'rejected') y activa o detiene trackers.
 * @param {'accepted'|'rejected'} status
 */
export function setConsentStatus(status) {
    if (status !== 'accepted' && status !== 'rejected') return;

    try {
        localStorage.setItem(CONSENT_STORAGE_KEY, status);
    } catch {
        // Ignorar si localStorage no está disponible
    }

    if (status === 'accepted') {
        loadAnalyticsTrackers();
    } else if (typeof window.clarity === 'function') {
        window.clarity('consent', false);
    }
}

function loadGA4() {
    if (!GA4_MEASUREMENT_ID) return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () {
        window.dataLayer.push(arguments);
    };
    window.gtag('js', new Date());
    window.gtag('config', GA4_MEASUREMENT_ID, { anonymize_ip: true });

    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA4_MEASUREMENT_ID)}`;
    document.head.appendChild(script);
}

function loadClarity() {
    if (!CLARITY_PROJECT_ID) return;
    (function (c, l, a, r, i, t, y) {
        c[a] = c[a] || function () {
            (c[a].q = c[a].q || []).push(arguments);
        };
        t = l.createElement(r);
        t.async = 1;
        t.src = 'https://www.clarity.ms/tag/' + i;
        y = l.getElementsByTagName(r)[0];
        y.parentNode.insertBefore(t, y);
    })(window, document, 'clarity', 'script', CLARITY_PROJECT_ID);

    window.clarity('consent', true);
}

function loadMetaPixel() {
    if (!META_PIXEL_ID) return;
    (function (f, b, e, v, n, t, s) {
        if (f.fbq) return;
        n = f.fbq = function () {
            n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
        };
        if (!f._fbq) f._fbq = n;
        n.push = n;
        n.loaded = !0;
        n.version = '2.0';
        n.queue = [];
        t = b.createElement(e);
        t.async = !0;
        t.src = v;
        s = b.getElementsByTagName(e)[0];
        s.parentNode.insertBefore(t, s);
    })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');

    window.fbq('init', META_PIXEL_ID);
    window.fbq('track', 'PageView');
}

/**
 * Carga GA4, Clarity y Meta Pixel una única vez y solo si el usuario aceptó cookies.
 */
export function loadAnalyticsTrackers() {
    if (trackersLoaded || getConsentStatus() !== 'accepted') return;
    trackersLoaded = true;

    loadGA4();
    loadClarity();
    loadMetaPixel();
}

/**
 * Envía un evento de conversión a GA4 y Meta Pixel si existe consentimiento aceptado.
 * @param {string} eventName
 * @param {Record<string, unknown>} [params]
 */
export function trackEvent(eventName, params = {}) {
    if (getConsentStatus() !== 'accepted') return;

    if (typeof window.gtag === 'function') {
        window.gtag('event', eventName, params);
    }

    const metaEvent = META_EVENT_MAP[eventName];
    if (metaEvent && typeof window.fbq === 'function') {
        window.fbq('track', metaEvent, params);
    }
}

function bindLandingConversionEvents() {
    if (landingEventsBound) return;
    landingEventsBound = true;

    document.addEventListener('click', (event) => {
        const waLink = event.target.closest('a[href*="wa.me"]');
        if (waLink) {
            trackEvent('generate_lead', { method: 'whatsapp' });
        }
    });

    const chatbotToggleBtn = document.getElementById('chatbot-toggle-btn');
    if (chatbotToggleBtn) {
        chatbotToggleBtn.addEventListener(
            'click',
            () => {
                trackEvent('contact', { method: 'chatbot_nexus' });
            },
            { once: true }
        );
    }
}

/**
 * Inicializa la carga condicional de analítica y opcionalmente los eventos de la landing.
 * @param {{ bindLandingEvents?: boolean }} [options]
 */
export function initAnalytics({ bindLandingEvents = false } = {}) {
    if (getConsentStatus() === 'accepted') {
        loadAnalyticsTrackers();
    }

    if (bindLandingEvents) {
        bindLandingConversionEvents();
    }
}

/**
 * Controla el banner de cookies (#cookie-consent-banner) diferenciando Aceptar y Rechazar.
 */
export function initCookieBanner() {
    const cookieBanner = document.getElementById('cookie-consent-banner');
    const rejectCookiesBtn = document.getElementById('reject-cookies-btn');
    const acceptCookiesBtn = document.getElementById('accept-cookies-btn');

    if (!cookieBanner || !acceptCookiesBtn || !rejectCookiesBtn) return;

    if (getConsentStatus() === null) {
        setTimeout(() => {
            cookieBanner.classList.add('show');
        }, 500);
    }

    acceptCookiesBtn.addEventListener('click', () => {
        setConsentStatus('accepted');
        cookieBanner.classList.remove('show');
    });

    rejectCookiesBtn.addEventListener('click', () => {
        setConsentStatus('rejected');
        cookieBanner.classList.remove('show');
    });
}
