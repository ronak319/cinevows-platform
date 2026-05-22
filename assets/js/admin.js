// CineVows Admin Console Engine
const CineVowsAdmin = {
  // Store uploaded preview assets as local object URLs
  selectedCover: null,
  selectedVideo: null,
  selectedPackage: null,

  // Store actual File objects for real Firebase uploads
  selectedCoverFile: null,
  selectedVideoFile: null,
  selectedPackageFile: null,

  // Firebase SDK references
  firebaseApp: null,
  firebaseStorage: null,
  firebaseInitialized: false,

  init() {
    this.setupDropzones();
    this.setupFormHandler();
    this.renderAdminUploads();
    this.renderStats();
    this.loadFirebaseConfigInputs();
    this.initFirebase();
  },

  // Collapsing settings card toggle
  toggleFirebaseSettings() {
    const body = document.getElementById('firebase-settings-body');
    const icon = document.getElementById('firebase-toggle-icon');
    if (!body || !icon) return;

    if (body.style.maxHeight === '0px' || !body.style.maxHeight) {
      body.style.maxHeight = '500px';
      icon.style.transform = 'rotate(180deg)';
    } else {
      body.style.maxHeight = '0px';
      icon.style.transform = 'rotate(0deg)';
    }
  },

  loadFirebaseConfigInputs() {
    const config = CineVowsDB.getFirebaseConfig();
    if (!config) return;

    document.getElementById('fb-apiKey').value = config.apiKey || '';
    document.getElementById('fb-authDomain').value = config.authDomain || '';
    document.getElementById('fb-projectId').value = config.projectId || '';
    document.getElementById('fb-storageBucket').value = config.storageBucket || '';
  },

  saveFirebaseConfig() {
    const apiKey = document.getElementById('fb-apiKey').value.trim();
    const authDomain = document.getElementById('fb-authDomain').value.trim();
    const projectId = document.getElementById('fb-projectId').value.trim();
    const storageBucket = document.getElementById('fb-storageBucket').value.trim();

    if (!apiKey || !authDomain || !projectId || !storageBucket) {
      localStorage.removeItem("cinevows_firebase_config");
      this.firebaseInitialized = false;
      this.firebaseApp = null;
      this.firebaseStorage = null;
      showToast("info", "Config cleared. Operating in simulated fallback mode.");
      this.toggleFirebaseSettings();
      return;
    }

    const config = { apiKey, authDomain, projectId, storageBucket };
    CineVowsDB.saveFirebaseConfig(config);
    showToast("success", "Firebase credentials saved!");

    this.initFirebase();
    this.toggleFirebaseSettings();
  },

  initFirebase() {
    const config = CineVowsDB.getFirebaseConfig();
    if (!config) {
      this.firebaseInitialized = false;
      return;
    }

    try {
      if (typeof firebase !== 'undefined') {
        if (firebase.apps.length > 0) {
          this.firebaseApp = firebase.app();
        } else {
          this.firebaseApp = firebase.initializeApp(config);
        }
        this.firebaseStorage = firebase.storage();
        this.firebaseInitialized = true;
        console.log("Firebase connection initialized.");
      } else {
        console.warn("Firebase script not loaded yet.");
        this.firebaseInitialized = false;
      }
    } catch (error) {
      console.error("Firebase init failed:", error);
      showToast("warning", "Firebase connection failed. Check config fields.");
      this.firebaseInitialized = false;
    }
  },

  // Visual Drag-and-Drop file uploads (Cover, MP4, Package ZIP)
  setupDropzones() {
    const coverDropzone = document.getElementById('dropzone-cover');
    const videoDropzone = document.getElementById('dropzone-video');
    const packageDropzone = document.getElementById('dropzone-package');
    const coverInput = document.getElementById('admin-cover-input');
    const videoInput = document.getElementById('admin-video-input');
    const packageInput = document.getElementById('admin-package-input');

    if (!coverDropzone || !videoDropzone || !packageDropzone) return;

    // Trigger input clicks
    coverDropzone.addEventListener('click', () => coverInput.click());
    videoDropzone.addEventListener('click', () => videoInput.click());
    packageDropzone.addEventListener('click', () => packageInput.click());

    // Prevent default drag behaviors
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
      coverDropzone.addEventListener(eventName, preventDefaults, false);
      videoDropzone.addEventListener(eventName, preventDefaults, false);
      packageDropzone.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
      e.preventDefault();
      e.stopPropagation();
    }

    // Highlight dropzones
    ['dragenter', 'dragover'].forEach(eventName => {
      coverDropzone.addEventListener(eventName, () => coverDropzone.classList.add('active'), false);
      videoDropzone.addEventListener(eventName, () => videoDropzone.classList.add('active'), false);
      packageDropzone.addEventListener(eventName, () => packageDropzone.classList.add('active'), false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
      coverDropzone.addEventListener(eventName, () => coverDropzone.classList.remove('active'), false);
      videoDropzone.addEventListener(eventName, () => videoDropzone.classList.remove('active'), false);
      packageDropzone.addEventListener(eventName, () => packageDropzone.classList.remove('active'), false);
    });

    // Handle drops
    coverDropzone.addEventListener('drop', (e) => {
      const dt = e.dataTransfer;
      const files = dt.files;
      if (files.length) this.handleCoverSelect(files[0]);
    });

    videoDropzone.addEventListener('drop', (e) => {
      const dt = e.dataTransfer;
      const files = dt.files;
      if (files.length) this.handleVideoSelect(files[0]);
    });

    packageDropzone.addEventListener('drop', (e) => {
      const dt = e.dataTransfer;
      const files = dt.files;
      if (files.length) this.handlePackageSelect(files[0]);
    });

    // Handle direct input selections
    coverInput.addEventListener('change', (e) => {
      if (e.target.files.length) this.handleCoverSelect(e.target.files[0]);
    });

    videoInput.addEventListener('change', (e) => {
      if (e.target.files.length) this.handleVideoSelect(e.target.files[0]);
    });

    packageInput.addEventListener('change', (e) => {
      if (e.target.files.length) this.handlePackageSelect(e.target.files[0]);
    });
  },

  handleCoverSelect(file) {
    const indicator = document.getElementById('cover-selected-indicator');
    const filenameLabel = document.getElementById('cover-filename');
    
    this.selectedCoverFile = file;
    this.selectedCover = URL.createObjectURL(file);
    filenameLabel.textContent = file.name;
    indicator.classList.add('visible');
    
    showToast("success", `Cover image "${file.name}" ready!`);
  },

  handleVideoSelect(file) {
    const indicator = document.getElementById('video-selected-indicator');
    const filenameLabel = document.getElementById('video-filename');
    
    this.selectedVideoFile = file;
    this.selectedVideo = URL.createObjectURL(file);
    filenameLabel.textContent = file.name;
    indicator.classList.add('visible');
    
    showToast("success", `Video preview "${file.name}" ready!`);
  },

  handlePackageSelect(file) {
    const indicator = document.getElementById('package-selected-indicator');
    const filenameLabel = document.getElementById('package-filename');

    this.selectedPackageFile = file;
    this.selectedPackage = URL.createObjectURL(file);
    filenameLabel.textContent = file.name;
    indicator.classList.add('visible');

    showToast("success", `Source package "${file.name}" ready!`);
  },

  // Helper to upload a single file to Firebase Storage with task progress monitoring
  uploadFileToFirebase(file, path, fillElementId, pctElementId, progressLabel) {
    return new Promise((resolve, reject) => {
      const fillEl = document.getElementById(fillElementId);
      const pctEl = document.getElementById(pctElementId);
      const footerEl = document.getElementById('progress-status-footer');
      
      if (footerEl) footerEl.textContent = progressLabel;
      if (fillEl) fillEl.style.width = '0%';
      if (pctEl) pctEl.textContent = '0%';
      
      if (!file) {
        // Skip upload, resolve with null
        if (fillEl) fillEl.style.width = '100%';
        if (pctEl) pctEl.textContent = '100%';
        resolve(null);
        return;
      }
      
      try {
        const storageRef = this.firebaseStorage.ref();
        const fileRef = storageRef.child(path);
        const uploadTask = fileRef.put(file);
        
        uploadTask.on('state_changed', 
          (snapshot) => {
            const progress = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
            if (fillEl) fillEl.style.width = `${progress}%`;
            if (pctEl) pctEl.textContent = `${progress}%`;
          }, 
          (error) => {
            console.error("Firebase upload error details:", error);
            reject(error);
          }, 
          () => {
            uploadTask.snapshot.ref.getDownloadURL()
              .then((downloadURL) => {
                if (fillEl) fillEl.style.width = '100%';
                if (pctEl) pctEl.textContent = '100%';
                resolve(downloadURL);
              })
              .catch(reject);
          }
        );
      } catch (err) {
        reject(err);
      }
    });
  },

  // Helper to simulate smooth upload progress filling for simulated offline mode
  simulateProgress(fillId, pctId, duration) {
    return new Promise((resolve) => {
      const fillEl = document.getElementById(fillId);
      const pctEl = document.getElementById(pctId);
      const steps = 30;
      const interval = duration / steps;
      let current = 0;
      
      const timer = setInterval(() => {
        current += 100 / steps;
        if (current >= 100) {
          current = 100;
          clearInterval(timer);
          if (fillEl) fillEl.style.width = '100%';
          if (pctEl) pctEl.textContent = '100%';
          resolve();
        } else {
          const rounded = Math.round(current);
          if (fillEl) fillEl.style.width = `${rounded}%`;
          if (pctEl) pctEl.textContent = `${rounded}%`;
        }
      }, interval);
    });
  },

  // Setup main form submission orchestrating sequential uploads
  setupFormHandler() {
    const form = document.getElementById('admin-upload-form');
    if (!form) return;

    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      // Retrieve form values
      const title = document.getElementById('form-title').value.trim();
      const style = document.getElementById('form-style').value;
      const type = document.getElementById('form-type').value;
      const software = document.getElementById('form-software').value;
      const desc = document.getElementById('form-desc').value.trim();
      
      // Technical specs
      const resolution = document.getElementById('form-res').value || "4K UHD (3840x2160)";
      const fps = document.getElementById('form-fps').value || "23.976 fps";
      const duration = document.getElementById('form-duration').value || "0:30";
      const aspectRatio = document.getElementById('form-ratio').value || "2.39:1 Cinematic";

      if (!title || !desc) {
        showToast("warning", "Please fill in all required fields.");
        return;
      }

      if (!this.firebaseInitialized && !this.selectedPackageFile) {
        showToast("warning", "A template source package file is required to publish!");
        return;
      }

      // Premium visual fallbacks for cover & video preview if nothing was uploaded
      const coverFallbacks = [
        "https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&q=80&w=800",
        "https://images.unsplash.com/photo-1537633552985-df8429e8048b?auto=format&fit=crop&q=80&w=800",
        "https://images.unsplash.com/photo-1507504038482-76210374c29e?auto=format&fit=crop&q=80&w=800"
      ];
      
      const videoFallbacks = [
        "https://assets.mixkit.co/videos/preview/mixkit-beautiful-couple-standing-on-a-beach-at-sunset-41662-large.mp4",
        "https://assets.mixkit.co/videos/preview/mixkit-young-wedding-couple-dancing-under-fairy-lights-42542-large.mp4",
        "https://assets.mixkit.co/videos/preview/mixkit-groom-putting-the-wedding-ring-on-the-brides-finger-41644-large.mp4"
      ];

      // Open upload progress overlay modal
      const progressOverlay = document.getElementById('upload-progress-overlay');
      if (progressOverlay) progressOverlay.classList.add('active');

      // Initialize upload values
      let coverUrl = "";
      let videoUrl = "";
      let packageUrl = "";

      try {
        if (this.firebaseInitialized) {
          // --- REAL FIREBASE PIPELINE ---
          
          // 1. Cover Image Upload
          if (this.selectedCoverFile) {
            const coverPath = `templates/covers/${Date.now()}_${this.selectedCoverFile.name}`;
            coverUrl = await this.uploadFileToFirebase(
              this.selectedCoverFile, 
              coverPath, 
              'prog-cover-fill', 
              'prog-cover-pct', 
              'Uploading cover thumbnail to Firebase...'
            );
          } else {
            // instant skip with default URL
            document.getElementById('prog-cover-fill').style.width = '100%';
            document.getElementById('prog-cover-pct').textContent = '100%';
            coverUrl = coverFallbacks[Math.floor(Math.random() * coverFallbacks.length)];
          }

          // 2. Video Preview Upload
          if (this.selectedVideoFile) {
            const videoPath = `templates/videos/${Date.now()}_${this.selectedVideoFile.name}`;
            videoUrl = await this.uploadFileToFirebase(
              this.selectedVideoFile, 
              videoPath, 
              'prog-video-fill', 
              'prog-video-pct', 
              'Uploading video loop showcase preview to Firebase...'
            );
          } else {
            // instant skip with default URL
            document.getElementById('prog-video-fill').style.width = '100%';
            document.getElementById('prog-video-pct').textContent = '100%';
            videoUrl = videoFallbacks[Math.floor(Math.random() * videoFallbacks.length)];
          }

          // 3. Source Package ZIP Upload (Required)
          const packagePath = `templates/packages/${Date.now()}_${this.selectedPackageFile.name}`;
          packageUrl = await this.uploadFileToFirebase(
            this.selectedPackageFile, 
            packagePath, 
            'prog-package-fill', 
            'prog-package-pct', 
            'Uploading template master zip source package to Firebase...'
          );
          
          const footerEl = document.getElementById('progress-status-footer');
          if (footerEl) footerEl.textContent = 'Securing storage records...';

        } else {
          // --- HIGH-FIDELITY OFFLINE SIMULATION ---
          
          // Reset progress visualizers
          document.getElementById('prog-cover-fill').style.width = '0%';
          document.getElementById('prog-cover-pct').textContent = '0%';
          document.getElementById('prog-video-fill').style.width = '0%';
          document.getElementById('prog-video-pct').textContent = '0%';
          document.getElementById('prog-package-fill').style.width = '0%';
          document.getElementById('prog-package-pct').textContent = '0%';

          // 1. Cover Image Simulation
          const footerEl = document.getElementById('progress-status-footer');
          if (footerEl) footerEl.textContent = 'Simulating Cover Image compile...';
          await this.simulateProgress('prog-cover-fill', 'prog-cover-pct', 1200);
          coverUrl = this.selectedCover || coverFallbacks[Math.floor(Math.random() * coverFallbacks.length)];

          // 2. Video Preview Simulation
          if (footerEl) footerEl.textContent = 'Simulating video showcase loop...';
          await this.simulateProgress('prog-video-fill', 'prog-video-pct', 1500);
          videoUrl = this.selectedVideo || videoFallbacks[Math.floor(Math.random() * videoFallbacks.length)];

          // 3. Source Package Simulation
          if (footerEl) footerEl.textContent = 'Compressing source files and packaging metadata...';
          await this.simulateProgress('prog-package-fill', 'prog-package-pct', 1800);
          
          // Generate a local mock download representation URL or use raw file object URL if present
          packageUrl = this.selectedPackage || "mock-local-asset";
        }

        // Construct high-fidelity template database object
        const newTemplate = {
          id: `template-${Date.now()}`,
          title: title,
          desc: desc,
          software: software,
          style: style,
          type: type,
          coverUrl: coverUrl,
          videoUrl: videoUrl,
          downloadUrl: packageUrl,
          downloads: 0,
          spec: {
            resolution: resolution,
            fps: fps,
            softwareReq: `${getSoftwareFullName(software)} 17 or higher`,
            duration: duration,
            aspectRatio: aspectRatio
          },
          featured: false
        };

        // Save to database
        CineVowsDB.saveTemplate(newTemplate);

        // Hide progress card overlay smoothly
        setTimeout(() => {
          if (progressOverlay) progressOverlay.classList.remove('active');
          
          // Trigger dynamic UI notifications & actions
          this.triggerGoldParticlesSuccess();
          showToast("success", "Template published successfully!");
          
          // Reset Form and dropzones
          form.reset();
          this.selectedCover = null;
          this.selectedVideo = null;
          this.selectedPackage = null;
          this.selectedCoverFile = null;
          this.selectedVideoFile = null;
          this.selectedPackageFile = null;

          document.getElementById('cover-selected-indicator').classList.remove('visible');
          document.getElementById('video-selected-indicator').classList.remove('visible');
          document.getElementById('package-selected-indicator').classList.remove('visible');

          // Refresh admin displays and public catalog view
          this.renderAdminUploads();
          this.renderStats();
          
          // Dynamic catalog update trigger
          if (typeof CineVowsApp !== 'undefined' && typeof CineVowsApp.renderCatalog === 'function') {
            CineVowsApp.renderCatalog();
          }
        }, 800);

      } catch (uploadError) {
        console.error("Publish execution failed:", uploadError);
        showToast("warning", `Publishing failed: ${uploadError.message || uploadError}`);
        if (progressOverlay) progressOverlay.classList.remove('active');
      }
    });
  },

  // Dynamic deletion support
  deleteUploadedTemplate(id) {
    if (confirm("Are you sure you want to remove this template from your catalog?")) {
      CineVowsDB.deleteTemplate(id);
      showToast("info", "Template removed from catalog.");
      this.renderAdminUploads();
      this.renderStats();
      
      if (typeof renderCatalog === 'function') {
        renderCatalog();
      }
    }
  },

  // Display admin list of creations
  renderAdminUploads() {
    const listContainer = document.getElementById('admin-uploads-list');
    if (!listContainer) return;

    const templates = CineVowsDB.getAllTemplates();
    
    if (templates.length === 0) {
      listContainer.innerHTML = `
        <div style="text-align: center; color: var(--text-muted); padding: 2rem;">
          No templates found in your catalog. Add one above!
        </div>
      `;
      return;
    }

    listContainer.innerHTML = templates.map(t => `
      <div class="admin-upload-item fade-in">
        <div class="item-left">
          <img class="item-thumb-mock" src="${t.coverUrl}" alt="${t.title}" />
          <div class="item-info">
            <span class="item-title">${t.title}</span>
            <span class="item-meta">${getSoftwareFullName(t.software)} • ${t.spec.duration} • ${t.downloads} DLs</span>
          </div>
        </div>
        <button class="btn-item-delete" onclick="CineVowsAdmin.deleteUploadedTemplate('${t.id}')" title="Delete template">
          <svg stroke="currentColor" fill="none" stroke-width="2" viewBox="0 0 24 24" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
            <polyline points="3 6 5 6 21 6"></polyline>
            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
            <line x1="10" y1="11" x2="10" y2="17"></line>
            <line x1="14" y1="11" x2="14" y2="17"></line>
          </svg>
        </button>
      </div>
    `).join('');
  },

  // Render analytical statistics
  renderStats() {
    const countTotal = document.getElementById('stat-total-templates');
    const countDownloads = document.getElementById('stat-total-downloads');
    
    if (!countTotal || !countDownloads) return;

    const templates = CineVowsDB.getAllTemplates();
    
    // Sum download logs
    const totalDownloads = templates.reduce((acc, curr) => acc + (curr.downloads || 0), 0);
    
    countTotal.textContent = templates.length;
    countDownloads.textContent = totalDownloads.toLocaleString();
  },

  // Elite Visual Celebration - Spawns gold sparks exploding from the publish card
  triggerGoldParticlesSuccess() {
    const card = document.querySelector('.admin-card');
    if (!card) return;

    const rect = card.getBoundingClientRect();
    
    for (let i = 0; i < 40; i++) {
      const particle = document.createElement('div');
      particle.style.position = 'fixed';
      particle.style.width = `${Math.random() * 8 + 4}px`;
      particle.style.height = particle.style.width;
      particle.style.backgroundColor = `rgba(229, 193, 88, ${Math.random() * 0.8 + 0.2})`;
      particle.style.borderRadius = '50%';
      particle.style.pointerEvents = 'none';
      particle.style.zIndex = '9999';
      particle.style.boxShadow = '0 0 8px rgba(229, 193, 88, 0.6)';
      
      // Spawn centered around card
      const spawnX = rect.left + rect.width / 2;
      const spawnY = rect.top + rect.height / 2;
      particle.style.left = `${spawnX}px`;
      particle.style.top = `${spawnY}px`;

      document.body.appendChild(particle);

      // Random flight paths
      const angle = Math.random() * Math.PI * 2;
      const distance = Math.random() * 180 + 60;
      const xVel = Math.cos(angle) * distance;
      const yVel = Math.sin(angle) * distance;

      particle.animate([
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${xVel}px, ${yVel}px) scale(0)`, opacity: 0 }
      ], {
        duration: Math.random() * 800 + 600,
        easing: 'cubic-bezier(0.25, 0.46, 0.45, 0.94)'
      }).onfinish = () => particle.remove();
    }
  }
};

// Map file code helper names
function getSoftwareFullName(code) {
  switch (code) {
    case 'pr': return 'Adobe Premiere Pro';
    case 'ae': return 'Adobe After Effects';
    case 'dr': return 'DaVinci Resolve';
    case 'fcp': return 'Final Cut Pro';
    default: return 'Any Editor';
  }
}
