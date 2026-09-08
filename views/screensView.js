// views/screensView.js

import { db } from '../firebase-config.js';
import { getAuth } from 'https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js';
import { collection, query, where, onSnapshot, doc, addDoc, deleteDoc, updateDoc, serverTimestamp, getDoc, getDocs, setDoc, arrayUnion, arrayRemove } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { showConfirmModal } from '../utils/modals.js';
import { translations } from '../utils/translations.js';
import { escapeHtml } from '../utils/sanitize.js';

// DOM Elements
const addScreenBtn = document.getElementById('add-screen-btn');
const addScreenModal = document.getElementById('add-screen-modal');
const addScreenForm = document.getElementById('add-screen-form');
const newScreenNameInput = document.getElementById('new-screen-name');
const addScreenCancelBtn = document.getElementById('add-screen-cancel');
const pairingCodeModal = document.getElementById('pairing-code-modal');
const pairingCodeDisplay = document.getElementById('pairing-code-display');
const pairingCodeCloseBtn = document.getElementById('pairing-code-close');
const screensListContainer = document.getElementById('screens-list');
const qrContentModal = document.getElementById('qr-content-modal');
const qrContentMediaLibrary = document.getElementById('qr-content-media-library');
const qrContentCancelBtn = document.getElementById('qr-content-cancel');
const qrContentSaveBtn = document.getElementById('qr-content-save');
const scheduleModal = document.getElementById('schedule-modal');
const scheduleModalCloseBtn = document.getElementById('schedule-modal-close');
const addScheduleRuleForm = document.getElementById('add-schedule-rule-form');
const scheduleRulesListEl = document.getElementById('schedule-rules-list');

// State
let currentUserId = null;
let listenersAttached = false;
let allUserMedia = [];
let allVisualPlaylists = [];
let allMusicPlaylists = [];
let setCurrentQrId = () => {};
let currentScreenForSchedule = null;

// --- PRESETS DE NOTICIAS (Estilo ScreenCorp) ---
const RSS_PRESETS = [
    { name: '--- Personalizado / Custom ---', url: '' },
    { name: '🌎 BBC Mundo (Español)', url: 'https://www.bbc.com/mundo/ultimas_noticias/index.xml' },
    { name: '🇪🇸 El País - Portada (Español)', url: 'https://feeds.elpais.com/mrss-s/pages/ep/site/elpais.com/portada' },
    { name: '🇺🇸 CNN Top Stories (English)', url: 'http://rss.cnn.com/rss/edition.rss' },
    { name: '🇬🇧 BBC World (English)', url: 'http://feeds.bbci.co.uk/news/world/rss.xml' },
    { name: '🇧🇷 G1 - Todas as notícias (Português)', url: 'https://g1.globo.com/rss/g1/' },
    { name: '🇧🇷 UOL Notícias (Português)', url: 'http://rss.uol.com.br/feed/noticias.xml' },
    { name: '⚽ ESPN Sports (Global)', url: 'https://www.espn.com/espn/rss/news' },
    { name: '💻 TechCrunch (Tecnología)', url: 'https://techcrunch.com/feed/' },
    { name: '💼 Forbes (Business)', url: 'https://www.forbes.com/business/feed/' }
];

function generateScheduleSummary(rules, type, allPlaylists, lang) {
    if (!rules || rules.length === 0) {
        return `<p class="text-xs text-center text-neutral-400 p-2">${translations[lang].scheduleNoRules || 'No hay reglas de horario.'}</p>`;
    }

    const daysOfWeek = (lang === 'es') ? ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

    return rules.map(rule => {
        const playlistId = type === 'visual' ? rule.playlistId : rule.musicPlaylistId;
        const playlist = allPlaylists.find(p => p.id === playlistId);
        const daysStr = rule.days.map(d => daysOfWeek[d % 7]).join(', ');

        const safePlaylistName = playlist ? escapeHtml(playlist.name) : (translations[lang].playlistDeleted || 'Playlist eliminada');
        let content = `<p class="font-semibold text-white truncate">${safePlaylistName}</p>`;
        if (type === 'music' && playlist) {
            content = `<p class="font-semibold text-cyan-300 truncate">🎵 ${safePlaylistName}</p>`;
        }

        return `<div class="text-xs p-2.5 bg-neutral-950/60 rounded-lg border border-white/10 shadow-inner">
                    ${content}
                    <p class="text-neutral-400 mt-0.5">${daysStr} | ${escapeHtml(rule.startTime)} - ${escapeHtml(rule.endTime)}</p>
                </div>`;
    }).join('');
}

