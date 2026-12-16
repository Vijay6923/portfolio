# Vijay Kumar, portfolio

Personal site of Vijay Kumar: a Data Science and AI student at IIT Guwahati who builds LLM systems.

Plain HTML, CSS and JavaScript. There is no build step and no dependencies to install.

## Run it locally

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Structure

```
index.html              the whole page: hero, About, Experience, Projects,
                        Achievements, Skills, Blog, contact footer
assets/
  css/style.css         design tokens, light and dark themes, every section
  js/
    script.js           theme toggle, menu, active nav link, reveal on scroll,
                        stacked project cards
    loss-surface.js     the loss surface and gradient descent used by the hero
    hero-canvas.js      draws the animated hero background on a canvas
  img/
    about.webp          portrait shown in About
    cohere-blog-card.webp
    og-image.png        preview image for shared links
    logos/              company logos in Experience
    projects/           project banners
  VijayKumar.pdf        resume (opens in a new tab)
```

## Notes

- Fonts (Inter, Space Grotesk, JetBrains Mono) load from Google Fonts.
- The theme follows the system setting until the toggle is used; the choice is remembered.
- The hero animation pauses when it is off screen and is a single still frame for
  visitors who prefer reduced motion.
- When a stylesheet or script changes, bump the `?v=` number on its tag in
  `index.html` so browsers fetch the new file.
- Original full-size images live in local `source/` folders and are git-ignored.
