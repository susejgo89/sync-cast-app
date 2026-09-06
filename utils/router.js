import { syncAppMeniscus } from '../components/appMeniscus.js';

/**
 * Muestra la sección de la página correspondiente a la ruta y actualiza el estado de los enlaces.
 * @param {string} path - La ruta de la URL (ej. '/dashboard').
 */
export function showPage(path) {
    const pageSections = document.querySelectorAll('.page-section');
    const sidebarNavLinks = document.querySelectorAll('#sidebar .nav-link');
    const dockNavLinks = document.querySelectorAll('.dock-nav-link');
    const bottomNavTabs = document.querySelectorAll('.bottom-nav-tab');

    // Limpiamos el prefijo /app/ para obtener el ID de la sección
    const cleanPath = path.startsWith('/app') ? path.substring(4) : path;

    // La ruta por defecto será el dashboard
    const targetId = cleanPath === '/' || cleanPath === '' ? 'dashboard' : cleanPath.substring(1);
    
    pageSections.forEach(s => s.classList.add('hidden'));
    sidebarNavLinks.forEach(l => l.classList.remove('bg-neutral-700', 'text-white', 'sidebar-link-active'));
    dockNavLinks.forEach(l => l.classList.remove('active'));
    bottomNavTabs.forEach(t => t.classList.remove('active'));

    const targetSection = document.getElementById(`${targetId}-section`);
    const activeSidebarLink = document.querySelector(`#sidebar .nav-link[data-route="/${targetId}"]`);
    const activeDockLink = document.querySelector(`.dock-nav-link[data-route="/${targetId}"]`);
    const activeBottomTab = document.querySelector(`.bottom-nav-tab[data-route="/${targetId}"]`);

    if (targetSection) {
        targetSection.classList.remove('hidden');
    } else {
        // Si no se encuentra la sección, muestra el dashboard por defecto
        const defaultDashboard = document.getElementById('dashboard-section');
        if (defaultDashboard) defaultDashboard.classList.remove('hidden');
    }

    // Actualizar enlaces activos
    if (activeSidebarLink) {
        activeSidebarLink.classList.add('sidebar-link-active', 'text-white');
        const spanText = activeSidebarLink.querySelector('span');
        if (spanText) document.title = `${spanText.textContent} - NexusRePlay`;
    } else {
        const defaultSidebarLink = document.querySelector('#sidebar .nav-link[data-route="/dashboard"]');
        if (defaultSidebarLink) defaultSidebarLink.classList.add('sidebar-link-active', 'text-white');
    }

    if (activeDockLink) {
        activeDockLink.classList.add('active');
    } else {
        const defaultDockLink = document.querySelector('.dock-nav-link[data-route="/dashboard"]');
        if (defaultDockLink) defaultDockLink.classList.add('active');
    }

    if (activeBottomTab) {
        activeBottomTab.classList.add('active');
    } else {
        const defaultBottomTab = document.querySelector('.bottom-nav-tab[data-route="/dashboard"]');
        if (defaultBottomTab) defaultBottomTab.classList.add('active');
    }

    // Sincronizar el menisco líquido del dock
    syncAppMeniscus();
}

/**
 * Muestra una página obligatoria, ocultando todo lo demás.
 * Se usa para forzar al usuario a completar su perfil.
 * @param {string} sectionId - El ID de la sección a mostrar (ej. 'complete-profile-section').
 */
export function showMandatoryPage(sectionId) {
    const pageSections = document.querySelectorAll('.page-section');
    pageSections.forEach(s => s.classList.add('hidden'));

    const targetSection = document.getElementById(sectionId);
    if (targetSection) {
        targetSection.classList.remove('hidden');
    }
}

/**
 * Navega a una nueva ruta, actualizando la URL y la vista.
 * @param {string} path - La ruta a la que se quiere navegar.
 */
export function navigate(path) {
    history.pushState({}, '', path);
    showPage(path);
}

/**
 * Inicializa el enrutador.
 */
export function initRouter() {
    // 1. Maneja los clics en cualquier enlace con [data-route]
    document.body.addEventListener('click', e => {
        const link = e.target.closest('.nav-link, .dashboard-link, .dock-nav-link, .bottom-nav-tab');
        if (link && link.matches('[data-route]')) {
            e.preventDefault();
            const path = link.dataset.route;
            navigate(path);

            // Cerrar sidebar móvil si está abierto
            const sidebar = document.getElementById('sidebar');
            const overlay = document.getElementById('sidebar-overlay');
            if (sidebar && !sidebar.classList.contains('-translate-x-full') && window.innerWidth < 1024) {
                sidebar.classList.add('-translate-x-full');
                if (overlay) overlay.classList.add('hidden');
            }
        }
    });

    // 2. Maneja los botones de atrás/adelante del navegador
    window.addEventListener('popstate', () => {
        showPage(window.location.pathname);
    });

    // 3. Muestra la página correcta en la carga inicial
    showPage(window.location.pathname);
}
