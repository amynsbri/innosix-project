/* ============================================================================
   QuakeSense IoT — App Shell, Scroll Spy, Reveal & Keyboard Shortcuts
   ============================================================================ */

(function () {
  const SECTION_ORDER = ['overview', 'solution', 'hardware', 'pipeline', 'dashboard', 'scope'];

  function initMobileNav() {
    const toggle = document.getElementById('menu-toggle');
    const drawer = document.getElementById('mobile-nav');
    if (!toggle || !drawer) return;

    toggle.addEventListener('click', () => {
      const open = drawer.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
    });

    drawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        drawer.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      });
    });
  }

  function initScrollSpy() {
    const navLinks = Array.from(document.querySelectorAll('.nav__link[data-nav]'));
    const sections = SECTION_ORDER.map((id) => document.getElementById(id)).filter(Boolean);
    if (!sections.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (!visible.length) return;
        const activeId = visible[0].target.id;
        navLinks.forEach((link) => {
          link.classList.toggle('is-active', link.dataset.nav === activeId);
        });
      },
      { rootMargin: '-25% 0px -55% 0px', threshold: [0.05, 0.2, 0.45] }
    );

    sections.forEach((sec) => observer.observe(sec));
  }

  function initReveal() {
    const nodes = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
      nodes.forEach((el) => el.classList.add('is-in'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-in');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );

    nodes.forEach((el) => observer.observe(el));
  }

  function initShortcuts() {
    document.addEventListener('keydown', (e) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

      if (e.key >= '1' && e.key <= '6') {
        const id = SECTION_ORDER[Number(e.key) - 1];
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
      } else if (e.key === 'm' || e.key === 'M') {
        window.QuakeAlarm?.toggleMute?.();
      } else if (e.key === 'Escape') {
        window.QuakeSense3D?._closeDrawer?.();
        if (window.QuakeAlarm?.isSounding?.()) {
          window.QuakeAlarm.stop();
          window.QuakeDashboard?.resetToCalm?.();
        }
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initMobileNav();
    initScrollSpy();
    initReveal();
    initShortcuts();
  });
})();
