// CineVows Core Application Engine
document.addEventListener('DOMContentLoaded', () => {
  CineVowsApp.init();
});

const CineVowsApp = {
  activeView: 'home',
  selectedSoftwareFilter: 'all',
  selectedStyleFilter: 'all',
  selectedTypeFilter: 'all',
  searchQuery: '',
  selectedTemplate: null,
  billingCycle: 'monthly', // monthly / yearly
  
  // Custom video player tracking
  videoElement: null,
  timelineProgress: null,
  playPauseBtn: null,
  volumeBtn: null,
  timeDisplay: null,

  init() {
    // DB setup
    CineVowsDB.init();
    
    // Core routes, navbar headers and visual listeners
    this.setupRouter();
    this.setupStickyHeader();
    this.setupCatalogFilters();
    this.setupSearch();
    this.setupLightbox();
    this.setupPricing();
    this.setupCheckout();
    
    // Initial runs
    this.renderCatalog();
    this.updateUserSessionUI();
    
    // Listen for subscriber status change events
    window.addEventListener('cinevows_session_update', () => {
      this.updateUserSessionUI();
      this.renderCatalog(); // Rerender to toggle card styles
      this.renderAdminViewIfActive();
    });

    // Setup Admin Panel
    if (typeof CineVowsAdmin !== 'undefined') {
      CineVowsAdmin.init();
    }
  },

  // --------------------------------------------------------------------------
  // SPA ROUTER
  // --------------------------------------------------------------------------
  setupRouter() {
    const navLinks = document.querySelectorAll('[data-view-trigger]');
    
    navLinks.forEach(link => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const targetView = link.getAttribute('data-view-trigger');
        this.switchView(targetView);
      });
    });

    // Handle deep navigation or home triggers
    this.switchView('home');
  },

  switchView(viewId) {
    this.activeView = viewId;
    
    // Toggle active classes in pages
    const views = document.querySelectorAll('.page-view');
    views.forEach(view => {
      if (view.id === `${viewId}-view`) {
        view.classList.add('active');
      } else {
        view.classList.remove('active');
      }
    });

    // Highlight navbar active link
    const navLinks = document.querySelectorAll('.nav-link');
    navLinks.forEach(link => {
      const trigger = link.getAttribute('data-view-trigger');
      if (trigger === viewId) {
        link.classList.add('active');
      } else {
        link.classList.remove('active');
      }
    });

    // Special view behaviors
    window.scrollTo({ top: 0, behavior: 'smooth' });

    if (viewId === 'catalog') {
      this.renderCatalog();
    } else if (viewId === 'admin' && typeof CineVowsAdmin !== 'undefined') {
      CineVowsAdmin.renderAdminUploads();
      CineVowsAdmin.renderStats();
    }
  },

  setupStickyHeader() {
    const header = document.querySelector('.main-header');
    window.addEventListener('scroll', () => {
      if (window.scrollY > 50) {
        header.classList.add('scrolled');
      } else {
        header.classList.remove('scrolled');
      }
    });
  },

  // --------------------------------------------------------------------------
  // CATALOG ENGINE (RENDER / FILTER / SEARCH)
  // --------------------------------------------------------------------------
  setupCatalogFilters() {
    const sidebar = document.querySelector('.filter-sidebar');
    if (!sidebar) return;

    sidebar.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-filter-value]');
      if (!btn) return;

      const group = btn.closest('[data-filter-group]').getAttribute('data-filter-group');
      const val = btn.getAttribute('data-filter-value');

      // Toggle active states in button siblings
      const siblingBtns = btn.closest('.filter-options').querySelectorAll('.filter-btn');
      siblingBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      // Apply values
      if (group === 'software') this.selectedSoftwareFilter = val;
      if (group === 'style') this.selectedStyleFilter = val;
      if (group === 'type') this.selectedTypeFilter = val;

      this.renderCatalog();
    });
  },

  setupSearch() {
    const searchInput = document.getElementById('catalog-search-input');
    const searchClear = document.getElementById('catalog-search-clear');
    
    if (!searchInput) return;

    searchInput.addEventListener('input', (e) => {
      this.searchQuery = e.target.value.toLowerCase().trim();
      
      if (this.searchQuery.length > 0) {
        searchClear.classList.add('visible');
      } else {
        searchClear.classList.remove('visible');
      }
      this.renderCatalog();
    });

    searchClear.addEventListener('click', () => {
      searchInput.value = '';
      this.searchQuery = '';
      searchClear.classList.remove('visible');
      this.renderCatalog();
    });
  },

  renderCatalog() {
    const grid = document.getElementById('catalog-templates-grid');
    if (!grid) return;

    let templates = CineVowsDB.getAllTemplates();
    const session = CineVowsDB.getUserSession();

    // 1. Apply Search Query
    if (this.searchQuery) {
      templates = templates.filter(t => 
        t.title.toLowerCase().includes(this.searchQuery) || 
        t.desc.toLowerCase().includes(this.searchQuery)
      );
    }

    // 2. Apply Filters
    if (this.selectedSoftwareFilter !== 'all') {
      templates = templates.filter(t => t.software === this.selectedSoftwareFilter);
    }
    if (this.selectedStyleFilter !== 'all') {
      templates = templates.filter(t => t.style === this.selectedStyleFilter);
    }
    if (this.selectedTypeFilter !== 'all') {
      templates = templates.filter(t => t.type === this.selectedTypeFilter);
    }

    // Update filter counts dynamically
    this.updateFilterCounts();

    // Render HTML Grid
    if (templates.length === 0) {
      grid.innerHTML = `
        <div class="catalog-empty fade-in">
          <svg stroke="currentColor" fill="none" stroke-width="2" viewBox="0 0 24 24" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
            <circle cx="12" cy="12" r="10"></circle>
            <line x1="8" y1="12" x2="16" y2="12"></line>
          </svg>
          <h3>No Video Templates Match Your Criteria</h3>
          <p>Try modifying your style tags, software editors, or clearing the search query.</p>
          <button class="btn-secondary" onclick="CineVowsApp.resetAllFilters()">Reset Filters</button>
        </div>
      `;
      return;
    }

    grid.innerHTML = templates.map(t => {
      const activeSoftwareLabel = t.software.toUpperCase();
      const styleName = t.style.charAt(0).toUpperCase() + t.style.slice(1);
      
      return `
        <div class="template-card fade-in" onclick="CineVowsApp.openLightbox('${t.id}')">
          <div class="card-media-wrapper">
            <span class="software-badge ${t.software}">
              ${activeSoftwareLabel}
            </span>
            <img class="card-thumbnail" src="${t.coverUrl}" alt="${t.title}" />
            <video class="card-video-preview" src="${t.videoUrl}" loop muted playsinline></video>
            <div class="card-hover-play">
              <svg stroke="currentColor" fill="currentColor" stroke-width="0" viewBox="0 0 16 16" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                <path d="m11.596 8.697-6.363 3.692c-.54.313-1.233-.066-1.233-.697V4.308c0-.63.692-1.01 1.233-.696l6.363 3.692a.802.802 0 0 1 0 1.393z"></path>
              </svg>
            </div>
          </div>
          <div class="card-details">
            <div class="card-title-row">
              <h3 class="card-title">${t.title}</h3>
              <span class="card-style">${styleName}</span>
            </div>
            <p class="card-desc">${t.desc}</p>
            <div class="card-meta">
              <span>
                <svg stroke="currentColor" fill="none" stroke-width="2" viewBox="0 0 24 24" height="1.1em" width="1.1em" xmlns="http://www.w3.org/2000/svg">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                  <polyline points="7 10 12 15 17 10"></polyline>
                  <line x1="12" y1="15" x2="12" y2="3"></line>
                </svg>
                ${t.downloads.toLocaleString()} DLs
              </span>
              <span>${t.spec.duration}</span>
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Setup video hover play loops dynamically
    this.setupHoverPreviewEngine();
  },

  setupHoverPreviewEngine() {
    const cards = document.querySelectorAll('.template-card');
    cards.forEach(card => {
      const video = card.querySelector('.card-video-preview');
      
      card.addEventListener('mouseenter', () => {
        if (video) {
          video.currentTime = 0;
          const playPromise = video.play();
          if (playPromise !== undefined) {
            playPromise.catch(error => {
              // Auto-play was prevented (safe bypass)
            });
          }
        }
      });

      card.addEventListener('mouseleave', () => {
        if (video) {
          video.pause();
        }
      });
    });
  },

  updateFilterCounts() {
    const templates = CineVowsDB.getAllTemplates();
    
    // Count software occurrences
    const counts = {
      software: { all: templates.length, pr: 0, ae: 0, dr: 0, fcp: 0 },
      style: { all: templates.length, cinematic: 0, vintage: 0, boho: 0, minimal: 0, modern: 0 },
      type: { all: templates.length, titles: 0, transitions: 0, luts: 0, slideshows: 0 }
    };

    templates.forEach(t => {
      if (counts.software[t.software] !== undefined) counts.software[t.software]++;
      if (counts.style[t.style] !== undefined) counts.style[t.style]++;
      if (counts.type[t.type] !== undefined) counts.type[t.type]++;
    });

    // Update HTML labels
    document.querySelectorAll('[data-filter-group]').forEach(groupEl => {
      const group = groupEl.getAttribute('data-filter-group');
      groupEl.querySelectorAll('[data-filter-value]').forEach(btn => {
        const val = btn.getAttribute('data-filter-value');
        const countSpan = btn.querySelector('.filter-count');
        if (countSpan && counts[group] && counts[group][val] !== undefined) {
          countSpan.textContent = counts[group][val];
        }
      });
    });
  },

  resetAllFilters() {
    this.selectedSoftwareFilter = 'all';
    this.selectedStyleFilter = 'all';
    this.selectedTypeFilter = 'all';
    this.searchQuery = '';
    
    const searchInput = document.getElementById('catalog-search-input');
    if (searchInput) searchInput.value = '';
    
    // Reset active buttons in layout
    document.querySelectorAll('.filter-options').forEach(group => {
      group.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
      const allBtn = group.querySelector('[data-filter-value="all"]');
      if (allBtn) allBtn.classList.add('active');
    });

    this.renderCatalog();
  },

  // --------------------------------------------------------------------------
  // CINEMATIC LIGHTBOX & CUSTOM HTML5 MEDIA PLAYER
  // --------------------------------------------------------------------------
  setupLightbox() {
    const lightbox = document.getElementById('lightbox-modal');
    const closeBtn = document.getElementById('lightbox-close-btn');

    if (!lightbox) return;

    closeBtn.addEventListener('click', () => this.closeLightbox());
    
    // Close on overlay backdrop click
    lightbox.addEventListener('click', (e) => {
      if (e.target === lightbox) this.closeLightbox();
    });
  },

  openLightbox(id) {
    const templates = CineVowsDB.getAllTemplates();
    const template = templates.find(t => t.id === id);
    if (!template) return;

    this.selectedTemplate = template;
    const session = CineVowsDB.getUserSession();
    const lightbox = document.getElementById('lightbox-modal');

    // Fill specs
    document.getElementById('lightbox-title').textContent = template.title;
    document.getElementById('lightbox-desc').textContent = template.desc;
    document.getElementById('lightbox-spec-res').textContent = template.spec.resolution;
    document.getElementById('lightbox-spec-fps').textContent = template.spec.fps;
    document.getElementById('lightbox-spec-software').textContent = template.spec.softwareReq;
    document.getElementById('lightbox-spec-duration').textContent = template.spec.duration;
    document.getElementById('lightbox-spec-ratio').textContent = template.spec.aspectRatio;

    // Software sub tag
    const softwareTag = document.getElementById('lightbox-software-badge');
    softwareTag.className = `software-badge ${template.software}`;
    softwareTag.textContent = template.software.toUpperCase();

    // Trigger Dynamic Actions depending on Subscriber Status
    const downloadArea = document.getElementById('lightbox-action-area');
    if (session.isSubscribed) {
      downloadArea.innerHTML = `
        <button class="btn-primary lightbox-download-btn" id="lightbox-download-action">
          <svg stroke="currentColor" fill="none" stroke-width="2" viewBox="0 0 24 24" height="1.2em" width="1.2em" xmlns="http://www.w3.org/2000/svg">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="7 10 12 15 17 10"></polyline>
            <line x1="12" y1="15" x2="12" y2="3"></line>
          </svg>
          Instant Download Assets
        </button>
        <p class="lightbox-download-notice">Commercial license included in your active <strong>${session.subscriptionTier.toUpperCase()}</strong> membership.</p>
      `;
      
      // Wire download action
      document.getElementById('lightbox-download-action').addEventListener('click', () => {
        this.triggerDownloadAsset(template);
      });
    } else {
      downloadArea.innerHTML = `
        <button class="btn-primary lightbox-download-btn" onclick="CineVowsApp.closeLightbox(); CineVowsApp.switchView('pricing')">
          <svg stroke="currentColor" fill="none" stroke-width="2" viewBox="0 0 24 24" height="1.2em" width="1.2em" xmlns="http://www.w3.org/2000/svg">
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect>
            <path d="M7 11V7a5 5 0 0 1 10 0v4"></path>
          </svg>
          Subscribe to Download
        </button>
        <p class="lightbox-download-notice">Get unlimited downloads of all video assets starting at $19/mo. <span>View pricing plans</span></p>
      `;
      
      downloadArea.querySelector('.lightbox-download-notice span').addEventListener('click', () => {
        this.closeLightbox();
        this.switchView('pricing');
      });
    }

    // Setup Custom Video Player with template's URL
    this.initializeCustomPlayer(template.videoUrl);

    // Open lightbox visually
    lightbox.classList.add('active');
    document.body.style.overflow = 'hidden';
  },

  closeLightbox() {
    const lightbox = document.getElementById('lightbox-modal');
    if (lightbox) {
      lightbox.classList.remove('active');
      document.body.style.overflow = '';
      
      // Stop media
      if (this.videoElement) {
        this.videoElement.pause();
      }
    }
  },

  initializeCustomPlayer(videoUrl) {
    const playerWrapper = document.getElementById('custom-video-player-wrapper');
    playerWrapper.innerHTML = `
      <video id="player-video-source" src="${videoUrl}" loop muted playsinline></video>
      <div class="player-controls">
        <div class="player-timeline-wrapper" id="player-timeline-wrapper">
          <div class="player-timeline-bg"></div>
          <div class="player-timeline-progress" id="player-timeline-progress"></div>
          <div class="player-timeline-handle" id="player-timeline-handle"></div>
        </div>
        <div class="player-button-row">
          <div class="player-left-buttons">
            <button class="player-btn" id="player-play-btn" title="Play">
              <svg id="play-icon" stroke="currentColor" fill="currentColor" viewBox="0 0 16 16" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                <path d="m11.596 8.697-6.363 3.692c-.54.313-1.233-.066-1.233-.697V4.308c0-.63.692-1.01 1.233-.696l6.363 3.692a.802.802 0 0 1 0 1.393z"></path>
              </svg>
              <svg id="pause-icon" style="display: none;" stroke="currentColor" fill="currentColor" viewBox="0 0 16 16" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                <path d="M5.5 3.5A1.5 1.5 0 0 1 7 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5zm5 0A1.5 1.5 0 0 1 12 5v6a1.5 1.5 0 0 1-3 0V5a1.5 1.5 0 0 1 1.5-1.5z"></path>
              </svg>
            </button>
            <button class="player-btn" id="player-volume-btn" title="Unmute Audio">
              <svg id="volume-muted-icon" stroke="currentColor" fill="currentColor" viewBox="0 0 16 16" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                <path d="M6.717 3.55A.5.5 0 0 1 7 4v8a.5.5 0 0 1-.812.39L3.825 10.5H1.5A.5.5 0 0 1 1 10V6a.5.5 0 0 1 .5-.5h2.325l2.363-1.89a.5.5 0 0 1 .529-.06zm7.137 2.096a.5.5 0 0 1 0 .708L12.207 8l1.647 1.646a.5.5 0 0 1-.708.708L11.5 8.707l-1.646 1.647a.5.5 0 0 1-.708-.708L10.793 8 9.146 6.354a.5.5 0 1 1 .708-.708L11.5 7.293l1.646-1.647a.5.5 0 0 1 .708 0z"></path>
              </svg>
              <svg id="volume-on-icon" style="display: none;" stroke="currentColor" fill="currentColor" viewBox="0 0 16 16" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
                <path d="M11.536 14.01A8.473 8.473 0 0 0 14 8c0-2.29-.904-4.37-2.37-5.914a.5.5 0 0 0-.749.664A7.473 7.473 0 0 1 13 8a7.473 7.473 0 0 1-2.21 5.264.5.5 0 0 0 .746.746zm-2.582-2.164A5.474 5.474 0 0 0 10.5 8c0-1.505-.605-2.87-1.58-3.86a.5.5 0 0 0-.74.673A4.474 4.474 0 0 1 9.5 8a4.474 4.474 0 0 1-1.32 3.14.5.5 0 0 0 .774.633zM6.717 3.55A.5.5 0 0 1 7 4v8a.5.5 0 0 1-.812.39L3.825 10.5H1.5A.5.5 0 0 1 1 10V6a.5.5 0 0 1 .5-.5h2.325l2.363-1.89a.5.5 0 0 1 .529-.06z"></path>
              </svg>
            </button>
            <span class="player-time-display" id="player-time-display">0:00 / 0:00</span>
          </div>
          <button class="player-btn" id="player-fs-btn" title="Toggle Fullscreen">
            <svg stroke="currentColor" fill="none" stroke-width="2" viewBox="0 0 24 24" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
              <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3"></path>
            </svg>
          </button>
        </div>
      </div>
    `;

    this.videoElement = document.getElementById('player-video-source');
    this.timelineProgress = document.getElementById('player-timeline-progress');
    const timelineHandle = document.getElementById('player-timeline-handle');
    this.playPauseBtn = document.getElementById('player-play-btn');
    this.volumeBtn = document.getElementById('player-volume-btn');
    this.timeDisplay = document.getElementById('player-time-display');
    const fsBtn = document.getElementById('player-fs-btn');
    const timelineWrapper = document.getElementById('player-timeline-wrapper');

    // Auto load and play
    this.videoElement.addEventListener('loadedmetadata', () => {
      this.updateTimeDisplay();
    });

    this.videoElement.addEventListener('timeupdate', () => {
      this.updateTimeline();
    });

    // Custom timeline scrubbing
    timelineWrapper.addEventListener('click', (e) => {
      const rect = timelineWrapper.getBoundingClientRect();
      const clickPos = (e.clientX - rect.left) / rect.width;
      this.videoElement.currentTime = clickPos * this.videoElement.duration;
    });

    // Control triggers
    this.playPauseBtn.addEventListener('click', () => this.togglePlay());
    this.videoElement.addEventListener('click', () => this.togglePlay());
    this.volumeBtn.addEventListener('click', () => this.toggleVolume());
    fsBtn.addEventListener('click', () => this.toggleFullscreen());

    // Auto kickstart playback
    const playPromise = this.videoElement.play();
    if (playPromise !== undefined) {
      playPromise.then(() => {
        this.setPlayUI(true);
      }).catch(error => {
        // Safe bypass for autoplay blocks
      });
    }
  },

  togglePlay() {
    if (this.videoElement.paused) {
      this.videoElement.play();
      this.setPlayUI(true);
    } else {
      this.videoElement.pause();
      this.setPlayUI(false);
    }
  },

  setPlayUI(isPlaying) {
    const playIcon = document.getElementById('play-icon');
    const pauseIcon = document.getElementById('pause-icon');
    if (!playIcon) return;
    
    if (isPlaying) {
      playIcon.style.display = 'none';
      pauseIcon.style.display = 'block';
    } else {
      playIcon.style.display = 'block';
      pauseIcon.style.display = 'none';
    }
  },

  toggleVolume() {
    const mutedIcon = document.getElementById('volume-muted-icon');
    const onIcon = document.getElementById('volume-on-icon');

    if (this.videoElement.muted) {
      this.videoElement.muted = false;
      mutedIcon.style.display = 'none';
      onIcon.style.display = 'block';
      showToast("info", "Audio enabled");
    } else {
      this.videoElement.muted = true;
      mutedIcon.style.display = 'block';
      onIcon.style.display = 'none';
    }
  },

  toggleFullscreen() {
    if (!document.fullscreenElement) {
      this.videoElement.requestFullscreen().catch(err => {
        showToast("warning", "Fullscreen error occurred.");
      });
    } else {
      document.exitFullscreen();
    }
  },

  updateTimeline() {
    if (!this.videoElement || !this.videoElement.duration) return;
    const progress = (this.videoElement.currentTime / this.videoElement.duration) * 100;
    this.timelineProgress.style.width = `${progress}%`;
    
    const handle = document.getElementById('player-timeline-handle');
    if (handle) handle.style.left = `${progress}%`;

    this.updateTimeDisplay();
  },

  updateTimeDisplay() {
    if (!this.videoElement) return;
    const current = formatTime(this.videoElement.currentTime);
    const duration = formatTime(this.videoElement.duration || 0);
    this.timeDisplay.textContent = `${current} / ${duration}`;
  },

  // --------------------------------------------------------------------------
  // PRICING SYSTEM & SIMULATED PAYMENTS
  // --------------------------------------------------------------------------
  setupPricing() {
    const billingLabels = document.querySelectorAll('.billing-toggle-label');
    if (!billingLabels.length) return;

    billingLabels.forEach(label => {
      label.addEventListener('click', () => {
        billingLabels.forEach(l => l.classList.remove('active'));
        label.classList.add('active');
        
        this.billingCycle = label.getAttribute('data-billing-cycle');
        this.updatePricingCards();
      });
    });
  },

  updatePricingCards() {
    const prices = {
      monthly: { starter: "Free", pro: "$29", agency: "$69" },
      yearly: { starter: "Free", pro: "$19", agency: "$49" }
    };

    const cycleLabel = this.billingCycle === 'monthly' ? '/mo' : '/mo billed yearly';
    
    document.getElementById('price-starter').innerHTML = `${prices[this.billingCycle].starter}`;
    document.getElementById('price-pro').innerHTML = `${prices[this.billingCycle].pro}<span>${cycleLabel}</span>`;
    document.getElementById('price-agency').innerHTML = `${prices[this.billingCycle].agency}<span>${cycleLabel}</span>`;
  },

  setupCheckout() {
    const overlay = document.getElementById('checkout-overlay');
    const closeBtn = document.getElementById('checkout-close');
    const form = document.getElementById('checkout-payment-form');

    if (!overlay) return;

    closeBtn.addEventListener('click', () => this.closeCheckout());
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) this.closeCheckout();
    });

    // Checkout form handler
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      
      const submitBtn = form.querySelector('.btn-checkout-submit');
      const origText = submitBtn.innerHTML;
      
      // Visual feedback: Simulated dark spinner loader
      submitBtn.disabled = true;
      submitBtn.innerHTML = `
        <svg class="spinner" viewBox="0 0 50 50" style="animation: rotate 2s linear infinite; width: 20px; height: 20px; margin-right: 8px;">
          <circle class="path" cx="25" cy="25" r="20" fill="none" stroke-width="5" stroke="currentColor" style="stroke-linecap: round; animation: dash 1.5s ease-in-out infinite;"></circle>
        </svg>
        Securing authorization...
      `;

      setTimeout(() => {
        // Complete checkout logic
        const session = CineVowsDB.getUserSession();
        session.isSubscribed = true;
        session.subscriptionTier = this.selectedTier;
        session.billingCycle = this.billingCycle;
        
        CineVowsDB.updateUserSession(session);

        showToast("success", `Subscription to ${this.selectedTier.toUpperCase()} activated!`);
        this.closeCheckout();
        
        // Redirect creator to their workspace dashboards
        this.switchView('catalog');
        
        submitBtn.disabled = false;
        submitBtn.innerHTML = origText;
      }, 2000);
    });
  },

  openCheckout(tierName) {
    this.selectedTier = tierName;
    const session = CineVowsDB.getUserSession();

    if (session.isSubscribed && session.subscriptionTier === tierName) {
      showToast("info", `You are already subscribed to the ${tierName.toUpperCase()} tier!`);
      return;
    }

    // Configure pricing details
    const billingRate = {
      starter: { monthly: 0, yearly: 0 },
      pro: { monthly: 29, yearly: 228 }, // 19 * 12
      agency: { monthly: 69, yearly: 588 } // 49 * 12
    };

    const cost = billingRate[tierName][this.billingCycle];
    
    document.getElementById('checkout-item-title').textContent = `${tierName.toUpperCase()} Plan Membership`;
    document.getElementById('checkout-item-cycle').textContent = `Billed ${this.billingCycle}`;
    document.getElementById('checkout-subtotal').textContent = `$${cost}.00`;
    document.getElementById('checkout-total').textContent = `$${cost}.00`;

    // Open checkout slide visual
    const overlay = document.getElementById('checkout-overlay');
    overlay.classList.add('active');
    document.body.style.overflow = 'hidden';
  },

  closeCheckout() {
    const overlay = document.getElementById('checkout-overlay');
    if (overlay) {
      overlay.classList.remove('active');
      document.body.style.overflow = '';
    }
  },

  // --------------------------------------------------------------------------
  // USER DOWNLOAD SIMULATION LOGS
  // --------------------------------------------------------------------------
  triggerDownloadAsset(template) {
    showToast("info", `Prepping package files for "${template.title}"...`);
    
    // Simulate compilation delay to provide premium visual feedback
    setTimeout(() => {
      // 1. Trigger actual browser file download transaction
      const link = document.createElement('a');
      link.style.display = 'none';
      document.body.appendChild(link);
      
      const isRealFirebaseUrl = template.downloadUrl && template.downloadUrl.startsWith('http');
      
      if (isRealFirebaseUrl) {
        link.href = template.downloadUrl;
        link.target = '_blank';
        link.setAttribute('download', `${template.title.toLowerCase().replace(/[^a-z0-9]/g, '_')}_package.zip`);
      } else {
        const softwareNames = {
          pr: 'Adobe Premiere Pro',
          ae: 'Adobe After Effects',
          dr: 'DaVinci Resolve',
          fcp: 'Final Cut Pro'
        };
        const softwareName = softwareNames[template.software] || 'Any Editor';

        // High-Fidelity simulated text configuration file download
        const mockContent = `CINEVOWS PREMIUM WEDDING VIDEO TEMPLATE PACKAGE
==================================================
Template ID: ${template.id}
Template Title: ${template.title}
Software Compatibility: ${softwareName}
Style: ${template.style}
Resolution: ${template.spec.resolution}
Aspect Ratio: ${template.spec.aspectRatio}

INSTRUCTIONS FOR USE:
1. Import this package file into your ${softwareName} editor workspace.
2. Drag the template assets/LUT profile into your active sequence timeline.
3. Replace the placeholder media clips with your high-res wedding video capture.
4. Tweak typography styles, colors, and speeds to taste.
5. Export your premium wedding cinematic story!

Thank you for being a premium Creator Pro member of CineVows.
Support, feedback, and custom request consulting: support@cinevows.com`;
        
        const blob = new Blob([mockContent], { type: 'text/plain;charset=utf-8' });
        const mockUrl = URL.createObjectURL(blob);
        
        link.href = mockUrl;
        link.download = `${template.title.toLowerCase().replace(/[^a-z0-9]/g, '_')}_mock_package.txt`;
      }
      
      link.click();
      document.body.removeChild(link);

      // Success triggers
      showToast("success", `Downloaded! Check your local download directories.`);
      
      // Update template total download stats
      const templates = CineVowsDB.getAllTemplates();
      const active = templates.find(t => t.id === template.id);
      if (active) {
        active.downloads = (active.downloads || 0) + 1;
        localStorage.setItem("cinevows_templates", JSON.stringify(templates));
      }

      // Add to user download history logs
      const session = CineVowsDB.getUserSession();
      if (!session.downloadHistory) session.downloadHistory = [];
      
      // Append download details
      session.downloadHistory.unshift({
        templateId: template.id,
        title: template.title,
        date: new Date().toLocaleDateString(),
        software: template.software
      });

      CineVowsDB.updateUserSession(session);
      
      // Trigger dynamic downloads counter redraw in views if needed
      this.renderCatalog();
    }, 1800);
  },

  // --------------------------------------------------------------------------
  // STATE SYNC
  // --------------------------------------------------------------------------
  updateUserSessionUI() {
    const session = CineVowsDB.getUserSession();
    const btnSubscribe = document.getElementById('nav-btn-subscribe');
    const footerLink = document.getElementById('footer-subscribe-prompt');

    if (session.isSubscribed) {
      if (btnSubscribe) {
        btnSubscribe.innerHTML = `Member: ${session.subscriptionTier.toUpperCase()}`;
        btnSubscribe.className = 'btn-nav-admin';
        btnSubscribe.setAttribute('onclick', "CineVowsApp.switchView('catalog'); showToast('info', 'Active subscription validated!')");
      }
      if (footerLink) {
        footerLink.textContent = "Your Plan Settings";
        footerLink.setAttribute('onclick', "CineVowsApp.switchView('catalog')");
      }
    } else {
      if (btnSubscribe) {
        btnSubscribe.innerHTML = "Unlock Catalog";
        btnSubscribe.className = 'btn-nav-subscribe';
        btnSubscribe.setAttribute('onclick', "CineVowsApp.switchView('pricing')");
      }
      if (footerLink) {
        footerLink.textContent = "Membership Pricing";
        footerLink.setAttribute('onclick', "CineVowsApp.switchView('pricing')");
      }
    }
  },

  renderAdminViewIfActive() {
    if (this.activeView === 'admin' && typeof CineVowsAdmin !== 'undefined') {
      CineVowsAdmin.renderAdminUploads();
      CineVowsAdmin.renderStats();
    }
  }
};

// --------------------------------------------------------------------------
// HELPER METHODS
// --------------------------------------------------------------------------
function formatTime(seconds) {
  if (isNaN(seconds)) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

// Global Luxury Toast Notification Engine
function showToast(type, message) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const toast = document.createElement('div');
  toast.className = `toast ${type} fade-in`;
  
  // Icon setup
  let icon = '';
  if (type === 'success') {
    icon = `
      <svg stroke="currentColor" fill="none" stroke-width="2" viewBox="0 0 24 24" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
        <polyline points="20 6 9 17 4 12"></polyline>
      </svg>
    `;
  } else if (type === 'info') {
    icon = `
      <svg stroke="currentColor" fill="none" stroke-width="2" viewBox="0 0 24 24" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
        <circle cx="12" cy="12" r="10"></circle>
        <line x1="12" y1="16" x2="12" y2="12"></line>
        <line x1="12" y1="8" x2="12.01" y2="8"></line>
      </svg>
    `;
  } else {
    icon = `
      <svg stroke="currentColor" fill="none" stroke-width="2" viewBox="0 0 24 24" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path>
        <line x1="12" y1="9" x2="12" y2="13"></line>
        <line x1="12" y1="17" x2="12.01" y2="17"></line>
      </svg>
    `;
  }

  toast.innerHTML = `
    <div class="toast-icon-wrapper">${icon}</div>
    <span class="toast-message">${message}</span>
  `;

  container.appendChild(toast);
  
  // Animate Entrance
  setTimeout(() => toast.classList.add('visible'), 50);

  // Auto clean up
  setTimeout(() => {
    toast.classList.remove('visible');
    // Animate removal
    setTimeout(() => toast.remove(), 400);
  }, 4000);
}

// Add Spinner styles for payment loading state
const spinnerStyles = document.createElement('style');
spinnerStyles.innerHTML = `
  @keyframes rotate { 100% { transform: rotate(360deg); } }
  @keyframes dash {
    0% { stroke-dasharray: 1, 150; stroke-dashoffset: 0; }
    50% { stroke-dasharray: 90, 150; stroke-dashoffset: -35; }
    100% { stroke-dasharray: 90, 150; stroke-dashoffset: -124; }
  }
`;
document.head.appendChild(spinnerStyles);
