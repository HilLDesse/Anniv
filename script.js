(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* =====================================================
     1. SOFT BACKGROUND SONG PLAYER (Song/Song.mp3)
     ===================================================== */
  class SoftSongPlayer {
    constructor(audioEl, targetVolume = 0.22) {
      this.audio = audioEl;
      this.targetVolume = targetVolume; // Soft & comfortable background level (~22%)
      this.isPlaying = false;
      this.fadeTimer = null;
      this.webAudioCtx = null;
      this.webGainNode = null;
      this.usingWebGain = false;

      if (this.audio) {
        this.audio.loop = true;
        this.audio.volume = this.targetVolume;
      }
    }

    ensureVolumeControl() {
      if (!this.audio) return;

      // Test whether HTMLAudioElement.volume is writable (on iOS Safari it stays 1)
      this.audio.volume = this.targetVolume;
      const volumeIsLocked = Math.abs(this.audio.volume - this.targetVolume) > 0.05;

      // On hosted HTTP/HTTPS on iOS devices where audio.volume is read-only,
      // route through a Web Audio GainNode so soft volume is still respected.
      if (volumeIsLocked && !this.usingWebGain && window.location.protocol !== 'file:') {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (AudioCtx) {
          try {
            this.webAudioCtx = new AudioCtx();
            const source = this.webAudioCtx.createMediaElementSource(this.audio);
            this.webGainNode = this.webAudioCtx.createGain();
            this.webGainNode.gain.value = this.targetVolume;
            source.connect(this.webGainNode);
            this.webGainNode.connect(this.webAudioCtx.destination);
            this.usingWebGain = true;
          } catch (_) {
            // Fallback to native element playback
          }
        }
      }
    }

    clearFade() {
      if (this.fadeTimer) {
        clearInterval(this.fadeTimer);
        this.fadeTimer = null;
      }
    }

    setLevel(level) {
      const clamped = Math.max(0, Math.min(1, level));
      if (this.usingWebGain && this.webGainNode && this.webAudioCtx) {
        this.webGainNode.gain.setValueAtTime(clamped, this.webAudioCtx.currentTime);
      } else if (this.audio) {
        try {
          this.audio.volume = clamped;
        } catch (_) {
          // Ignore if read-only
        }
      }
    }

    fadeIn(durationMs = 1600) {
      this.clearFade();
      const steps = 24;
      const stepMs = durationMs / steps;
      const startVol = 0.02;
      let currentStep = 0;

      this.setLevel(startVol);
      this.fadeTimer = window.setInterval(() => {
        currentStep += 1;
        const progress = Math.min(1, currentStep / steps);
        const level = startVol + (this.targetVolume - startVol) * progress;
        this.setLevel(level);

        if (progress >= 1) {
          this.clearFade();
        }
      }, stepMs);
    }

    async start() {
      if (!this.audio) return false;
      this.ensureVolumeControl();

      if (this.webAudioCtx && this.webAudioCtx.state === 'suspended') {
        await this.webAudioCtx.resume();
      }

      if (!this.audio.paused) {
        this.isPlaying = true;
        return true;
      }

      this.setLevel(0.02);
      await this.audio.play();
      this.isPlaying = true;
      this.fadeIn(1600);
      return true;
    }

    stop() {
      this.clearFade();
      this.isPlaying = false;
      if (this.audio && !this.audio.paused) {
        this.audio.pause();
      }
    }

    async toggle() {
      if (this.audio && !this.audio.paused) {
        this.stop();
        return false;
      }
      return this.start();
    }
  }

  const bgAudioEl = document.getElementById('bg-music');
  const songPlayer = new SoftSongPlayer(bgAudioEl, 0.22);
  const musicBtn = document.getElementById('music-toggle');
  const musicLabel = musicBtn ? musicBtn.querySelector('.music-label') : null;
  let wasPlayingBeforeHide = false;

  function syncMusicButton(playing) {
    if (!musicBtn) return;
    musicBtn.classList.toggle('is-playing', playing);
    musicBtn.setAttribute('aria-pressed', String(playing));
    if (musicLabel) {
      musicLabel.textContent = playing ? 'Musik On' : 'Musik';
    }
  }

  if (bgAudioEl) {
    bgAudioEl.addEventListener('play', () => syncMusicButton(true));
    bgAudioEl.addEventListener('pause', () => syncMusicButton(false));
  }

  if (musicBtn) {
    musicBtn.addEventListener('click', async () => {
      wasPlayingBeforeHide = false;
      try {
        const playing = await songPlayer.toggle();
        syncMusicButton(playing);
      } catch (_) {
        syncMusicButton(false);
      }
    });
  }

  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) {
      if (songPlayer.isPlaying) {
        wasPlayingBeforeHide = true;
        songPlayer.stop();
      }
    } else if (wasPlayingBeforeHide) {
      wasPlayingBeforeHide = false;
      try {
        const playing = await songPlayer.start();
        syncMusicButton(playing);
      } catch (_) {
        // User can tap Musik button to resume if restricted
      }
    }
  });

  /* =====================================================
     2. PASSWORD GATE (14 / 12 / 2023) & WAX SEAL UNLOCK
     ===================================================== */
  const envelopeOverlay = document.getElementById('envelope-overlay');
  const unlockForm = document.getElementById('unlock-form');
  const openLetterBtn = document.getElementById('open-letter-btn');
  const dateGroup = document.getElementById('date-input-group');
  const dayInput = document.getElementById('pass-day');
  const monthInput = document.getElementById('pass-month');
  const yearInput = document.getElementById('pass-year');
  const passFeedback = document.getElementById('pass-feedback');

  const TARGET_DAY = '14';
  const TARGET_MONTH = '12';
  const TARGET_YEAR = '2023';
  let wrongAttempts = 0;
  let isUnlocked = false;

  function spawnHeartBurst(originX, originY, count = 14) {
    if (prefersReducedMotion) return;
    const symbols = ['♡', '♥', '✦', '❀'];
    for (let i = 0; i < count; i += 1) {
      const el = document.createElement('span');
      el.className = 'floating-heart';
      el.textContent = symbols[i % symbols.length];

      const spreadX = (Math.random() - 0.5) * 220;
      const startJitterX = (Math.random() - 0.5) * 40;
      const startJitterY = (Math.random() - 0.5) * 24;
      const rot = (Math.random() - 0.5) * 50;

      el.style.left = `${originX + startJitterX}px`;
      el.style.top = `${originY + startJitterY}px`;
      el.style.setProperty('--dx', `${spreadX}px`);
      el.style.setProperty('--rot', `${rot}deg`);
      el.style.fontSize = `${1 + Math.random() * 0.75}rem`;

      document.body.appendChild(el);
      setTimeout(() => el.remove(), 2250);
    }
  }

  function clearErrorState() {
    if (dateGroup) {
      dateGroup.classList.remove('is-error');
    }
  }

  function triggerError(message, focusEl) {
    if (passFeedback) {
      passFeedback.classList.remove('is-success');
      passFeedback.textContent = message;
    }
    if (dateGroup) {
      dateGroup.classList.remove('is-error');
      void dateGroup.offsetWidth;
      dateGroup.classList.add('is-error');
    }
    if (focusEl) {
      focusEl.focus();
    }
  }

  // Smart numeric input, auto-advance, backspace navigation, and paste handling
  const dateFields = [
    { el: dayInput, maxLen: 2, next: monthInput, prev: null },
    { el: monthInput, maxLen: 2, next: yearInput, prev: dayInput },
    { el: yearInput, maxLen: 4, next: null, prev: monthInput }
  ];

  dateFields.forEach(({ el, maxLen, next, prev }) => {
    if (!el) return;

    el.addEventListener('input', () => {
      clearErrorState();
      const digits = el.value.replace(/\D/g, '').slice(0, maxLen);
      if (el.value !== digits) {
        el.value = digits;
      }
      if (digits.length === maxLen && next) {
        next.focus();
        next.select();
      }
    });

    el.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && el.value === '' && prev) {
        prev.focus();
      }
    });

    el.addEventListener('paste', (e) => {
      const text = (e.clipboardData || window.clipboardData).getData('text') || '';
      const digits = text.replace(/\D/g, '');
      if (digits.length >= 6) {
        e.preventDefault();
        if (dayInput) dayInput.value = digits.slice(0, 2);
        if (monthInput) monthInput.value = digits.slice(2, 4);
        if (yearInput) yearInput.value = digits.slice(4, 8);
        if (yearInput) yearInput.focus();
      }
    });
  });

  if (unlockForm && envelopeOverlay) {
    unlockForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isUnlocked) return;

      const dRaw = dayInput ? dayInput.value.trim() : '';
      const mRaw = monthInput ? monthInput.value.trim() : '';
      const yRaw = yearInput ? yearInput.value.trim() : '';

      if (!dRaw || !mRaw || !yRaw) {
        const firstEmpty = !dRaw ? dayInput : !mRaw ? monthInput : yearInput;
        triggerError('Isi dulu tanggal, bulan, dan tahun spesial kita yaa, sayangkuu ♡', firstEmpty);
        return;
      }

      const dNorm = dRaw.padStart(2, '0');
      const mNorm = mRaw.padStart(2, '0');

      if (dNorm !== TARGET_DAY || mNorm !== TARGET_MONTH || yRaw !== TARGET_YEAR) {
        wrongAttempts += 1;
        const hint =
          wrongAttempts === 1
            ? 'Hmm belum tepat sayangkuu... coba ingat lagi hari pertama cerita kita dimulai yaa ♡'
            : 'Petunjuk kecil: hari spesial kita di bulan Desember tiga tahun yang lalu ♡';
        triggerError(hint, dayInput);
        return;
      }

      // Password matched: 14 / 12 / 2023!
      isUnlocked = true;
      clearErrorState();
      if (dateGroup) dateGroup.classList.add('is-success');
      if (passFeedback) {
        passFeedback.classList.add('is-success');
        passFeedback.textContent = 'Selamat datang di tahun ketiga kita, sayangkuu ♡';
      }

      if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }

      // Play Song/Song.mp3 softly right inside the user submit gesture
      try {
        const playing = await songPlayer.start();
        syncMusicButton(playing);
      } catch (_) {
        // Audio remains manually toggleable via topbar Musik button
      }

      const targetBtn = openLetterBtn || unlockForm;
      const rect = targetBtn.getBoundingClientRect();
      spawnHeartBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 18);

      document.body.classList.remove('is-gate-locked');

      window.setTimeout(() => {
        envelopeOverlay.classList.add('is-opened');
        document.body.classList.remove('is-locked');
      }, 360);
    });
  }

  /* =====================================================
     3. SCROLL REVEAL & STICKY HEADER
     ===================================================== */
  const topbar = document.getElementById('topbar');
  const revealEls = document.querySelectorAll('[data-reveal]');

  if ('IntersectionObserver' in window && !prefersReducedMotion) {
    const observer = new IntersectionObserver(
      (entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            obs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.14, rootMargin: '0px 0px -36px 0px' }
    );

    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
  }

  function handleScroll() {
    if (!topbar) return;
    topbar.classList.toggle('is-scrolled', window.scrollY > 24);
  }
  window.addEventListener('scroll', handleScroll, { passive: true });
  handleScroll();

  /* =====================================================
     4. PHOTO LIGHTBOX VIEWER
     ===================================================== */
  const lightbox = document.getElementById('lightbox');
  const lightboxImg = document.getElementById('lightbox-img');
  const lightboxTitle = document.getElementById('lightbox-title');
  const lightboxCaption = document.getElementById('lightbox-caption');
  const lightboxClose = document.getElementById('lightbox-close');
  const photoTriggers = document.querySelectorAll('[data-lightbox-src]');
  let lastFocusedTrigger = null;

  function openLightbox(trigger) {
    if (!lightbox || !lightboxImg) return;
    lastFocusedTrigger = trigger;

    const src = trigger.getAttribute('data-lightbox-src') || '';
    const title = trigger.getAttribute('data-lightbox-title') || '';
    const caption = trigger.getAttribute('data-lightbox-caption') || '';
    const thumbImg = trigger.querySelector('img');

    lightboxImg.src = src;
    lightboxImg.alt = thumbImg ? thumbImg.alt : title;
    if (lightboxTitle) lightboxTitle.textContent = title;
    if (lightboxCaption) lightboxCaption.textContent = caption;

    lightbox.classList.add('is-active');
    lightbox.setAttribute('aria-hidden', 'false');
    document.body.classList.add('is-locked');
    if (lightboxClose) lightboxClose.focus();
  }

  function closeLightbox() {
    if (!lightbox || !lightbox.classList.contains('is-active')) return;
    lightbox.classList.remove('is-active');
    lightbox.setAttribute('aria-hidden', 'true');
    if (!envelopeOverlay || envelopeOverlay.classList.contains('is-opened')) {
      document.body.classList.remove('is-locked');
    }
    if (lastFocusedTrigger) {
      lastFocusedTrigger.focus();
    }
  }

  photoTriggers.forEach((btn) => {
    btn.addEventListener('click', () => openLightbox(btn));
  });

  // Gentle heart burst if Year 3 "Coming Soon" frames are tapped
  document.querySelectorAll('.memory-card-soon').forEach((card) => {
    card.style.cursor = 'pointer';
    card.addEventListener('click', () => {
      const rect = card.getBoundingClientRect();
      spawnHeartBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 10);
    });
  });

  if (lightboxClose) {
    lightboxClose.addEventListener('click', closeLightbox);
  }

  if (lightbox) {
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) {
        closeLightbox();
      }
    });

    // Swipe down to close lightbox comfortably on mobile phones
    let touchStartY = 0;
    lightbox.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length === 1) {
          touchStartY = e.touches[0].clientY;
        }
      },
      { passive: true }
    );
    lightbox.addEventListener(
      'touchend',
      (e) => {
        if (e.changedTouches.length === 1) {
          const deltaY = e.changedTouches[0].clientY - touchStartY;
          if (deltaY > 75) {
            closeLightbox();
          }
        }
      },
      { passive: true }
    );
  }

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeLightbox();
    }
  });

  /* =====================================================
     5. INTERACTIVE "SEND HUG & LOVE" FINALE BUTTON
     ===================================================== */
  const sendLoveBtn = document.getElementById('send-love-btn');
  const loveCounterMsg = document.getElementById('love-counter-msg');
  let loveClicks = 0;

  const loveNotes = [
    'Pelukan paling hangat terkirim untuk perempuan paling cantik, imut, dan sabar di hatiku ♡',
    'Terima kasih yaa sayangkuu sudah memilih bertahan bersamaku selama 3 tahun yang luar biasa ini ✨',
    'Makasih sudah jadi support system terbaikku dan membuat hari-hariku selalu menyenangkan ♡',
    'Semoga kita terus saling menggenggam erat hingga hari pernikahan kita tiba nanti yaa, sayangg 💍',
    'Aku sangat, sangat sayang sama kamu — Je t’aime infiniment, ma chérie ♡'
  ];

  if (sendLoveBtn) {
    sendLoveBtn.addEventListener('click', () => {
      const rect = sendLoveBtn.getBoundingClientRect();
      spawnHeartBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 18);

      if (loveCounterMsg) {
        const msg = loveNotes[loveClicks % loveNotes.length];
        loveClicks += 1;
        loveCounterMsg.textContent = msg;
      }
    });
  }

  /* =====================================================
     6. AMBIENT FLOATING ROSE PETALS CANVAS
     ===================================================== */
  const canvas = document.getElementById('petal-canvas');
  if (canvas && !prefersReducedMotion) {
    const ctx = canvas.getContext('2d');
    let width = 0;
    let height = 0;
    let petals = [];

    function resizeCanvas() {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width;
      canvas.height = height;
    }

    function createPetal(randomY = false) {
      const isGoldMote = Math.random() < 0.3;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -20,
        size: isGoldMote ? 2 + Math.random() * 2.5 : 5 + Math.random() * 6,
        speedY: 0.32 + Math.random() * 0.55,
        speedX: (Math.random() - 0.5) * 0.38,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.014,
        swayOffset: Math.random() * Math.PI * 2,
        isGoldMote,
        alpha: isGoldMote ? 0.25 + Math.random() * 0.3 : 0.18 + Math.random() * 0.24
      };
    }

    function initPetals() {
      resizeCanvas();
      const count = width < 640 ? 12 : 22;
      petals = Array.from({ length: count }, () => createPetal(true));
    }

    function drawFrame() {
      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < petals.length; i += 1) {
        const p = petals[i];
        p.y += p.speedY;
        p.swayOffset += 0.012;
        p.x += p.speedX + Math.sin(p.swayOffset) * 0.28;
        p.angle += p.spin;

        if (p.y > height + 24) {
          petals[i] = createPetal(false);
          continue;
        }
        if (p.x < -24) p.x = width + 20;
        if (p.x > width + 24) p.x = -20;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);

        if (p.isGoldMote) {
          ctx.fillStyle = `rgba(194, 149, 87, ${p.alpha})`;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `rgba(184, 93, 108, ${p.alpha})`;
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.62, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.restore();
      }

      requestAnimationFrame(drawFrame);
    }

    window.addEventListener('resize', resizeCanvas, { passive: true });
    initPetals();
    requestAnimationFrame(drawFrame);
  }
})();
