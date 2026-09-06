/**
 * APP MENISCUS LIQUID NAVIGATION DOCK
 * Simula tensión superficial y física de resorte (Hooke + amortiguación)
 * para el dock flotante de control centralizado de la aplicación.
 */

let activeMeniscus = null;

export function initAppMeniscus() {
    const dockContainer = document.getElementById('appMeniscusDock');
    const svgPath = document.getElementById('appMeniscusPath');
    const svg = document.getElementById('appMeniscusSvg');
    const pill = document.getElementById('appMeniscusPill');

    if (!dockContainer || !svgPath || !svg || !pill) return null;

    const navLinks = dockContainer.querySelectorAll('.dock-nav-link');
    if (!navLinks.length) return null;

    // Estado físico del menisco
    let currentX = 0;
    let targetX = 0;
    let currentWidth = 80;
    let targetWidth = 80;
    let vx = 0;
    let vw = 0;
    let isInitialized = false;
    let animationFrameId = null;

    const STIFFNESS = 0.20;
    const DAMPING = 0.70;
    const CORNER_RADIUS = 22;
    const BULGE_HEIGHT = 9;

    function getActiveLink() {
        let active = dockContainer.querySelector('.dock-nav-link.active');
        if (!active) {
            active = navLinks[0];
        }
        return active;
    }

    function updateTargetFromElement(el) {
        if (!el || el.offsetParent === null) return;
        const dockRect = dockContainer.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();

        const relLeft = elRect.left - dockRect.left;
        targetWidth = Math.max(elRect.width, 48);
        targetX = relLeft + elRect.width / 2;

        if (!isInitialized) {
            currentX = targetX;
            currentWidth = targetWidth;
            isInitialized = true;
        }
    }

    function renderMeniscusPath(cx, bw, velocity) {
        const W = dockContainer.offsetWidth;
        const H = dockContainer.offsetHeight;
        if (W <= 0 || H <= 0) return;

        svg.setAttribute('viewBox', `0 -${BULGE_HEIGHT + 4} ${W} ${H + BULGE_HEIGHT + 4}`);

        const R = Math.min(CORNER_RADIUS, H / 2);
        const halfW = bw / 2;
        const trailingDrag = Math.min(Math.max(velocity * 4.0, -35), 35);
        const spreadLeft = 24 + Math.max(-trailingDrag, 0);
        const spreadRight = 24 + Math.max(trailingDrag, 0);

        const x0 = Math.max(R, cx - halfW - spreadLeft);
        const x1 = cx - halfW + 3;
        const x2 = cx + halfW - 3;
        const x3 = Math.min(W - R, cx + halfW + spreadRight);
        const yPeak = -BULGE_HEIGHT;

        let d = `M ${R} 0 `;

        if (x0 > R && x3 < W - R) {
            d += `L ${x0} 0 `;
            d += `C ${x0 + (x1 - x0) * 0.55} 0, ${x1 - (x1 - x0) * 0.35} ${yPeak}, ${x1} ${yPeak} `;
            d += `L ${x2} ${yPeak} `;
            d += `C ${x2 + (x3 - x2) * 0.35} ${yPeak}, ${x3 - (x3 - x2) * 0.55} 0, ${x3} 0 `;
            d += `L ${W - R} 0 `;
        } else {
            d += `L ${W - R} 0 `;
        }

        d += `A ${R} ${R} 0 0 1 ${W} ${R} `;
        d += `L ${W} ${H - R} `;
        d += `A ${R} ${R} 0 0 1 ${W - R} ${H} `;
        d += `L ${R} ${H} `;
        d += `A ${R} ${R} 0 0 1 0 ${H - R} `;
        d += `L 0 ${R} `;
        d += `A ${R} ${R} 0 0 1 ${R} 0 `;
        d += `Z`;

        svgPath.setAttribute('d', d);

        const pillX = cx - bw / 2;
        pill.style.transform = `translate3d(${pillX}px, ${yPeak + 2}px, 0)`;
        pill.style.width = `${bw}px`;
        pill.style.height = `${H + BULGE_HEIGHT - 4}px`;
    }

    function animate() {
        if (dockContainer.offsetParent === null) {
            animationFrameId = requestAnimationFrame(animate);
            return;
        }

        const ax = (targetX - currentX) * STIFFNESS;
        vx = (vx + ax) * DAMPING;
        currentX += vx;

        const aw = (targetWidth - currentWidth) * STIFFNESS;
        vw = (vw + aw) * DAMPING;
        currentWidth += vw;

        renderMeniscusPath(currentX, currentWidth, vx);
        animationFrameId = requestAnimationFrame(animate);
    }

    // Inicializar objetivo
    const initialActive = getActiveLink();
    setTimeout(() => {
        updateTargetFromElement(initialActive);
    }, 100);

    animate();

    navLinks.forEach((link) => {
        link.addEventListener('mouseenter', () => {
            updateTargetFromElement(link);
        });
    });

    dockContainer.addEventListener('mouseleave', () => {
        const active = getActiveLink();
        updateTargetFromElement(active);
    });

    const classObserver = new MutationObserver(() => {
        const active = getActiveLink();
        updateTargetFromElement(active);
    });

    navLinks.forEach((link) => {
        classObserver.observe(link, { attributes: true, attributeFilter: ['class'] });
    });

    window.addEventListener('resize', () => {
        const active = getActiveLink();
        updateTargetFromElement(active);
    });

    activeMeniscus = {
        updateActive: () => {
            requestAnimationFrame(() => {
                const active = getActiveLink();
                updateTargetFromElement(active);
            });
            setTimeout(() => {
                const active = getActiveLink();
                updateTargetFromElement(active);
            }, 60);
        },
        destroy: () => {
            if (animationFrameId) cancelAnimationFrame(animationFrameId);
            classObserver.disconnect();
            activeMeniscus = null;
        }
    };

    return activeMeniscus;
}

export function syncAppMeniscus() {
    if (activeMeniscus) {
        activeMeniscus.updateActive();
    } else {
        setTimeout(() => {
            initAppMeniscus();
        }, 50);
    }
}
