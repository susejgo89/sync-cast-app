// components/mediaCard.js
import { escapeHtml, sanitizeUrl } from '../utils/sanitize.js';

/**
 * Crea y devuelve un elemento de tarjeta de medio con su lógica interna.
 * @param {object} media - El objeto con los datos del archivo (name, url, type, id, etc.).
 * @param {object} options - Opciones de configuración para la tarjeta.
 * @param {boolean} options.isDraggable - Define si la tarjeta se puede arrastrar.
 * @param {function} options.onDelete - La función que se ejecutará al hacer clic en el botón de eliminar.
 * @param {boolean} options.isSelectable - Define si la tarjeta se puede seleccionar (para modales).
 * @param {boolean} options.isSelected - Define si la tarjeta está seleccionada inicialmente.
 * @param {function} options.onAdd - La función que se ejecutará al hacer clic en el botón de añadir (para playlists).
 * @returns {HTMLElement} El elemento HTML de la tarjeta.
 */
export function createMediaCard(media, options = {}) {
    const { isDraggable = false, onDelete = null, isSelectable = false, isSelected = false, onAdd = null } = options;

    const card = document.createElement('div');
    card.className = 'card card-glass overflow-hidden relative group border border-white/10 hover:border-violet-500/40 transition-all duration-300';

    if (isDraggable) {
        card.draggable = true;
        card.dataset.mediaInfo = JSON.stringify(media);
        card.addEventListener('dragstart', e => {
            e.dataTransfer.setData('application/json', card.dataset.mediaInfo);
            setTimeout(() => card.classList.add('dragging'), 0);
        });
        card.addEventListener('dragend', () => card.classList.remove('dragging'));
    }

    const safeName = escapeHtml(media.name || 'Archivo');
    const safeUrl = escapeHtml(sanitizeUrl(media.url));
    const safeThumbUrl = escapeHtml(sanitizeUrl(media.thumbnailUrl));
    const formattedSize = media.size ? (media.size > 1024 * 1024 ? (media.size / (1024 * 1024)).toFixed(1) + ' MB' : (media.size / 1024).toFixed(0) + ' KB') : '';
    const hasThumbnail = Boolean(safeThumbUrl);

    card.innerHTML = `
        ${media.type.startsWith('image/') ? `
            <div class="relative w-full h-40 bg-neutral-900/80 overflow-hidden flex items-center justify-center">
                <img src="${safeUrl}" alt="${safeName}" class="w-full h-40 object-cover transition-transform duration-300 group-hover:scale-105" 
                     onerror="this.classList.add('hidden'); if(this.nextElementSibling) this.nextElementSibling.classList.remove('hidden');" 
                     loading="lazy">
                <div class="hidden w-full h-full flex flex-col items-center justify-center text-neutral-400 bg-neutral-900 p-3 text-center">
                    <svg class="w-10 h-10 mb-1 text-neutral-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"/></svg>
                    <span class="text-xs font-medium text-neutral-400">Imagen no disponible</span>
                </div>
            </div>
        ` : media.type.startsWith('video/') ? `
            <div class="relative w-full h-40 bg-neutral-950 overflow-hidden flex items-center justify-center video-thumb-container select-none">
                ${hasThumbnail ? `
                    <img src="${safeThumbUrl}" alt="${safeName}" class="video-poster w-full h-40 object-cover" loading="lazy">
                    <video src="${safeUrl}" class="video-player w-full h-40 object-cover hidden pointer-events-none" muted playsinline preload="none"></video>
                ` : `
                    <video src="${safeUrl}" class="video-player w-full h-40 object-cover pointer-events-none bg-neutral-950" muted playsinline preload="auto"></video>
                `}
                <div class="video-error-fallback hidden w-full h-full flex flex-col items-center justify-center text-neutral-400 bg-neutral-950 p-3 text-center absolute inset-0 z-1">
                    <svg class="w-10 h-10 mb-1 text-neutral-600" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>
                    <span class="text-xs font-medium text-neutral-400">Video no disponible</span>
                </div>
                <!-- Play Badge -->
                <div class="play-badge absolute inset-0 flex items-center justify-center pointer-events-none transition-opacity duration-200 z-2">
                    <div class="w-10 h-10 rounded-full bg-violet-600/80 backdrop-blur-xs flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform">
                        <svg class="w-5 h-5 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                    </div>
                </div>
                <!-- Video Label Badge -->
                <div class="absolute bottom-2 left-2 bg-black/80 backdrop-blur-xs text-[10px] font-bold text-white px-2 py-0.5 rounded border border-white/10 flex items-center gap-1 shadow pointer-events-none z-2">
                    <svg class="w-3 h-3 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"/></svg>
                    <span>VIDEO</span>
                </div>
            </div>
        ` : media.type.startsWith('audio/') ? `
            <div class="w-full h-40 bg-gradient-to-br from-indigo-950 via-purple-950 to-neutral-950 flex flex-col items-center justify-center text-violet-300 relative group-hover:brightness-110 transition-all border-b border-white/5">
                <div class="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center mb-2 shadow-inner border border-white/10">
                    <svg class="w-6 h-6 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2z"/></svg>
                </div>
                <span class="text-[10px] font-bold tracking-wider text-cyan-300 uppercase bg-black/50 border border-cyan-500/20 px-2.5 py-0.5 rounded-full">Audio</span>
            </div>
        ` : `
            <div class="w-full h-40 bg-neutral-900 flex items-center justify-center text-neutral-400 font-bold">?</div>
        `}
        <div class="p-3 h-16 flex flex-col justify-between bg-neutral-950/50 backdrop-blur-sm">
            <p class="text-white text-sm font-medium line-clamp-1 leading-snug" title="${safeName}">${safeName}</p>
            <div class="flex items-center justify-between text-[11px] text-neutral-400">
                <span class="text-violet-400 font-semibold tracking-wide">${media.type ? escapeHtml((media.type.split('/')[1] || media.type).toUpperCase()) : 'ARCHIVO'}</span>
                ${formattedSize ? `<span>${formattedSize}</span>` : ''}
            </div>
        </div>
        ${onDelete ? `<div class="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
            <button class="delete-media-btn bg-red-600/90 hover:bg-red-600 text-white p-2 rounded-full shadow-lg backdrop-blur-xs transition-transform transform hover:scale-110">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
            </button>
        </div>` : ''}
        ${onAdd ? `<div class="absolute top-2 right-2 z-10 opacity-100 md:opacity-0 group-hover:opacity-100 transition-opacity duration-200">
            <button class="add-media-btn bg-violet-600 hover:bg-violet-500 text-white p-2 rounded-full shadow-lg shadow-violet-900/40 transition-transform transform hover:scale-110 flex items-center justify-center" title="Añadir a Playlist">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"></path></svg>
            </button>
        </div>` : ''}
        ${isSelectable ? `
            <div class="selection-overlay absolute inset-0 bg-neutral-950/70 backdrop-blur-xs flex items-center justify-center opacity-0 transition-opacity z-20">
                <div class="w-9 h-9 bg-gradient-to-tr from-cyan-400 to-violet-600 rounded-full flex items-center justify-center shadow-lg shadow-cyan-500/30">
                    <svg class="w-5 h-5 text-white font-bold" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"></path></svg>
                </div>
            </div>
        ` : ''}
    `;

    // Configuración para videos: captura de primer cuadro visible y hover-preview
    const videoThumbContainer = card.querySelector('.video-thumb-container');
    if (videoThumbContainer) {
        const video = videoThumbContainer.querySelector('.video-player');
        const poster = videoThumbContainer.querySelector('.video-poster');
        const playBadge = videoThumbContainer.querySelector('.play-badge');
        const errorFallback = videoThumbContainer.querySelector('.video-error-fallback');

        if (video) {
            video.addEventListener('error', () => {
                if (errorFallback) errorFallback.classList.remove('hidden');
                if (playBadge) playBadge.classList.add('hidden');
                if (poster) poster.classList.add('hidden');
                video.classList.add('hidden');
            });

            // Si no tiene miniatura fija, busca el frame a 1s cuando se cargue la metadata
            if (!hasThumbnail) {
                video.addEventListener('loadedmetadata', () => {
                    if (video.duration && video.duration > 0) {
                        video.currentTime = Math.min(1.0, video.duration * 0.1);
                    }
                }, { once: true });
            }

            // Vista previa animada al posar el cursor
            let hoverTimer = null;
            card.addEventListener('mouseenter', () => {
                hoverTimer = setTimeout(() => {
                    if (poster) poster.classList.add('hidden');
                    video.classList.remove('hidden');
                    video.play().then(() => {
                        if (playBadge) playBadge.classList.add('opacity-0');
                    }).catch(() => {});
                }, 150);
            });

            card.addEventListener('mouseleave', () => {
                clearTimeout(hoverTimer);
                video.pause();
                if (hasThumbnail) {
                    video.classList.add('hidden');
                    if (poster) poster.classList.remove('hidden');
                } else {
                    if (video.duration && video.duration > 0) {
                        video.currentTime = Math.min(1.0, video.duration * 0.1);
                    }
                }
                if (playBadge) playBadge.classList.remove('opacity-0');
            });
        }
    }

    if (isSelectable) {
        card.classList.add('cursor-pointer');
        card.dataset.mediaId = media.id; // Guardamos el ID para facilitar la selección
        if (isSelected) card.classList.add('selected');
        card.addEventListener('click', () => card.classList.toggle('selected'));
    }

    // Lógica interna del componente: si se proporciona una función onDelete, se la asignamos al botón.
    if (onDelete) {
        const deleteBtn = card.querySelector('.delete-media-btn');
        if (deleteBtn) deleteBtn.addEventListener('click', () => onDelete());
    }

    if (onAdd) {
        const addBtn = card.querySelector('.add-media-btn');
        if (addBtn) addBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            e.preventDefault();
            onAdd();
        });
    }

    return card;
}