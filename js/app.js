/* Smooth wheel scrolling only needs frames while Lenis is moving. */
const lenis = new Lenis({
  duration: 1.15,
  easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
});
let scrollFrame = null;
let lastScrollFrameTime = 0;
let scrollAnimationTime = 0;

function advanceSmoothScroll(time) {
  // Keep the animation clock paused between gestures.
  scrollAnimationTime += Math.max(0, time - lastScrollFrameTime);
  lastScrollFrameTime = time;
  lenis.raf(scrollAnimationTime);
  scrollFrame = lenis.isScrolling ? requestAnimationFrame(advanceSmoothScroll) : null;
}

window.addEventListener('wheel', () => {
  // A native jump may have happened before Lenis receives its scroll event.
  if (!lenis.isScrolling && Math.abs(lenis.animatedScroll - window.scrollY) > 1) {
    lenis.reset();
  }
}, { capture: true, passive: true });

window.addEventListener('wheel', () => {
  if (!lenis.isScrolling || scrollFrame !== null) return;
  lastScrollFrameTime = performance.now();
  scrollFrame = requestAnimationFrame(advanceSmoothScroll);
}, { passive: true });

/* ── Staggered entrance ── */
document.querySelectorAll('[data-enter]').forEach((el) => {
  const delay = parseFloat(el.dataset.enter) || 0;
  setTimeout(() => {
    el.style.transition = 'opacity 1.4s cubic-bezier(0.16,1,0.3,1)';
    el.style.opacity = '1';
  }, delay);
});

/* ── Scroll reveal ── */
const revealObserver = new IntersectionObserver(
  (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-visible'); revealObserver.unobserve(e.target); } }),
  { threshold: 0.15 }
);
document.querySelectorAll('[data-reveal]').forEach((el) => revealObserver.observe(el));

/* ── Nav toggle ── */
const toggle  = document.getElementById('menuToggle');
const overlay = document.getElementById('navOverlay');
const header  = document.querySelector('header');

toggle.addEventListener('click', () => {
  const open = overlay.classList.toggle('is-open');
  toggle.classList.toggle('is-open', open);
  toggle.setAttribute('aria-expanded', open);
  overlay.setAttribute('aria-hidden', !open);
  header.classList.toggle('menu-open', open);
});

document.querySelectorAll('.nav-list a, .header-home').forEach((link) => {
  link.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();

    overlay.classList.remove('is-open');
    toggle.classList.remove('is-open');
    toggle.setAttribute('aria-expanded', false);
    overlay.setAttribute('aria-hidden', true);
    header.classList.remove('menu-open');

    const target = document.querySelector(link.getAttribute('href'));

    if (pageDetail.classList.contains('is-active')) {
      showMain();
      if (link.classList.contains('header-home')) {
        history.pushState({ view: 'main', section: 'home' }, '');
      }
    }
    if (lenis.isScrolling) lenis.reset();
    if (target?.id === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      target?.scrollIntoView({ behavior: 'smooth' });
    }
  });
});

/* ─────────────────────────────────────
   Resume modal
───────────────────────────────────── */
const resumeModal      = document.getElementById('resumeModal');
const resumeFrame      = document.getElementById('resumeFrame');
const resumePreviewBtn = document.getElementById('resumePreviewBtn');
const resumeCloseBtn   = document.getElementById('resumeCloseBtn');
const resumeBackdrop   = document.getElementById('resumeBackdrop');

const RESUME_PREVIEW = './img/resume/resume.png';

function openResumeModal() {
  resumeFrame.src = RESUME_PREVIEW;
  resumeModal.classList.add('is-open');
  lenis.stop();
  document.body.style.overflow = 'hidden';
}

function closeResumeModal() {
  resumeModal.classList.remove('is-open');
  resumeFrame.removeAttribute('src');
  document.body.style.overflow = '';
  lenis.start();
}

resumePreviewBtn?.addEventListener('click', openResumeModal);
resumeCloseBtn?.addEventListener('click', closeResumeModal);
resumeBackdrop?.addEventListener('click', closeResumeModal);

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && resumeModal.classList.contains('is-open')) {
    closeResumeModal();
  }
});

