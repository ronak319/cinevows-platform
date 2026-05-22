// Initial pre-populated portfolio templates (mocking owner creations)
const DEFAULT_TEMPLATES = [
  {
    id: "template-golden-hour",
    title: "Golden Hour Cinematic Intro",
    desc: "A warm, sun-drenched cinematic title card layout featuring golden light leaks, smooth slow motion sweeps, and elegant cursive serif typography. Fully customizable and optimized to capture that classic luxury wedding aesthetic.",
    software: "dr", // DaVinci Resolve
    style: "cinematic",
    type: "titles",
    videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-beautiful-couple-standing-on-a-beach-at-sunset-41662-large.mp4",
    coverUrl: "https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&q=80&w=800",
    downloads: 1240,
    spec: {
      resolution: "4K UHD (3840x2160)",
      fps: "23.976 fps",
      softwareReq: "DaVinci Resolve 17 or higher",
      duration: "0:30",
      aspectRatio: "2.39:1 Cinematic"
    },
    featured: true
  },
  {
    id: "template-vintage-super8",
    title: "Vintage Super 8 Film Title Suite",
    desc: "Nostalgic, retro visual package modeled after authentic 8mm and 16mm analog movie reels. Features realistic chromatic aberration, organic dust specks, light flashes, and classic serif letterings. Ideal for documentary-style wedding storytellers.",
    software: "pr", // Premiere Pro
    style: "vintage",
    type: "titles",
    videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-young-wedding-couple-dancing-under-fairy-lights-42542-large.mp4",
    coverUrl: "https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&q=80&w=800",
    downloads: 875,
    spec: {
      resolution: "Full HD (1920x1080) for retro feel",
      fps: "24.00 fps",
      softwareReq: "Premiere Pro 2021 or higher",
      duration: "0:45",
      aspectRatio: "4:3 Classic Film"
    },
    featured: true
  },
  {
    id: "template-moody-boho-luts",
    title: "Moody Boho Wedding LUT Pack",
    desc: "A set of 5 professional .cube LUT files custom engineered for outdoor, forest, and desert weddings. Embraces deep shadows, warm copper skin tones, muted green foliage, and dreamlike creamy whites to instantly elevate raw footage.",
    software: "dr", // Works on Premiere/DaVinci, styled as DaVinci
    style: "boho",
    type: "luts",
    videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-couple-in-love-hugging-and-walking-in-a-forest-41618-large.mp4",
    coverUrl: "https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&q=80&w=800",
    downloads: 2430,
    spec: {
      resolution: "Dynamic (LUT Profile)",
      fps: "All Frame Rates",
      softwareReq: "Any software supporting .CUBE files",
      duration: "LUT Pack (5 profiles)",
      aspectRatio: "Flexible"
    },
    featured: true
  },
  {
    id: "template-minimal-love",
    title: "Minimal Modern Slideshow",
    desc: "An ultra-clean, grid-based aesthetic layout displaying clean text overlays, elegant fading templates, and modern fine-line framing. Perfect for upscale studio portfolios and minimalist couples.",
    software: "ae", // After Effects
    style: "minimal",
    type: "slideshows",
    videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-bride-and-groom-holding-hands-and-walking-together-41656-large.mp4",
    coverUrl: "https://images.unsplash.com/photo-1532712938310-34cb3982ef74?auto=format&fit=crop&q=80&w=800",
    downloads: 512,
    spec: {
      resolution: "4K UHD (3840x2160)",
      fps: "29.97 fps",
      softwareReq: "After Effects CC 2022",
      duration: "1:30",
      aspectRatio: "16:9 Landscape"
    },
    featured: false
  },
  {
    id: "template-sunflare-transitions",
    title: "Warm Lightleak Transitions",
    desc: "Seamless overlay transitions utilizing high-end organic camera lens flares. Capture beautiful optical light spills and warm light beams to inject magical romance between scenes.",
    software: "pr", // Premiere Pro
    style: "cinematic",
    type: "transitions",
    videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-groom-putting-the-wedding-ring-on-the-brides-finger-41644-large.mp4",
    coverUrl: "https://images.unsplash.com/photo-1519225495810-7517c2445cd7?auto=format&fit=crop&q=80&w=800",
    downloads: 1690,
    spec: {
      resolution: "4K UHD (3840x2160)",
      fps: "23.976 fps",
      softwareReq: "Any NLE Video Editor",
      duration: "15 Transitions (Overlay)",
      aspectRatio: "Flexible"
    },
    featured: false
  },
  {
    id: "template-classic-monochrome",
    title: "Classic Monochrome Cinema LUT",
    desc: "An editorial black-and-white look with soft highlights, rich velvet blacks, and high micro-contrast. Adds instant high-fashion drama and nostalgic grandeur to emotionally charged wedding moments.",
    software: "fcp", // Final Cut Pro
    style: "modern",
    type: "luts",
    videoUrl: "https://assets.mixkit.co/videos/preview/mixkit-groom-kisses-the-brides-forehead-lovingly-41630-large.mp4",
    coverUrl: "https://images.unsplash.com/photo-1523438885200-e635ba2c371e?auto=format&fit=crop&q=80&w=800",
    downloads: 380,
    spec: {
      resolution: "Dynamic (LUT Profile)",
      fps: "All Frame Rates",
      softwareReq: "FCPX, Premiere, Resolve",
      duration: "1 LUT Profile",
      aspectRatio: "Flexible"
    },
    featured: false
  }
];

// Helper database manager mapping local storage and data retrieval
const CineVowsDB = {
  // Initialize Database in localStorage
  init() {
    if (!localStorage.getItem("cinevows_templates")) {
      localStorage.setItem("cinevows_templates", JSON.stringify(DEFAULT_TEMPLATES));
    }
    
    // Initialize standard user data state
    if (!localStorage.getItem("cinevows_user_session")) {
      const userSession = {
        isSubscribed: false,
        subscriptionTier: null,
        billingCycle: "monthly",
        downloadHistory: [],
        favorites: []
      };
      localStorage.setItem("cinevows_user_session", JSON.stringify(userSession));
    }
  },

  // Retrieve all templates (merged default + custom)
  getAllTemplates() {
    this.init();
    return JSON.parse(localStorage.getItem("cinevows_templates"));
  },

  // Add and persist a template
  saveTemplate(template) {
    const templates = this.getAllTemplates();
    templates.unshift(template); // Place newest at start
    localStorage.setItem("cinevows_templates", JSON.stringify(templates));
    return templates;
  },

  // Delete a template by ID
  deleteTemplate(id) {
    const templates = this.getAllTemplates();
    const updated = templates.filter(t => t.id !== id);
    localStorage.setItem("cinevows_templates", JSON.stringify(updated));
    return updated;
  },

  // User State management
  getUserSession() {
    this.init();
    return JSON.parse(localStorage.getItem("cinevows_user_session"));
  },

  updateUserSession(updatedSession) {
    localStorage.setItem("cinevows_user_session", JSON.stringify(updatedSession));
    // Trigger local updates
    window.dispatchEvent(new Event('cinevows_session_update'));
  },

  // Firebase Config management
  getFirebaseConfig() {
    const config = localStorage.getItem("cinevows_firebase_config");
    return config ? JSON.parse(config) : null;
  },

  saveFirebaseConfig(config) {
    localStorage.setItem("cinevows_firebase_config", JSON.stringify(config));
    window.dispatchEvent(new Event('cinevows_session_update'));
  }
};

// Auto-run DB init on import
CineVowsDB.init();
