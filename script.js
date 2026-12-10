/*
 * ishaquenv.com: the few things that need script.
 *
 * The phone menu, copying the email address, the project form, and the
 * filters on the projects page. Nothing animates on its own.
 */

const header = document.querySelector('[data-header]');
const menuToggle = document.querySelector('.menu-toggle');
const mobileMenu = document.getElementById('mobile-menu');
const toast = document.querySelector('.toast');

/* --- Phone menu --- */
function setMenu(open) {
  if (!header || !menuToggle) return;
  header.classList.toggle('menu-open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
  menuToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}
menuToggle?.addEventListener('click', () => setMenu(!header.classList.contains('menu-open')));
mobileMenu?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') setMenu(false);
});

/* --- Toast and copy --- */
let toastTimer;
function showToast(message) {
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 2200);
}

document.querySelectorAll('[data-copy]').forEach((button) => {
  button.addEventListener('click', async () => {
    const value = button.getAttribute('data-copy');
    try {
      await navigator.clipboard.writeText(value);
      showToast('Email copied');
    } catch {
      showToast(value);
    }
  });
});

/* --- Project form --- */
const contactForm = document.querySelector('[data-contact-form]');
if (contactForm) {
  const submitButton = contactForm.querySelector('button[type="submit"]');
  const submitLabel = contactForm.querySelector('[data-contact-submit-label]');
  const formStatus = contactForm.querySelector('[data-contact-form-status]');

  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!contactForm.reportValidity()) return;
    submitButton.disabled = true;
    submitLabel.textContent = 'Sending';
    formStatus.classList.remove('is-error');
    formStatus.textContent = '';
    try {
      const response = await fetch(contactForm.action, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: new FormData(contactForm),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || payload.success === false) throw new Error(payload.message || 'Request failed');
      contactForm.reset();
      formStatus.textContent = 'Thanks. Your project brief has been sent.';
    } catch {
      formStatus.classList.add('is-error');
      formStatus.textContent = 'That did not send. Email ishaquenv@gmail.com instead.';
    } finally {
      submitButton.disabled = false;
      submitLabel.textContent = 'Send project brief';
    }
  });
}

/* --- Projects page: filters and "Show more" --- */
const grid = document.querySelector('[data-projects]');
if (grid) {
  const PAGE = 12;
  const cards = [...grid.querySelectorAll('[data-category]')];
  const filters = [...document.querySelectorAll('[data-filter]')];
  const more = document.querySelector('[data-more]');
  const status = document.querySelector('[data-projects-status]');
  let active = 'all';
  let shown = PAGE;

  const render = () => {
    const matching = cards.filter((card) => active === 'all' || card.dataset.category === active);
    cards.forEach((card) => { card.hidden = true; });
    matching.slice(0, shown).forEach((card) => { card.hidden = false; });
    const visible = Math.min(shown, matching.length);
    if (status) status.textContent = `Showing ${visible} of ${matching.length} projects`;
    if (more) more.hidden = visible >= matching.length;
  };

  filters.forEach((button) => {
    button.addEventListener('click', () => {
      active = button.dataset.filter;
      shown = PAGE;
      filters.forEach((b) => b.setAttribute('aria-pressed', String(b === button)));
      render();
    });
  });
  more?.addEventListener('click', () => {
    shown += PAGE;
    render();
  });
  render();
}
