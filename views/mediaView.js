// Contenido completo para views/mediaView.js

import { db, storage } from '../firebase-config.js';
import { collection, query, where, onSnapshot, doc, getDoc, deleteDoc, addDoc, serverTimestamp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-firestore.js";
import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-storage.js";
import { showConfirmModal } from '../utils/modals.js';
import { translations } from '../utils/translations.js';
import { createMediaCard } from '../components/mediaCard.js';
import { escapeHtml } from '../utils/sanitize.js';

let unsubscribeMedia = null;
let currentUserMedia = []; // Para almacenar los medios actuales y calcular el peso total

// Esta es la función que se exporta y que script.js busca
export function initMediaView(userId, getLang, onUpdateCallback) {
    const fileUploadInput = document.getElementById('file-upload');
    const imagesGallery = document.getElementById('media-gallery-images');
    const videosGallery = document.getElementById('media-gallery-videos');
    const audioGallery = document.getElementById('media-gallery-audio');

    function generateVideoThumbnail(videoFile) {
        return new Promise((resolve) => {
            const video = document.createElement('video');
            video.preload = 'metadata';
            video.muted = true;
            video.playsInline = true;
            const blobUrl = URL.createObjectURL(videoFile);
            video.src = blobUrl;

            let captured = false;
            const cleanup = () => {
                URL.revokeObjectURL(blobUrl);
                video.remove();
            };

            const timer = setTimeout(() => {
                if (!captured) {
                    cleanup();
                    resolve(null);
                }
            }, 6000);

            video.onloadedmetadata = () => {
                const seekTime = Math.min(1.0, video.duration > 0.5 ? video.duration * 0.2 : 0.1);
                video.currentTime = seekTime;
            };

            video.onseeked = () => {
                if (captured) return;
                captured = true;
                clearTimeout(timer);
                try {
                    const canvas = document.createElement('canvas');
                    const width = Math.min(video.videoWidth || 640, 640);
                    const height = video.videoHeight ? Math.round((width / video.videoWidth) * video.videoHeight) : 360;
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext('2d');
                    ctx.drawImage(video, 0, 0, width, height);
                    canvas.toBlob((blob) => {
                        cleanup();
                        resolve(blob);
                    }, 'image/jpeg', 0.85);
                } catch (err) {
                    console.warn("No se pudo generar miniatura del video:", err);
                    cleanup();
                    resolve(null);
                }
            };

            video.onerror = () => {
                clearTimeout(timer);
                cleanup();
                resolve(null);
            };
        });
    }

    async function uploadFile(file) {
        if (!file || !userId) return;

        const isVideo = file.type.startsWith('video/');
        let thumbBlob = null;
        let thumbStoragePath = null;
        let thumbnailUrl = null;

        const progressContainer = document.getElementById('upload-progress-container');
        const progressBar = document.getElementById('upload-progress-bar');
        progressContainer.classList.remove('hidden');
        progressBar.style.width = '10%';

        if (isVideo) {
            try {
                thumbBlob = await generateVideoThumbnail(file);
                if (thumbBlob) {
                    thumbStoragePath = `media/${userId}/thumbnails/${Date.now()}_thumb.jpg`;
                    const thumbRef = ref(storage, thumbStoragePath);
                    const thumbSnapshot = await uploadBytesResumable(thumbRef, thumbBlob);
                    thumbnailUrl = await getDownloadURL(thumbSnapshot.ref);
                }
            } catch (err) {
                console.warn("Fallo al generar/subir miniatura del video:", err);
            }
        }

        const storagePath = `media/${userId}/${Date.now()}_${file.name}`;
        const storageRef = ref(storage, storagePath);
        const uploadTask = uploadBytesResumable(storageRef, file);

        uploadTask.on('state_changed', 
            (snapshot) => {
                const progress = (snapshot.bytesTransferred / snapshot.totalBytes) * 100;
                progressBar.style.width = progress + '%';
            }, 
            (error) => {
                console.error("Error al subir el archivo:", error);
                progressContainer.classList.add('hidden');
                alert("Error al subir el archivo: " + (error.message || error));
            }, 
            async () => {
                try {
                    const downloadURL = await getDownloadURL(uploadTask.snapshot.ref);
                    const mediaDoc = {
                        userId: userId,
                        name: file.name,
                        url: downloadURL,
                        type: file.type,
                        size: file.size,
                        storagePath: storagePath,
                        createdAt: serverTimestamp()
                    };
                    if (thumbnailUrl) {
                        mediaDoc.thumbnailUrl = thumbnailUrl;
                        mediaDoc.thumbnailStoragePath = thumbStoragePath;
                    }

                    await addDoc(collection(db, 'media'), mediaDoc);
                } catch (err) {
                    console.error("Error al registrar en Firestore:", err);
                } finally {
                    progressContainer.classList.add('hidden');
                    fileUploadInput.value = '';
                }
            }
        );
    }

    function deleteMediaFile(docId, storagePath, thumbnailStoragePath = null) {
        const deletePromises = [
            deleteObject(ref(storage, storagePath)).catch(err => console.log("Archivo en Storage no existía:", err))
        ];
        if (thumbnailStoragePath) {
            deletePromises.push(
                deleteObject(ref(storage, thumbnailStoragePath)).catch(err => console.log("Miniatura en Storage no existía:", err))
            );
        }
        Promise.allSettled(deletePromises).finally(() => {
            deleteDoc(doc(db, "media", docId));
        });
    };

    fileUploadInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // --- PASO DE DEPURACIÓN ---
    // Vamos a ver qué tipo de archivo nos está dando el navegador
    console.log("Archivo seleccionado:", file);
    console.log("Tipo de archivo detectado:", file.type);
    // --------------------------

    const allowedTypes = ['image/jpeg', 'image/png', 'video/mp4', 'audio/mpeg', 'audio/wav'];

    if (!allowedTypes.includes(file.type)) {
        // Mostramos el tipo de archivo detectado en el error para saber cuál es
        alert(`Tipo de archivo no permitido (${file.type}). Sube imágenes (jpg, png), videos (mp4) o audio (mp3).`);
        e.target.value = '';
        return;
    }
    
    // --- VALIDACIÓN DE LÍMITE DE ALMACENAMIENTO ---
    const userDocRef = doc(db, 'users', userId);
    const userSnap = await getDoc(userDocRef);
    const userData = userSnap.exists() ? userSnap.data() : {};
    const storageLimit = userData.role === 'reseller'
        ? (userData.totalStorageLimit ?? userData.storageLimit ?? 104857600)
        : (userData.storageLimit ?? 104857600); // 100MB por defecto
    
    const totalUsed = currentUserMedia.reduce((sum, m) => sum + (m.size || 0), 0);
    
    if (totalUsed + file.size > storageLimit) {
        alert(`No tienes suficiente espacio. Límite: ${(storageLimit / (1024*1024)).toFixed(2)} MB`);
        e.target.value = '';
        return;
    }

    // --- CORRECCIÓN CLAVE ---
    // Usamos 'userId', que es el parámetro que recibe la función initMediaView.
    // La variable 'currentUserId' no existe en este archivo.
    uploadFile(file); 
});

    const q = query(collection(db, 'media'), where('userId', '==', userId));
    unsubscribeMedia = onSnapshot(q, (snapshot) => {
        const userMediaData = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        currentUserMedia = userMediaData; // Actualizamos la lista local
        
        const images = userMediaData.filter(m => m.type.startsWith('image/'));
        const videos = userMediaData.filter(m => m.type.startsWith('video/'));
        const audio = userMediaData.filter(m => m.type.startsWith('audio/'));

        const renderCategory = (galleryEl, items, noItemsKey) => {
            galleryEl.innerHTML = '';
            if (items.length === 0) {
                galleryEl.innerHTML = `<p class="placeholder-text text-neutral-400 col-span-full">${translations[getLang()][noItemsKey]}</p>`;
                return;
            }
            items.forEach(media => {
                const card = createMediaCard(media, {
                    isDraggable: true,
                    onDelete: () => {
                        showConfirmModal(
                            translations[getLang()].confirmDeleteTitle, 
                            `${translations[getLang()].confirmDeleteMsg} "${escapeHtml(media.name)}"?`,
                            () => deleteMediaFile(media.id, media.storagePath, media.thumbnailStoragePath)
                        );
                    }
                });
                galleryEl.appendChild(card);
            });
        };

        renderCategory(imagesGallery, images, 'noImages');
        renderCategory(videosGallery, videos, 'noVideos');
        renderCategory(audioGallery, audio, 'noAudio');

        onUpdateCallback(userMediaData); // Notifica al script principal que los medios han cambiado
    });

    return unsubscribeMedia;
}