// utils/sanitize.js
/**
 * Escapa caracteres HTML especiales para evitar inyecciones XSS (Cross-Site Scripting).
 * @param {string|number|null|undefined} str - La cadena a sanitizar.
 * @returns {string} La cadena con caracteres HTML escapados de forma segura.
 */
export function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

/**
 * Valida que una URL use protocolo http: o https: y la devuelve sin re-codificarla
 * para preservar tokens y rutas codificadas de Firebase Storage.
 * @param {string|null|undefined} url - La URL a validar.
 * @returns {string} La URL validada o una cadena vacía si es inválida o insegura.
 */
export function sanitizeUrl(url) {
    if (typeof url !== 'string') return '';
    const trimmed = url.trim();
    if (!trimmed) return '';
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
            return trimmed;
        }
        return '';
    } catch {
        return '';
    }
}

