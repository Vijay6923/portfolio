// Portfolio interactions: hero token line, mobile menu, active nav link.

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---- Hero: token counter and prune toggle ----
(function heroTokens() {
    const line = document.getElementById('hero-line');
    const btn = document.getElementById('prune-btn');
    const meter = document.getElementById('prune-meter');
    if (!line || !btn || !meter) return;

    const tokens = Array.from(line.querySelectorAll('.tok'));
    const total = tokens.length;
    const kept = tokens.filter((t) => !t.classList.contains('filler')).length;
    const saved = Math.round((1 - kept / total) * 100);

    const fullText = `${total} tokens, split the way a language model reads them.`;
    const prunedText = `${kept} tokens, ${saved}% fewer. ContextShift does this to long conversations, keeping what the model needs.`;

    // Swap the meter text and replay a short settle animation so the change reads as a response to the click.
    function setMeter(text) {
        meter.textContent = text;
        if (reduceMotion) return;
        meter.classList.remove('is-updating');
        void meter.offsetWidth; // restart the animation
        meter.classList.add('is-updating');
    }

    // Count tokens up in step with the CSS reveal, like a streamed response.
    if (!reduceMotion) {
        let shown = 0;
        meter.textContent = 'Generating...';
        const timers = tokens.map((_, i) =>
            setTimeout(() => {
                shown = i + 1;
                meter.textContent = `${shown} token${shown === 1 ? '' : 's'}`;
                if (shown === total) {
                    setTimeout(() => {
                        if (btn.getAttribute('aria-pressed') === 'false') setMeter(fullText);
                    }, 400);
                }
            }, 200 + i * 45 + 100) // matches the CSS stagger: 200ms delay, 45ms per token
        );
        // If the visitor prunes mid-stream, stop the counter fighting the result.
        btn.addEventListener('click', () => timers.forEach(clearTimeout), { once: true });
    }

    // Context-window illustration: the same prune also drops its filler rows.
    const ctx = document.getElementById('ctx');
    const ctxUsed = document.getElementById('ctx-used');
    const ctxFill = document.getElementById('ctx-fill');
    const BASE_FILL = 82; // % of the window used before pruning
    let ctxKeptShare = 1;

    if (ctx) {
        const weightOf = (row) =>
            Array.from(row.children).reduce((sum, bar) => sum + Number(bar.style.getPropertyValue('--w') || 0), 0);
        const rows = Array.from(ctx.querySelectorAll('.ctx-row'));
        const total = rows.reduce((sum, r) => sum + weightOf(r), 0);
        const keptWeight = rows
            .filter((r) => !r.classList.contains('ctx-filler'))
            .reduce((sum, r) => sum + weightOf(r), 0);
        ctxKeptShare = total ? keptWeight / total : 1;
    }

    function updateContext(pruned) {
        if (!ctx) return;
        const fill = Math.round(BASE_FILL * (pruned ? ctxKeptShare : 1));
        ctx.classList.toggle('is-pruned', pruned);
        ctx.style.setProperty('--fill', fill + '%');
        if (ctxUsed) ctxUsed.textContent = fill + '% full';
    }
    updateContext(false);

    btn.addEventListener('click', () => {
        const pruned = line.classList.toggle('is-pruned');
        btn.setAttribute('aria-pressed', String(pruned));
        setMeter(pruned ? prunedText : fullText);
        updateContext(pruned);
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
