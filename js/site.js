(() => {
  const $ = (selector) => document.querySelector(selector);
  const $$ = (selector) => [...document.querySelectorAll(selector)];
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const calm = matchMedia('(prefers-reduced-motion: reduce)');

  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };

  /* ---------- Scenery that drifts with the cursor ---------- */

  $$('[data-drift]').forEach((area) => {
    const now = { x: 0, y: 0 }, goal = { x: 0, y: 0 };
    let frame = 0;

    const step = () => {
      now.x += (goal.x - now.x) * 0.07;
      now.y += (goal.y - now.y) * 0.07;
      area.style.setProperty('--mx', now.x.toFixed(4));
      area.style.setProperty('--my', now.y.toFixed(4));
      const moving = Math.abs(goal.x - now.x) + Math.abs(goal.y - now.y) > 0.001;
      frame = moving ? requestAnimationFrame(step) : 0;
    };
    const aim = (x, y) => {
      goal.x = x;
      goal.y = y;
      frame ||= requestAnimationFrame(step);
    };

    area.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse' || calm.matches) return;
      const box = area.getBoundingClientRect();
      aim((e.clientX - box.left) / box.width - 0.5, (e.clientY - box.top) / box.height - 0.5);
    });
    area.addEventListener('pointerleave', () => aim(0, 0));
  });

  /* ---------- The course ---------- */

  const LAST = 4;
  const track = $('#track'), route = $('#route'), marker = $('#marker'), position = $('#position');
  const follow = $('#follow'), bird = $('#bird'), flight = $('#flight'), sighting = $('#sighting');
  const shots = $$('.shot'), stories = $$('.story'), stopButtons = $$('[data-stop]');
  const names = stopButtons.map((b) => b.textContent);

  let t = 0;            // 0 at the start, 1 at the finish
  let stop = -1;        // nearest of the five stops
  let size = null;      // the route's box, in pixels
  let motion = 0;       // running animation frame

  // The route's elevation, evenly spaced from one edge of the page to the other.
  const HILLS = [0.2, 0.27, 0.24, 0.33, 0.47, 0.55, 0.5, 0.43, 0.46, 0.38, 0.33, 0.41, 0.56, 0.66, 0.74, 0.7, 0.6, 0.64, 0.79, 0.88, 0.84];

  function elevation(across) {
    const along = clamp(across, 0, 1) * (HILLS.length - 1);
    const i = Math.min(HILLS.length - 2, Math.floor(along)), u = along - i;
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => HILLS[clamp(i + k, 0, HILLS.length - 1)]);
    return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
  }

  // Each stop sits over the middle of its label, so the first is a tenth of the way across.
  const pointAt = (p) => {
    const across = 0.1 + 0.8 * p;
    return { x: size.width * across, y: size.height * (0.94 - 0.76 * elevation(across)) };
  };

  function drawRoute() {
    const width = track.clientWidth, height = track.clientHeight;
    if (!width) return;
    size = { width, height };

    const steps = Math.ceil(width / 5);
    const line = Array.from({ length: steps + 1 }, (_, i) => {
      const { x, y } = pointAt((i / steps - 0.1) / 0.8);
      return `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
    }).join('');
    const ground = `${line}V${height}H0Z`;
    const posts = names.map((_, i) => {
      const { x, y } = pointAt(i / LAST);
      return `<path class="post" d="M${x} ${y}V${height}"/><circle class="stop" cx="${x}" cy="${y}" r="3.5"/>`;
    }).join('');

    route.setAttribute('viewBox', `0 0 ${width} ${height}`);
    route.innerHTML = `<defs>
        <linearGradient id="ahead" x2="0" y2="1"><stop stop-color="#a8c8c0" stop-opacity=".62"/><stop offset="1" stop-color="#a8c8c0" stop-opacity=".08"/></linearGradient>
        <linearGradient id="covered" x2="0" y2="1"><stop stop-color="#14647a" stop-opacity=".5"/><stop offset="1" stop-color="#14647a" stop-opacity=".07"/></linearGradient>
        <clipPath id="so-far"><rect height="${height}"/></clipPath>
      </defs>
      <path fill="url(#ahead)" d="${ground}"/><path class="line" d="${line}"/>
      <g clip-path="url(#so-far)"><path fill="url(#covered)" d="${ground}"/><path class="line covered" d="${line}"/></g>${posts}`;
    place();
  }

  function place() {
    if (!size) return;
    const { x, y } = pointAt(t);
    marker.style.transform = `translate(${x}px, ${y}px)`;
    route.querySelector('#so-far rect')?.setAttribute('width', x);
  }

  function moveTo(next) {
    t = clamp(next, 0, 1);
    place();
    position.value = Math.round(t * 20);
    const nearest = Math.round(t * LAST);
    if (nearest !== stop) arrive(nearest);
  }

  function arrive(next) {
    const previous = stop;
    stop = next;
    shots.forEach((shot, i) => {
      shot.classList.toggle('is-on', i === stop);
      shot.classList.toggle('was-on', i === previous);
      shot.ariaHidden = String(i !== stop);
    });
    stories.forEach((story, i) => story.classList.toggle('is-on', i === stop));
    stopButtons.forEach((button, i) => {
      button.classList.toggle('passed', i <= stop);
      if (i === stop) button.setAttribute('aria-current', 'step');
      else button.removeAttribute('aria-current');
    });
    position.setAttribute('aria-valuetext', names[stop]);
    bird.hidden = stop !== 3;
    bird.classList.remove('away');
    flight.getAnimations({ subtree: true }).forEach((animation) => animation.cancel());
    sighting.replaceChildren();
  }

  const ease = (u) => (u < 0.5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2);

  function halt() {
    cancelAnimationFrame(motion);
    motion = 0;
  }

  function glide(to, length, done) {
    const from = t, began = performance.now();
    const step = (time) => {
      const u = clamp((time - began) / length, 0, 1);
      moveTo(from + (to - from) * ease(u));
      if (u < 1) motion = requestAnimationFrame(step);
      else done?.();
    };
    motion = requestAnimationFrame(step);
  }

  function goToStop(i) {
    halt();
    if (calm.matches) return moveTo(i / LAST);
    glide(i / LAST, 500 + Math.abs(i / LAST - t) * 1100);
  }

  // Stay at a stop long enough to read it, walk to the next, and carry on to the finish.
  function walkOn() {
    if (stop === LAST) return;
    const until = performance.now() + 2800;
    const wait = (time) => {
      if (time < until) motion = requestAnimationFrame(wait);
      else glide((stop + 1) / LAST, 1900, walkOn);
    };
    motion = requestAnimationFrame(wait);
  }

  follow.addEventListener('click', (e) => {
    e.preventDefault();
    halt();
    moveTo(0);
    // Line up on the route when picture and route fill the window, or on the picture when the story sits below.
    const course = $('#course'), path = $('.path');
    const fits = path.getBoundingClientRect().bottom - course.getBoundingClientRect().top <= innerHeight;
    if (fits) course.scrollIntoView();
    else path.scrollIntoView({ block: 'end' });
    position.focus({ preventScroll: true });
    if (!calm.matches) walkOn();
  });

  // Touching the course, or pressing Escape, hands it over to the visitor.
  $('.course-body').addEventListener('pointerdown', halt);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') halt(); });

  stopButtons.forEach((button, i) => button.addEventListener('click', () => goToStop(i)));
  position.addEventListener('input', () => { halt(); moveTo(position.value / 20); });

  const seek = (e) => {
    const box = track.getBoundingClientRect();
    moveTo(((e.clientX - box.left) / box.width - 0.1) / 0.8);
  };
  let before = 0;
  track.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    halt();
    before = t;
    track.setPointerCapture(e.pointerId);
    track.classList.add('dragging');
    seek(e);
  });
  track.addEventListener('pointermove', (e) => {
    if (track.classList.contains('dragging')) seek(e);
  });
  ['pointerup', 'lostpointercapture'].forEach((type) =>
    track.addEventListener(type, () => track.classList.remove('dragging')));
  // The touch turned out to be a page scroll, so put the marker back.
  track.addEventListener('pointercancel', () => {
    track.classList.remove('dragging');
    moveTo(before);
  });

  // Crossbills bound: a burst of wingbeats, a short glide with wings shut, and again.
  // The bird climbs out over the water, getting smaller as it goes.
  function flyAway() {
    if (calm.matches) return;
    const LENGTH = 3000, SAMPLES = 180, BOUNDS = 4;
    const scene = flight.parentElement;
    const across = scene.clientWidth * 0.42, up = scene.clientHeight * 0.78;
    const at = (u) => {
      const far = u ** 1.35;
      const bound = Math.sin(u * BOUNDS * 2 * Math.PI) * scene.clientHeight * 0.016 * (1 - u * 0.6) * Math.min(1, u * 6);
      return { x: across * far, y: -up * (0.55 * far + 0.45 * Math.sin(far * Math.PI / 2)) + bound };
    };
    const path = [], beats = [];
    for (let i = 0; i <= SAMPLES; i++) {
      const u = i / SAMPLES, here = at(u), next = at(Math.min(1, u + 0.01)), last = at(Math.max(0, u - 0.01));
      const slope = Math.atan2(next.y - last.y, next.x - last.x) * 0.55;
      path.push({
        transform: `translate(${here.x}px, ${here.y}px) rotate(${slope}rad) scale(${1 - 0.62 * u})`,
        opacity: u > 0.86 ? (1 - u) / 0.14 : 1,
      });
      const flapping = u < 0.2 || (u * BOUNDS) % 1 < 0.68;
      beats.push({ transform: `scaleY(${flapping ? 0.1 + 0.95 * Math.cos(u * LENGTH / 1000 * 11 * 2 * Math.PI) : 0.12})` });
    }
    flight.animate(path, { duration: LENGTH });
    flight.querySelectorAll('.wing').forEach((wing) => wing.animate(beats, { duration: LENGTH }));
  }

  bird.addEventListener('click', () => {
    if (sighting.childElementCount) return sighting.replaceChildren();
    const rarest = window.SITE.bird;
    const letGo = el('button', { type: 'button', textContent: 'Let it fly' });
    letGo.addEventListener('click', () => {
      sighting.replaceChildren();
      bird.classList.add('away');
      flyAway();
      stopButtons[3].focus({ preventScroll: true });
    });
    sighting.replaceChildren(el('div', { className: 'sighting' },
      ...(rarest ? [el('img', { src: rarest.photo, alt: rarest.alt, width: 640, height: 427 })] : []),
      el('div', {},
        el('p', { className: 'label', textContent: 'You spotted it' }),
        el('p', { className: 'sighting-title', textContent: rarest ? rarest.name : 'Good eye.' }),
        ...(rarest ? [el('p', { className: 'sighting-note', textContent: 'The rarest bird I’ve seen lately.' })] : []),
        letGo)));
  });

  new ResizeObserver(drawRoute).observe(track);
  drawRoute();
  moveTo(0);

  /* ---------- Personal bests: one second is ten minutes ---------- */

  const SPEED = 600;
  const raceButton = $('#race');
  const lanes = $$('.lane').map((node) => ({
    node,
    total: Number(node.dataset.seconds),
    time: node.querySelector('.lane-time'),
    began: null,
  }));
  let racing = false, raceFrame = 0;

  const clock = (seconds) => {
    const s = Math.floor(seconds), h = Math.floor(s / 3600);
    const mm = Math.floor(s / 60) % 60, ss = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(mm).padStart(2, '0')}:${ss}` : `${mm}:${ss}`;
  };

  function show(lane, seconds) {
    lane.time.textContent = clock(seconds);
    lane.node.style.setProperty('--run', (seconds / lane.total).toFixed(4));
  }

  function finish(lane) {
    lane.began = null;
    lane.node.classList.remove('running');
    show(lane, lane.total);
  }

  function start(lane, time) {
    lane.began = time;
    lane.node.classList.add('running');
    show(lane, 0);
  }

  function endRace() {
    racing = false;
    raceButton.textContent = 'Race all four';
  }

  function tick(time) {
    lanes.forEach((lane) => {
      if (lane.began === null) return;
      const seconds = Math.max(0, time - lane.began) / 1000 * SPEED;
      if (seconds >= lane.total) finish(lane);
      else show(lane, seconds);
    });
    const running = lanes.some((lane) => lane.began !== null);
    if (racing && !running) endRace();
    raceFrame = running ? requestAnimationFrame(tick) : 0;
  }

  const run = (list) => {
    const time = performance.now();
    list.forEach((lane) => start(lane, time));
    raceFrame ||= requestAnimationFrame(tick);
  };

  raceButton.addEventListener('click', () => {
    lanes.forEach(finish);
    if (racing) return endRace();
    racing = true;
    raceButton.textContent = 'Stop the clock';
    run(lanes);
  });

  lanes.forEach((lane) => {
    lane.node.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse' && !racing && !calm.matches) run([lane]);
    });
    lane.node.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse' && !racing) finish(lane);
    });
    lane.node.addEventListener('click', () => { if (!racing) run([lane]); });
  });

  /* ---------- Top stops ---------- */

  const kinds = Object.entries(window.SITE.places).filter(([, places]) => places.length);
  if (kinds.length) {
    const panel = $('#places');
    const tabs = kinds.map(([kind], i) => el('button', { type: 'button', role: 'tab', id: `tab-${i}`, textContent: kind }));

    const open = (chosen) => {
      tabs.forEach((tab, i) => {
        tab.ariaSelected = String(i === chosen);
        tab.tabIndex = i === chosen ? 0 : -1;
        tab.setAttribute('aria-controls', 'places');
      });
      $('#extras').dataset.kind = kinds[chosen][0].toLowerCase();
      panel.setAttribute('aria-labelledby', `tab-${chosen}`);
      panel.firstElementChild.replaceChildren(...kinds[chosen][1].slice(0, 3).map(({ name, note }) =>
        el('li', {}, el('div', {}, el('strong', { textContent: name }), ...(note ? [el('span', { textContent: note })] : [])))));
    };

    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => open(i));
      tab.addEventListener('keydown', (e) => {
        const move = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!move) return;
        e.preventDefault();
        const next = (i + move + tabs.length) % tabs.length;
        open(next);
        tabs[next].focus();
      });
    });

    $('#good-stops .tabs').append(...tabs);
    open(0);
    $('#good-stops').hidden = false;
  }

  /* ---------- The shelf ---------- */

  const books = window.SITE.books.slice(0, 5);
  if (books.length) {
    const spines = books.map(({ title, author, cover, pale }) =>
      el('button', { type: 'button', className: pale ? 'book pale' : 'book' },
        el('img', { src: cover, alt: '', width: 600, height: 900, loading: 'lazy' }),
        el('span', { className: 'spine', textContent: title, ariaHidden: 'true' }),
        el('span', { className: 'cover' }, el('strong', { textContent: title }), ...(author ? [author] : []))));

    const pull = (chosen) => spines.forEach((spine, i) => { spine.ariaPressed = String(i === chosen); });
    spines.forEach((spine, i) => {
      spine.addEventListener('click', () => pull(i));
      spine.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') pull(i); });
    });

    $('.books').append(...spines);
    pull(0);
    $('#shelf').hidden = false;
  }

  $('#extras').hidden = !kinds.length && !books.length;
})();
