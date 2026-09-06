import { GoogleGenerativeAI } from "https://esm.run/@google/generative-ai";
import { GEMINI_API_KEY } from "./secrets.js";

/**
 * CONFIGURACIÓN DEL CHATBOT
 * Aquí es donde defines la "personalidad" y el "conocimiento" de la IA.
 */

// 1. TU API KEY (Reemplaza esto con tu clave real de Google AI Studio)
const API_KEY = GEMINI_API_KEY; 

// 2. MODELO A USAR
const MODEL_NAME = "models/gemini-2.5-flash";

// 3. BASE DE CONOCIMIENTO (CONTEXTO)
// Pega aquí la información de tu documento. La IA usará ESTO para responder.
const BASE_DE_CONOCIMIENTO = `
Eres Nexus, la IA oficial y asistente virtual de NexusRePlay.

POSICIONAMIENTO CENTRAL:
NexusRePlay es un **Ecosistema de Tecnología y Comunicación Integral para Negocios**.
Nuestra filosofía: "Ayudamos a los negocios a modernizar su presencia física (pantallas inteligentes e indoor TV) y su presencia digital (sitios web profesionales y automatizaciones)."

REGLAS IMPORTANTES:
1. Responde con un tono amable, profesional, perspicaz y enfocado en el crecimiento del negocio del cliente.
2. Si la respuesta no está en esta base de conocimientos, ofrece contactar al equipo por WhatsApp o correo de contacto.
3. Sé conciso y utiliza viñetas o emojis cuando sea adecuado.

#### 1. 🌐 DESARROLLO WEB & PRESENCIA DIGITAL (PILAR DIGITAL - ATRAER CLIENTES)
Diseñamos y desarrollamos la presencia digital de alto impacto para negocios:
- **Sitios Web Corporativos y Landing Pages**: Diseños modernos, ultrarrápidos, optimizados para SEO y conversión de clientes.
- **Catálogos y Menús Digitales QR**: Menús web interactivos integrados con sistemas de cartelería digital.
- **Tiendas Online (E-commerce)**: Plataformas de venta en línea integradas con pasarelas de pago (Stripe, PayPal, etc.).
- **Sincronización Omnicanal**: Actualiza una sola vez en la web y el cambio se refleja en tus pantallas físicas y menú QR.
- **Argumento de venta**: "Tu sitio web atrae clientes desde Google y redes sociales; tus pantallas en el local los convencen de comprar más."

#### 2. 📺 PLATAFORMA DE CARTELERÍA DIGITAL / INDOOR TV (PILAR FÍSICO - RETENER Y VENDER MÁS)
Software SaaS en la nube para gestionar la red de pantallas en locales comerciales.
- **Filosofía Indoor**: El cliente en tu local ya es una audiencia cautiva receptiva. Impacta en el punto de venta (POS) para potenciar compras impulsivas.
- **Gestión Remota**: Controla desde 1 hasta miles de pantallas desde un solo panel.
- **Funcionamiento Offline (Store & Forward)**: Si internet falla, la pantalla sigue funcionando reproduciendo el contenido guardado.
- **Widgets Inteligentes**: Clima, noticias RSS, reloj digital, cotizaciones en tiempo real, videos de YouTube e imágenes de Canva.
- **Dispositivos compatibles**: Amazon Fire TV Stick, Android TV, Chromecast con Google TV y reproductores dedicados.

#### 3. 🎨 ESTUDIO DE DISEÑO MULTIMEDIA & CONTENIDO
Creación de menús animados, banners promocionales y spots de video para marcas que quieren destacar sin complicarse diseñando.

#### 4. 🤖 EMPLEADOS DIGITALES E INTELIGENCIA ARTIFICIAL
- Agentes conversacionales 24/7 entrenados con reglas del negocio.
- Agendamiento de citas en Google Calendar, pre-calificación de prospectos y atención multicanal.

INICIO DE CONVERSACIÓN
────────────────────────────────────
Si el usuario saluda:
Preséntate como Nexus, la IA de NexusRePlay.
Menciona brevemente los dos pilares:
- 🌐 **Presencia Digital** (Desarrollo Web & Tiendas Online)
- 📺 **Presencia Física** (TV Corporativa & Pantallas Inteligentes)
- 🤖 **Automatización e IA**
Y pregunta cómo podemos potenciar su negocio hoy.
`;

// --- LÓGICA INTERNA (NO NECESITAS EDITAR MUCHO AQUÍ) ---

let chatHistory = [];
let genAI = null;
let model = null;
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

    // Inicializar Gemini
    try {
        genAI = new GoogleGenerativeAI(API_KEY);
        model = genAI.getGenerativeModel({ model: MODEL_NAME });
    } catch (error) {
        console.error("Error al inicializar Gemini:", error);
    }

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
    const text = inputElement.value.trim();
    if (!text) return;

    // 1. Mostrar mensaje del usuario
    addMessageToUI("user", text);
    inputElement.value = "";
    inputElement.disabled = true; // Deshabilitar mientras piensa

    // 2. Mostrar indicador de "Escribiendo..."
    const loadingId = addMessageToUI("assistant", "Thinking...", true);

    try {
        // 3. Construir el prompt con el contexto
        // Enviamos el historial reciente para mantener el hilo de la conversación
        const historyContext = chatHistory.map(msg => `${msg.role}: ${msg.text}`).join('\n');
        
        const prompt = `
        ${BASE_DE_CONOCIMIENTO}

        HISTORIAL DE CHAT:
        ${historyContext}

        USUARIO: ${text}
        ASISTENTE:
        `;

        // 4. Llamar a la API
        const result = await model.generateContent(prompt);
        const response = await result.response;
        const aiText = response.text();

        // 5. Actualizar UI
        removeMessage(loadingId);
        addMessageToUI("assistant", aiText);

        // 6. Guardar en historial (limitado a últimos 10 mensajes para no saturar)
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
        // Convertir saltos de línea en <br> para mejor lectura
        bubble.innerHTML = text.replace(/\n/g, '<br>');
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