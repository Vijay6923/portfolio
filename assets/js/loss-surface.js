/* A loss landscape and the gradient descent that walks it. Shared by both hero renderers
   (hero-canvas.js and hero-three.js) so they draw exactly the same scene.

   The surface is a gentle bowl with ripples, so it has several local minima and one deeper basin.
   Descent uses the same update rule as training a network: step against the gradient, with momentum. */
(function () {
    'use strict';

    var EXTENT = 3; // the surface is a disc of this radius

    function height(x, y) {
        var bowl = 0.07 * (x * x + y * y);
        var ripples = 0.4 * Math.sin(1.25 * x + 0.6) * Math.cos(1.05 * y - 0.4);
        var basin = -1.0 * Math.exp(-((x - 0.9) * (x - 0.9) + (y + 0.7) * (y + 0.7)) / 0.8);
        return bowl + ripples + basin;
    }

    function gradient(x, y) {
        var e = 1e-3;
        return [
            (height(x + e, y) - height(x - e, y)) / (2 * e),
            (height(x, y + e) - height(x, y - e)) / (2 * e)
        ];
    }

    function descend(x, y, steps, lr, beta) {
        var pts = [[x, y, height(x, y)]];
        var vx = 0;
        var vy = 0;
        var settled = 0;
        for (var i = 0; i < steps; i++) {
            var g = gradient(x, y);
            vx = beta * vx - lr * g[0];
            vy = beta * vy - lr * g[1];
            x += vx;
            y += vy;
            pts.push([x, y, height(x, y)]);
            if (Math.abs(vx) + Math.abs(vy) < 0.0015) { // settled in a minimum: no point drawing more steps
                if (++settled > 6) break;
            } else {
                settled = 0;
            }
        }
        return pts;
    }

    // Where along a path (fractional index) the optimiser currently is.
    function headAt(path, upto) {
        upto = Math.max(0, upto);
        var i = Math.min(Math.floor(upto), path.length - 2);
        var f = Math.min(upto - i, 1);
        var a = path[i];
        var b = path[i + 1];
        return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    }

    // The timeline: descend, rest at the minimum, fade out, start again from another corner.
    var STARTS = [[-2.2, 1.7], [2.1, 1.8], [-1.5, -2.3], [2.4, -1.3]];
    var TIMES = { descend: 7500, hold: 1800, fade: 900, gap: 300 };

    function createRunner() {
        var paths = STARTS.map(function (s) { return descend(s[0], s[1], 220, 0.05, 0.86); });
        var k = 0;
        var t = 0;
        var total = TIMES.descend + TIMES.hold + TIMES.fade + TIMES.gap;

        function state() {
            var path = paths[k];
            var upto = Math.min(t / TIMES.descend, 1) * (path.length - 1);
            var alpha = 1;
            if (t > TIMES.descend + TIMES.hold) {
                alpha = Math.max(0, 1 - (t - TIMES.descend - TIMES.hold) / TIMES.fade);
            }
            return { path: path, upto: upto, alpha: alpha };
        }

        return {
            update: function (dt) {
                t += dt;
                if (t >= total) {
                    t = 0;
                    k = (k + 1) % paths.length;
                }
                return state();
            },
            // One finished run, for reduced-motion visitors and the first static frame.
            still: function () {
                var path = paths[0];
                return { path: path, upto: path.length - 1, alpha: 1 };
            }
        };
    }

    window.LossSurface = {
        EXTENT: EXTENT,
        height: height,
        gradient: gradient,
        descend: descend,
        headAt: headAt,
        createRunner: createRunner
    };
})();
