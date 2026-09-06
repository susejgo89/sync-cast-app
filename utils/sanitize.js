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

