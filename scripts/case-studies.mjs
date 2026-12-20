// Builds one static page per case study into case-studies/<slug>.html from
// content/case-studies.json. Header, menu and footer are taken from
// projects.html so every page stays in step with the rest of the site.
// Run: node scripts/case-studies.mjs
import { readFileSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';

const root = new URL('../', import.meta.url).pathname;
const cases = JSON.parse(readFileSync(root + 'content/case-studies.json', 'utf8'));
const projects = readFileSync(root + 'projects.html', 'utf8');

const between = (start, end) => {
  const a = projects.indexOf(start);
  const b = projects.indexOf(end, a);
  if (a < 0 || b < 0) throw new Error(`marker not found: ${start}`);
  return projects.slice(a, b);
};
const chrome = between('<a class="skip-link"', '<main id="main">');
const footer = between('<footer class="projects-footer', '<div class="filter-sheet"');
const tail = between('<a class="whatsapp-float"', '<script type="module"');

const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const paras = text => String(text).split(/\n\s*\n/).map(p => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
const host = url => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

const media = (item, alt, eager = false) => {
  if (item.src.endsWith('.mp4')) {
    return `<video src="${item.src}" autoplay muted loop playsinline preload="metadata" aria-label="${esc(alt)}"></video>`;
  }
  const [w, h] = item.size || [];
  const size = w ? ` width="${w}" height="${h}"` : '';
  return `<img src="${item.src}"${size} alt="${esc(alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async">`;
};

const story = c => {
  if (c.sections?.length) {
    return c.sections.map(s => `
        <section class="case-block reveal">
          <h2>${esc(s.heading)}</h2>
          <div class="case-copy">${s.body ? paras(s.body) : ''}${s.bullets?.length ? `<ul>${s.bullets.map(b => `<li>${esc(b)}</li>`).join('')}</ul>` : ''}</div>
        </section>`).join('');
  }
  const blocks = [];
  if (c.challenge) blocks.push(['The brief', c.challenge]);
  if (c.approach) blocks.push(['The approach', c.approach]);
  return blocks.map(([h, t]) => `
        <section class="case-block reveal">
          <h2>${h}</h2>
          <div class="case-copy">${paras(t)}</div>
        </section>`).join('');
};

const page = (c, i) => {
  const next = cases[(i + 1) % cases.length];
  const url = `https://ishaquenv.com/case-studies/${c.slug}`;
  const ogImage = `https://ishaquenv.com${c.cover.src}`;
  const desc = c.summary.length > 158 ? c.summary.slice(0, 155).replace(/\s+\S*$/, '') + '...' : c.summary;
  const facts = [
    ['Client', c.client],
    ['Industry', c.industry],
    ['Services', c.services],
  ].filter(([, v]) => v);
  const results = Array.isArray(c.outcome) ? c.outcome : c.outcome ? [c.outcome] : [];
  const gallery = c.gallery.map((g, n) => `<figure class="case-shot reveal">${media(g, `${c.client || c.title}, image ${n + 2}`)}</figure>`).join('\n        ');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#ffffff">
  <meta name="description" content="${esc(desc)}">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Ishaque.">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${esc(c.title)} | Ishaque Nv.">
  <meta property="og:description" content="${esc(desc)}">
  <meta property="og:image" content="${ogImage}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${esc(c.title)} | Ishaque Nv.">
  <meta name="twitter:description" content="${esc(desc)}">
  <meta name="twitter:image" content="${ogImage}">
  <title>${esc(c.title)} | Ishaque Nv.</title>
  <link rel="icon" href="/favicon.ico" sizes="48x48">
  <link rel="icon" href="/icons/favicon-32.png" type="image/png" sizes="32x32">
  <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <link rel="preload" href="/assets/fonts/manrope-latin.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/styles.css">
</head>
<body class="projects-page case-page">
  ${chrome.trim()}
  <main id="main">
    <article class="case section">
      <header class="case-hero">
        <a class="case-back" href="/projects"><span aria-hidden="true">&larr;</span> All projects</a>
        <p class="case-label">${esc(c.label)}</p>
        <h1>${esc(c.title)}</h1>
        <p class="case-summary">${esc(c.summary)}</p>
        <dl class="case-facts">
          ${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('\n          ')}${c.live ? `
          <div><dt>Live site</dt><dd><a href="${esc(c.live)}" target="_blank" rel="noreferrer">${esc(host(c.live))} <span aria-hidden="true">&nearr;</span></a></dd></div>` : ''}
        </dl>
      </header>

      <figure class="case-cover reveal">${media(c.cover, c.title, true)}</figure>

      <div class="case-body">${story(c)}${results.length ? `
        <section class="case-block reveal">
          <h2>Results</h2>
          <ul class="case-results">${results.map(r => `<li>${esc(r)}</li>`).join('')}</ul>
        </section>` : ''}${c.nda ? `
        <section class="case-block case-nda reveal">
          <h2>Under NDA</h2>
          <div class="case-copy"><p>The full work can't be shown publicly.</p><p>Ask me and I'll take you through it on a call.</p><a class="button button-small" href="/#project-form">Ask for a walkthrough <span class="action-icon action-icon-up-right" aria-hidden="true"></span></a></div>
        </section>` : ''}
      </div>
${gallery ? `
      <div class="case-gallery">
        ${gallery}
      </div>` : ''}

      <a class="case-next reveal" href="/case-studies/${next.slug}">
        <span>Next project</span>
        <strong>${esc(next.title)}</strong>
        <img src="${next.cover.src.endsWith('.mp4') ? '' : next.cover.src}" alt="" loading="lazy" decoding="async">
      </a>
    </article>

    <section class="projects-cta section" id="contact" aria-labelledby="projects-cta-title">
      <div><p class="eyebrow">Your project could be next</p><h2 id="projects-cta-title">Need work that<br><span>works harder?</span></h2></div>
      <div><p>Tell me about the audience, the goal and the deadline. I’ll reply with a clear way forward.</p><a class="button" href="/#project-form">Start a project <span class="action-icon action-icon-up-right" aria-hidden="true"></span></a></div>
    </section>
  </main>

  ${footer.trim()}
  ${tail.trim()}
  <script type="module" src="/script.js"></script>
</body>
</html>
`;
};

rmSync(root + 'case-studies', { recursive: true, force: true });
mkdirSync(root + 'case-studies', { recursive: true });
cases.forEach((c, i) => writeFileSync(root + `case-studies/${c.slug}.html`, page(c, i)));
console.log(`wrote ${cases.length} case study pages`);
