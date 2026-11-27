/**
 * NexusRePlay - Módulo de Logs Estructurados y Monitoreo de Errores
 * 
 * Proporciona registro estructurado (JSON) y captura centralizada de errores
 * compatible con Sentry / servicios de monitoreo en tiempo real.
 */

(function (window) {
    const SENTRY_DSN = "https://39e6081d509662848f1f072bbf9534f7@o4511819885314048.ingest.us.sentry.io/4511819961401344";

    const Logger = {
        // Entornos: 'production' o 'development'
        environment: window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' 
            ? 'development' 
            : 'production',

        /**
         * Inicializa Sentry si el SDK de Sentry está presente en la página.
         */
        initSentry() {
            if (window.Sentry && typeof window.Sentry.init === 'function') {
                window.Sentry.init({
                    dsn: SENTRY_DSN,
                    environment: this.environment,
                    tracesSampleRate: this.environment === 'development' ? 1.0 : 0.1,
                });
                console.log("[NexusLogger] Sentry inicializado correctamente.");
            } else {
                console.warn("[NexusLogger] SDK de Sentry no detectado en window.Sentry");
            }
        },

        /**
         * Formatea un mensaje a estructura JSON estandarizada.
         */
        _formatLog(level, message, context = {}) {
            return {
                timestamp: new Date().toISOString(),
                level: level,
                message: message,
                url: window.location.href,
                userAgent: navigator.userAgent,
                context: context
            };
        },

        info(message, context = {}) {
            const payload = this._formatLog('INFO', message, context);
            if (this.environment === 'development') {
                console.log(`[INFO] ${message}`, context);
            } else {
                console.log(JSON.stringify(payload));
            }
        },

        warn(message, context = {}) {
            const payload = this._formatLog('WARN', message, context);
            if (this.environment === 'development') {
                console.warn(`[WARN] ${message}`, context);
            } else {
                console.warn(JSON.stringify(payload));
            }
        },

        error(message, errorObject = null, context = {}) {
            const errorDetails = errorObject ? {
                errorMessage: errorObject.message || String(errorObject),
                stack: errorObject.stack || null
            } : {};

            const mergedContext = { ...context, ...errorDetails };
            const payload = this._formatLog('ERROR', message, mergedContext);

            if (this.environment === 'development') {
                console.error(`[ERROR] ${message}`, errorObject || '', context);
            } else {
                console.error(JSON.stringify(payload));
            }

            // Si Sentry u otro servicio está cargado en window, enviar evento
            if (window.Sentry && typeof window.Sentry.captureException === 'function') {
                if (errorObject instanceof Error) {
                    window.Sentry.captureException(errorObject, { extra: context });
                } else {
                    window.Sentry.captureMessage(message, { level: 'error', extra: mergedContext });
                }
            }
        },

        /**
         * Inicializar captura global de errores no controlados en la ventana (Global Unhandled Errors)
         */
        initGlobalErrorHandler() {
            window.addEventListener('error', (event) => {
                this.error('Unhandled Global Error', event.error || event.message, {
                    filename: event.filename,
                    lineno: event.lineno,
                    colno: event.colno
                });
            });

            window.addEventListener('unhandledrejection', (event) => {
                this.error('Unhandled Promise Rejection', event.reason, {
                    type: 'unhandledrejection'
                });
            });

            this.info('Logger y Global Error Handler inicializados con éxito');
        }
    };

    // Autoinicializar handler global y Sentry al cargar script
    Logger.initSentry();
    Logger.initGlobalErrorHandler();

    // Exponer globalmente
    window.NexusLogger = Logger;
})(window);
