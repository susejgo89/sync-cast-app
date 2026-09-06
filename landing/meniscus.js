/**
 * MENISCUS LIQUID NAVIGATION DOCK
 * Simula la tensión superficial y física elástica donde la barra se "derrite"
 * y abraza orgánicamente el enlace de navegación activo.
 */

(function () {
  'use strict';

  function initMeniscus() {
    const dockContainer = document.getElementById('meniscusDock');
    const svgPath = document.getElementById('meniscusPath');
    const svg = document.getElementById('meniscusSvg');
    const pill = document.getElementById('meniscusPill');
    const navLinks = document.querySelectorAll('#meniscusDock .nav-link');

    if (!dockContainer || !svgPath || !pill || !navLinks.length) return;

    // Estado físico del menisco
    let currentX = 0;
    let targetX = 0;
    let currentWidth = 80;
    let targetWidth = 80;
    let vx = 0;
    let vw = 0;
    let isInitialized = false;
    let animationFrameId = null;

    // Parámetros de física de resorte
    const STIFFNESS = 0.18; // Tensión del resorte
    const DAMPING = 0.72;   // Fricción / Amortiguación
    const CORNER_RADIUS = 22;
    const BULGE_HEIGHT = 10; // Altura en px que el menisco se eleva sobre la barra

    // Encuentra el elemento activo actual
    function getActiveLink() {
      let active = document.querySelector('#meniscusDock .nav-link.active');
      if (!active) {
        // Si ninguno tiene .active, tomar el primero
        active = navLinks[0];
      }
      return active;
    }

    // Calcula posición y ancho relativo al dockContainer
    function updateTargetFromElement(el) {
      if (!el) return;
      const dockRect = dockContainer.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();

      const relLeft = elRect.left - dockRect.left;
      targetWidth = Math.max(elRect.width, 50);
      targetX = relLeft + elRect.width / 2;

      if (!isInitialized) {
        currentX = targetX;
        currentWidth = targetWidth;
        isInitialized = true;
      }
    }

    // Genera el path SVG con curvas Bézier cúbicas deformadas por velocidad (Meniscus)
    function renderMeniscusPath(cx, bw, velocity) {
      const W = dockContainer.offsetWidth;
      const H = dockContainer.offsetHeight;
      if (W <= 0 || H <= 0) return;

      // Ajustar viewBox del SVG para permitir que el menisco sobresalga hacia arriba
      svg.setAttribute('viewBox', `0 -${BULGE_HEIGHT + 4} ${W} ${H + BULGE_HEIGHT + 4}`);

      const R = Math.min(CORNER_RADIUS, H / 2);
      const halfW = bw / 2;

      // Inercia en los "hombros" del menisco: el hombro trasero se estira según la velocidad
      const trailingDrag = Math.min(Math.max(velocity * 4.5, -40), 40);
      
      const spreadLeft = 28 + Math.max(-trailingDrag, 0);
      const spreadRight = 28 + Math.max(trailingDrag, 0);

      // Puntos clave del menisco
      const x0 = Math.max(R, cx - halfW - spreadLeft);
      const x1 = cx - halfW + 4;
      const x2 = cx + halfW - 4;
      const x3 = Math.min(W - R, cx + halfW + spreadRight);
      const yPeak = -BULGE_HEIGHT;

      // Construcción del path
      let d = `M ${R} 0 `;

      if (x0 > R && x3 < W - R) {
        // Línea horizontal izquierda
        d += `L ${x0} 0 `;
        // Curva hacia el hombro izquierdo (tensión superficial)
        d += `C ${x0 + (x1 - x0) * 0.55} 0, ${x1 - (x1 - x0) * 0.35} ${yPeak}, ${x1} ${yPeak} `;
        // Cima del menisco que abraza la píldora
        d += `L ${x2} ${yPeak} `;
        // Curva desde el hombro derecho de regreso a la barra
        d += `C ${x2 + (x3 - x2) * 0.35} ${yPeak}, ${x3 - (x3 - x2) * 0.55} 0, ${x3} 0 `;
        // Línea horizontal derecha
        d += `L ${W - R} 0 `;
      } else {
        // Fallback si está en los extremos
        d += `L ${W - R} 0 `;
      }

      // Esquina superior derecha
      d += `A ${R} ${R} 0 0 1 ${W} ${R} `;
      // Borde derecho
      d += `L ${W} ${H - R} `;
      // Esquina inferior derecha
      d += `A ${R} ${R} 0 0 1 ${W - R} ${H} `;
      // Borde inferior
      d += `L ${R} ${H} `;
      // Esquina inferior izquierda
      d += `A ${R} ${R} 0 0 1 0 ${H - R} `;
      // Borde izquierdo
      d += `L 0 ${R} `;
      // Esquina superior izquierda
      d += `A ${R} ${R} 0 0 1 ${R} 0 `;
      d += `Z`;

      svgPath.setAttribute('d', d);

      // Posicionar la píldora luminosa
      const pillX = cx - bw / 2;
      pill.style.transform = `translate3d(${pillX}px, ${yPeak + 2}px, 0)`;
      pill.style.width = `${bw}px`;
      pill.style.height = `${H + BULGE_HEIGHT - 4}px`;
    }

    // Bucle de animación física continua
    function animate() {
      // En resoluciones móviles (< 992px) el menú es tipo drawer, pausamos el cálculo del dock
      if (window.innerWidth < 992) {
        animationFrameId = requestAnimationFrame(animate);
        return;
      }

      // Física de resorte para X
      const ax = (targetX - currentX) * STIFFNESS;
      vx = (vx + ax) * DAMPING;
      currentX += vx;

      // Física de resorte para Ancho
      const aw = (targetWidth - currentWidth) * STIFFNESS;
      vw = (vw + aw) * DAMPING;
      currentWidth += vw;

      // Renderizar el contorno del menisco
      renderMeniscusPath(currentX, currentWidth, vx);

      // Continuar el bucle
      animationFrameId = requestAnimationFrame(animate);
    }

    // Inicializar objetivo
    const initialActive = getActiveLink();
    updateTargetFromElement(initialActive);
    animate();

    // Eventos de hover y click en los enlaces
    navLinks.forEach((link) => {
      link.addEventListener('mouseenter', () => {
        updateTargetFromElement(link);
      });

      link.addEventListener('click', () => {
        navLinks.forEach((l) => l.classList.remove('active'));
        link.classList.add('active');
        updateTargetFromElement(link);
      });
    });

    // Al salir el mouse del dock, volver al enlace con .active
    dockContainer.addEventListener('mouseleave', () => {
      const active = getActiveLink();
      updateTargetFromElement(active);
    });

    // Observer para cambios en la clase .active provocados por el ScrollSpy existente
    const classObserver = new MutationObserver(() => {
      const active = getActiveLink();
      updateTargetFromElement(active);
    });

    navLinks.forEach((link) => {
      classObserver.observe(link, { attributes: true, attributeFilter: ['class'] });
    });

    // Recalcular al redimensionar ventana
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const active = getActiveLink();
        updateTargetFromElement(active);
      }, 100);
    });
  }

  // Ejecutar cuando el DOM esté listo
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMeniscus);
  } else {
    initMeniscus();
  }
})();
