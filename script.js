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
// The current section is the last one whose top has passed a probe line near the upper third of the screen.
// At the very top (the hero) nothing is active; at the very bottom the last section is.
(function activeNav() {
    const anchors = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));
    const items = anchors
        .map((link) => ({ link, target: document.querySelector(link.getAttribute('href')) }))
        .filter((item) => item.target);
    if (!items.length) return;

    const update = () => {
        const probe = window.innerHeight * 0.35;
        const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
        let current = null;
        items.forEach((item) => {
            if (item.target.getBoundingClientRect().top <= probe) current = item.link;
        });
        if (atEnd) current = items[items.length - 1].link;
        if (items[0].target.getBoundingClientRect().top > probe) current = null;

        anchors.forEach((a) => {
            if (a === current) a.setAttribute('aria-current', 'true');
            else a.removeAttribute('aria-current');
        });
    };

    let queued = false;
    const schedule = () => {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => {
            queued = false;
            update();
        });
    };
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    update();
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
        ['.about-intro', 80],
        ['.edu', 180],
        ['.tl-item', 0],
        ['.project', 0],
        ['.feature', 0],
        ['.contact-title', 0],
        ['.contact-lead', 80],
        ['.contact-mail-row', 120],
        ['.footer-bar', 0],
    ];
    // Parents whose children cascade in one after another.
    const cascades = ['.flow', '.flow-list', '.figures', '.years', '.problems'];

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

    // The observer ignores the last few percent of the viewport, so content at the very end of the page
    // could stay hidden. Once the visitor reaches the bottom, show whatever is still waiting.
    const atBottom = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    let queued = false;
    window.addEventListener(
        'scroll',
        () => {
            if (queued) return;
            queued = true;
            requestAnimationFrame(() => {
                queued = false;
                if (!atBottom()) return;
                targets.forEach((el) => {
                    if (el.classList.contains('is-visible')) return;
                    show(el);
                    observer.unobserve(el);
                });
            });
        },
        { passive: true }
    );

    // Printing, or anything that needs the whole page, should never see hidden content.
    window.addEventListener('beforeprint', () => targets.forEach(show));
})();

// ---- Copy email: the label confirms the action, then resets ----
(function copyEmail() {
    const btn = document.getElementById('copy-email');
    if (!btn) return;
    const label = btn.querySelector('.copy-label');
    const icon = btn.querySelector('use');
    const status = document.getElementById('copy-status');
    let timer;

    const show = (ok) => {
        label.textContent = ok ? 'Copied' : 'Copy failed';
        icon.setAttribute('href', ok ? '#i-check' : '#i-copy');
        btn.classList.toggle('is-copied', ok);
        if (status) status.textContent = ok ? 'Email address copied' : 'Could not copy the email address';
        clearTimeout(timer);
        timer = setTimeout(() => {
            label.textContent = 'Copy email';
            icon.setAttribute('href', '#i-copy');
            btn.classList.remove('is-copied');
            if (status) status.textContent = '';
        }, 2200);
    };

    // For browsers or contexts without the async clipboard API.
    const fallback = (text) => {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
        document.body.appendChild(area);
        area.select();
        let ok = false;
        try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
        area.remove();
        return ok;
    };

    btn.addEventListener('click', async () => {
        const text = btn.dataset.copy;
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(text);
                show(true);
            } else {
                show(fallback(text));
            }
        } catch (e) {
            show(fallback(text));
        }
    });
})();
