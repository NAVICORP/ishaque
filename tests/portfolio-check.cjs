/*
 * Smoke test for ishaquenv.com, run in CI against `vite preview` and the Node
 * server. Prints "ok <check>" for each check that passes and exits non-zero
 * if any fails.
 */
const { chromium } = require('playwright');
const fs = require('fs');
const testUrl = process.env.PORTFOLIO_URL || 'http://127.0.0.1:5173';

const HOME_OG = { url: 'https://ishaquenv.com/assets/portfolio/og-image.png?v=20260826', width: '1290', height: '731' };
const PROJECTS_OG = { url: 'https://ishaquenv.com/assets/portfolio/projects-og-image.png?v=20260827-2', width: '1200', height: '630' };

(async () => {
  fs.mkdirSync('_artifacts', { recursive: true });
  const browser = await chromium.launch({
    headless: true,
    ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {})
  });

  /* Project covers live on other CDNs; with PORTFOLIO_OFFLINE=1 (a sandbox
     with no internet) they are answered with a blank image instead. */
  const blank = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAABAAAAAJCAIAAACGFWkWAAAAEUlEQVR42mP8z8BQz0AEYBxVSF8AAJ0mD/VH8uq3AAAAAElFTkSuQmCC', 'base64');
  const prepare = async page => {
    if (process.env.PORTFOLIO_OFFLINE) {
      await page.route(url => !url.href.startsWith(testUrl), route => route.fulfill({ contentType: 'image/png', body: blank }));
    }
    await page.route('https://api.web3forms.com/submit', route => route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ success: true, message: 'Email sent successfully!' })
    }));
  };

  const failures = [];
  const check = (name, pass) => {
    if (pass) console.log(`ok ${name}`);
    else { console.log(`FAIL ${name}`); failures.push(name); }
  };

  const shared = async (page, label, og) => {
    check(`${label}: no horizontal overflow`, await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
    check(`${label}: WhatsApp link`, await page.locator('.whatsapp-float').getAttribute('href') === 'https://wa.me/917827087878');
    check(`${label}: og image`, await page.locator('meta[property="og:image"]').getAttribute('content') === og.url
      && await page.locator('meta[property="og:image:width"]').getAttribute('content') === og.width
      && await page.locator('meta[property="og:image:height"]').getAttribute('content') === og.height
      && await page.locator('meta[name="twitter:image"]').getAttribute('content') === og.url
      && await page.locator('meta[name="twitter:card"]').getAttribute('content') === 'summary_large_image');
    check(`${label}: no capitals or tracking`, await page.evaluate(() => [...document.querySelectorAll('body *')].every(el => {
      const s = getComputedStyle(el);
      return s.textTransform !== 'uppercase' && (s.letterSpacing === 'normal' || s.letterSpacing === '0px');
    })));
    check(`${label}: no em dashes or middle dots`, await page.evaluate(() => !/[—·]/.test(document.body.innerText)));
    check(`${label}: never founder of SkiFi`, await page.evaluate(() => !/founder of skifi/i.test(document.body.innerText)));
  };

  for (const viewport of [
    { name: 'desktop', width: 1440, height: 1000 },
    { name: 'mobile', width: 390, height: 844 },
    { name: 'mobile-small', width: 375, height: 812 }
  ]) {
    const isMobile = viewport.width <= 620;

    /* Home */
    const page = await browser.newPage({ viewport });
    await prepare(page);
    const errors = [];
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(testUrl, { waitUntil: 'networkidle' });
    const v = `home ${viewport.name}`;
    await page.screenshot({ path: `_artifacts/home-${viewport.name}-fold.jpg`, type: 'jpeg', quality: 88 });

    check(`${v}: headline`, await page.getByRole('heading', { name: 'I design products, and the pitch decks that sell them.' }).isVisible());
    check(`${v}: title is Presentation and Visual Designer`, (await page.locator('.hero-role').textContent()).trim() === 'Presentation and Visual Designer');
    check(`${v}: six work cards`, await page.locator('#work .work-card').count() === 6);
    check(`${v}: work images 16:9`, await page.locator('#work .work-media').evaluateAll(els => els.every(el => {
      const r = el.getBoundingClientRect();
      return Math.abs(r.width / r.height - 16 / 9) < 0.02;
    })));
    if (!isMobile) {
      check(`${v}: hero photo as tall as the text`, await page.evaluate(() => {
        const photo = document.querySelector('.hero-photo').getBoundingClientRect();
        const copy = document.querySelector('.hero-copy').getBoundingClientRect();
        return Math.abs(photo.height - copy.height) <= 1;
      }));
      check(`${v}: about photo as tall as the text`, await page.evaluate(() => {
        const photo = document.querySelector('.about-photo').getBoundingClientRect();
        const copy = document.querySelector('.about-copy').getBoundingClientRect();
        return Math.abs(photo.height - copy.height) <= 1;
      }));
    }

    const cv = page.getByRole('link', { name: 'Download CV' });
    const cvHref = await cv.getAttribute('href');
    const cvResponse = await page.request.get(`${testUrl}${cvHref}`);
    check(`${v}: CV downloads`, cvHref === '/assets/portfolio/Muhammed-Ishaque-CV.pdf'
      && await cv.getAttribute('download') === 'Muhammed-Ishaque-CV.pdf'
      && cvResponse.ok() && (cvResponse.headers()['content-type'] || '').includes('application/pdf'));

    const startTargets = await page.locator('a').filter({ hasText: 'Start a project' }).evaluateAll(links => links.map(l => l.getAttribute('href')));
    check(`${v}: Start a project goes to the form`, startTargets.length === 2 && startTargets.every(h => h === '#project-form'));

    const form = page.locator('[data-contact-form]');
    check(`${v}: form is wired`, await form.evaluate(f => f.id === 'project-form'
      && f.action === 'https://api.web3forms.com/submit' && f.method.toLowerCase() === 'post'
      && f.querySelector('[name="access_key"]')?.value === '44e58263-9bb0-4c59-98ec-e9c82910ddf9'
      && ['name', 'email', 'message'].every(n => Boolean(f.querySelector(`[name="${n}"][required]`)))));
    check(`${v}: form labels`, await form.locator('.contact-field').evaluateAll(ls => ls.length === 3 && ls.every(l => l.getAttribute('for') && l.querySelector('span')?.textContent.trim())));
    if (isMobile) {
      check(`${v}: touch targets`, await form.locator('input:not([type="hidden"]), textarea, button[type="submit"]').evaluateAll(els => els.every(el => el.getBoundingClientRect().height >= 44)));
      await page.locator('.menu-toggle').click();
      check(`${v}: phone menu opens`, await page.locator('#mobile-menu').isVisible() && await page.locator('.menu-toggle').getAttribute('aria-expanded') === 'true');
      await page.keyboard.press('Escape');
    }
    await form.locator('[name="name"]').fill('Portfolio Test');
    await form.locator('[name="email"]').fill('test@example.com');
    await form.locator('[name="message"]').fill('Testing the connected project enquiry form.');
    await form.locator('button[type="submit"]').click();
    await page.locator('[data-contact-form-status]').getByText('Thanks. Your project brief has been sent.').waitFor();
    check(`${v}: form sends and resets`, await form.locator('[name="name"]').inputValue() === '' && !(await form.locator('button[type="submit"]').isDisabled()));

    await shared(page, v, HOME_OG);
    await page.screenshot({ path: `_artifacts/home-${viewport.name}.jpg`, type: 'jpeg', quality: 80, fullPage: true });
    check(`${v}: no console errors`, errors.length === 0);
    if (errors.length) console.log(errors.join('\n'));
    await page.close();

    /* Projects */
    const pp = await browser.newPage({ viewport });
    await prepare(pp);
    const perrors = [];
    pp.on('console', m => { if (m.type() === 'error') perrors.push(m.text()); });
    pp.on('pageerror', e => perrors.push(e.message));
    await pp.goto(`${testUrl}/projects.html`, { waitUntil: 'networkidle' });
    const p = `projects ${viewport.name}`;
    const total = await pp.locator('[data-projects] [data-category]').count();
    const visible = () => pp.locator('[data-projects] [data-category]:not([hidden])').count();

    check(`${p}: heading`, await pp.getByRole('heading', { name: 'Projects.' }).isVisible());
    check(`${p}: every case study`, total >= 70);
    check(`${p}: unique links`, await pp.locator('[data-projects] a').evaluateAll(as => new Set(as.map(a => a.href)).size === as.length));
    check(`${p}: first twelve shown`, await visible() === 12);
    check(`${p}: status line`, (await pp.locator('[data-projects-status]').textContent()).trim() === `Showing 12 of ${total} projects`);
    check(`${p}: product design first`, await pp.locator('[data-projects] [data-category]').first().getAttribute('data-category') === 'product');
    await pp.locator('[data-more]').click();
    check(`${p}: show more`, await visible() === 24);
    await pp.locator('[data-filter="pitch"]').click();
    const pitchTotal = await pp.locator('[data-projects] [data-category="pitch"]').count();
    check(`${p}: pitch filter`, await visible() === Math.min(12, pitchTotal)
      && await pp.locator('[data-projects] [data-category]:not([hidden])').evaluateAll(cs => cs.every(c => c.dataset.category === 'pitch'))
      && await pp.locator('[data-filter="pitch"]').getAttribute('aria-pressed') === 'true');
    await pp.locator('[data-filter="brochure"]').click();
    check(`${p}: small filter hides show more`, await visible() === await pp.locator('[data-projects] [data-category="brochure"]').count() && await pp.locator('[data-more]').isHidden());
    await pp.locator('[data-filter="all"]').click();
    check(`${p}: filters are touch friendly`, await pp.locator('[data-filter]').evaluateAll(bs => bs.every(b => b.getBoundingClientRect().height >= 44)));
    const pStart = await pp.locator('a').filter({ hasText: 'Start a project' }).evaluateAll(links => links.map(l => l.getAttribute('href')));
    check(`${p}: Start a project goes to the form`, pStart.length === 3 && pStart.every(h => h === '/#project-form'));
    await shared(pp, p, PROJECTS_OG);
    await pp.screenshot({ path: `_artifacts/projects-${viewport.name}.jpg`, type: 'jpeg', quality: 80, fullPage: true });
    check(`${p}: no console errors`, perrors.length === 0);
    if (perrors.length) console.log(perrors.join('\n'));
    await pp.close();
  }

  await browser.close();
  if (failures.length) {
    console.log(`${failures.length} check(s) failed`);
    process.exit(1);
  }
  console.log('all checks passed');
})().catch(error => { console.error(error); process.exit(1); });
