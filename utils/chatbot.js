import { escapeHtml } from "./sanitize.js";

/**
 * CONFIGURACIÓN DEL CHATBOT
 * Proxy seguro en Cloudflare Workers (la API key vive únicamente en el servidor).
 */
const CHAT_PROXY_URL = "https://nexusreplay-chat-proxy.susejgo.workers.dev/";

let chatHistory = [];
let chatContainer = null;
let messagesContainer = null;

export function initChatbot() {
    // Referencias al DOM
    const openBtn = document.getElementById('chatbot-toggle-btn');
    const closeBtn = document.getElementById('chatbot-close-btn');
    const sendBtn = document.getElementById('chatbot-send-btn');
    const input = document.getElementById('chatbot-input');
    chatContainer = document.getElementById('chatbot-container');
    messagesContainer = document.getElementById('chatbot-messages');

    if (!openBtn || !chatContainer) return; // Si no existen los elementos, no hacemos nada

    // Event Listeners
    openBtn.addEventListener('click', () => toggleChat(true));
    closeBtn.addEventListener('click', () => toggleChat(false));
    
    sendBtn.addEventListener('click', () => handleUserMessage(input));
    input.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') handleUserMessage(input);
    });
}

function toggleChat(show) {
    if (show) {
        chatContainer.classList.remove('tw-hidden', 'hidden');
        chatContainer.classList.add('tw-flex', 'flex');
        setTimeout(() => document.getElementById('chatbot-input').focus(), 100);
    } else {
        chatContainer.classList.add('tw-hidden', 'hidden');
        chatContainer.classList.remove('tw-flex', 'flex');
    }
}

async function handleUserMessage(inputElement) {
    const rawText = inputElement.value.trim();
    if (!rawText) return;
    const text = rawText.slice(0, 1000);

    // 1. Mostrar mensaje del usuario
    addMessageToUI("user", text);
    inputElement.value = "";
    inputElement.disabled = true; // Deshabilitar mientras piensa

    // 2. Mostrar indicador de "Escribiendo..."
    const loadingId = addMessageToUI("assistant", "Thinking...", true);

    try {
        // 3. Llamar al Cloudflare Worker proxy con el mensaje e historial reciente
        const res = await fetch(CHAT_PROXY_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: text, history: chatHistory }),
        });

        if (!res.ok) {
            throw new Error(`HTTP ${res.status}`);
        }

        const data = await res.json();
        const aiText = data.reply || "No pude generar una respuesta en este momento.";

        // 4. Actualizar UI
        removeMessage(loadingId);
        addMessageToUI("assistant", aiText);

        // 5. Guardar en historial (limitado a últimos 10 mensajes para no saturar)
        chatHistory.push({ role: "USUARIO", text: text });
        chatHistory.push({ role: "ASISTENTE", text: aiText });
        if (chatHistory.length > 10) chatHistory = chatHistory.slice(-10);

    } catch (error) {
        console.error("Error Chatbot:", error);
        removeMessage(loadingId);
        addMessageToUI("assistant", "Lo siento, tuve un problema al conectar con mi cerebro digital. Intenta de nuevo.");
    } finally {
        inputElement.disabled = false;
        inputElement.focus();
    }
}

function addMessageToUI(role, text, isLoading = false) {
    const div = document.createElement('div');
    const id = 'msg-' + Date.now();
    div.id = id;
    div.className = `flex tw-flex w-full tw-w-full ${role === 'user' ? 'justify-end tw-justify-end' : 'justify-start tw-justify-start'} mb-3 tw-mb-4`;
    
    const bubble = document.createElement('div');
    bubble.className = `max-w-[80%] tw-max-w-[80%] p-3 tw-p-3 rounded-2xl tw-rounded-lg text-sm tw-text-sm leading-relaxed ${
        role === 'user' 
        ? 'bg-gradient-to-r from-violet-600 to-indigo-600 tw-bg-violet-600 text-white tw-text-white rounded-br-none tw-rounded-br-none shadow-md' 
        : 'bg-neutral-800/90 tw-bg-gray-100 text-neutral-200 tw-text-gray-800 rounded-bl-none tw-rounded-bl-none border border-white/10 tw-border tw-border-gray-200 shadow-sm'
    }`;
    
    if (isLoading) {
        bubble.innerHTML = `<div class="flex tw-flex space-x-1 tw-space-x-1">
            <div class="w-2 h-2 tw-w-2 tw-h-2 bg-violet-400 tw-bg-gray-400 rounded-full tw-rounded-full animate-bounce tw-animate-bounce"></div>
            <div class="w-2 h-2 tw-w-2 tw-h-2 bg-violet-400 tw-bg-gray-400 rounded-full tw-rounded-full animate-bounce tw-animate-bounce" style="animation-delay: 0.1s"></div>
            <div class="w-2 h-2 tw-w-2 tw-h-2 bg-violet-400 tw-bg-gray-400 rounded-full tw-rounded-full animate-bounce tw-animate-bounce" style="animation-delay: 0.2s"></div>
        </div>`;
    } else {
        // Convertir saltos de línea en <br> de forma segura tras escapar HTML
        bubble.innerHTML = escapeHtml(text).replace(/\n/g, '<br>');
    }

    div.appendChild(bubble);
    messagesContainer.appendChild(div);
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    return id;
}

function removeMessage(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
}