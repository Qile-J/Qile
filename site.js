const header = document.querySelector('.site-header');
const menu = document.querySelector('.menu-toggle');
const nav = document.querySelector('nav');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

function toggleMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.querySelector('span').textContent = open ? 'Close' : 'Menu';
  menu.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  document.querySelector('main').inert = open;
  document.querySelector('footer').inert = open;
}
menu.hidden = false;
menu.addEventListener('click', () => toggleMenu(menu.getAttribute('aria-expanded') !== 'true'));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    toggleMenu(false);
    menu.focus();
  }
});

// Open a collapsed section before the browser scrolls to it, including on deep links.
function openChapter(hash) {
  const section = document.getElementById(hash.slice(1));
  const details = section?.querySelector('details');
  if (details) details.open = true;
}
header.addEventListener('click', event => {
  const link = event.target.closest('a');
  if (!link) return;
  toggleMenu(false);
  openChapter(link.hash);
});
window.addEventListener('hashchange', () => openChapter(location.hash));
openChapter(location.hash);
const sections = Array.from(nav.querySelectorAll('a'), link => ({
  link,
  section: document.querySelector(link.hash)
}));
function updateNavigation() {
  header.classList.toggle('scrolled', window.scrollY > 40);
  const bottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  const current = bottom ? sections.at(-1) : sections.findLast(({section}) =>
    section.getBoundingClientRect().top <= header.offsetHeight + 80);
  for (const item of sections) {
    if (item === current) item.link.setAttribute('aria-current', 'location');
    else item.link.removeAttribute('aria-current');
  }
}
window.addEventListener('scroll', updateNavigation, {passive: true});
updateNavigation();

// Move the large photograph slightly, leaving the type stationary.
const intro = document.querySelector('.intro');
const portrait = intro.querySelector('.portrait');
intro.addEventListener('pointermove', event => {
  if (reducedMotion.matches || event.pointerType !== 'mouse') return;
  const box = intro.getBoundingClientRect();
  portrait.style.setProperty('--x', (event.clientX / box.width - .5) * -32 + 'px');
  portrait.style.setProperty('--y', ((event.clientY - box.top) / box.height - .5) * -24 + 'px');
});
intro.addEventListener('pointerleave', () => portrait.removeAttribute('style'));

const palette = document.querySelector('.palette');
const colors = ['gold', 'sky', 'coral'];
let colorIndex = 0;
palette.hidden = false;
palette.addEventListener('click', () => {
  colorIndex = (colorIndex + 1) % colors.length;
  document.documentElement.dataset.color = colors[colorIndex];
  document.querySelector('meta[name="theme-color"]').content =
    palette.querySelectorAll('circle')[colorIndex].getAttribute('fill');
});

// Use the original categories as filters. All seven papers are shown initially.
const headings = document.querySelectorAll('#publications h3');
const filters = document.createElement('div');
filters.className = 'filters';
filters.setAttribute('role', 'group');
filters.setAttribute('aria-label', 'Filter publications');
for (const category of [null, ...headings]) {
  const button = document.createElement('button');
  button.textContent = category ? category.textContent : 'All';
  button.setAttribute('aria-pressed', String(!category));
  button.addEventListener('click', () => {
    for (const other of filters.children) other.setAttribute('aria-pressed', String(other === button));
    for (const heading of headings) {
      heading.hidden = Boolean(category);
      heading.nextElementSibling.hidden = Boolean(category && heading !== category);
    }
  });
  filters.append(button);
}
document.querySelector('.pub-header').append(filters);

// Keep direct links visible, even when X rate limits or blocks its timeline.
const timeline = document.querySelector('#timeline');
const observer = new IntersectionObserver(([entry]) => {
  if (!entry.isIntersecting) return;
  observer.disconnect();
  const script = document.createElement('script');
  script.src = 'https://platform.twitter.com/widgets.js';
  script.async = true;
  script.onload = () => {
    window.twttr?.widgets?.createTimeline(
      {sourceType: 'profile', screenName: 'qileHQ'},
      timeline,
      {height: 380, chrome: 'noheader nofooter noborders transparent', theme: 'light', dnt: true}
    );
  };
  document.head.append(script);
}, {rootMargin: '360px'});
observer.observe(timeline);