/* ── SPA pages ── */
const pageMain   = document.getElementById('pageMain');
const pageDetail = document.getElementById('pageDetail');
const imgStack = pageDetail.querySelector('.detail-right');

function clearDetailMedia() {
  imgStack.querySelector('video')?.pause();
  imgStack.replaceChildren();
}

let allProjects = [];

/* ── More-projects strip slider ── */
let stripOffset  = 0;
let stripVisible = 3;
let stripTotal   = 0;

function getStripVisible() {
  if (window.innerWidth <= 768) return 1;
  if (window.innerWidth <= 1024) return 2;
  return 3;
}

function updateStripArrows(others) {
  const prev = document.getElementById('morePrev');
  const next = document.getElementById('moreNext');
  if (!prev || !next) return;
  prev.disabled = stripOffset <= 0;
  next.disabled = stripOffset + stripVisible >= others.length;
}

function setStripOffset(offset, others) {
  const strip = document.getElementById('moreProjectsStrip');
  if (!strip) return;
  stripVisible = getStripVisible();
  const cardWidth = strip.children[0]
    ? strip.children[0].getBoundingClientRect().width
    : 0;
  const gap = 24;
  strip.style.transform = `translateX(calc(-${offset} * (${cardWidth}px + ${gap}px)))`;
  stripOffset = offset;
  updateStripArrows(others);
}

function buildMoreStrip(others) {
  const strip = document.getElementById('moreProjectsStrip');
  strip.innerHTML = others.map((project) => renderCard(project, project.preview)).join('');
  strip.style.transform = 'translateX(0)';
  stripOffset  = 0;
  stripTotal   = others.length;
  stripVisible = getStripVisible();

  strip.querySelectorAll('[data-project-id]').forEach((card) => {
    card.addEventListener('click', () => {
      const p = allProjects.find((x) => x.id === card.dataset.projectId);
      if (p) showDetail(p);
    });
  });

  const prev = document.getElementById('morePrev');
  const next = document.getElementById('moreNext');

  const newPrev = prev.cloneNode(true);
  const newNext = next.cloneNode(true);
  prev.parentNode.replaceChild(newPrev, prev);
  next.parentNode.replaceChild(newNext, next);

  newPrev.addEventListener('click', () => {
    if (stripOffset > 0) setStripOffset(stripOffset - 1, others);
  });
  newNext.addEventListener('click', () => {
    if (stripOffset + getStripVisible() < others.length) setStripOffset(stripOffset + 1, others);
  });

  updateStripArrows(others);
}

/* ── Show main page ── */
function showMain() {
  pageDetail.classList.remove('is-active');
  pageMain.style.display = '';
  clearDetailMedia();
}

/* ── Show detail page ── */
function showDetail(project, pushState = true) {
  /*
   * Capture whether we are ALREADY on a detail page BEFORE
   * any DOM changes — this is the fix for the broken back button.
   * Previously this check ran after classList.add('is-active'),
   * so it was always true and always used replaceState, meaning
   * there was never a history entry to go back to.
   */
  const alreadyInDetail = pageDetail.classList.contains('is-active');

  /* title */
  pageDetail.querySelector('.detail-title').textContent = project.title;

  /* description */
  const description = pageDetail.querySelector('.detail-desc');
  const descriptionParts = project.description.split(/\*\*([^*]+)\*\*/);
  description.replaceChildren(...descriptionParts.map((part, index) => {
    if (index % 2 === 0) return part;
    const emphasis = document.createElement('strong');
    emphasis.textContent = part;
    return emphasis;
  }));

  /* stripe meta rows */
  const meta = document.getElementById('detailMeta');
  meta.innerHTML = [
    { label: 'Deliverables', value: project.deliverables.join(', ') },
    { label: 'Tools',        value: project.tools.join(', ')        },
  ].map(({ label, value }) => `
    <div class="detail-meta__row">
      <span class="detail-meta__label">${label}</span>
      <span class="detail-meta__value">${value}</span>
    </div>
  `).join('');

  /* right image/video stack */
  clearDetailMedia();

  project.images.forEach(({ src, alt, type, width, height }, index) => {
    const div = document.createElement('div');
    div.className = 'detail-img';

    if (type === 'video') {
      div.classList.add('detail-img--video');
      div.innerHTML = `
        <video autoplay muted loop playsinline controls>
          <source src="${src}" type="video/mp4">
        </video>`;
    } else {
      if (width > 0 && height > 0) {
        div.style.aspectRatio = `${width} / ${height}`;
      }
      const loading = index === 0 ? 'eager' : 'lazy';
      div.innerHTML = `<img src="${src}" alt="${alt}" loading="${loading}" decoding="async">`;
    }

    imgStack.appendChild(div);
  });

  /* more projects strip */
  const others = allProjects.filter((p) => p.id !== project.id);
  buildMoreStrip(others);

  pageMain.style.display = 'none';
  pageDetail.classList.add('is-active');
  lenis.scrollTo(0, { immediate: true, force: true });

  if (pushState) {
    if (alreadyInDetail) {
      /*
       * Already on a detail page (clicked a "more projects" card).
       * Replace so back skips other projects and goes straight to main.
       */
      history.replaceState({ view: 'detail', projectId: project.id }, '');
    } else {
      /*
       * Coming from the main page — push so back returns to main.
       */
      history.pushState({ view: 'detail', projectId: project.id }, '');
    }
  }
}

