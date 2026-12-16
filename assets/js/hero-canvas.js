/* Hero background: a loss surface in perspective with a point rolling down it by gradient descent.
   Hand-written 2D canvas, no libraries. The surface is drawn like a solid: every grid cell is filled
   with the page colour from the back to the front, so a hill really hides the lines behind it, and each
   cell gets a little hill-shading so it reads as relief. It fills the whole hero. Everything pauses when
   the hero is off screen or the tab is hidden, and visitors who prefer reduced motion get one still frame. */
(function () {
    'use strict';

    var LS = window.LossSurface;
    if (!LS) return;

    function parseColor(ctx, value, fallback) {
        ctx.fillStyle = '#000';
        ctx.fillStyle = value || fallback;
        var v = ctx.fillStyle; // the browser normalises any CSS colour to #rrggbb or rgba(...)
        var m;
        if ((m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(v))) {
            return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
        }
        if ((m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(v))) return [+m[1], +m[2], +m[3]];
        return [128, 128, 128];
    }

    function rgba(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a.toFixed(3) + ')'; }
    function mix(a, b, t) {
        t = Math.max(0, Math.min(1, t));
        return [Math.round(a[0] + (b[0] - a[0]) * t), Math.round(a[1] + (b[1] - a[1]) * t), Math.round(a[2] + (b[2] - a[2]) * t)];
    }
    function css(c) { return 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; }

    function start(canvas, hero) {
        var ctx = canvas.getContext('2d');
        if (!ctx) return null;

        var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
        var runner = LS.createRunner();
        var colors = { line: [33, 33, 33], valley: [43, 68, 166], accent: [255, 119, 89], bg: [255, 255, 255], dark: false };
        var w = 0, h = 0, dpr = 1, n = 44, hs = 1, unit = 100, cy = 0;
        var grid = [];       // [i][j] = [x, y, height, insideDisc]
        var cells = [];      // flat list of inside cells: {i, j, fill, tint}
        var order = [];      // cells sorted far to near each frame
        var PITCH = 0.98;
        var cam = { yaw: 0.55, pitch: PITCH, dist: 10, f: 3000 };
        var pointer = { x: 0, y: 0, tx: 0, ty: 0 };
        var running = false, visible = true, raf = 0, last = 0, elapsed = 0;
        var state = runner.still();
        var hmin = 1e9, hmax = -1e9;
        var strokes = [];    // [depthBucket][tintBucket] -> css colour, rebuilt with the theme
        var DEPTH = 8, TINT = 3;

        function readColors() {
            var cs = getComputedStyle(document.documentElement);
            var root = document.documentElement;
            colors.dark = root.getAttribute('data-theme') === 'dark' ||
                (!root.getAttribute('data-theme') && window.matchMedia('(prefers-color-scheme: dark)').matches);
            colors.line = parseColor(ctx, cs.getPropertyValue('--text').trim(), '#212121');
            colors.valley = colors.dark ? [110, 140, 255] : parseColor(ctx, cs.getPropertyValue('--cobalt').trim(), '#2B44A6');
            colors.accent = parseColor(ctx, cs.getPropertyValue('--coral').trim(), '#FF7759');
            colors.bg = parseColor(ctx, cs.getPropertyValue('--canvas').trim(), '#ffffff');
            buildStyles();
        }

        // Pre-compute every colour string once per theme: the frame loop only picks from these.
        function buildStyles() {
            strokes = [];
            for (var d = 0; d < DEPTH; d++) {
                var row = [];
                var near = 1 - d / (DEPTH - 1);
                var alpha = 0.16 + 0.36 * Math.pow(near, 1.1); // each shared edge is drawn twice, so this reads heavier on screen
                for (var t = 0; t < TINT; t++) {
                    var valley = (TINT - 1 - t) / (TINT - 1);
                    row.push(rgba(mix(colors.line, colors.valley, valley), alpha));
                }
                strokes.push(row);
            }
            // Hill-shading: light comes from the upper left. Lit slopes are brighter, shaded ones darker,
            // and the valleys take a faint wash of blue.
            var L = [-0.5, 0.8, -0.35];
            var ll = Math.sqrt(L[0] * L[0] + L[1] * L[1] + L[2] * L[2]);
            L = [L[0] / ll, L[1] / ll, L[2] / ll];
            var flat = L[1];
            var dx = (2 * LS.EXTENT) / n;
            cells.forEach(function (c) {
                var g = grid;
                var i = c.i, j = c.j;
                var hx = ((g[i][j + 1][2] + g[i + 1][j + 1][2]) - (g[i][j][2] + g[i + 1][j][2])) / (2 * dx);
                var hy = ((g[i + 1][j][2] + g[i + 1][j + 1][2]) - (g[i][j][2] + g[i][j + 1][2])) / (2 * dx);
                var nl = Math.sqrt(hx * hx + hy * hy + 1);
                var s = (-hx * L[0] + L[1] - hy * L[2]) / nl - flat; // > 0 facing the light
                var amt = Math.max(-1, Math.min(1, s * 1.8));
                var fill = colors.bg;
                if (colors.dark) fill = mix(fill, colors.line, Math.max(0, amt) * 0.16);
                else fill = mix(fill, colors.line, Math.max(0, -amt) * 0.2);
                var tt = (c.height - hmin) / (hmax - hmin || 1);
                fill = mix(fill, colors.valley, (1 - tt) * (colors.dark ? 0.16 : 0.1));
                c.fill = css(fill);
            });
        }

        function buildGrid() {
            grid = [];
            cells = [];
            hmin = 1e9; hmax = -1e9;
            for (var i = 0; i <= n; i++) {
                var row = [];
                for (var j = 0; j <= n; j++) {
                    var x = -LS.EXTENT + (2 * LS.EXTENT * j) / n;
                    var y = -LS.EXTENT + (2 * LS.EXTENT * i) / n;
                    var hh = LS.height(x, y);
                    var inside = Math.sqrt(x * x + y * y) <= LS.EXTENT + 1e-6; // a round footprint, no corners
                    if (inside) { hmin = Math.min(hmin, hh); hmax = Math.max(hmax, hh); }
                    row.push([x, y, hh, inside]);
                }
                grid.push(row);
            }
            for (i = 0; i < n; i++) {
                for (j = 0; j < n; j++) {
                    if (grid[i][j][3] && grid[i][j + 1][3] && grid[i + 1][j][3] && grid[i + 1][j + 1][3]) {
                        var hmean = (grid[i][j][2] + grid[i][j + 1][2] + grid[i + 1][j][2] + grid[i + 1][j + 1][2]) / 4;
                        cells.push({ i: i, j: j, height: hmean, fill: '', depth: 0 });
                    }
                }
            }
            order = cells.slice();
        }

        function resize() {
            var r = hero.getBoundingClientRect();
            w = Math.max(1, r.width); h = Math.max(1, r.height);
            dpr = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(5e6 / (w * h)));
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
            var nn = w < 768 ? 34 : 46;
            if (nn !== n || !grid.length) { n = nn; buildGrid(); }
            // Scale so the round surface is larger than the hero in both directions: it fills the whole section.
            var sp = Math.sin(PITCH);
            unit = Math.max((w * 0.5 / LS.EXTENT) * 1.12, (h * 0.5 / sp / LS.EXTENT) * 1.3);
            // On a phone the surface is shown smaller, so the whole descent stays on screen.
            if (w < 768) unit = Math.max(w * 0.27, 100);
            cam.f = unit * cam.dist;
            hs = Math.max(0.9, Math.min(1.7, h / (1.9 * unit)));
            cy = h * 0.58;
            buildStyles();
            draw();
        }

        // World (x, height, y) to screen: yaw about the vertical axis, then pitch toward the viewer.
        function project(x, hgt, z) {
            var cyw = Math.cos(cam.yaw), syw = Math.sin(cam.yaw);
            var X = x * cyw - z * syw;
            var Z = x * syw + z * cyw;
            var Y = (hgt - 0.15) * hs;
            var cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
            var Y2 = Y * cp + Z * sp;
            var Z2 = Z * cp - Y * sp;
            var depth = Z2 + cam.dist;
            var k = cam.f / depth;
            return [w * 0.5 + X * k, cy - Y2 * k, depth];
        }

        function draw() {
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
            ctx.clearRect(0, 0, w, h);

            // Project every vertex once.
            var P = new Array(n + 1);
            var dmin = 1e9, dmax = -1e9;
            for (var i = 0; i <= n; i++) {
                var prow = new Array(n + 1);
                for (var j = 0; j <= n; j++) {
                    var v = grid[i][j];
                    if (!v[3]) { prow[j] = null; continue; }
                    var p = project(v[0], v[2], v[1]);
                    if (p[2] < dmin) dmin = p[2];
                    if (p[2] > dmax) dmax = p[2];
                    prow[j] = p;
                }
                P[i] = prow;
            }

            // Painter's algorithm: far cells first, so nearer cells cover what is behind them.
            for (var c = 0; c < cells.length; c++) {
                var cl = cells[c];
                cl.depth = (P[cl.i][cl.j][2] + P[cl.i][cl.j + 1][2] + P[cl.i + 1][cl.j][2] + P[cl.i + 1][cl.j + 1][2]) * 0.25;
            }
            order.sort(function (a, b) { return b.depth - a.depth; });

            ctx.lineWidth = 1.05;
            ctx.lineJoin = 'round';
            var span = dmax - dmin || 1;
            for (var o = 0; o < order.length; o++) {
                var q = order[o];
                var p00 = P[q.i][q.j], p01 = P[q.i][q.j + 1], p11 = P[q.i + 1][q.j + 1], p10 = P[q.i + 1][q.j];
                var d = (q.depth - dmin) / span;
                var db = Math.min(DEPTH - 1, Math.floor(d * DEPTH));
                var tt = (q.height - hmin) / (hmax - hmin || 1);
                var tb = Math.min(TINT - 1, Math.floor((1 - tt) * TINT));
                ctx.beginPath();
                ctx.moveTo(p00[0], p00[1]);
                ctx.lineTo(p01[0], p01[1]);
                ctx.lineTo(p11[0], p11[1]);
                ctx.lineTo(p10[0], p10[1]);
                ctx.closePath();
                ctx.fillStyle = q.fill;
                ctx.fill();
                ctx.strokeStyle = strokes[db][tb];
                ctx.stroke();
            }

            // A soft pool of the page colour behind the text, painted over the surface but under the optimiser,
            // so the descent stays visible while the words stay readable.
            var narrow = w < 768;
            var rx = narrow ? w * 0.62 : w * 0.32;
            var ry = narrow ? h * 0.4 : h * 0.37;
            ctx.save();
            ctx.translate(w * 0.5, h * 0.5);
            ctx.scale(1, ry / rx);
            var g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
            g.addColorStop(0, rgba(colors.bg, 0.95));
            g.addColorStop(0.55, rgba(colors.bg, 0.78));
            g.addColorStop(1, rgba(colors.bg, 0));
            ctx.fillStyle = g;
            ctx.fillRect(-rx * 2, -rx * 2, rx * 4, rx * 4);
            ctx.restore();

            drawOptimiser();
        }

        function drawOptimiser() {
            if (state.alpha <= 0.01) return;
            var path = state.path;
            var whole = Math.floor(state.upto);
            var pts = [];
            for (var i = 0; i <= whole && i < path.length; i++) pts.push(project(path[i][0], path[i][2] + 0.05, path[i][1]));
            var head = LS.headAt(path, state.upto);
            var hp = project(head[0], head[2] + 0.05, head[1]);
            pts.push(hp);

            // The trail: older steps fainter, the newest strongest.
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            var pieces = 4;
            for (var q = 0; q < pieces; q++) {
                var from = Math.floor((pts.length - 1) * q / pieces);
                var to = Math.min(pts.length - 1, Math.floor((pts.length - 1) * (q + 1) / pieces) + 1);
                if (to <= from) continue;
                ctx.strokeStyle = rgba(colors.accent, state.alpha * (0.35 + 0.65 * (q + 1) / pieces));
                ctx.lineWidth = 1.8 + q * 0.6;
                ctx.beginPath();
                ctx.moveTo(pts[from][0], pts[from][1]);
                for (var m = from + 1; m <= to; m++) ctx.lineTo(pts[m][0], pts[m][1]);
                ctx.stroke();
            }

            // The point itself, with a soft glow.
            var g = ctx.createRadialGradient(hp[0], hp[1], 0, hp[0], hp[1], 26);
            g.addColorStop(0, rgba(colors.accent, 0.6 * state.alpha));
            g.addColorStop(1, rgba(colors.accent, 0));
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(hp[0], hp[1], 26, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = rgba(colors.accent, state.alpha);
            ctx.beginPath();
            ctx.arc(hp[0], hp[1], 4.6, 0, Math.PI * 2);
            ctx.fill();
        }

        function tick(now) {
            raf = 0;
            if (!running) return;
            var dt = Math.max(0, Math.min(now - last, 64)); // the first frame's timestamp can precede play()
            last = now;
            elapsed += dt;
            pointer.x += (pointer.tx - pointer.x) * 0.05;
            pointer.y += (pointer.ty - pointer.y) * 0.05;
            cam.yaw = 0.55 + Math.sin(elapsed * 0.00012) * 0.2 + pointer.x * 0.14;
            cam.pitch = PITCH - pointer.y * 0.05;
            state = runner.update(dt);
            draw();
            raf = requestAnimationFrame(tick);
        }

        function play() {
            if (running || reduce.matches || !visible || document.hidden) return;
            running = true;
            last = performance.now();
            raf = requestAnimationFrame(tick);
        }
        function pause() {
            running = false;
            if (raf) cancelAnimationFrame(raf);
            raf = 0;
        }
        function sync() {
            if (reduce.matches) { pause(); state = runner.still(); cam.yaw = 0.55; cam.pitch = PITCH; draw(); }
            else play();
        }

        readColors();
        resize();
        new ResizeObserver(resize).observe(hero);
        new IntersectionObserver(function (entries) {
            visible = entries[0].isIntersecting;
            if (visible) sync(); else pause();
        }).observe(hero);
        document.addEventListener('visibilitychange', function () { if (document.hidden) pause(); else sync(); });
        reduce.addEventListener('change', sync);
        new MutationObserver(function () { readColors(); draw(); }).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { readColors(); draw(); });
        if (window.matchMedia('(hover: hover)').matches) {
            hero.addEventListener('pointermove', function (e) {
                var r = hero.getBoundingClientRect();
                pointer.tx = ((e.clientX - r.left) / r.width - 0.5) * 2;
                pointer.ty = ((e.clientY - r.top) / r.height - 0.5) * 2;
            });
            hero.addEventListener('pointerleave', function () { pointer.tx = 0; pointer.ty = 0; });
        }
        sync();
        return { frames: function () { return elapsed; } };
    }

    function init() {
        var canvas = document.querySelector('.hero-stage canvas');
        var hero = document.querySelector('.hero');
        if (!canvas || !hero || !('IntersectionObserver' in window) || !('ResizeObserver' in window)) return;
        window.heroBgHandle = start(canvas, hero);
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
