// Portfolio interactions: theme, announcement bar, mobile menu, active link, resume modal, copy email, scroll reveal.

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- Theme: system setting by default, saved choice after the visitor uses the toggle ----
(function theme() {
    const root = document.documentElement;
    const btn = document.getElementById('theme-toggle');
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    const colours = { light: '#FFFFFF', dark: '#0E0E12' };

    const saved = () => {
        try {
            const t = localStorage.getItem('theme');
            return t === 'light' || t === 'dark' ? t : null;
        } catch (e) {
            return null;
        }
    };

    const paint = (t) => {
        root.setAttribute('data-theme', t);
        metas.forEach((m) => {
            m.removeAttribute('media');
            m.setAttribute('content', colours[t]);
        });
        if (btn) btn.setAttribute('aria-label', t === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    };

    paint(root.getAttribute('data-theme') || (media.matches ? 'dark' : 'light'));
    if (!btn) return;

    btn.addEventListener('click', () => {
        const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        if (!reduceMotion) {
            root.classList.add('theme-changing');
            setTimeout(() => root.classList.remove('theme-changing'), 300);
        }
        paint(next);
        try {
            localStorage.setItem('theme', next);
        } catch (e) { /* the choice just will not persist */ }
    });

    // Follow the system while the visitor has not chosen.
    media.addEventListener('change', (e) => {
        if (!saved()) paint(e.matches ? 'dark' : 'light');
    });
})();

// ---- Announcement bar: can be dismissed for the rest of the visit ----
(function announcement() {
    const btn = document.getElementById('announce-close');
    if (!btn) return;
    btn.addEventListener('click', () => {
        document.documentElement.classList.add('announce-off');
        try {
            sessionStorage.setItem('announce', 'off');
        } catch (e) { /* it simply comes back on the next visit */ }
    });
})();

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
// At the very top nothing is active; at the very bottom the last section is.
(function activeNav() {
    const anchors = Array.from(document.querySelectorAll('.nav-links a[href^="#"]'));
    const items = anchors
        .map((link) => ({ link, target: document.querySelector(link.getAttribute('href')) }))
        .filter((item) => item.target);
    if (!items.length) return;

    const update = () => {
        // Links hidden at this width (like Education on a tablet) cannot be highlighted.
        const visible = items.filter((item) => item.link.offsetParent !== null);
        if (!visible.length) return;
        const probe = window.innerHeight * 0.35;
        const atEnd = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
        let current = null;
        visible.forEach((item) => {
            if (item.target.getBoundingClientRect().top <= probe) current = item.link;
        });
        if (atEnd) current = visible[visible.length - 1].link;
        if (visible[0].target.getBoundingClientRect().top > probe) current = null;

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

    // A click on the dimmed backdrop (the dialog element itself, outside its content) closes it.
    modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.close();
    });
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
        if (status) status.textContent = ok ? 'Email address copied' : 'Could not copy the email address';
        clearTimeout(timer);
        timer = setTimeout(() => {
            label.textContent = 'Copy email';
            icon.setAttribute('href', '#i-copy');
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

// ---- Scroll reveal: content eases in as it enters the viewport (once). ----
// Elements only get hidden after this script has set them up, so without JS everything stays visible.
(function scrollReveal() {
    if (reduceMotion || !('IntersectionObserver' in window)) return;

    // These blocks fade in on their own.
    const single = ['.section-head', '.hero-media', '.about-pills', '.blog-panel', '.footer-cta'];
    // Parents whose children cascade in one after another (60ms apart).
    const cascades = ['.capabilities', '.project-grid', '.research-list', '.achievements-grid', '.skill-rows'];

    const targets = [];
    single.forEach((sel) => {
        document.querySelectorAll(sel).forEach((el) => {
            el.classList.add('reveal');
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

    // Printing needs the whole page.
    window.addEventListener('beforeprint', () => targets.forEach(show));
})();