/* ── Browser back / forward ── */
window.addEventListener('popstate', (e) => {
  if (!e.state || e.state.view === 'main') {
    showMain();
    requestAnimationFrame(() => {
      if (e.state?.section === 'home') {
        window.scrollTo({ top: 0, behavior: 'instant' });
      } else {
        document.getElementById('projects').scrollIntoView({ behavior: 'instant' });
      }
    });
  } else if (e.state.view === 'detail') {
    const project = allProjects.find((p) => p.id === e.state.projectId);
    if (project) showDetail(project, false);
  }
});

/* ── Projects: load from JSON ── */
async function initProjects() {
  const res  = await fetch('data/projects.json');
  const { slider, projects } = await res.json();
  allProjects = projects;

  /* Seed history with the main state at the bottom of the stack */
  history.replaceState({ view: 'main' }, '');

  /* slider */
  const track = document.getElementById('sliderTrack');
  // Extra copies keep the track filled on wide displays as the first sequence leaves.
  const copies = 3;
  const carouselSpeed = 77;
  track.style.setProperty('--carousel-copies', copies);
  track.style.setProperty('--slide-count', slider.length * copies);
  track.innerHTML = Array.from({ length: copies }, () => slider).flat()
    .map(({ img, alt }, index) => {
      const duplicate = index >= slider.length;
      return `<div class="slide-item"${duplicate ? ' aria-hidden="true"' : ''}><img src="${img}" alt="${duplicate ? '' : alt}" loading="lazy" decoding="async" draggable="false"></div>`;
    })
    .join('');

  new ResizeObserver(([entry]) => {
    const cycleWidth = entry.contentRect.width / copies;
    if (cycleWidth === 0) return;
    track.style.setProperty('--carousel-duration', `${cycleWidth / carouselSpeed}s`);
    track.classList.add('is-looping');
  }).observe(track);

  /* project grid */
  const grid = document.getElementById('projectsGrid');
  grid.innerHTML = projects.map((project) => renderCard(project)).join('');

  grid.addEventListener('click', (e) => {
    const card = e.target.closest('[data-project-id]');
    if (!card) return;
    const project = projects.find((p) => p.id === card.dataset.projectId);
    if (project) showDetail(project);
  });
}

function renderCard({ id, title, tag, software, img, alt }, image = img) {
  return `
    <div class="project-item">
      <article class="project-card" data-project-id="${id}">
        <img class="project-card__img" src="${image}" alt="${alt}" loading="lazy" decoding="async" draggable="false">
        <div class="project-card__title">
          <span class="project-card__tag">${tag}</span>
          <h3 class="project-card__name-hover">${title}</h3>
        </div>
      </article>
      <div class="project-card__label">
        <span class="project-card__name">${title}</span>
        <span class="project-card__software">${software}</span>
      </div>
    </div>`;
}

initProjects();