function renderScreens(screens, visualPlaylists, musicPlaylists, currentLang, userMedia, groups) {
    allUserMedia = userMedia;
    allVisualPlaylists = visualPlaylists;
    allMusicPlaylists = musicPlaylists;
    screensListContainer.innerHTML = screens.length === 0 ? `<p class="text-neutral-400 col-span-full text-center py-8">No hay pantallas registradas.</p>` : '';
    screens.forEach(screen => {
        const visualOptions = visualPlaylists.map(p => `<option value="${p.id}" ${screen.playlistId === p.id ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('');
        const musicOptions = musicPlaylists.map(p => `<option value="${p.id}" ${screen.musicPlaylistId === p.id ? 'selected' : ''}>${escapeHtml(p.name)}</option>`).join('');

        // Generar opciones para el selector de noticias
        const newsOptions = RSS_PRESETS.map(preset => {
            // Intentamos detectar si la URL actual coincide con un preset
            const isSelected = screen.newsRssUrl === preset.url;
            return `<option value="${preset.url}" ${isSelected ? 'selected' : ''}>${preset.name}</option>`;
        }).join('');

        // --- LÓGICA DE ESTADO ONLINE/OFFLINE ---
        const lastSeen = screen.lastSeen?.toDate();
        const now = new Date();
        // Consideramos online si el último latido fue hace menos de 2.5 minutos (150 segundos) para dar un margen.
        const isOnline = lastSeen && (now.getTime() - lastSeen.getTime()) / 1000 < 150;

        // Modos de programación independientes
        const isVisualAdvanced = screen.visualSchedulingMode === 'advanced';
        const isMusicAdvanced = screen.musicSchedulingMode === 'advanced';

        const safeScreenName = escapeHtml(screen.name || 'Pantalla');
        const safePairingCode = escapeHtml(screen.pairingCode || '');

        const card = document.createElement('div');
        card.className = 'card card-glass p-0 flex flex-col overflow-hidden group transition-all duration-300 hover:shadow-2xl hover:border-violet-500/30';
        
        // --- HEADER SECTION ---
        const headerHtml = `
            <div class="p-5 border-b border-white/10 bg-white/[0.03] relative">
                <div class="flex justify-between items-start">
                    <div class="flex items-center gap-3.5">
                        <div class="relative">
                            <div class="w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-600 via-indigo-600 to-cyan-600 flex items-center justify-center text-white shadow-lg shadow-violet-950/50 border border-white/20">
                                <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"></path></svg>
                            </div>
                            <div class="absolute -bottom-1 -right-1 w-4 h-4 border-2 border-neutral-900 rounded-full ${isOnline ? 'bg-emerald-400 shadow-sm shadow-emerald-500' : 'bg-red-500 shadow-sm shadow-red-500'}" title="${isOnline ? 'Online' : 'Offline'}"></div>
                        </div>
                        <div>
                            <h4 class="text-lg font-bold text-white leading-tight">${safeScreenName}</h4>
                            <div class="flex items-center gap-2 mt-1">
                                <span class="text-xs font-medium text-neutral-400 uppercase tracking-wider">${translations[currentLang].code}:</span>
                                <span class="font-mono text-xs bg-neutral-950/80 text-violet-300 px-2 py-0.5 rounded-full border border-white/10 shadow-inner">${screen.isPaired ? `✅ ${translations[currentLang].paired || 'Enlazada'}` : safePairingCode}</span>
                            </div>
                        </div>
                    </div>
                    <button data-screen-id="${screen.id}" class="delete-screen-btn text-neutral-400 hover:text-red-400 transition-colors p-2 rounded-xl hover:bg-red-500/10">
                        <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                    </button>
                </div>
            </div>
        `;

        // --- CONTENT SECTION (PLAYLISTS) ---
        const contentHtml = `
            <div class="p-5 space-y-4 bg-white/[0.01]">
                <h5 class="text-xs font-bold text-neutral-400 uppercase tracking-wider flex items-center gap-2">
                    <svg class="w-4 h-4 text-violet-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"></path><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                    Contenido
                </h5>
                
                <!-- Music Playlist -->
                <div class="bg-neutral-900/70 rounded-2xl p-4 border border-white/10 shadow-inner">
                    <div class="flex justify-between items-center mb-3">
                        <label class="text-sm font-semibold text-neutral-200 flex items-center gap-2">
                            <span class="w-2 h-2 rounded-full bg-pink-400 shadow-sm shadow-pink-400"></span> ${translations[currentLang].musicPlaylist}
                        </label>
                        <div class="flex bg-neutral-950/80 rounded-full p-0.5 border border-white/10">
                            <button class="px-2.5 py-1 text-[11px] font-semibold rounded-full ${!isMusicAdvanced ? 'bg-violet-600 shadow text-white' : 'text-neutral-400 hover:text-neutral-200'} scheduling-mode-btn transition-all" data-mode="simple" data-type="music" data-screen-id="${screen.id}">${translations[currentLang].simpleMode}</button>
                            <button class="px-2.5 py-1 text-[11px] font-semibold rounded-full ${isMusicAdvanced ? 'bg-violet-600 shadow text-white' : 'text-neutral-400 hover:text-neutral-200'} scheduling-mode-btn transition-all" data-mode="advanced" data-type="music" data-screen-id="${screen.id}">${translations[currentLang].advancedMode}</button>
                        </div>
                    </div>

                    <div class="simple-schedule-container ${isMusicAdvanced ? 'hidden' : ''}" data-type="music">
                        <select data-screen-id="${screen.id}" class="music-playlist-select custom-select text-sm w-full">
                            <option value="">${translations[currentLang].none}</option>
                            ${musicOptions}
                        </select>
                    </div>
                    <div class="advanced-schedule-container ${!isMusicAdvanced ? 'hidden' : ''}" data-type="music">
                        <div class="schedule-summary-list space-y-1.5 mb-2.5 max-h-24 overflow-y-auto text-xs">
                             ${generateScheduleSummary(screen.musicScheduleRules, 'music', musicPlaylists, currentLang)}
                        </div>
                        <button data-screen-id="${screen.id}" data-type="music" class="manage-schedule-btn btn-secondary w-full py-2 text-xs font-semibold !rounded-full shadow-sm">${translations[currentLang].manageSchedule}</button>
                    </div>
                </div>

                <!-- Visual Playlist -->
                <div class="bg-neutral-900/70 rounded-2xl p-4 border border-white/10 shadow-inner">
                    <div class="flex justify-between items-center mb-3">
                        <label class="text-sm font-semibold text-neutral-200 flex items-center gap-2">
                            <span class="w-2 h-2 rounded-full bg-cyan-400 shadow-sm shadow-cyan-400"></span> ${translations[currentLang].visualPlaylist}
                        </label>
                        <div class="flex bg-neutral-950/80 rounded-full p-0.5 border border-white/10">
                            <button class="px-2.5 py-1 text-[11px] font-semibold rounded-full ${!isVisualAdvanced ? 'bg-violet-600 shadow text-white' : 'text-neutral-400 hover:text-neutral-200'} scheduling-mode-btn transition-all" data-mode="simple" data-type="visual" data-screen-id="${screen.id}">${translations[currentLang].simpleMode}</button>
                            <button class="px-2.5 py-1 text-[11px] font-semibold rounded-full ${isVisualAdvanced ? 'bg-violet-600 shadow text-white' : 'text-neutral-400 hover:text-neutral-200'} scheduling-mode-btn transition-all" data-mode="advanced" data-type="visual" data-screen-id="${screen.id}">${translations[currentLang].advancedMode}</button>
                        </div>
                    </div>
                    
                    <div class="simple-schedule-container ${isVisualAdvanced ? 'hidden' : ''}" data-type="visual">
                        <select data-screen-id="${screen.id}" class="playlist-select custom-select text-sm w-full">
                            <option value="">${translations[currentLang].none}</option>
                            ${visualOptions}
                        </select>
                    </div>
                    <div class="advanced-schedule-container ${!isVisualAdvanced ? 'hidden' : ''}" data-type="visual">
                        <div class="schedule-summary-list space-y-1.5 mb-2.5 max-h-24 overflow-y-auto text-xs">
                            ${generateScheduleSummary(screen.visualScheduleRules, 'visual', visualPlaylists, currentLang)}
                        </div>
                        <button data-screen-id="${screen.id}" data-type="visual" class="manage-schedule-btn btn-secondary w-full py-2 text-xs font-semibold !rounded-full shadow-sm">${translations[currentLang].manageSchedule}</button>
                    </div>
                </div>
            </div>
        `;

        // --- WIDGETS SECTION ---
        const widgetsHtml = `
            <div class="p-5 bg-neutral-950/40 border-t border-white/10 flex-grow">
                <h5 class="text-xs font-bold text-neutral-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <svg class="w-4 h-4 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"></path></svg>
                    Widgets
                </h5>
                <div class="space-y-3">
                    <!-- Clock -->
                    <div class="flex items-center justify-between p-2.5 rounded-xl hover:bg-white/[0.04] transition-colors border border-transparent hover:border-white/5">
                        <div class="flex items-center gap-3">
                            <div class="p-2 bg-indigo-500/10 text-indigo-400 rounded-lg border border-indigo-500/20"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg></div>
                            <span class="text-sm font-medium text-neutral-200">${translations[currentLang].showClock}</span>
                        </div>
                        <label class="toggle-switch scale-75 origin-right">
                            <input type="checkbox" id="clock-toggle-${screen.id}" data-screen-id="${screen.id}" class="clock-toggle-checkbox" ${screen.showClock ? 'checked' : ''}>
                            <span class="toggle-slider"></span>
                        </label>
                    </div>

                    <!-- Weather -->
                    <div class="group">
                        <div class="flex items-center justify-between p-2.5 rounded-xl hover:bg-white/[0.04] transition-colors border border-transparent hover:border-white/5">
                            <div class="flex items-center gap-3">
                                <div class="p-2 bg-sky-500/10 text-sky-400 rounded-lg border border-sky-500/20"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 15a4 4 0 004 4h9a5 5 0 10-.1-9.999 5.002 5.002 0 10-9.78 2.096A4.001 4.001 0 003 15z"></path></svg></div>
                                <span class="text-sm font-medium text-neutral-200">${translations[currentLang].showWeather}</span>
                            </div>
                            <label class="toggle-switch scale-75 origin-right">
                                <input type="checkbox" id="weather-toggle-${screen.id}" data-screen-id="${screen.id}" class="weather-toggle-checkbox" ${screen.showWeather ? 'checked' : ''}>
                                <span class="toggle-slider"></span>
                            </label>
                        </div>
                        <div class="${screen.showWeather ? 'block' : 'hidden'} px-2 pb-2 pt-1 animate-fadeIn">
                            <input type="text" id="weather-location-${screen.id}" data-screen-id="${screen.id}" class="weather-location-input w-full text-xs px-3 py-2 rounded-lg border border-white/10 bg-neutral-900/80 text-white placeholder-neutral-500 focus:border-sky-500 outline-none transition-all" value="${escapeHtml(screen.weatherLocation || '')}" placeholder="${translations[currentLang].weatherLocationPlaceholder}">
                        </div>
                    </div>

                    <!-- News -->
                    <div class="group">
                        <div class="flex items-center justify-between p-2.5 rounded-xl hover:bg-white/[0.04] transition-colors border border-transparent hover:border-white/5">
                            <div class="flex items-center gap-3">
                                <div class="p-2 bg-orange-500/10 text-orange-400 rounded-lg border border-orange-500/20"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z"></path></svg></div>
                                <span class="text-sm font-medium text-neutral-200">${translations[currentLang].showNews}</span>
                            </div>
                            <label class="toggle-switch scale-75 origin-right">
                                <input type="checkbox" id="news-toggle-${screen.id}" data-screen-id="${screen.id}" class="news-toggle-checkbox" ${screen.showNews ? 'checked' : ''}>
                                <span class="toggle-slider"></span>
                            </label>
                        </div>
                        <div class="${screen.showNews ? 'block' : 'hidden'} px-2 pb-2 pt-1 space-y-2 animate-fadeIn">
                            <div>
                                <label class="block text-[10px] font-bold text-neutral-400 uppercase tracking-wider mb-1">${translations[currentLang].selectNewsSource}</label>
                                <select data-screen-id="${screen.id}" class="news-preset-select custom-select w-full text-xs px-2.5 py-1.5 rounded-lg border border-white/10 bg-neutral-900/80 text-white outline-none transition-all mb-2">${newsOptions}</select>
                            </div>
                            <input type="url" id="news-rss-url-${screen.id}" data-screen-id="${screen.id}" class="news-rss-url-input w-full text-xs px-3 py-2 rounded-lg border border-white/10 bg-neutral-900/80 text-white placeholder-neutral-500 focus:border-orange-500 outline-none transition-all" value="${escapeHtml(screen.newsRssUrl || '')}" placeholder="${translations[currentLang].rssFeedUrlPlaceholder}">
                            <div class="flex gap-2">
                                <input type="number" id="news-limit-${screen.id}" data-screen-id="${screen.id}" class="news-limit-input w-1/2 text-xs px-3 py-2 rounded-lg border border-white/10 bg-neutral-900/80 text-white placeholder-neutral-500 focus:border-orange-500 outline-none" value="${screen.newsLimit || 5}" min="1" max="20" placeholder="Limit">
                                <input type="number" id="news-speed-${screen.id}" data-screen-id="${screen.id}" class="news-speed-input w-1/2 text-xs px-3 py-2 rounded-lg border border-white/10 bg-neutral-900/80 text-white placeholder-neutral-500 focus:border-orange-500 outline-none" value="${screen.newsSpeed || 7}" min="3" max="60" placeholder="Speed (s)">
                            </div>
                        </div>
                    </div>

                    <!-- Currency -->
                    <div class="group">
                        <div class="flex items-center justify-between p-2.5 rounded-xl hover:bg-white/[0.04] transition-colors border border-transparent hover:border-white/5">
                            <div class="flex items-center gap-3">
                                <div class="p-2 bg-emerald-500/10 text-emerald-400 rounded-lg border border-emerald-500/20"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg></div>
                                <span class="text-sm font-medium text-neutral-200">${translations[currentLang].showCurrency}</span>
                            </div>
                            <label class="toggle-switch scale-75 origin-right">
                                <input type="checkbox" id="currency-toggle-${screen.id}" data-screen-id="${screen.id}" class="currency-toggle-checkbox" ${screen.showCurrency ? 'checked' : ''}>
                                <span class="toggle-slider"></span>
                            </label>
                        </div>
                        <div class="${screen.showCurrency ? 'block' : 'hidden'} px-2 pb-2 pt-1 animate-fadeIn">
                            <select id="currency-country-${screen.id}" data-screen-id="${screen.id}" class="currency-country-select custom-select w-full text-xs px-2.5 py-1.5 rounded-lg border border-white/10 bg-neutral-900/80 text-white outline-none transition-all">
                                <option value="PY" ${screen.currencyCountry === 'PY' ? 'selected' : ''}>Paraguay (PYG)</option>
                                <option value="AR" ${screen.currencyCountry === 'AR' ? 'selected' : ''}>Argentina (ARS)</option>
                                <option value="BR" ${screen.currencyCountry === 'BR' ? 'selected' : ''}>Brasil (BRL)</option>
                                <option value="US" ${screen.currencyCountry === 'US' ? 'selected' : ''}>Estados Unidos (USD)</option>
                                <option value="UY" ${screen.currencyCountry === 'UY' ? 'selected' : ''}>Uruguay (UYU)</option>
                                <option value="CL" ${screen.currencyCountry === 'CL' ? 'selected' : ''}>Chile (CLP)</option>
                                <option value="CO" ${screen.currencyCountry === 'CO' ? 'selected' : ''}>Colombia (COP)</option>
                                <option value="VE" ${screen.currencyCountry === 'VE' ? 'selected' : ''}>Venezuela (VES)</option>
                                <option value="MX" ${screen.currencyCountry === 'MX' ? 'selected' : ''}>México (MXN)</option>
                                <option value="PE" ${screen.currencyCountry === 'PE' ? 'selected' : ''}>Perú (PEN)</option>
                                <option value="BO" ${screen.currencyCountry === 'BO' ? 'selected' : ''}>Bolivia (BOB)</option>
                            </select>
                        </div>
                    </div>

                    <!-- QR Code -->
                    <div class="group">
                        <div class="flex items-center justify-between p-2.5 rounded-xl hover:bg-white/[0.04] transition-colors border border-transparent hover:border-white/5">
                            <div class="flex items-center gap-3">
                                <div class="p-2 bg-purple-500/10 text-purple-400 rounded-lg border border-purple-500/20"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg></div>
                                <span class="text-sm font-medium text-neutral-200">${translations[currentLang].showQrOnScreen}</span>
                            </div>
                            <label class="toggle-switch scale-75 origin-right">
                                <input type="checkbox" id="show-qr-toggle-${screen.id}" data-screen-id="${screen.id}" class="show-qr-toggle-checkbox" ${screen.showQrOnPlayer ? 'checked' : ''}>
                                <span class="toggle-slider"></span>
                            </label>
                        </div>
                        <div class="${screen.showQrOnPlayer ? 'block' : 'hidden'} px-2 pb-2 pt-1 space-y-2 animate-fadeIn">
                            <input type="text" id="qr-text-${screen.id}" data-screen-id="${screen.id}" class="qr-text-input w-full text-xs px-3 py-2 rounded-lg border border-white/10 bg-neutral-900/80 text-white placeholder-neutral-500 focus:border-purple-500 outline-none transition-all" value="${escapeHtml(screen.qrCodeText || '')}" placeholder="${translations[currentLang].qrTextPlaceholder}">
                            <button data-screen-id="${screen.id}" class="select-qr-content-btn w-full py-2 text-xs font-semibold text-neutral-200 bg-neutral-800 hover:bg-neutral-700 rounded-lg border border-white/10 transition-all">${translations[currentLang].selectQrContent}</button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        card.innerHTML = headerHtml + contentHtml + widgetsHtml;
        screensListContainer.appendChild(card);

    });
}

function loadScreens(userId, visualPlaylists, musicPlaylists, currentLang, userMedia, onUpdate, groups) {
    const q = query(collection(db, 'screens'), where('userId', '==', userId));
    return onSnapshot(q, (snapshot) => {
        const screens = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
        // Ahora pasamos todos los parámetros a la función que dibuja
        renderScreens(screens, visualPlaylists, musicPlaylists, currentLang, userMedia, groups);
        onUpdate(screens); // Notificamos al script principal sobre los cambios
    });
}

export function initScreensView(userId, getPlaylists, getMusicPlaylists, getLang, getMedia, onUpdateCallback, getGroups, setQrIdCallback) {
    currentUserId = userId;

    if (!listenersAttached) {
        addScreenBtn.addEventListener('click', () => {
            addScreenModal.classList.add('active');
        });

        addScreenCancelBtn.addEventListener('click', () => addScreenModal.classList.remove('active'));
        pairingCodeCloseBtn.addEventListener('click', () => pairingCodeModal.classList.remove('active'));
        scheduleModalCloseBtn.addEventListener('click', () => scheduleModal.classList.remove('active'));

        addScreenForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            try {
                const lang = getLang(); // Obtiene el idioma actual
                const userDocRef = doc(db, 'users', currentUserId); // Usa el currentUserId que ya tenemos
                let userDocSnap = await getDoc(userDocRef);
        
                if (!userDocSnap.exists()) {
                    const auth = getAuth();
                    const user = auth.currentUser; // Obtiene el usuario autenticado
                    await setDoc(userDocRef, {
                        email: user.email,
                        createdAt: serverTimestamp(),
                        screenLimit: 0
                    });
                    userDocSnap = await getDoc(userDocRef); // Re-fetch after creation
                }
                const userData = userDocSnap.data() || {};
                const screenLimit = userData.role === 'reseller'
                    ? (userData.totalScreenLimit ?? userData.screenLimit ?? 3)
                    : (userData.screenLimit ?? 3);
        
                const screensQuery = query(collection(db, 'screens'), where('userId', '==', currentUserId));
                const screensSnapshot = await getDocs(screensQuery);
                const currentScreenCount = screensSnapshot.size;
        
                if (currentScreenCount >= screenLimit) {
                    const limitMsg = translations[lang].screenLimitReached.replace('{limit}', screenLimit);
                    const updateMsg = translations[lang].updatePlanPrompt;
                    alert(`${limitMsg}\n${updateMsg}`);
                    return;
                }
        
                const screenName = newScreenNameInput.value.trim();
                if (!screenName) return;
        
                const pairingCode = Math.random().toString(36).substring(2, 8).toUpperCase();
                await addDoc(collection(db, 'screens'), {
                    userId: currentUserId,
                    name: screenName,
                    pairingCode: pairingCode,
                    qrEnabled: false,
                    qrCodeItems: [],
                    playlistId: null,
                    visualSchedulingMode: 'simple',
                    visualScheduleRules: [],
                    musicSchedulingMode: 'simple',
                    musicScheduleRules: [],
                    lastScheduledAt: null,
                    isPaired: false,
                    createdAt: serverTimestamp()
                });
        
                newScreenNameInput.value = '';
                addScreenModal.classList.remove('active');
                pairingCodeDisplay.textContent = pairingCode;
                pairingCodeModal.classList.add('active');
        
            } catch (error) {
                console.error("Error al añadir pantalla:", error);
                alert(translations[getLang()].errorAddingScreen);
            }
        });

        qrContentCancelBtn.addEventListener('click', () => qrContentModal.classList.remove('active'));

        addScheduleRuleForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            if (!currentScreenForSchedule) return;
            const scheduleType = currentScreenForSchedule.type;

            const playlistId = scheduleType === 'visual' ? document.getElementById('rule-playlist-select').value : null;
            const musicPlaylistId = scheduleType === 'music' ? document.getElementById('rule-music-playlist-select').value : null;
            const startTime = document.getElementById('rule-start-time').value;
            const endTime = document.getElementById('rule-end-time').value;
            const days = Array.from(document.querySelectorAll('#rule-days-checkboxes input:checked')).map(cb => parseInt(cb.value));

            if (!playlistId && !musicPlaylistId) {
                alert(translations[getLang()].scheduleCompleteFields);
                return;
            }

            const newRule = { playlistId, musicPlaylistId, days, startTime, endTime };
            const fieldToUpdate = scheduleType === 'visual' ? 'visualScheduleRules' : 'musicScheduleRules';
            const screenRef = doc(db, 'screens', currentScreenForSchedule.id);            
            await updateDoc(screenRef, { [fieldToUpdate]: arrayUnion(newRule), lastScheduledAt: serverTimestamp() });

            addScheduleRuleForm.reset();
            
            // NUEVO: Volver a renderizar la lista en el modal al instante tras añadir
            const updatedSnap = await getDoc(screenRef);
            if (updatedSnap.exists()) {
                renderScheduleRules(updatedSnap.data()[fieldToUpdate] || [], scheduleType);
            }
        });

        scheduleRulesListEl.addEventListener('click', async (e) => {
            const deleteBtn = e.target.closest('.delete-rule-btn');
            if (deleteBtn && currentScreenForSchedule) {
                const scheduleType = currentScreenForSchedule.type;
                const ruleIndex = parseInt(deleteBtn.dataset.index);
                const screenRef = doc(db, 'screens', currentScreenForSchedule.id);
                const screenSnap = await getDoc(screenRef);
                if (screenSnap.exists()) {
                    const fieldName = scheduleType === 'visual' ? 'visualScheduleRules' : 'musicScheduleRules';
                    const rules = screenSnap.data()[fieldName] || [];
                    const ruleToDelete = rules[ruleIndex];
                    if (ruleToDelete) {
                        await updateDoc(screenRef, { [fieldName]: arrayRemove(ruleToDelete), lastScheduledAt: serverTimestamp() });
                        
                        // NUEVO: Volver a renderizar la lista en el modal al instante tras borrar
                        rules.splice(ruleIndex, 1);
                        renderScheduleRules(rules, scheduleType);
                    }
                }
            }
        });

        screensListContainer.addEventListener('click', async (e) => {
            const manageBtn = e.target.closest('.manage-schedule-btn');
            if (manageBtn) {
                const screenId = manageBtn.dataset.screenId;
                const scheduleType = manageBtn.dataset.type; // 'visual' or 'music'
                currentScreenForSchedule = { id: screenId, type: scheduleType };

                const playlistSelect = document.getElementById('rule-playlist-select');
                const musicPlaylistSelect = document.getElementById('rule-music-playlist-select');

                if (scheduleType === 'visual') {
                    playlistSelect.innerHTML = allVisualPlaylists.map(p => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join('');
                    playlistSelect.parentElement.style.display = 'block';
                    musicPlaylistSelect.parentElement.style.display = 'none';
                } else { // music
                    musicPlaylistSelect.innerHTML = allMusicPlaylists.map(p => `<option value="${p.id}">${escapeHtml(p.name)}</option>`).join('');
                    playlistSelect.parentElement.style.display = 'none';
                    musicPlaylistSelect.parentElement.style.display = 'block';
                }

                // Populate days checkboxes
                const daysContainer = document.getElementById('rule-days-checkboxes');
                const lang = getLang();
                const daysOfWeek = (lang === 'es') ? ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] : ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
                daysContainer.innerHTML = daysOfWeek.map((day, index) => `
                    <label class="flex items-center cursor-pointer text-neutral-300"><input type="checkbox" value="${index + 1}" class="h-4 w-4 rounded border-white/10 accent-violet-600 bg-neutral-900"> <span class="ml-2">${day}</span></label>
                `).join('');

                // Render existing rules
                const screenRef = doc(db, 'screens', screenId);
                const screenSnap = await getDoc(screenRef);
                if (screenSnap.exists()) {
                    const fieldName = scheduleType === 'visual' ? 'visualScheduleRules' : 'musicScheduleRules';
                    renderScheduleRules(screenSnap.data()[fieldName] || [], scheduleType);
                }

                scheduleModal.classList.add('active');
            }
        });

        screensListContainer.addEventListener('click', async (e) => {
            const selectBtn = e.target.closest('.select-qr-content-btn');
            if (selectBtn) {
                const screenId = selectBtn.dataset.screenId;
                setCurrentQrId(screenId); // Notificamos al script principal el ID de la pantalla

                const screenRef = doc(db, 'screens', screenId);
                const screenSnap = await getDoc(screenRef);
                const existingIds = screenSnap.data()?.qrCodeItems || [];

                const visualMedia = allUserMedia.filter(media => !media.type.startsWith('audio/'));
                qrContentMediaLibrary.innerHTML = '';
                visualMedia.forEach(media => {
                    const isVideo = media.type.startsWith('video');
                    const isSelected = existingIds.includes(media.id);
                    const card = document.createElement('div');
                    // Usamos la misma clase que en el otro modal de QR para reutilizar los estilos
                    card.className = `qr-media-card-selectable relative rounded-lg overflow-hidden shadow-sm cursor-pointer border-2 border-transparent ${isSelected ? 'selected' : ''}`;

                    // CORRECCIÓN 2: Usar <video> para miniaturas de video, <img> para imágenes.
                    const thumbElement = isVideo
                        ? `<video src="${media.url}#t=0.5" class="w-full h-32 object-cover pointer-events-none" muted playsinline></video>`
                        : `<img src="${media.url}" class="w-full h-32 object-cover pointer-events-none">`;

                    card.innerHTML = `
                        ${thumbElement}
                        <div class="absolute inset-0 bg-black bg-opacity-0 transition-all duration-200 flex items-center justify-center check-overlay">
                            <svg class="w-10 h-10 text-white opacity-0 scale-75 transition-all duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path></svg>
                        </div>
                        <input type="checkbox" data-media-id="${media.id}" class="hidden" ${isSelected ? 'checked' : ''}>
                    `;
                    // CORRECCIÓN 1: La lógica de selección ya existe en script.js, solo necesitamos la estructura correcta.
                    // El listener principal en script.js se encargará del toggle.
                    qrContentMediaLibrary.appendChild(card);
                });
                qrContentModal.classList.add('active');
            }
        });

        screensListContainer.addEventListener('click', (e) => {
            const deleteBtn = e.target.closest('.delete-screen-btn');
            if (deleteBtn) {
                const screenId = deleteBtn.dataset.screenId;
                showConfirmModal('Eliminar Pantalla', '¿Seguro que quieres eliminar esta pantalla?', () => {
                    deleteDoc(doc(db, 'screens', screenId));
                });
            }

            // Listener para los botones de modo de programación (Simple/Avanzado)
            const modeBtn = e.target.closest('.scheduling-mode-btn');
            if (modeBtn) {
                const screenId = modeBtn.dataset.screenId;
                const type = modeBtn.dataset.type;
                const mode = modeBtn.dataset.mode;
                updateDoc(doc(db, 'screens', screenId), { [`${type}SchedulingMode`]: mode, lastScheduledAt: serverTimestamp() });
            }
        });

        screensListContainer.addEventListener('change', (e) => {
            const screenId = e.target.dataset.screenId;
            if (!screenId) return; // Si el elemento no tiene un ID de pantalla, no hacemos nada.
            const screenRef = doc(db, 'screens', screenId);
            
            // Si se cambió el menú de playlist visual
            if (e.target.classList.contains('playlist-select')) {
                const playlistId = e.target.value || null;
                updateDoc(screenRef, { playlistId, lastScheduledAt: serverTimestamp() });
            }

            // Si se cambió el modo de programación
            if (e.target.classList.contains('scheduling-mode-radio')) {
                const type = e.target.dataset.type;
                const mode = e.target.value;
                updateDoc(screenRef, { [`${type}SchedulingMode`]: mode, lastScheduledAt: serverTimestamp() });
            }
        
            // Si se cambió el menú de playlist de música
            if (e.target.classList.contains('music-playlist-select')) {
                const musicPlaylistId = e.target.value || null;
                updateDoc(screenRef, { musicPlaylistId, lastScheduledAt: serverTimestamp() });
            }

            // Si se cambió el toggle del reloj
            if (e.target.classList.contains('clock-toggle-checkbox')) {
                updateDoc(screenRef, { showClock: e.target.checked });
            }

            // Si se cambió el toggle del clima
            if (e.target.classList.contains('weather-toggle-checkbox')) {
                updateDoc(screenRef, { showWeather: e.target.checked });
            }

            // Si se cambió el toggle de noticias
            if (e.target.classList.contains('news-toggle-checkbox')) {
                updateDoc(screenRef, { showNews: e.target.checked });
            }

            // Si se cambió la URL del RSS (al perder el foco)
            if (e.target.classList.contains('news-rss-url-input')) {
                updateDoc(screenRef, { newsRssUrl: e.target.value.trim() });
            }

            // --- NUEVO: Si se selecciona un preset de noticias ---
            if (e.target.classList.contains('news-preset-select')) {
                const selectedUrl = e.target.value;
                // Actualizamos el input de texto visualmente
                const urlInput = document.getElementById(`news-rss-url-${screenId}`);
                if (urlInput) urlInput.value = selectedUrl;
                // Actualizamos en Firebase
                updateDoc(screenRef, { newsRssUrl: selectedUrl });
            }

            // Si se cambió el toggle de "Mostrar QR en Pantalla"
            if (e.target.classList.contains('show-qr-toggle-checkbox')) {
                const isEnabled = e.target.checked;
                updateDoc(screenRef, { showQrOnPlayer: isEnabled, qrEnabled: isEnabled });
            }

            // Si se cambió el límite de noticias
            if (e.target.classList.contains('news-limit-input')) {
                updateDoc(screenRef, { newsLimit: Number(e.target.value) });
            }

            // Si se cambió la velocidad de las noticias
            if (e.target.classList.contains('news-speed-input')) {
                updateDoc(screenRef, { newsSpeed: Number(e.target.value) });
            }

            // Si se cambió el toggle de cotizaciones
            if (e.target.classList.contains('currency-toggle-checkbox')) {
                updateDoc(screenRef, { showCurrency: e.target.checked });
            }

            // Si se cambió el país de referencia
            if (e.target.classList.contains('currency-country-select')) {
                updateDoc(screenRef, { currencyCountry: e.target.value });
            }
        });

        // Usamos 'blur' para los inputs de texto, es más fiable que 'change'.
        screensListContainer.addEventListener('blur', (e) => {
            const screenId = e.target.dataset.screenId;
            if (!screenId) return;
            const screenRef = doc(db, 'screens', screenId);
            if (e.target.classList.contains('weather-location-input')) {
                updateDoc(screenRef, { weatherLocation: e.target.value.trim() });
            }
            if (e.target.classList.contains('qr-text-input')) {
                updateDoc(screenRef, { qrCodeText: e.target.value.trim() });
            }
        }, true); // El 'true' es importante para que el evento se capture correctamente.

        listenersAttached = true;
    }

    function renderScheduleRules(rules, type) {
        const lang = getLang();
        const daysOfWeek = (lang === 'es') ? ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'] : ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        scheduleRulesListEl.innerHTML = rules.length === 0 ? `<p class="text-neutral-400 text-center py-4 text-sm">${translations[lang]?.scheduleNoRules || 'No hay reglas de horario.'}</p>` : '';
        rules.forEach((rule, index) => {
            const playlistId = type === 'visual' ? rule.playlistId : rule.musicPlaylistId;
            const playlistList = type === 'visual' ? allVisualPlaylists : allMusicPlaylists;
            const playlist = playlistList.find(p => p.id === playlistId);
            const daysStr = rule.days.map(d => daysOfWeek[d % 7]).join(', ');
            const ruleEl = document.createElement('div');
            ruleEl.className = 'bg-neutral-950/60 p-3.5 rounded-xl border border-white/10 flex justify-between items-center text-white';
            
            const playlistName = playlist ? escapeHtml(playlist.name) : (translations[lang]?.playlistDeleted || 'Playlist eliminada');

            ruleEl.innerHTML = `
                <div class="flex-grow">
                    <p class="font-semibold text-white">${type === 'music' ? '🎵 ' : ''}${playlistName}</p>
                    <p class="text-xs text-violet-400 mt-0.5">${daysStr}</p>
                    <p class="text-xs text-neutral-400 mt-0.5">${escapeHtml(rule.startTime)} - ${escapeHtml(rule.endTime)}</p>
                </div>
                <button data-index="${index}" class="delete-rule-btn text-red-400 hover:text-red-300 p-2 rounded-lg hover:bg-white/5 transition-colors" title="Eliminar"><svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"></path></svg></button>
            `;
            scheduleRulesListEl.appendChild(ruleEl);
        });
    }

    let unsubscribe = loadScreens(userId, getPlaylists(), getMusicPlaylists(), getLang(), getMedia(), onUpdateCallback, getGroups());

    setCurrentQrId = setQrIdCallback;
    return {
        unsubscribe: () => unsubscribe(),
        rerender: () => {
            unsubscribe();
            unsubscribe = loadScreens(userId, getPlaylists(), getMusicPlaylists(), getLang(), getMedia(), onUpdateCallback, getGroups());
        }
    };
}