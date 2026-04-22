(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ==================== PARALLAX ENGINE ====================
  const layers = Array.from(document.querySelectorAll('.layer[data-speed]'));
  const scenes = Array.from(document.querySelectorAll('.scene'));
  const progressBar = document.getElementById('progressBar');
  let scrollY = 0;
  let ticking = false;

  function onScroll() {
    scrollY = window.scrollY || window.pageYOffset;
    if (!ticking) {
      requestAnimationFrame(update);
      ticking = true;
    }
  }

  function update() {
    const vh = window.innerHeight;
    if (!prefersReducedMotion) {
      for (const el of layers) {
        const scene = el.closest('.scene');
        if (!scene) continue;
        const rect = scene.getBoundingClientRect();
        // offset relative to viewport center
        const offset = rect.top + rect.height / 2 - vh / 2;
        const speed = parseFloat(el.dataset.speed) || 0;
        const y = -offset * speed * 0.35;
        el.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0)`;
      }
    }
    // progress
    const docH = document.documentElement.scrollHeight - vh;
    const pct = Math.max(0, Math.min(1, scrollY / docH));
    progressBar.style.width = `${(pct * 100).toFixed(1)}%`;

    updateActiveChapter();
    ticking = false;
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);

  // ==================== CHAPTER NAV ====================
  const nav = document.getElementById('chapterNav');
  scenes.forEach((s, i) => {
    const btn = document.createElement('button');
    btn.setAttribute('aria-label', `Go to ${s.dataset.title || 'chapter ' + i}`);
    btn.dataset.target = String(i);
    btn.addEventListener('click', () => {
      s.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
    });
    nav.appendChild(btn);
  });
  const navButtons = Array.from(nav.querySelectorAll('button'));

  function updateActiveChapter() {
    const vh = window.innerHeight;
    let activeIdx = 0;
    for (let i = 0; i < scenes.length; i++) {
      const rect = scenes[i].getBoundingClientRect();
      if (rect.top <= vh * 0.4) activeIdx = i;
    }
    navButtons.forEach((b, i) => b.classList.toggle('active', i === activeIdx));
  }

  // ==================== START CTA ====================
  const startBtn = document.getElementById('startBtn');
  if (startBtn) {
    startBtn.addEventListener('click', () => {
      scenes[1].scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      startTimer();
    });
  }

  // ==================== 15-MINUTE TIMER ====================
  const TOTAL_SECONDS = 15 * 60;
  const timeLeftEl = document.getElementById('timeLeft');
  let secondsLeft = TOTAL_SECONDS;
  let timerId = null;
  let timerStarted = false;

  function formatTime(s) {
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  }

  function startTimer() {
    if (timerStarted) return;
    timerStarted = true;
    timerId = setInterval(() => {
      secondsLeft = Math.max(0, secondsLeft - 1);
      timeLeftEl.textContent = formatTime(secondsLeft);
      if (secondsLeft === 0) {
        clearInterval(timerId);
        timeLeftEl.textContent = 'done';
      }
    }, 1000);
  }

  // start timer on first real scroll
  const once = () => {
    if (window.scrollY > 40) {
      startTimer();
      window.removeEventListener('scroll', once);
    }
  };
  window.addEventListener('scroll', once, { passive: true });

  // ==================== FLIP CARDS ====================
  document.querySelectorAll('.flip-card').forEach((card) => {
    const toggle = () => card.classList.toggle('is-flipped');
    card.addEventListener('click', toggle);
    card.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); }
    });
  });

  // ==================== SCORING ====================
  const scored = { q1: null, q2: null, q3: null, q4: null };
  function markScored(key, correct) {
    scored[key] = !!correct;
    renderScore();
  }
  function renderScore() {
    const total = Object.values(scored).filter((v) => v === true).length;
    const attempted = Object.values(scored).filter((v) => v !== null).length;
    const el = document.getElementById('scoreVal');
    const msg = document.getElementById('scoreMsg');
    if (el) el.textContent = String(total);
    if (msg) {
      if (attempted < 4) {
        msg.textContent = `You've attempted ${attempted} of 4 checkpoints. Scroll up to finish the rest.`;
      } else if (total === 4) {
        msg.textContent = "Perfect run. You're ready to vibe-code without crashing the plane.";
        fireConfetti();
      } else if (total >= 2) {
        msg.textContent = 'Solid. Review the ones you missed and try again.';
      } else {
        msg.textContent = 'The habits take a few reps. Restart and try again.';
      }
    }
  }

  // ==================== Q1 — MCQ (Ch 2) ====================
  const q1 = document.querySelector('[data-quiz="q1"]');
  if (q1) {
    const correct = q1.dataset.correct;
    q1.addEventListener('click', (e) => {
      const btn = e.target.closest('.choice');
      if (!btn) return;
      if (q1.dataset.done) return;
      q1.dataset.done = '1';
      const picked = btn.dataset.key;
      q1.querySelectorAll('.choice').forEach((b) => {
        b.disabled = true;
        if (b.dataset.key === correct) b.classList.add('correct');
        else if (b === btn) b.classList.add('wrong');
      });
      const fb = document.querySelector('[data-feedback-for="q1"]');
      if (picked === correct) {
        fb.textContent = 'Yes — passing integration tests are behavior evidence. Everything else is a proxy.';
        fb.className = 'feedback good';
        markScored('q1', true);
      } else {
        fb.textContent = 'Not quite. Compiling is syntax, "Done!" is vibes, small diffs are hygiene. Integration tests are evidence of behavior.';
        fb.className = 'feedback bad';
        markScored('q1', false);
      }
    });
  }

  // ==================== Q2 — DRAG SORT (Ch 3) ====================
  const sortable = document.getElementById('sortable');
  if (sortable) {
    let dragEl = null;

    sortable.querySelectorAll('li').forEach((li) => {
      li.addEventListener('dragstart', (e) => {
        dragEl = li;
        li.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        try { e.dataTransfer.setData('text/plain', li.dataset.order); } catch {}
      });
      li.addEventListener('dragend', () => {
        li.classList.remove('dragging');
        sortable.querySelectorAll('li').forEach((x) => x.classList.remove('drag-over'));
        dragEl = null;
      });
      li.addEventListener('dragover', (e) => {
        e.preventDefault();
        if (!dragEl || dragEl === li) return;
        li.classList.add('drag-over');
      });
      li.addEventListener('dragleave', () => li.classList.remove('drag-over'));
      li.addEventListener('drop', (e) => {
        e.preventDefault();
        li.classList.remove('drag-over');
        if (!dragEl || dragEl === li) return;
        const items = Array.from(sortable.children);
        const from = items.indexOf(dragEl);
        const to = items.indexOf(li);
        if (from < to) sortable.insertBefore(dragEl, li.nextSibling);
        else sortable.insertBefore(dragEl, li);
      });

      // keyboard fallback: Alt+Up/Alt+Down to move
      li.tabIndex = 0;
      li.addEventListener('keydown', (e) => {
        if (!e.altKey) return;
        if (e.key === 'ArrowUp' && li.previousElementSibling) {
          sortable.insertBefore(li, li.previousElementSibling);
          li.focus();
          e.preventDefault();
        } else if (e.key === 'ArrowDown' && li.nextElementSibling) {
          sortable.insertBefore(li.nextElementSibling, li);
          li.focus();
          e.preventDefault();
        }
      });
    });

    document.getElementById('checkOrder').addEventListener('click', () => {
      const items = Array.from(sortable.children);
      const fb = document.getElementById('sortFeedback');
      let allRight = true;
      items.forEach((li, i) => {
        li.classList.remove('correct', 'wrong');
        const ok = Number(li.dataset.order) === i + 1;
        li.classList.add(ok ? 'correct' : 'wrong');
        if (!ok) allRight = false;
      });
      if (allRight) {
        fb.textContent = 'Correct. Goal → Context → Constraints → Done-when. That order keeps the agent honest.';
        fb.className = 'feedback good';
        markScored('q2', true);
      } else {
        fb.textContent = 'Not yet. Start with the Goal, supply Context, set Constraints, then state the Done-when.';
        fb.className = 'feedback bad';
        markScored('q2', false);
      }
    });
  }

  // ==================== Q3 — SMELL TEST (Ch 4) ====================
  const smell = document.querySelector('[data-smell]');
  if (smell) {
    const correctKeys = smell.dataset.correct.split(',');
    document.getElementById('checkSmell').addEventListener('click', () => {
      const fb = document.getElementById('smellFeedback');
      const labels = Array.from(smell.querySelectorAll('.smell'));
      let hits = 0, misses = 0, wrongs = 0;
      labels.forEach((label) => {
        const input = label.querySelector('input');
        const key = input.dataset.key;
        const picked = input.checked;
        const isBad = correctKeys.includes(key);
        label.classList.remove('correct', 'wrong', 'missed');
        if (picked && isBad) { label.classList.add('correct'); hits++; }
        else if (picked && !isBad) { label.classList.add('wrong'); wrongs++; }
        else if (!picked && isBad) { label.classList.add('missed'); misses++; }
      });
      const perfect = hits === correctKeys.length && wrongs === 0 && misses === 0;
      if (perfect) {
        fb.textContent = `Nailed all ${hits} smells. Huge diffs, deleted assertions, skipped runs, and _v2_final files all mean the loop has broken.`;
        fb.className = 'feedback good';
        markScored('q3', true);
      } else {
        fb.textContent = `Close: ${hits} right, ${wrongs} false positives, ${misses} missed. Yellow = missed smell, red = false alarm.`;
        fb.className = 'feedback bad';
        markScored('q3', false);
      }
    });
  }

  // ==================== Q4 — CLICK THE SUS DIFF LINE (Ch 5) ====================
  const diff = document.getElementById('diffBlock');
  if (diff) {
    diff.addEventListener('click', (e) => {
      const line = e.target.closest('.line');
      if (!line || diff.dataset.done) return;
      diff.dataset.done = '1';
      const fb = document.getElementById('diffFeedback');
      const isSus = line.dataset.d === '1';
      if (isSus) {
        line.classList.add('picked-right');
        fb.textContent = 'Right — defaulting isAdmin to true is a privilege-escalation trap. Never trust `??` on a security flag.';
        fb.className = 'feedback good';
        markScored('q4', true);
      } else {
        line.classList.add('picked-wrong');
        // reveal the real one
        diff.querySelector('.line.sus')?.classList.add('picked-right');
        fb.textContent = 'Not that one. Look again — the agent quietly defaulted isAdmin to true. Classic privilege-escalation bug.';
        fb.className = 'feedback bad';
        markScored('q4', false);
      }
      diff.querySelectorAll('.line').forEach((l) => (l.style.cursor = 'default'));
    });
  }

  // ==================== CONFETTI ====================
  const confettiEl = document.getElementById('confetti');
  let confettiFired = false;
  function fireConfetti() {
    if (confettiFired || !confettiEl || prefersReducedMotion) return;
    confettiFired = true;
    const colors = ['#7cf0d1', '#b18cff', '#ff8fb1', '#ffce6d', '#5ee2a0'];
    for (let i = 0; i < 60; i++) {
      const s = document.createElement('span');
      s.style.left = `${Math.random() * 100}%`;
      s.style.background = colors[i % colors.length];
      s.style.animationDelay = `${Math.random() * 0.8}s`;
      s.style.animationDuration = `${2 + Math.random() * 2.5}s`;
      s.style.transform = `rotate(${Math.random() * 360}deg)`;
      confettiEl.appendChild(s);
    }
    confettiEl.classList.add('fire');
  }

  // ==================== RESTART ====================
  const restartBtn = document.getElementById('restartBtn');
  if (restartBtn) {
    restartBtn.addEventListener('click', () => {
      // reset state
      Object.keys(scored).forEach((k) => (scored[k] = null));
      secondsLeft = TOTAL_SECONDS;
      timeLeftEl.textContent = formatTime(secondsLeft);
      timerStarted = false;
      if (timerId) clearInterval(timerId);

      document.querySelectorAll('[data-quiz]').forEach((q) => {
        delete q.dataset.done;
        q.querySelectorAll('.choice').forEach((b) => { b.disabled = false; b.classList.remove('correct','wrong'); });
      });
      document.querySelectorAll('.feedback').forEach((f) => { f.textContent = ''; f.className = 'feedback'; });
      document.querySelectorAll('.sortable li').forEach((l) => l.classList.remove('correct','wrong'));
      document.querySelectorAll('.smell').forEach((l) => {
        l.classList.remove('correct','wrong','missed');
        const i = l.querySelector('input'); if (i) i.checked = false;
      });
      if (diff) {
        delete diff.dataset.done;
        diff.querySelectorAll('.line').forEach((l) => { l.classList.remove('picked-right','picked-wrong'); l.style.cursor = ''; });
      }
      if (confettiEl) { confettiEl.classList.remove('fire'); confettiEl.innerHTML = ''; confettiFired = false; }
      renderScore();
      scenes[0].scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    });
  }

  // initial paint
  renderScore();
  update();
})();
