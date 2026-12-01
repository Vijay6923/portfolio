// Portfolio interactions: mobile menu, active nav link, resume modal.

// ---- Mobile menu ----
(function menu() {
    const btn = document.querySelector('.menu-btn');
    const links = document.getElementById('site-nav');
    if (!btn || !links) return;

    const setOpen = (open) => {
        links.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', String(open));
    };

    btn.addEventListener('click', () => setOpen(!links.classList.contains('is-open')));
    links.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') setOpen(false);
    });
})();

// ---- Active section in nav ----
(function activeNav() {
    const anchors = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));
    const map = new Map();
    anchors.forEach((a) => {
        const target = document.querySelector(a.getAttribute('href'));
        if (target) map.set(target, a);
    });
    if (!('IntersectionObserver' in window) || !map.size) return;

    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                const link = map.get(entry.target);
                if (!link) return;
                if (entry.isIntersecting) {
                    anchors.forEach((a) => a.removeAttribute('aria-current'));
                    link.setAttribute('aria-current', 'true');
                }
            });
        },
        { rootMargin: '-30% 0px -60% 0px' }
    );
    map.forEach((_, target) => observer.observe(target));
})();

// ---- Resume modal ----
(function resumeModal() {
    const modal = document.getElementById('resume-modal');
    const frame = document.getElementById('resume-frame');
    const closeBtn = document.getElementById('resume-close');
    const triggers = document.querySelectorAll('[data-resume-open]');
    // Without <dialog> support the links keep working as plain "open in new tab" links.
    if (!modal || !frame || typeof modal.showModal !== 'function') return;

    const open = (e) => {
        e.preventDefault();
        // Load the PDF only when it is first requested.
        if (!frame.getAttribute('src')) frame.setAttribute('src', 'assets/VijayKumar.pdf#view=FitH');
        modal.showModal();
    };

    triggers.forEach((a) => a.addEventListener('click', open));
    closeBtn.addEventListener('click', () => modal.close());

    // Click on the dimmed backdrop (the dialog element itself, outside its content) closes it.
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.close();
    });
})();

// ---- Hero spotlight: a soft glow that eases toward the pointer (decorative; skipped for touch and reduced motion) ----
(function heroSpotlight() {
    const hero = document.getElementById('home');
    if (!hero) return;
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!canHover || reduce) return;

    let tx = 50, ty = 36, x = 50, y = 36, raf = null;
    const tick = () => {
        x += (tx - x) * 0.08;
        y += (ty - y) * 0.08;
        hero.style.setProperty('--mx', x.toFixed(2) + '%');
        hero.style.setProperty('--my', y.toFixed(2) + '%');
        raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.05 ? requestAnimationFrame(tick) : null;
    };
    hero.addEventListener('pointermove', (e) => {
        const r = hero.getBoundingClientRect();
        tx = ((e.clientX - r.left) / r.width) * 100;
        ty = ((e.clientY - r.top) / r.height) * 100;
        if (!raf) raf = requestAnimationFrame(tick);
    });
    hero.addEventListener('pointerleave', () => {
        tx = 50;
        ty = 36;
        if (!raf) raf = requestAnimationFrame(tick);
    });
})();

// ---- Scroll reveal: content eases in as it enters the viewport (once). ----
// Elements only get hidden after this script has set them up, so without JS everything stays visible.
(function scrollReveal() {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduce || !('IntersectionObserver' in window)) return;

    const single = [
        // [selector, delay in ms]
        ['.section-head', 0],
        ['.section-title', 0],
        ['.about-lead', 0],
        ['.about-text', 90],
        ['.edu', 180],
        ['.tl-item', 0],
        ['.project', 0],
        ['.feature', 0],
        ['.subhead', 0],
        ['.contact-title', 0],
        ['.contact-lead', 80],
        ['.contact-actions', 160],
        ['.footer-bar', 0],
    ];
    // Parents whose children cascade in one after another.
    const cascades = ['.flow', '.flow-list', '.figures', '.wins', '.certs', '.contact-list'];

    const targets = [];
    single.forEach(([sel, delay]) => {
        document.querySelectorAll(sel).forEach((el) => {
            // A title inside .section-head moves with its parent instead of on its own.
            if (el.matches('.section-title') && el.closest('.section-head')) return;
            el.classList.add('reveal');
            if (delay) el.style.setProperty('--d', delay + 'ms');
            targets.push(el);
        });
    });
    cascades.forEach((sel) => {
        document.querySelectorAll(sel).forEach((parent) => {
            Array.from(parent.children).forEach((child, i) => child.style.setProperty('--i', i));
            parent.classList.add('reveal-children');
            targets.push(parent);
        });
    });

    const show = (el) => el.classList.add('is-visible');
    const observer = new IntersectionObserver(
        (entries) => {
            entries.forEach((entry) => {
                if (!entry.isIntersecting) return;
                show(entry.target);
                observer.unobserve(entry.target);
            });
        },
        { threshold: 0.1, rootMargin: '0px 0px -6% 0px' }
    );
    targets.forEach((el) => observer.observe(el));

    // Printing, or anything that needs the whole page, should never see hidden content.
    window.addEventListener('beforeprint', () => targets.forEach(show));
})();
