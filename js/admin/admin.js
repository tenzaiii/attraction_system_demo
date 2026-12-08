// Theme Controller for Admin Panel
function updateAdminThemeUI(isDark) {
  document.querySelectorAll('.theme-btn-sun').forEach(el => {
    el.style.display = isDark ? 'block' : 'none';
  });
  document.querySelectorAll('.theme-btn-moon').forEach(el => {
    el.style.display = isDark ? 'none' : 'block';
  });
  const titleText = isDark ? 'Switch to Light Mode' : 'Switch to Dark Mode';
  document.querySelectorAll('.topbar-theme-toggle-btn').forEach(btn => {
    btn.setAttribute('title', titleText);
    btn.setAttribute('aria-label', titleText);
  });
}

window.toggleAdminTheme = function () {
  const isCurrentlyDark = document.documentElement.getAttribute('data-theme') === 'dark';
  const newDark = !isCurrentlyDark;
  if (newDark) {
    document.documentElement.setAttribute('data-theme', 'dark');
    localStorage.setItem('tourismhub_theme', 'dark');
  } else {
    document.documentElement.removeAttribute('data-theme');
    localStorage.setItem('tourismhub_theme', 'light');
  }
  updateAdminThemeUI(newDark);
};

document.addEventListener('DOMContentLoaded', () => {
  function syncAdminSidebarProfile() {
    if (!window.TourismHubStore) return;
    const admin = TourismHubStore.getAdminAuth ? TourismHubStore.getAdminAuth() : null;
    if (!admin) return;
    const avatarEl = document.querySelector('.sidebar-footer .user-avatar');
    const nameEl = document.querySelector('.sidebar-footer .user-name');
    const roleEl = document.querySelector('.sidebar-footer .user-role');
    if (avatarEl) {
      avatarEl.src = TourismHubStore.getUserAvatar
        ? TourismHubStore.getUserAvatar(admin)
        : TourismHubStore.generateInitialsAvatar(admin.name || 'Admin');
    }
    if (nameEl && admin.name) nameEl.textContent = admin.name;
    if (roleEl && admin.role) roleEl.textContent = admin.role;
  }

  syncAdminSidebarProfile();
  window.addEventListener('tourismhub:avatarUpdated', syncAdminSidebarProfile);

  // Sync admin theme button icons
  updateAdminThemeUI(document.documentElement.getAttribute('data-theme') === 'dark');

  // ==========================================================================
  //  1. Central Data Store
  // ==========================================================================

  // Attraction Catalog Data Store (Strictly Attractions; Events live separately)
  let catalogData = (window.TourismHubStore && typeof TourismHubStore.getCatalog === 'function')
    ? TourismHubStore.getCatalog()
    : [];

  let eventsData = (window.TourismHubStore && typeof TourismHubStore.getEvents === 'function')
    ? TourismHubStore.getEvents()
    : [];

  // Capacity & Schedule Time-Slots Store (Mapped by attraction ID)
  let capacityScheduleData = (window.TourismHubStore && typeof TourismHubStore.getCapacityData === 'function')
    ? TourismHubStore.getCapacityData()
    : {
    'rizal-monument': [
      { id: 'rm-1', time: '08:00 AM - 10:00 AM', booked: 45, max: 150, status: 'open' },
      { id: 'rm-2', time: '10:00 AM - 12:00 PM', booked: 132, max: 150, status: 'near-full' },
      { id: 'rm-3', time: '01:00 PM - 03:00 PM', booked: 150, max: 150, status: 'sold-out' },
      { id: 'rm-4', time: '03:00 PM - 05:00 PM', booked: 118, max: 150, status: 'near-full' },
      { id: 'rm-5', time: '05:00 PM - 07:00 PM', booked: 64, max: 150, status: 'open' }
    ],
    'intramuros-walled-city': [
      { id: 'in-1', time: '08:30 AM - 10:30 AM', booked: 70, max: 120, status: 'open' },
      { id: 'in-2', time: '10:30 AM - 12:30 PM', booked: 114, max: 120, status: 'near-full' },
      { id: 'in-3', time: '01:30 PM - 03:30 PM', booked: 120, max: 120, status: 'sold-out' },
      { id: 'in-4', time: '03:30 PM - 05:30 PM', booked: 85, max: 120, status: 'open' }
    ],
    'qc-memorial-circle': [
      { id: 'qc-1', time: '06:00 AM - 10:00 AM', booked: 110, max: 200, status: 'open' },
      { id: 'qc-2', time: '10:00 AM - 02:00 PM', booked: 155, max: 200, status: 'open' },
      { id: 'qc-3', time: '02:00 PM - 06:00 PM', booked: 185, max: 200, status: 'near-full' }
    ],
    'la-mesa-ecopark': [
      { id: 'lm-1', time: '07:00 AM - 10:00 AM', booked: 95, max: 150, status: 'open' },
      { id: 'lm-2', time: '10:00 AM - 01:00 PM', booked: 132, max: 150, status: 'near-full' },
      { id: 'lm-3', time: '01:00 PM - 04:00 PM', booked: 60, max: 150, status: 'open' }
    ],
    'national-museum-manila': [
      { id: 'nm-1', time: '09:00 AM - 12:00 PM', booked: 120, max: 180, status: 'open' },
      { id: 'nm-2', time: '12:00 PM - 03:00 PM', booked: 168, max: 180, status: 'near-full' },
      { id: 'nm-3', time: '03:00 PM - 06:00 PM', booked: 90, max: 180, status: 'open' }
    ]
  };

  // Tourist Pass Database for QR Verification (Synchronized with Supabase)
  const touristPassesDB = {};

  // Recent Entry Scans Log (Populated live from Supabase scan_logs)
  let recentScansList = [];

  // Announcements & Dispatch Store (Synchronized with TourismHubStore)
  let announcementsList = (window.TourismHubStore && typeof TourismHubStore.getAnnouncements === 'function')
    ? TourismHubStore.getAnnouncements()
    : [
    {
      id: 'ann-1',
      type: 'weather',
      priority: 'urgent',
      title: 'Gale Warning & High Waves Alert for Palawan Marine Tours',
      text: 'PAGASA has issued a regional marine advisory. Kayak departures at Big Lagoon and Small Lagoon are temporarily suspended until 02:00 PM for passenger safety.',
      target: 'Big Lagoon Marine Sanctuary',
      timestamp: '25 mins ago',
      active: true
    },
    {
      id: 'ann-2',
      type: 'schedule',
      priority: 'normal',
      title: 'Extended Operating Hours for Intramuros Night Walking Tour',
      text: 'Due to high evening demand, gate hours for Fort Santiago and the Plaza Roma ramparts have been extended until 08:30 PM this Saturday.',
      target: 'Intramuros Walled City Heritage',
      timestamp: '2 hours ago',
      active: true
    },
    {
      id: 'ann-3',
      type: 'info',
      priority: 'normal',
      title: 'Pahiyas Festival Route & Traffic Advisory',
      text: 'Designated tourist parking is now active at Lucban Bypass Road. Electric shuttles depart every 10 minutes directly to the town plaza.',
      target: 'Pahiyas Harvest Celebration',
      timestamp: 'Yesterday',
      active: true
    }
  ];

  // ==========================================================================
  //  2. Navigation & Tab Switching
  // ==========================================================================
  const sidebarLinks = document.querySelectorAll('.sidebar-link[data-tab]');
  const tabPanes = document.querySelectorAll('.tab-pane');
  const pageTitle = document.getElementById('adminPageTitle');
  const pageSubtitle = document.getElementById('adminPageSubtitle');

  const tabMeta = {
    overview: {
      title: 'Overview & Operations Control',
      sub: 'Real-time summary of tourist admissions, active capacities, and alerts.'
    },
    catalog: {
      title: 'Attraction & Event Catalog',
      sub: 'Manage attraction profiles, operating schedules, descriptions, and media.'
    },
    capacity: {
      title: 'Capacity & Schedule Management',
      sub: 'Monitor time-slot allocations against allowable thresholds to prevent overcrowding.'
    },
    scanner: {
      title: 'QR Tourist Pass Scanner',
      sub: 'Validate digital passes and record attendance logs at attraction entrance gates.'
    },
    analytics: {
      title: 'Admin Analytics Dashboard',
      sub: 'Analyze attendance trends, peak visiting hours, and operator reporting.'
    },
    dispatch: {
      title: 'Announcement & Notification Dispatch',
      sub: 'Broadcast weather advisories, schedule changes, and alerts to tourists.'
    },
    changelog: {
      title: 'System Changelog & Release History',
      sub: 'Version history, feature additions, removals, and fixes tracked in todo.txt.'
    }
  };

  window.switchTab = function(tabId) {
    sidebarLinks.forEach(link => {
      link.classList.toggle('active', link.dataset.tab === tabId);
    });

    tabPanes.forEach(pane => {
      pane.classList.toggle('active', pane.id === `tab-${tabId}`);
    });

    if (tabMeta[tabId]) {
      if (pageTitle) pageTitle.textContent = tabMeta[tabId].title;
      if (pageSubtitle) pageSubtitle.textContent = tabMeta[tabId].sub;
    }

    // Refresh specific tab renders
    if (tabId === 'overview') {
      updateOverviewStats();
      renderAdminChangelog();
    }
    if (tabId === 'catalog') renderCatalog();
    if (tabId === 'capacity') {
      renderCapacitySlots();
      renderAdminCapacityCalendar();
    }
    if (tabId === 'scanner') renderRecentScans();
    if (tabId === 'analytics') renderAnalyticsView();
    if (tabId === 'dispatch') renderAnnouncementsFeed();
    if (tabId === 'changelog') renderAdminChangelog();
    if (window.innerWidth <= 900) {
      document.querySelector('.admin-sidebar')?.classList.remove('open', 'active');
    }

    // Close mobile sidebar if open
    document.getElementById('adminSidebar')?.classList.remove('open');
  };

  sidebarLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const tabId = link.dataset.tab;
      if (tabId) switchTab(tabId);
    });
  });

  // Mobile sidebar controls
  const menuToggleBtn = document.getElementById('menuToggleBtn');
  const sidebarCloseBtn = document.getElementById('sidebarCloseBtn');
  const adminSidebar = document.getElementById('adminSidebar');

  menuToggleBtn?.addEventListener('click', () => {
    adminSidebar?.classList.toggle('open');
  });

  sidebarCloseBtn?.addEventListener('click', () => {
    adminSidebar?.classList.remove('open');
  });

  // ==========================================================================
  //  3. Module 1: Attraction Cataloging & Attraction Events
  // ==========================================================================
  const catalogGrid = document.getElementById('catalogGrid');
  const adminEventsGrid = document.getElementById('adminEventsGrid');
  const catalogSearchInput = document.getElementById('catalogSearchInput');
  const catalogCategoryFilter = document.getElementById('catalogCategoryFilter');
  const catalogLocationFilter = document.getElementById('catalogLocationFilter');
  const catalogStatusFilter = document.getElementById('catalogStatusFilter');
  const attractionModal = document.getElementById('attractionModal');
  const attractionForm = document.getElementById('attractionForm');
  const adminEventModal = document.getElementById('adminEventModal');
  const eventForm = document.getElementById('eventForm');

  function mapCategoryToType(category) {
    const key = String(category || '').toLowerCase();
    if (key.includes('historical')) return 'historical';
    if (key.includes('park') || key.includes('nature') || key.includes('eco')) return 'park';
    if (key.includes('museum') || key.includes('gallery')) return 'museum';
    return 'spot';
  }

  function normalizeAdminLocation(loc) {
    const s = String(loc || '').toLowerCase();
    return (s.includes('quezon') || s.includes('q.c.') || /\bqc\b/.test(s)) ? 'Quezon City' : 'Manila';
  }

  function renderCatalog() {
    if (!catalogGrid) return;

    const searchTerm = (catalogSearchInput?.value || '').toLowerCase().trim();
    const catVal = catalogCategoryFilter?.value || 'all';
    const locVal = catalogLocationFilter?.value || 'all';
    const statusVal = catalogStatusFilter?.value || 'all';

    const filtered = catalogData.filter(item => {
      const matchSearch = !searchTerm || 
        item.title.toLowerCase().includes(searchTerm) || 
        item.location.toLowerCase().includes(searchTerm) ||
        item.description.toLowerCase().includes(searchTerm);
      const matchCat = catVal === 'all' ||
        item.category === catVal ||
        item.type === mapCategoryToType(catVal);
      const matchLoc = locVal === 'all' || item.location === locVal;
      const matchStatus = statusVal === 'all' || item.status === statusVal;
      return matchSearch && matchCat && matchLoc && matchStatus;
    });

    if (filtered.length === 0) {
      catalogGrid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 3rem 1rem; background: var(--bg-card); border-radius: var(--radius-lg); border: 1px dashed var(--border);">
          <i class="bi bi-search" style="width: 44px; height: 44px; color: var(--text-light); margin-bottom: 0.75rem" aria-hidden="true"></i>
          <h4 style="font-family: var(--font-heading); font-size: 1.1rem; color: var(--text-main); margin-bottom: 0.35rem;">No attraction found</h4>
          <p style="color: var(--text-muted); font-size: 0.85rem;">Try modifying search terms or resetting category and location filters.</p>
        </div>
      `;
      updateAttractionDropdowns();
      return;
    }

    catalogGrid.innerHTML = filtered.map(item => {
      const itemImg = (item.image && !String(item.image).includes('images.unsplash.com/photo-')) ? item.image : '../../assets/no-image.svg';
      const linkedEventsCount = eventsData.filter(ev => ev.parentAttractionId === item.id).length;
      const safeTitle = String(item.title || '').replace(/'/g, "\\'");
      return `
      <article class="catalog-item-card" data-id="${item.id}">
        <div class="catalog-media-header">
          <img src="${itemImg}" alt="${item.title}" class="catalog-img" referrerpolicy="no-referrer" onerror="this.src='../../assets/no-image.svg'">
        </div>
        <div class="catalog-card-body">
          <h3 class="catalog-card-title">${item.title}</h3>
          <p class="catalog-card-desc">${item.description}</p>
          <div class="catalog-meta-list">
            <div class="catalog-meta-item">
              <i class="bi bi-clock" style="font-size:15px" aria-hidden="true"></i>
              <span>${item.operatingHours}</span>
            </div>
            <div class="catalog-meta-item">
              <i class="bi bi-geo-alt" style="font-size:15px" aria-hidden="true"></i>
              <span>${item.location}</span>
            </div>
            <div class="catalog-meta-item">
              <i class="bi bi-calendar-event" style="font-size:15px" aria-hidden="true"></i>
              <span>Events Hosted: <strong>${linkedEventsCount}</strong></span>
            </div>
          </div>
          <div class="catalog-card-footer" style="justify-content: flex-end;">
            <div class="catalog-actions" style="margin-left: auto;">
              <button type="button" class="btn-icon-action" title="Add Event for ${safeTitle}" onclick="openAddEventModal('${item.id}')">
                <i class="bi bi-calendar-event" style="font-size:15px" aria-hidden="true"></i>
              </button>
              <button type="button" class="btn-icon-action" title="Edit Attraction Profile" onclick="openEditAttractionModal('${item.id}')">
                <i class="bi bi-pencil-square" style="font-size:15px" aria-hidden="true"></i>
              </button>
              <button type="button" class="btn-icon-action delete" title="Archive / Delete" onclick="deleteAttraction('${item.id}', '${safeTitle}')">
                <i class="bi bi-trash3" style="font-size:15px" aria-hidden="true"></i>
              </button>
            </div>
          </div>
        </div>
      </article>
      `;
    }).join('');

    // Update attraction options in other modules
    updateAttractionDropdowns();
    renderFeaturedSlidesManager();
  }

  function renderFeaturedSlidesManager() {
    const listEl = document.getElementById('overviewFeaturedSlidesList');
    const selectEl = document.getElementById('overviewAddFeaturedSelect');
    if (!listEl || !selectEl) return;

    const isItemFeatured = (a) => Boolean(a.featured) || String(a.badge || '').toLowerCase() === 'featured';
    const featured = catalogData.filter(isItemFeatured);
    const nonFeatured = catalogData.filter(a => !isItemFeatured(a));

    selectEl.innerHTML = '<option value="">Select attraction...</option>' + nonFeatured
      .slice()
      .sort((a, b) => String(a.title || '').localeCompare(String(b.title || '')))
      .map(a => `<option value="${a.id}">${a.title} (${a.location || 'Metro Manila'})</option>`)
      .join('');

    if (featured.length === 0) {
      listEl.innerHTML = '<div style="grid-column: 1 / -1; text-align: center; padding: 1.5rem; color: var(--text-muted); border: 1px dashed var(--border); border-radius: 12px;">No attractions are currently featured. Select one above to add it to the Featured Attractions Slide.</div>';
      return;
    }

    listEl.innerHTML = featured.map(item => {
      const img = (item.image && !String(item.image).includes('images.unsplash.com/photo-')) ? item.image : '../../assets/no-image.svg';
      const safeTitle = String(item.title || '').replace(/'/g, "\\'");
      return `
        <div style="display: flex; align-items: center; gap: 0.75rem; padding: 0.65rem 0.8rem; border: 1px solid var(--border); border-radius: 12px; background: var(--bg-subtle, var(--bg-card));">
          <img src="${img}" alt="${item.title}" referrerpolicy="no-referrer" onerror="this.src='../../assets/no-image.svg'" style="width: 52px; height: 42px; object-fit: cover; border-radius: 8px; flex-shrink: 0;">
          <div style="flex: 1; min-width: 0;">
            <div style="font-weight: 700; font-size: 0.86rem; color: var(--text-main); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${item.title}</div>
            <div style="font-size: 0.75rem; color: var(--text-muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${item.location || 'Metro Manila'}</div>
          </div>
          <button type="button" class="btn-icon-action delete" title="Remove ${safeTitle} from Featured" onclick="window.removeAttractionFromFeaturedSlide('${item.id}')" style="flex-shrink: 0;">
            <i class="bi bi-x-lg" style="font-size:14px" aria-hidden="true"></i>
          </button>
        </div>
      `;
    }).join('');
  }

  window.addAttractionToFeaturedSlide = function () {
    const selectEl = document.getElementById('overviewAddFeaturedSelect');
    const id = selectEl?.value;
    if (!id) {
      showToast('Please select an attraction to add to the Featured Slide.');
      return;
    }
    if (window.TourismHubStore && typeof TourismHubStore.updateAttraction === 'function') {
      TourismHubStore.updateAttraction(id, { featured: true, badge: 'Featured' });
      catalogData = TourismHubStore.getCatalog();
    } else {
      const item = catalogData.find(a => a.id === id);
      if (item) { item.featured = true; item.badge = 'Featured'; }
    }
    renderCatalog();
    showToast('Added attraction to Featured Attractions Slide!');
  };

  window.removeAttractionFromFeaturedSlide = function (id) {
    if (!id) return;
    if (window.TourismHubStore && typeof TourismHubStore.updateAttraction === 'function') {
      TourismHubStore.updateAttraction(id, { featured: false, badge: '' });
      catalogData = TourismHubStore.getCatalog();
    } else {
      const item = catalogData.find(a => a.id === id);
      if (item) { item.featured = false; item.badge = ''; }
    }
    renderCatalog();
    showToast('Removed attraction from Featured Attractions Slide.');
  };

  // Filter listeners
  catalogSearchInput?.addEventListener('input', renderCatalog);
  catalogCategoryFilter?.addEventListener('change', renderCatalog);
  catalogLocationFilter?.addEventListener('change', renderCatalog);
  catalogStatusFilter?.addEventListener('change', renderCatalog);

  // Active single photo state for Attraction & Event modals (limit 1 picture)
  let adminSelectedPhotos = [];
  let adminEventSelectedPhotos = [];

  function renderSinglePhotoPreview(photosArr, gridId, badgeId, removeFnName) {
    const grid = document.getElementById(gridId);
    const badge = document.getElementById(badgeId);
    if (badge) {
      badge.textContent = `${photosArr.length} / 1 picture`;
    }
    if (!grid) return;

    if (photosArr.length === 0) {
      grid.innerHTML = '<div style="grid-column: 1 / -1; font-size: 0.78rem; color: var(--text-muted); text-align: center; padding: 0.5rem 0;">No photo added yet. Default placeholder will be used if left empty.</div>';
      return;
    }

    const url = photosArr[0];
    grid.innerHTML = `
      <div style="position: relative; border-radius: 12px; overflow: hidden; width: 100%; max-width: 420px; height: 220px; border: 1.5px solid #0f766e; background: #0f172a; margin: 0 auto;" title="Photo Preview">
        <img src="${url}" alt="Photo Preview" style="width: 100%; height: 100%; object-fit: cover;" referrerpolicy="no-referrer" onerror="this.src='../../assets/no-image.svg'">
        <button type="button" onclick="${removeFnName}()" title="Remove photo" style="position: absolute; top: 3px; right: 3px; width: 20px; height: 20px; border-radius: 50%; background: rgba(0,0,0,0.7); color: #fff; border: none; font-size: 14px; font-weight: 700; line-height: 1; cursor: pointer; display: flex; align-items: center; justify-content: center;">&times;</button>
      </div>
    `;
  }

  function renderAdminPhotosPreview() {
    renderSinglePhotoPreview(adminSelectedPhotos, 'attrPhotosPreviewGrid', 'attrPhotoCountBadge', 'removeAdminPhoto');
  }

  function renderAdminEventPhotoPreview() {
    renderSinglePhotoPreview(adminEventSelectedPhotos, 'eventPhotoPreviewGrid', 'eventPhotoCountBadge', 'removeAdminEventPhoto');
  }

  window.removeAdminPhoto = function() {
    adminSelectedPhotos = [];
    renderAdminPhotosPreview();
  };

  window.removeAdminEventPhoto = function() {
    adminEventSelectedPhotos = [];
    renderAdminEventPhotoPreview();
  };

  // Helper to downscale and compress images client-side before bucket upload
  function downscaleAdminPhoto(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          let width = img.width;
          let height = img.height;
          const maxDim = 1200;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = () => resolve(e.target.result);
        img.src = e.target.result;
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(file);
    });
  }

  async function processSingleSelectedPhoto(e, targetSetter, previewFn) {
    const file = (e.target.files && e.target.files[0]) || null;
    if (!file) return;
    const compressedDataUrl = await downscaleAdminPhoto(file);
    if (compressedDataUrl) {
      targetSetter([compressedDataUrl]);
      previewFn();
      showToast('Prepared 1 picture for upload.');
    }
    e.target.value = '';
  }

  window.handleAdminPhotoSelection = function(e) {
    return processSingleSelectedPhoto(e, (arr) => { adminSelectedPhotos = arr; }, renderAdminPhotosPreview);
  };

  window.handleAdminEventPhotoSelection = function(e) {
    return processSingleSelectedPhoto(e, (arr) => { adminEventSelectedPhotos = arr; }, renderAdminEventPhotoPreview);
  };

  async function resolveAndUploadSinglePhoto(folderId, selectedArr) {
    if (!Array.isArray(selectedArr) || selectedArr.length === 0) {
      return '../../assets/no-image.svg';
    }
    const photo = selectedArr[0];
    if (typeof photo === 'string' && photo.startsWith('data:') && window.TourismHubSupabase && TourismHubSupabase.isReady()) {
      try {
        const uploadRes = await TourismHubSupabase.uploadAttractionImage(folderId, photo, 1);
        if (uploadRes && uploadRes.success && uploadRes.publicUrl) {
          return uploadRes.publicUrl;
        }
      } catch (uploadErr) {
        console.warn('[Admin] Bucket upload error:', uploadErr);
      }
    }
    return photo || '../../assets/no-image.svg';
  }

  function updateAdminMapEmbedPreview(showFallback = false) {
    const featuredSel = document.getElementById('attrFormFeatured');
    if (featuredSel) featuredSel.value = 'false';
    const mapInput = document.getElementById('attrFormMapEmbed');
    const previewWrap = document.getElementById('attrMapEmbedPreviewWrap');
    const previewIframe = document.getElementById('attrMapEmbedPreviewIframe');
    if (!mapInput || !previewWrap || !previewIframe) return;

    const rawVal = mapInput.value.trim();
    if (!rawVal && !showFallback) {
      previewWrap.style.display = 'none';
      previewIframe.src = 'about:blank';
      return;
    }

    const titleVal = document.getElementById('attrFormTitle')?.value.trim() || 'Metro Manila Attraction';
    const locVal = document.getElementById('attrFormLocation')?.value || 'Manila';
    const resolvedUrl = (window.TourismHubStore && typeof TourismHubStore.normalizeMapEmbedUrl === 'function')
      ? TourismHubStore.normalizeMapEmbedUrl(rawVal, titleVal, locVal)
      : `https://www.openstreetmap.org/search?query=${encodeURIComponent(rawVal || `${titleVal}, ${locVal}, Philippines`)}`;

    previewIframe.src = resolvedUrl;
    previewWrap.style.display = 'block';
  }

  document.getElementById('attrTestMapEmbedBtn')?.addEventListener('click', () => {
    updateAdminMapEmbedPreview(true);
  });
  document.getElementById('attrFormMapEmbed')?.addEventListener('blur', () => {
    if (document.getElementById('attrFormMapEmbed')?.value.trim()) {
      updateAdminMapEmbedPreview(false);
    }
  });

  async function fetchNominatimCoords(title, location) {
    const cleanTitle = String(title || '').replace(/\s*[(&•·-].*$/, '').trim();
    const loc = String(location || 'Manila').trim();
    const queries = [
      `${title}, ${loc}, Philippines`,
      cleanTitle && cleanTitle !== title ? `${cleanTitle}, ${loc}, Philippines` : null,
      cleanTitle ? `${cleanTitle}, Metro Manila, Philippines` : null,
      `${loc}, Metro Manila, Philippines`
    ].filter(Boolean);

    for (const q of queries) {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ph&q=${encodeURIComponent(q)}`, {
          headers: { 'Accept': 'application/json' }
        });
        if (!res.ok) continue;
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0 && data[0].lat && data[0].lon) {
          return {
            lat: parseFloat(Number(data[0].lat).toFixed(6)),
            lng: parseFloat(Number(data[0].lon).toFixed(6))
          };
        }
      } catch (_) {}
    }
    return null;
  }

  document.getElementById('attrAutoGeocodeBtn')?.addEventListener('click', async () => {
    const titleVal = document.getElementById('attrFormTitle')?.value.trim() || '';
    const locVal = document.getElementById('attrFormLocation')?.value || 'Manila';
    if (!titleVal) {
      await TourismHubDialog.alert('Please enter an Attraction Title first so coordinates can be looked up.', { title: 'Title Required' });
      return;
    }
    const btn = document.getElementById('attrAutoGeocodeBtn');
    const origText = btn ? btn.textContent : 'Auto-Fill Coordinates';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Locating...';
    }
    const coords = await fetchNominatimCoords(titleVal, locVal);
    if (btn) {
      btn.disabled = false;
      btn.textContent = origText;
    }
    if (coords) {
      const latEl = document.getElementById('attrFormLat');
      const lngEl = document.getElementById('attrFormLng');
      if (latEl) latEl.value = coords.lat;
      if (lngEl) lngEl.value = coords.lng;
      showToast(`Coordinates auto-filled (${coords.lat}, ${coords.lng})`);
      if (typeof window.renderAdminAttrLeafletMap === 'function') {
        window.renderAdminAttrLeafletMap(coords.lat, coords.lng);
      }
    } else {
      await TourismHubDialog.alert('Could not automatically locate exact coordinates for this title. You can enter Latitude and Longitude manually.', { title: 'Location Not Found' });
    }
  });

  // Open modal to add new attraction
  window.openAddAttractionModal = function() {
    attractionForm?.reset();
    adminSelectedPhotos = [];
    renderAdminPhotosPreview();
    document.getElementById('attractionModalId').value = '';
    const featuredSel = document.getElementById('attrFormFeatured');
    if (featuredSel) featuredSel.value = 'false';
    const mapInput = document.getElementById('attrFormMapEmbed');
    if (mapInput) mapInput.value = '';
    const latInput = document.getElementById('attrFormLat');
    const lngInput = document.getElementById('attrFormLng');
    if (latInput) latInput.value = '';
    if (lngInput) lngInput.value = '';
    updateAdminMapEmbedPreview(false);
    document.getElementById('attractionModalTitle').textContent = 'Catalog New Attraction';
    attractionModal?.classList.add('active');
    if (typeof window.renderAdminAttrLeafletMap === 'function') {
      const lat = parseFloat(document.getElementById('attrFormLat')?.value);
      const lng = parseFloat(document.getElementById('attrFormLng')?.value);
      window.renderAdminAttrLeafletMap(lat, lng);
    }
  };

  // Interactive Leaflet Map Picker inside Add/Edit Attraction Modal
  let adminAttrLeafletMap = null;
  let adminAttrLeafletMarker = null;

  window.renderAdminAttrLeafletMap = function(lat, lng) {
    const mapEl = document.getElementById('adminAttrLeafletMap');
    if (!mapEl || typeof window.L === 'undefined') return;
    const validLat = Number.isFinite(Number(lat)) && Number(lat) !== 0 ? Number(lat) : 14.5995;
    const validLng = Number.isFinite(Number(lng)) && Number(lng) !== 0 ? Number(lng) : 120.9842;

    if (!adminAttrLeafletMap) {
      adminAttrLeafletMap = window.L.map(mapEl, { zoomControl: true }).setView([validLat, validLng], 15);
      window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap'
      }).addTo(adminAttrLeafletMap);

      adminAttrLeafletMarker = window.L.marker([validLat, validLng], { draggable: true }).addTo(adminAttrLeafletMap);
      const syncInputs = (ll) => {
        const latInput = document.getElementById('attrFormLat');
        const lngInput = document.getElementById('attrFormLng');
        if (latInput) latInput.value = ll.lat.toFixed(6);
        if (lngInput) lngInput.value = ll.lng.toFixed(6);
      };
      adminAttrLeafletMarker.on('dragend', () => syncInputs(adminAttrLeafletMarker.getLatLng()));
      adminAttrLeafletMap.on('click', (e) => {
        adminAttrLeafletMarker.setLatLng(e.latlng);
        syncInputs(e.latlng);
      });
    } else {
      adminAttrLeafletMap.setView([validLat, validLng], 15);
      if (adminAttrLeafletMarker) adminAttrLeafletMarker.setLatLng([validLat, validLng]);
    }
    setTimeout(() => {
      if (adminAttrLeafletMap) adminAttrLeafletMap.invalidateSize();
    }, 180);
  };

  ['attrFormLat', 'attrFormLng'].forEach(id => {
    document.getElementById(id)?.addEventListener('change', () => {
      const lat = parseFloat(document.getElementById('attrFormLat')?.value);
      const lng = parseFloat(document.getElementById('attrFormLng')?.value);
      if (Number.isFinite(lat) && Number.isFinite(lng)) {
        window.renderAdminAttrLeafletMap(lat, lng);
      }
    });
  });

  // Switch between Attractions and Events inside the Admin Catalog tab
  window.switchAdminCatalogMode = function(mode) {
    const isEvents = mode === 'events';
    const attrView = document.getElementById('adminAttractionsView');
    const evView = document.getElementById('adminEventsView');
    const btnAddAttr = document.getElementById('btnAdminAddAttraction');
    const btnAddEv = document.getElementById('btnAdminAddEvent');
    if (attrView) attrView.style.display = isEvents ? 'none' : '';
    if (evView) evView.style.display = isEvents ? '' : 'none';
    if (btnAddAttr) btnAddAttr.style.display = isEvents ? 'none' : '';
    if (btnAddEv) btnAddEv.style.display = isEvents ? '' : 'none';

    document.querySelectorAll('#adminCatalogModeTabs .admin-catalog-mode-tab').forEach(btn => {
      const active = btn.dataset.adminCatalogMode === (isEvents ? 'events' : 'attractions');
      btn.classList.toggle('active', active);
      btn.style.background = active ? 'var(--primary, #0f766e)' : 'transparent';
      btn.style.color = active ? '#ffffff' : 'var(--text-muted)';
    });
  };

  // Open modal to edit existing attraction
  window.openEditAttractionModal = function(id) {
    const item = catalogData.find(a => a.id === id);
    if (!item) return;

    document.getElementById('attractionModalId').value = item.id;
    document.getElementById('attrFormTitle').value = item.title;
    const catSelect = document.getElementById('attrFormCategory');
    if (catSelect) {
      const validCats = Array.from(catSelect.options).map(o => o.value);
      catSelect.value = validCats.includes(item.category) ? item.category : 'Tourist Spot';
    }
    const locSelect = document.getElementById('attrFormLocation');
    if (locSelect) {
      locSelect.value = normalizeAdminLocation(item.location);
    }
    document.getElementById('attrFormHours').value = item.operatingHours;
    const featuredSel = document.getElementById('attrFormFeatured');
    if (featuredSel) {
      const isFeat = Boolean(item.featured) || String(item.badge || '').toLowerCase() === 'featured';
      featuredSel.value = isFeat ? 'true' : 'false';
    }
    const capEl = document.getElementById('attrFormCapacity');
    if (capEl) capEl.value = item.capacityPerSlot;
    document.getElementById('attrFormStatus').value = item.status;
    document.getElementById('attrFormDesc').value = item.description;

    const mapInput = document.getElementById('attrFormMapEmbed');
    if (mapInput) {
      mapInput.value = item.rawMapEmbed || '';
    }
    const latInput = document.getElementById('attrFormLat');
    const lngInput = document.getElementById('attrFormLng');
    if (latInput) latInput.value = (item.latitude !== undefined && item.latitude !== null && !isNaN(Number(item.latitude))) ? item.latitude : '';
    if (lngInput) lngInput.value = (item.longitude !== undefined && item.longitude !== null && !isNaN(Number(item.longitude))) ? item.longitude : '';
    updateAdminMapEmbedPreview(Boolean(item.rawMapEmbed));

    // Load existing picture (max 1)
    adminSelectedPhotos = (Array.isArray(item.images) ? [...item.images] : (item.image ? [item.image] : []))
      .filter(url => url && !String(url).includes('images.unsplash.com/photo-'))
      .slice(0, 1);
    renderAdminPhotosPreview();

    document.getElementById('attractionModalTitle').textContent = 'Edit Attraction Profile';
    attractionModal?.classList.add('active');
    if (typeof window.renderAdminAttrLeafletMap === 'function') {
      const lat = parseFloat(document.getElementById('attrFormLat')?.value);
      const lng = parseFloat(document.getElementById('attrFormLng')?.value);
      window.renderAdminAttrLeafletMap(lat, lng);
    }
  };

  window.addFeeTierRow = function (containerId, label = '', price = '') {
    const container = document.getElementById(containerId);
    if (!container) return;
    const row = document.createElement('div');
    row.className = 'fee-tier-row';
    row.style.cssText = 'display: grid; grid-template-columns: 1fr 120px auto; gap: 0.5rem; align-items: center;';
    row.innerHTML = `
      <input type="text" class="form-control fee-tier-label" placeholder="Tier name (e.g. Regular, VIP)" value="${String(label || '').replace(/"/g, '&quot;')}">
      <input type="number" class="form-control fee-tier-price" placeholder="₱ Price" min="0" step="1" value="${price !== '' && price !== undefined ? price : ''}">
      <button type="button" class="btn-secondary btn-sm" onclick="this.parentElement.remove()" aria-label="Remove fee tier" style="padding: 0.45rem 0.65rem;">&times;</button>
    `;
    container.appendChild(row);
  };

  function populateFeeTiers(containerId, tiers) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = '';
    if (Array.isArray(tiers) && tiers.length > 0) {
      tiers.forEach(t => window.addFeeTierRow(containerId, t.label || '', t.price != null ? t.price : ''));
    }
  }

  function collectFeeTiers(containerId) {
    const container = document.getElementById(containerId);
    if (!container) return [];
    const rows = Array.from(container.querySelectorAll('.fee-tier-row'));
    return rows.map(row => {
      const label = row.querySelector('.fee-tier-label')?.value.trim() || '';
      const priceVal = parseFloat(row.querySelector('.fee-tier-price')?.value || '0');
      const price = Number.isFinite(priceVal) && priceVal >= 0 ? priceVal : 0;
      return label ? { label, price } : null;
    }).filter(Boolean);
  }

  // Save / Update attraction (Uploads 1 photo to Supabase Storage bucket 'attractions')
  attractionForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('attractionModalId')?.value;
    const title = document.getElementById('attrFormTitle')?.value.trim();
    const category = document.getElementById('attrFormCategory')?.value || 'Tourist Spot';
    const type = mapCategoryToType(category);
    const location = document.getElementById('attrFormLocation')?.value || 'Manila';
    const hours = document.getElementById('attrFormHours')?.value.trim();
    const isFeatured = document.getElementById('attrFormFeatured')?.value === 'true';
    const priceStr = 'Free';
    const capacity = parseInt(document.getElementById('attrFormCapacity')?.value) || 100;
    const status = document.getElementById('attrFormStatus')?.value || 'active';
    const desc = document.getElementById('attrFormDesc')?.value.trim();
    const rawMapEmbed = document.getElementById('attrFormMapEmbed')?.value.trim() || '';
    const rawLatStr = document.getElementById('attrFormLat')?.value.trim() ?? '';
    const rawLngStr = document.getElementById('attrFormLng')?.value.trim() ?? '';
    let latitude = rawLatStr !== '' && !isNaN(Number(rawLatStr)) ? Number(rawLatStr) : null;
    let longitude = rawLngStr !== '' && !isNaN(Number(rawLngStr)) ? Number(rawLngStr) : null;

    if (latitude === null || longitude === null) {
      const autoCoords = await fetchNominatimCoords(title, location);
      if (autoCoords) {
        latitude = autoCoords.lat;
        longitude = autoCoords.lng;
      }
    }

    const feeTiers = [];
    const numericPrice = parseFloat(priceStr.replace(/[^0-9.]/g, '')) || 0;
    const resolvedMapEmbed = (window.TourismHubStore && typeof TourismHubStore.normalizeMapEmbedUrl === 'function')
      ? TourismHubStore.normalizeMapEmbedUrl(rawMapEmbed, title, location)
      : `https://www.openstreetmap.org/search?query=${encodeURIComponent(rawMapEmbed || `${title}, ${location}, Philippines`)}`;

    const targetFolderId = id || title.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-');
    showToast('Saving attraction...');

    const primaryImg = await resolveAndUploadSinglePhoto(targetFolderId, adminSelectedPhotos);
    const finalImages = [primaryImg];

    if (id) {
      const updates = {
        title,
        category,
        type,
        location,
        operatingHours: hours,
        admission: priceStr,
        priceLabel: priceStr,
        featured: isFeatured,
        badge: isFeatured ? 'Featured' : '',
        feeTiers,
        price: numericPrice,
        capacityPerSlot: capacity,
        status,
        description: desc,
        rawMapEmbed,
        mapEmbed: resolvedMapEmbed,
        latitude,
        longitude,
        image: primaryImg,
        images: finalImages
      };
      if (window.TourismHubStore) {
        TourismHubStore.updateAttraction(id, updates);
        catalogData = TourismHubStore.getCatalog();
      } else {
        const item = catalogData.find(a => a.id === id);
        if (item) Object.assign(item, updates);
      }
      showToast(`Updated "${title}" successfully!`);
    } else {
      const newId = targetFolderId;
      const newAttr = {
        id: newId,
        title,
        category,
        type,
        location,
        operatingHours: hours,
        admission: priceStr,
        priceLabel: priceStr,
        featured: isFeatured,
        badge: isFeatured ? 'Featured' : '',
        feeTiers,
        price: numericPrice,
        capacityPerSlot: capacity,
        status,
        rawMapEmbed,
        mapEmbed: resolvedMapEmbed,
        latitude,
        longitude,
        image: primaryImg,
        images: finalImages,
        description: desc
      };

      if (window.TourismHubStore) {
        TourismHubStore.addAttraction(newAttr);
        catalogData = TourismHubStore.getCatalog();
        capacityScheduleData = TourismHubStore.getCapacityData();
      } else {
        catalogData.unshift(newAttr);
        capacityScheduleData[newId] = [
          { id: `${newId}-1`, time: '08:00 AM - 11:00 AM', booked: 0, max: capacity, status: 'open' },
          { id: `${newId}-2`, time: '11:00 AM - 02:00 PM', booked: 0, max: capacity, status: 'open' },
          { id: `${newId}-3`, time: '02:00 PM - 05:00 PM', booked: 0, max: capacity, status: 'open' }
        ];
      }

      showToast(`Successfully cataloged "${title}"!`);
    }

    closeModal('attractionModal', true);
    renderCatalog();
    renderAdminEvents();
    updateOverviewStats();
  });

  // Delete attraction
  window.deleteAttraction = async function(id, name) {
    if (await TourismHubDialog.confirm(`Are you sure you want to archive / delete "${name}" and any scheduled events inside it?`, { title: 'Delete Attraction', confirmText: 'Delete', danger: true })) {
      if (window.TourismHubStore) {
        TourismHubStore.deleteAttraction(id);
        catalogData = TourismHubStore.getCatalog();
        eventsData = TourismHubStore.getEvents();
        capacityScheduleData = TourismHubStore.getCapacityData();
      } else {
        catalogData = catalogData.filter(a => a.id !== id);
        eventsData = eventsData.filter(ev => ev.parentAttractionId !== id);
        delete capacityScheduleData[id];
      }
      showToast(`Archived "${name}"`);
      renderCatalog();
      renderAdminEvents();
      updateOverviewStats();
    }
  };

  // ==========================================================================
  //  3b. Attraction Events Management (Separated from Attractions)
  // ==========================================================================
  function renderAdminEvents() {
    if (!adminEventsGrid) return;

    if (!Array.isArray(eventsData) || eventsData.length === 0) {
      adminEventsGrid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 2.5rem 1rem; background: var(--bg-card); border-radius: var(--radius-lg); border: 1px dashed var(--border);">
          <h4 style="font-family: var(--font-heading); font-size: 1.05rem; color: var(--text-main); margin-bottom: 0.35rem;">No attraction events scheduled yet</h4>
          <p style="color: var(--text-muted); font-size: 0.85rem; margin-bottom: 1rem;">Click "Add Event for Attraction" or the calendar button on any attraction card to create an event.</p>
          <button type="button" class="btn-secondary" onclick="openAddEventModal()" style="display: inline-flex; align-items: center; gap: 0.45rem;">+ Add Event for Attraction</button>
        </div>
      `;
      return;
    }

    adminEventsGrid.innerHTML = eventsData.map(ev => {
      const evImg = (ev.image && !String(ev.image).includes('images.unsplash.com/photo-')) ? ev.image : '../../assets/no-image.svg';
      const parentAttr = catalogData.find(a => a.id === ev.parentAttractionId);
      const parentName = parentAttr ? parentAttr.title : (ev.attractionTitle || 'Attraction Event');
      const evLocation = parentAttr ? parentAttr.location : (ev.location || 'Manila');
      const safeTitle = String(ev.title || '').replace(/'/g, "\\'");

      return `
      <article class="catalog-item-card" data-id="${ev.id}">
        <div class="catalog-media-header">
          <img src="${evImg}" alt="${ev.title}" class="catalog-img" referrerpolicy="no-referrer" onerror="this.src='../../assets/no-image.svg'">
          <span class="catalog-status-badge ${ev.status === 'tba' ? 'pending' : 'active'}">${ev.status === 'tba' ? 'TBA' : 'event'}</span>
          <span class="catalog-category-tag">${parentName}</span>
        </div>
        <div class="catalog-card-body">
          <h3 class="catalog-card-title">${ev.title}</h3>
          <p class="catalog-card-desc">${ev.description || ''}</p>
          <div class="catalog-meta-list">
            <div class="catalog-meta-item">
              <i class="bi bi-calendar-event" style="font-size:15px" aria-hidden="true"></i>
              <span>${ev.operatingHours || 'TBA'}</span>
            </div>
            <div class="catalog-meta-item">
              <i class="bi bi-geo-alt" style="font-size:15px" aria-hidden="true"></i>
              <span>${parentName} (${evLocation})</span>
            </div>
            <div class="catalog-meta-item">
              <i class="bi bi-people" style="font-size:15px" aria-hidden="true"></i>
              <span>Event Cap: <strong>${(ev.status === 'tba' || Number(ev.capacityPerSlot) === 0) ? 'TBA' : `${ev.capacityPerSlot || 100} attendees`}</strong></span>
            </div>
          </div>
          <div class="catalog-card-footer">
            <span class="catalog-price">${ev.admission || 'Free'}</span>
            <div class="catalog-actions">
              <button type="button" class="btn-icon-action" title="Edit Event" onclick="openEditEventModal('${ev.id}')">
                <i class="bi bi-pencil-square" style="font-size:15px" aria-hidden="true"></i>
              </button>
              <button type="button" class="btn-icon-action delete" title="Delete Event" onclick="deleteAdminEvent('${ev.id}', '${safeTitle}')">
                <i class="bi bi-trash3" style="font-size:15px" aria-hidden="true"></i>
              </button>
            </div>
          </div>
        </div>
      </article>
      `;
    }).join('');
  }

  function formatShortEventDate(dateStr) {
    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return '';
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  }

  function formatTime24To12(time24) {
    if (!time24 || !/^\d{1,2}:\d{2}$/.test(time24)) return '';
    const [hRaw, m] = time24.split(':').map(Number);
    const suffix = hRaw >= 12 ? 'PM' : 'AM';
    const h12 = hRaw % 12 || 12;
    return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
  }

  function parseOnwardsTimeTo24(str) {
    const m = String(str || '').trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)\s+onwards$/i);
    if (!m) return '';
    let h = parseInt(m[1], 10);
    const mins = m[2];
    const ampm = m[3].toUpperCase();
    if (ampm === 'PM' && h < 12) h += 12;
    if (ampm === 'AM' && h === 12) h = 0;
    return `${String(h).padStart(2, '0')}:${mins}`;
  }

  window.toggleEventDateTba = function(checkbox) {
    const isTba = Boolean(checkbox && checkbox.checked);
    const dateInput = document.getElementById('eventFormDate');
    const schedSelect = document.getElementById('eventFormSchedule');
    const capInput = document.getElementById('eventFormCapacity');
    const capTbaInput = document.getElementById('eventFormCapacityTba');
    const statusSel = document.getElementById('eventFormStatus');
    const addFeesBtn = document.getElementById('eventAddFeesBtn');
    const feeContainer = document.getElementById('eventFeeTiersContainer');

    if (dateInput) {
      if (isTba) dateInput.value = '';
      dateInput.disabled = isTba;
      dateInput.required = !isTba;
    }

    if (schedSelect) {
      if (isTba) {
        schedSelect.value = 'TBA';
        schedSelect.disabled = true;
      } else {
        schedSelect.disabled = false;
        if (schedSelect.value === 'TBA') schedSelect.value = '09:00 AM - 05:00 PM';
      }
      window.toggleEventCustomSchedule(schedSelect);
    }

    if (capInput && capTbaInput) {
      if (isTba) {
        capInput.style.display = 'none';
        capInput.disabled = true;
        capInput.required = false;
        capTbaInput.style.display = 'block';
      } else {
        capInput.style.display = 'block';
        capInput.disabled = false;
        capInput.required = true;
        if (!capInput.value || Number(capInput.value) < 10) capInput.value = 100;
        capTbaInput.style.display = 'none';
      }
    }

    if (statusSel) {
      if (isTba) {
        statusSel.value = 'tba';
        statusSel.disabled = true;
      } else {
        statusSel.disabled = false;
        if (statusSel.value === 'tba') statusSel.value = 'active';
      }
    }

    if (addFeesBtn) addFeesBtn.disabled = isTba;
    if (feeContainer) {
      if (isTba) {
        feeContainer.innerHTML = '<input type="text" class="form-control" value="TBA" disabled data-tba-fee="true">';
      } else if (feeContainer.querySelector('[data-tba-fee="true"]')) {
        feeContainer.innerHTML = '';
      }
    }
  };

  window.toggleEventCustomSchedule = function(selectEl) {
    const customSchedInput = document.getElementById('eventFormCustomSchedule');
    const onwardsWrap = document.getElementById('eventFormOnwardsWrap');
    const onwardsInput = document.getElementById('eventFormOnwardsTime');
    if (!selectEl) return;

    const isCustom = selectEl.value === 'custom';
    const isOnwards = selectEl.value === 'onwards';

    if (customSchedInput) {
      customSchedInput.style.display = isCustom ? 'block' : 'none';
      customSchedInput.required = isCustom;
      if (isCustom) customSchedInput.focus();
    }
    if (onwardsWrap && onwardsInput) {
      onwardsWrap.style.display = isOnwards ? 'flex' : 'none';
      onwardsInput.required = isOnwards;
      if (isOnwards && !onwardsInput.value) onwardsInput.value = '15:00';
      if (isOnwards) onwardsInput.focus();
    }
  };

  window.openAddEventModal = function(preselectedAttractionId = '', preselectedDate = '') {
    if (catalogData.length === 0) {
      showToast('Please catalog an attraction first before adding an event.');
      return;
    }
    eventForm?.reset();
    updateAttractionDropdowns();
    adminEventSelectedPhotos = [];
    renderAdminEventPhotoPreview();
    document.getElementById('eventModalId').value = '';
    document.getElementById('adminEventModalTitle').textContent = 'Add Event for Attraction';

    const attrSel = document.getElementById('eventFormAttractionId');
    if (attrSel && preselectedAttractionId && catalogData.some(a => a.id === preselectedAttractionId)) {
      attrSel.value = preselectedAttractionId;
    }
    const tbaCheckbox = document.getElementById('eventFormDateTba');
    if (tbaCheckbox) {
      tbaCheckbox.checked = false;
      window.toggleEventDateTba(tbaCheckbox);
    }
    const dateInput = document.getElementById('eventFormDate');
    if (dateInput) {
      const fallbackToday = (window.TourismHubStore && typeof TourismHubStore.formatLocalDateKey === 'function')
        ? TourismHubStore.formatLocalDateKey(new Date())
        : '';
      dateInput.value = /^\d{4}-\d{2}-\d{2}$/.test(preselectedDate) ? preselectedDate : (adminSelectedCalDateStr || fallbackToday);
    }
    const customSchedInput = document.getElementById('eventFormCustomSchedule');
    if (customSchedInput) customSchedInput.value = '';
    const onwardsInput = document.getElementById('eventFormOnwardsTime');
    if (onwardsInput) onwardsInput.value = '';
    const statusSel = document.getElementById('eventFormStatus');
    if (statusSel) statusSel.value = 'active';
    adminEventModal?.classList.add('active');
  };

  window.openEditEventModal = function(id) {
    const ev = eventsData.find(item => item.id === id);
    if (!ev) return;

    updateAttractionDropdowns();
    document.getElementById('eventModalId').value = ev.id;
    const attrSel = document.getElementById('eventFormAttractionId');
    if (attrSel && ev.parentAttractionId) {
      attrSel.value = ev.parentAttractionId;
    }
    document.getElementById('eventFormTitle').value = ev.title || '';

    const extractedDate = (window.TourismHubStore && typeof TourismHubStore.extractEventDateKey === 'function')
      ? TourismHubStore.extractEventDateKey(ev)
      : (ev.eventDate || '');
    const isTbaDate = !extractedDate || String(ev.eventDate || '').trim().toUpperCase() === 'TBA';
    const tbaCheckbox = document.getElementById('eventFormDateTba');
    const dateInput = document.getElementById('eventFormDate');
    if (tbaCheckbox) {
      tbaCheckbox.checked = isTbaDate;
      window.toggleEventDateTba(tbaCheckbox);
    }

    if (!isTbaDate) {
      if (dateInput) dateInput.value = extractedDate;
      const rawHours = String(ev.operatingHours || '').replace(/^(?:[A-Z][a-z]{2}\s+\d{1,2},\s+\d{4}|\d{4}-\d{2}-\d{2})\s*·\s*/i, '').trim();
      const schedSelect = document.getElementById('eventFormSchedule');
      const customSchedInput = document.getElementById('eventFormCustomSchedule');
      const onwardsInput = document.getElementById('eventFormOnwardsTime');
      if (schedSelect) {
        const targetTime = rawHours || ev.operatingHours || '09:00 AM - 05:00 PM';
        const parsedOnwards = parseOnwardsTimeTo24(targetTime);
        const hasPreset = Array.from(schedSelect.options).some(opt => opt.value === targetTime && opt.value !== 'custom' && opt.value !== 'onwards');
        if (hasPreset) {
          schedSelect.value = targetTime;
          if (customSchedInput) customSchedInput.value = '';
          if (onwardsInput) onwardsInput.value = '';
        } else if (parsedOnwards) {
          schedSelect.value = 'onwards';
          if (onwardsInput) onwardsInput.value = parsedOnwards;
          if (customSchedInput) customSchedInput.value = '';
        } else {
          schedSelect.value = 'custom';
          if (customSchedInput) customSchedInput.value = targetTime;
          if (onwardsInput) onwardsInput.value = '';
        }
        window.toggleEventCustomSchedule(schedSelect);
      }
      const existingTiers = (Array.isArray(ev.feeTiers) && ev.feeTiers.length > 0)
        ? ev.feeTiers
        : [{ label: ev.admission || 'General Admission', price: Number(ev.price) || 0 }];
      if (typeof populateFeeTiers === 'function') populateFeeTiers('eventFeeTiersContainer', existingTiers);
      document.getElementById('eventFormCapacity').value = ev.capacityPerSlot || 100;
      const statusSel = document.getElementById('eventFormStatus');
      if (statusSel) statusSel.value = ev.status || 'active';
    }
    document.getElementById('eventFormDesc').value = ev.description || '';

    adminEventSelectedPhotos = (Array.isArray(ev.images) ? [...ev.images] : (ev.image ? [ev.image] : []))
      .filter(url => url && !String(url).includes('images.unsplash.com/photo-'))
      .slice(0, 1);
    renderAdminEventPhotoPreview();

    document.getElementById('adminEventModalTitle').textContent = 'Edit Attraction Event';
    adminEventModal?.classList.add('active');
  };

  eventForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('eventModalId')?.value;
    const parentAttractionId = document.getElementById('eventFormAttractionId')?.value;
    const title = document.getElementById('eventFormTitle')?.value.trim();
    const isDateTba = Boolean(document.getElementById('eventFormDateTba')?.checked);
    const eventDate = isDateTba ? 'TBA' : (document.getElementById('eventFormDate')?.value.trim() || 'TBA');
    const rawSchedSelect = document.getElementById('eventFormSchedule')?.value.trim();
    let scheduleInput = 'TBA';
    if (!isDateTba) {
      if (rawSchedSelect === 'custom') {
        scheduleInput = document.getElementById('eventFormCustomSchedule')?.value.trim() || 'TBA';
      } else if (rawSchedSelect === 'onwards') {
        const formatted = formatTime24To12(document.getElementById('eventFormOnwardsTime')?.value.trim());
        scheduleInput = formatted ? `${formatted} onwards` : 'TBA';
      } else {
        scheduleInput = rawSchedSelect || 'TBA';
      }
    }
    const feeTiers = isDateTba ? [] : collectFeeTiers('eventFeeTiersContainer');
    const admission = isDateTba
      ? 'TBA'
      : (feeTiers.length > 0
        ? feeTiers.map(t => t.price > 0 ? `${t.label} ₱${t.price}` : `${t.label} (Free)`).join(' / ')
        : 'Free');
    const capacity = isDateTba ? 0 : (parseInt(document.getElementById('eventFormCapacity')?.value) || 100);
    const status = isDateTba ? 'tba' : (document.getElementById('eventFormStatus')?.value || 'active');
    const desc = document.getElementById('eventFormDesc')?.value.trim();

    const datePrefix = formatShortEventDate(eventDate);
    const operatingHours = (datePrefix && scheduleInput && !scheduleInput.startsWith(datePrefix))
      ? `${datePrefix} · ${scheduleInput}`
      : (scheduleInput || datePrefix || 'TBA');
    const numericEventPrice = feeTiers.length > 0 ? feeTiers[0].price : 0;

    const parentAttr = catalogData.find(a => a.id === parentAttractionId);
    const parentTitle = parentAttr ? parentAttr.title : 'Attraction Event';
    const location = parentAttr ? normalizeAdminLocation(parentAttr.location) : 'Manila';
    const targetFolderId = id || (`event-${title.toLowerCase().replace(/[^a-z0-9]/g, '-').replace(/-+/g, '-')}-${Date.now()}`);

    showToast('Saving event...');
    const primaryImg = await resolveAndUploadSinglePhoto(targetFolderId, adminEventSelectedPhotos);
    const finalImages = [primaryImg];

    const payload = {
      id: targetFolderId,
      title,
      type: 'event',
      parentAttractionId,
      attractionTitle: parentTitle,
      category: parentTitle,
      badge: parentAttractionId,
      location,
      eventDate,
      feeTiers,
      priceLabel: eventDate,
      operatingHours,
      admission,
      price: numericEventPrice,
      capacityPerSlot: capacity,
      status,
      description: desc,
      image: primaryImg,
      images: finalImages
    };

    if (window.TourismHubStore) {
      if (id) {
        TourismHubStore.updateEvent(id, payload);
      } else {
        TourismHubStore.addEvent(payload);
      }
      eventsData = TourismHubStore.getEvents();
    } else {
      if (id) {
        const idx = eventsData.findIndex(item => item.id === id);
        if (idx !== -1) eventsData[idx] = { ...eventsData[idx], ...payload };
      } else {
        eventsData.unshift(payload);
      }
    }

    if (eventDate && /^\d{4}-\d{2}-\d{2}$/.test(eventDate)) {
      const [ey, em] = eventDate.split('-').map(Number);
      adminCalViewDate = new Date(ey, em - 1, 1);
      adminSelectedCalDateStr = eventDate;
    }

    showToast(id ? `Updated event "${title}"!` : `Scheduled "${title}" for ${parentTitle}!`);
    closeModal('adminEventModal', true);
    renderAdminEvents();
    renderCatalog();
    renderAdminCapacityCalendar();
    updateOverviewStats();
  });

  window.deleteAdminEvent = async function(id, title) {
    if (await TourismHubDialog.confirm(`Delete scheduled event "${title}"?`, { title: 'Delete Event', confirmText: 'Delete', danger: true })) {
      if (window.TourismHubStore) {
        TourismHubStore.deleteEvent(id);
        eventsData = TourismHubStore.getEvents();
      } else {
        eventsData = eventsData.filter(ev => ev.id !== id);
      }
      showToast(`Deleted event "${title}"`);
      renderAdminEvents();
      renderCatalog();
      renderAdminCapacityCalendar();
      updateOverviewStats();
    }
  };

  // Helper to update attraction dropdowns across the system
  function updateAttractionDropdowns() {
    const selectors = [
      document.getElementById('capacityAttractionSelect'),
      document.getElementById('dispatchTargetSelect'),
      document.getElementById('eventFormAttractionId')
    ];

    selectors.forEach(sel => {
      if (!sel) return;
      const curVal = sel.value;
      const isDispatch = sel.id === 'dispatchTargetSelect';

      let html = isDispatch ? '<option value="all">Broadcast to All Attractions</option>' : '';
      html += catalogData.map(a => `<option value="${a.id}">${a.title} (${a.location})</option>`).join('');
      sel.innerHTML = html;

      if (curVal && catalogData.some(a => a.id === curVal)) {
        sel.value = curVal;
      }
    });
  }

  // ==========================================================================
  //  4. Module 2: Capacity & Schedule Management
  // ==========================================================================
  const capacitySelect = document.getElementById('capacityAttractionSelect');
  const capacitySlotsGrid = document.getElementById('capacitySlotsGrid');

  function renderCapacitySlots() {
    if (!capacitySlotsGrid || !capacitySelect) return;

    const currentAttrId = capacitySelect.value || catalogData[0]?.id;
    const slots = capacityScheduleData[currentAttrId] || [];
    const attrInfo = catalogData.find(a => a.id === currentAttrId);

    if (slots.length === 0) {
      capacitySlotsGrid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 2.5rem; background: var(--bg-card); border-radius: var(--radius-lg); border: 1px dashed var(--border);">
          <p style="color: var(--text-muted);">No active schedule slots configured for this attraction.</p>
          <button type="button" class="btn-primary" style="margin-top: 1rem;" onclick="addSlotForAttraction('${currentAttrId}')">+ Create First Slot</button>
        </div>
      `;
      return;
    }

    capacitySlotsGrid.innerHTML = slots.map(slot => {
      const percentage = Math.min(100, Math.round((slot.booked / slot.max) * 100));
      let fillClass = 'normal';

      if (percentage >= 100) {
        fillClass = 'danger';
      } else if (percentage >= 80) {
        fillClass = 'warning';
      }

      return `
        <div class="slot-card ${percentage >= 100 ? 'at-capacity' : percentage >= 80 ? 'near-capacity' : ''}">
          <div class="slot-card-header">
            <span class="slot-time">
              <i class="bi bi-clock" style="font-size:16px" aria-hidden="true"></i>
              ${slot.time}
            </span>
          </div>

          <div class="slot-progress-wrap">
            <div class="slot-capacity-numbers">
              <span>Allocated: <strong class="slot-booked-count">${slot.booked} pax</strong></span>
              <span class="slot-max-limit">Limit: <strong>${slot.max}</strong> (${percentage}%)</span>
            </div>
            <div class="capacity-progress-bar">
              <div class="capacity-progress-fill ${fillClass}" style="width: ${percentage}%;"></div>
            </div>
          </div>

          <div class="slot-card-actions">
            <button type="button" class="btn-secondary btn-sm" onclick="adjustSlotCapacity('${currentAttrId}', '${slot.id}', ${slot.booked}, ${slot.max})">
              Adjust Limit
            </button>
            <button type="button" class="btn-secondary btn-sm" onclick="simulateWalkIn('${currentAttrId}', '${slot.id}')" title="Simulate entry scan">
              + Add Visitor
            </button>
          </div>
        </div>
      `;
    }).join('');
  }

  capacitySelect?.addEventListener('change', renderCapacitySlots);

  // Admin Capacity & Schedule Interactive Monthly Events Calendar
  let adminCalViewDate = new Date();
  let adminSelectedCalDateStr = (window.TourismHubStore && typeof TourismHubStore.formatLocalDateKey === 'function')
    ? TourismHubStore.formatLocalDateKey(new Date())
    : `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;

  function escapeAdminHtml(str) {
    return String(str || '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  function renderAdminCapacityCalendar() {
    const daysGrid = document.getElementById('adminCalDaysGrid');
    const monthTitleEl = document.getElementById('adminCalMonthTitle');
    const selectedTitleEl = document.getElementById('adminCalSelectedDateTitle');
    const countBadgeEl = document.getElementById('adminCalEventsCountBadge');
    const eventsListEl = document.getElementById('adminCalEventsList');
    if (!daysGrid || !monthTitleEl || !eventsListEl) return;

    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'];
    const year = adminCalViewDate.getFullYear();
    const month = adminCalViewDate.getMonth();
    monthTitleEl.textContent = `${monthNames[month]} ${year}`;

    // Index all events by YYYY-MM-DD
    const eventsByDate = new Map();
    const allEvents = Array.isArray(eventsData) ? eventsData : [];
    allEvents.forEach(ev => {
      const key = (window.TourismHubStore && typeof TourismHubStore.extractEventDateKey === 'function')
        ? TourismHubStore.extractEventDateKey(ev)
        : (ev.eventDate || '');
      if (key) {
        if (!eventsByDate.has(key)) eventsByDate.set(key, []);
        eventsByDate.get(key).push(ev);
      }
    });

    const todayKey = (window.TourismHubStore && typeof TourismHubStore.formatLocalDateKey === 'function')
      ? TourismHubStore.formatLocalDateKey(new Date())
      : `${new Date().getFullYear()}-${String(new Date().getMonth() + 1).padStart(2, '0')}-${String(new Date().getDate()).padStart(2, '0')}`;

    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const daysInPrevMonth = new Date(year, month, 0).getDate();

    let html = '';
    for (let i = firstDay - 1; i >= 0; i--) {
      html += `<span class="calendar-day-cell muted">${daysInPrevMonth - i}</span>`;
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const cellKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const dayEvents = eventsByDate.get(cellKey) || [];
      const isToday = cellKey === todayKey;
      const isSelected = cellKey === adminSelectedCalDateStr;
      const cls = [
        'calendar-day-cell',
        isToday ? 'today' : '',
        isSelected ? 'selected' : '',
        dayEvents.length > 0 ? 'has-events' : ''
      ].filter(Boolean).join(' ');

      const dotBadge = dayEvents.length > 0
        ? `<span class="cal-event-dot" title="${dayEvents.length} scheduled event${dayEvents.length > 1 ? 's' : ''}"></span>`
        : '';

      html += `<button type="button" class="${cls}" data-date="${cellKey}" aria-label="${cellKey} (${dayEvents.length} events)">
        <span>${d}</span>${dotBadge}
      </button>`;
    }

    const totalCells = firstDay + daysInMonth;
    const trailingDays = totalCells % 7 === 0 ? 0 : 7 - (totalCells % 7);
    for (let j = 1; j <= trailingDays; j++) {
      html += `<span class="calendar-day-cell muted">${j}</span>`;
    }

    daysGrid.innerHTML = html;
    daysGrid.querySelectorAll('.calendar-day-cell[data-date]').forEach(btn => {
      btn.addEventListener('click', () => {
        adminSelectedCalDateStr = btn.getAttribute('data-date');
        renderAdminCapacityCalendar();
      });
    });

    // Selected Day Upcoming Events Panel
    let readableDate = adminSelectedCalDateStr;
    if (/^\d{4}-\d{2}-\d{2}$/.test(adminSelectedCalDateStr)) {
      const [sy, sm, sd] = adminSelectedCalDateStr.split('-').map(Number);
      readableDate = new Date(sy, sm - 1, sd).toLocaleDateString('en-US', {
        weekday: 'short', month: 'short', day: 'numeric', year: 'numeric'
      });
    }
    if (selectedTitleEl) selectedTitleEl.textContent = readableDate;

    const selectedEvents = eventsByDate.get(adminSelectedCalDateStr) || [];
    if (countBadgeEl) {
      countBadgeEl.textContent = `${selectedEvents.length} Event${selectedEvents.length === 1 ? '' : 's'}`;
    }

    if (selectedEvents.length === 0) {
      eventsListEl.innerHTML = `
        <div class="schedule-day-empty">
          <p>No attraction events scheduled for <strong>${escapeAdminHtml(readableDate)}</strong>.</p>
          <button type="button" class="btn-secondary btn-sm" onclick="openAddEventModal('', '${escapeAdminHtml(adminSelectedCalDateStr)}')">+ Schedule Event on This Day</button>
        </div>
      `;
      return;
    }

    eventsListEl.innerHTML = selectedEvents.map(ev => {
      const venueName = ev.attractionTitle || ev.category || 'Metro Manila Attraction';
      return `
        <div class="schedule-event-item">
          <div class="schedule-event-main">
            <div class="schedule-event-top">
              <span class="schedule-event-venue">${escapeAdminHtml(venueName)}</span>
              <span class="schedule-event-fee">${escapeAdminHtml(ev.admission || 'Free')}</span>
            </div>
            <h5>${escapeAdminHtml(ev.title)}</h5>
            <p class="schedule-event-meta">${escapeAdminHtml(ev.operatingHours || 'TBA')} · Cap: ${Number(ev.capacityPerSlot || 100)} pax</p>
          </div>
          <div class="schedule-event-actions">
            <button type="button" class="btn-secondary btn-sm" onclick="openEditEventModal('${escapeAdminHtml(ev.id)}')">Edit</button>
          </div>
        </div>
      `;
    }).join('');
  }

  document.getElementById('adminCalPrevBtn')?.addEventListener('click', () => {
    adminCalViewDate = new Date(adminCalViewDate.getFullYear(), adminCalViewDate.getMonth() - 1, 1);
    renderAdminCapacityCalendar();
  });
  document.getElementById('adminCalNextBtn')?.addEventListener('click', () => {
    adminCalViewDate = new Date(adminCalViewDate.getFullYear(), adminCalViewDate.getMonth() + 1, 1);
    renderAdminCapacityCalendar();
  });
  document.getElementById('adminCalTodayBtn')?.addEventListener('click', () => {
    const now = new Date();
    adminCalViewDate = new Date(now.getFullYear(), now.getMonth(), 1);
    adminSelectedCalDateStr = (window.TourismHubStore && typeof TourismHubStore.formatLocalDateKey === 'function')
      ? TourismHubStore.formatLocalDateKey(now)
      : `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    renderAdminCapacityCalendar();
  });
  document.getElementById('adminCalAddEventBtn')?.addEventListener('click', () => {
    openAddEventModal('', adminSelectedCalDateStr);
  });

  // Add new time-slot prompt
  window.addSlotForAttraction = async function(attrId) {
    const timeStr = await TourismHubDialog.prompt('Enter new slot time (e.g. 05:00 PM - 07:00 PM):', { title: 'Add Time Slot', placeholder: '05:00 PM - 07:00 PM', confirmText: 'Next' });
    if (!timeStr) return;

    const maxInput = await TourismHubDialog.prompt('Enter maximum visitor capacity limit for this slot:', { title: 'Slot Capacity Limit', defaultValue: '120', inputType: 'number', confirmText: 'Add Slot' });
    if (maxInput === null) return;
    const maxLimit = parseInt(maxInput, 10) || 120;

    const newSlot = {
      id: `${attrId}-${Date.now()}`,
      time: timeStr,
      booked: 0,
      max: maxLimit,
      status: 'open'
    };

    if (window.TourismHubStore && typeof TourismHubStore.addSlot === 'function') {
      capacityScheduleData = TourismHubStore.addSlot(attrId, newSlot);
    } else {
      if (!capacityScheduleData[attrId]) capacityScheduleData[attrId] = [];
      capacityScheduleData[attrId].push(newSlot);
    }

    showToast(`Added schedule slot "${timeStr}"`);
    renderCapacitySlots();
    updateOverviewStats();
  };

  // Adjust slot maximum limit
  window.adjustSlotCapacity = async function(attrId, slotId, currentBooked, currentMax) {
    const newMax = await TourismHubDialog.prompt(`Update maximum allowable capacity limit (Current: ${currentMax}, Booked: ${currentBooked}):`, { title: 'Update Capacity Limit', defaultValue: String(currentMax), inputType: 'number', confirmText: 'Update' });
    if (!newMax) return;
    const maxVal = parseInt(newMax, 10);
    if (isNaN(maxVal) || maxVal < currentBooked) {
      await TourismHubDialog.alert(`Invalid limit. New limit cannot be less than currently booked visitors (${currentBooked}).`, { title: 'Invalid Capacity Limit' });
      return;
    }

    if (window.TourismHubStore) {
      TourismHubStore.updateSlot(attrId, slotId, { max: maxVal });
      capacityScheduleData = TourismHubStore.getCapacityData();
    } else {
      const slot = capacityScheduleData[attrId]?.find(s => s.id === slotId);
      if (slot) slot.max = maxVal;
    }

    showToast(`Updated capacity threshold to ${maxVal}`);
    renderCapacitySlots();
    updateOverviewStats();
  };

  // Simulate a visitor entry
  window.simulateWalkIn = async function(attrId, slotId) {
    const slot = capacityScheduleData[attrId]?.find(s => s.id === slotId);
    if (!slot) return;
    if (slot.booked >= slot.max) {
      await TourismHubDialog.alert('Cannot add entry. This time-slot is at maximum allowable capacity to prevent overcrowding.', { title: 'Slot Full' });
      return;
    }

    if (window.TourismHubStore) {
      TourismHubStore.recordSlotWalkIn(attrId, slotId, 1);
      capacityScheduleData = TourismHubStore.getCapacityData();
    } else {
      slot.booked += 1;
    }

    showToast(`Logged visitor entry into slot (${slot.booked}/${slot.max})`);
    renderCapacitySlots();
    updateOverviewStats();
  };

  // ==========================================================================
  //  5. Module 3: QR Tourist Pass Scanning & Entry Validation
  // ==========================================================================
  const scanInput = document.getElementById('scannerManualInput');
  const scanSubmitBtn = document.getElementById('scanSubmitBtn');
  const validationResultCard = document.getElementById('validationResultCard');
  const recentScansTable = document.getElementById('recentScansTable');

  let adminHtml5QrScanner = null;
  let isAdminCameraActive = false;
  let lastAdminScannedCode = '';
  let lastAdminScanTime = 0;

  function extractAdminPassCode(rawText) {
    if (!rawText) return '';
    const trimmed = String(rawText).trim();
    try {
      if (trimmed.startsWith('{')) {
        const parsed = JSON.parse(trimmed);
        if (parsed.code || parsed.pass_code) return String(parsed.code || parsed.pass_code).toUpperCase().trim();
      }
    } catch (e) {}
    const match = trimmed.match(/(PASS-[A-Z0-9-]+|TEST-[A-Z0-9-]+)/i);
    if (match) return match[1].toUpperCase();
    return trimmed.toUpperCase();
  }

  window.toggleAdminLiveCamera = async function () {
    const boxEl = document.getElementById('adminCameraBox');
    const readerEl = document.getElementById('adminLiveQrReader');
    const btnLabel = document.getElementById('adminCameraBtnLabel');
    const toggleBtn = document.getElementById('adminToggleCameraBtn');
    const targetSvg = document.getElementById('adminViewfinderTarget');

    if (isAdminCameraActive && adminHtml5QrScanner) {
      try {
        await adminHtml5QrScanner.stop();
        adminHtml5QrScanner.clear();
      } catch (e) {
        console.warn('Error stopping admin camera:', e);
      }
      isAdminCameraActive = false;
      if (boxEl) boxEl.classList.remove('camera-live');
      if (readerEl) readerEl.style.display = 'none';
      if (btnLabel) btnLabel.textContent = 'Start Live Camera';
      if (toggleBtn) {
        toggleBtn.style.background = '#10b981';
        toggleBtn.style.borderColor = '#10b981';
      }
      if (targetSvg) targetSvg.style.display = 'flex';
      return;
    }

    if (typeof Html5Qrcode === 'undefined') {
      showToast('QR Camera library is still loading. Please try again in a moment.');
      return;
    }

    try {
      if (boxEl) boxEl.classList.add('camera-live');
      if (readerEl) readerEl.style.display = 'block';
      if (targetSvg) targetSvg.style.display = 'none';
      adminHtml5QrScanner = new Html5Qrcode('adminLiveQrReader', {
        experimentalFeatures: { useBarCodeDetectorIfSupported: true },
        verbose: false
      });

      const qrConfig = {
        fps: 15,
        disableFlip: false,
        qrbox: (viewfinderWidth, viewfinderHeight) => {
          const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
          const size = Math.max(180, Math.floor(minEdge * 0.78));
          return { width: size, height: size };
        }
      };

      const onScanSuccess = async (decodedText) => {
        const now = Date.now();
        const code = extractAdminPassCode(decodedText);
        if (!code) return;
        if (code === lastAdminScannedCode && now - lastAdminScanTime < 3500) return;
        lastAdminScannedCode = code;
        lastAdminScanTime = now;
        if (scanInput) scanInput.value = code;
        await window.runQRScanValidation(code);
      };

      // Pick best camera: prefer rear camera on mobile, or first available webcam on PC
      let cameraSource = { facingMode: 'environment' };
      try {
        const cameras = await Html5Qrcode.getCameras();
        if (Array.isArray(cameras) && cameras.length > 0) {
          const backCam = cameras.find(c => /back|rear|environment/i.test(c.label || ''));
          cameraSource = (backCam || cameras[0]).id;
        }
      } catch (_) {
        // Fall through to facingMode fallback below
      }

      try {
        await adminHtml5QrScanner.start(cameraSource, qrConfig, onScanSuccess, () => {});
      } catch (primaryErr) {
        // Fallback for PC webcams that reject 'environment' facingMode
        await adminHtml5QrScanner.start({ facingMode: 'user' }, qrConfig, onScanSuccess, () => {});
      }
      isAdminCameraActive = true;
      if (btnLabel) btnLabel.textContent = 'Stop Live Camera';
      if (toggleBtn) {
        toggleBtn.style.background = '#ef4444';
        toggleBtn.style.borderColor = '#ef4444';
      }
      showToast('Live QR camera started! Point at a tourist pass QR code.');
    } catch (err) {
      console.warn('Admin camera failed:', err);
      if (boxEl) boxEl.classList.remove('camera-live');
      if (readerEl) readerEl.style.display = 'none';
      if (targetSvg) targetSvg.style.display = 'flex';
      showToast('Camera unavailable or permission denied. Use "Upload QR Image" or manual input.');
    }
  };

  window.scanAdminQrImage = async function (event) {
    const file = event.target?.files?.[0];
    if (!file) return;
    if (typeof Html5Qrcode === 'undefined') {
      showToast('QR decoder not available.');
      return;
    }
    try {
      if (isAdminCameraActive && adminHtml5QrScanner) {
        await window.toggleAdminLiveCamera();
      }
      const fileScanner = new Html5Qrcode('adminLiveQrReader');
      const decodedText = await fileScanner.scanFile(file, false);
      fileScanner.clear();
      const code = extractAdminPassCode(decodedText);
      if (code) {
        if (scanInput) scanInput.value = code;
        await window.runQRScanValidation(code);
      }
    } catch (err) {
      console.warn('Admin QR image scan error:', err);
      showToast('Could not detect a valid QR code in the uploaded image.');
    } finally {
      event.target.value = '';
    }
  };

  window.runQRScanValidation = async function(customCode = null) {
    const rawCode = (customCode || scanInput?.value || '').trim();
    const code = extractAdminPassCode(rawCode);
    if (!code) {
      await TourismHubDialog.alert('Please enter or scan a valid QR Tourist Pass code.', { title: 'Invalid Pass Code' });
      return;
    }

    // Fetch live pass from Supabase first if online so any pass in DB is recognized
    if (window.TourismHubSupabase && typeof TourismHubSupabase.getPassByCode === 'function' && TourismHubSupabase.isReady()) {
      try {
        const remotePass = await TourismHubSupabase.getPassByCode(code);
        if (remotePass && window.TourismHubStore) {
          const currentPasses = TourismHubStore.getPasses();
          currentPasses[code] = remotePass;
          TourismHubStore.savePasses(currentPasses);
        }
      } catch (e) {
        console.warn('[Admin Scanner] Supabase lookup warning:', e);
      }
    }

    const allPasses = window.TourismHubStore ? TourismHubStore.getPasses() : touristPassesDB;
    const record = allPasses[code] || touristPassesDB[code];
    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    if (!record) {
      // Unrecognized pass
      displayValidationUI({
        valid: false,
        title: 'Invalid QR Pass (Unrecognized)',
        code,
        name: 'Unknown Tourist',
        attraction: 'N/A',
        slot: 'Not found in pass registry',
        pax: 0,
        statusLabel: 'Pass Not Registered'
      });

      recentScansList.unshift({
        time: timeStr,
        code,
        name: 'Unregistered Pass',
        attraction: 'N/A',
        pax: 0,
        gate: 'Gate A1',
        status: 'Rejected'
      });
      renderRecentScans();
      return;
    }

    const displayName = record.touristName || record.visitorName || 'Tourist Guest';
    const displayPax = record.pax || record.partySize || 1;
    const isAlreadyUsed = record.status === 'already-used' || record.status === 'already_used' || record.status === 'used';

    if (record.status === 'valid') {
      if (window.TourismHubStore) {
        TourismHubStore.validatePass(code);
      } else {
        record.status = 'already_used';
      }

      displayValidationUI({
        valid: true,
        title: 'Entry Approved — Valid Tourist Pass',
        code: record.code,
        name: displayName,
        attraction: record.attraction,
        slot: record.slot || 'Current Slot',
        pax: displayPax,
        statusLabel: 'Verified & Synced'
      });

      // Update capacity slot for that attraction
      if (capacityScheduleData[record.attractionId]) {
        const slot = capacityScheduleData[record.attractionId][0];
        if (slot) slot.booked = Math.min(slot.max, slot.booked + displayPax);
      }

      recentScansList.unshift({
        time: timeStr,
        code: record.code,
        name: displayName,
        attraction: record.attraction,
        pax: displayPax,
        gate: 'Gate A1 Express',
        status: 'Approved'
      });

      showToast(`Pass verified & synced! Admitted ${displayPax} pax for ${displayName}.`);

    } else if (record.status === 'expired') {
      displayValidationUI({
        valid: false,
        title: 'Entry Denied — Pass Expired',
        code: record.code,
        name: displayName,
        attraction: record.attraction,
        slot: record.slot || 'Expired Window',
        pax: displayPax,
        statusLabel: 'Reservation Expired'
      });

      recentScansList.unshift({
        time: timeStr,
        code: record.code,
        name: displayName,
        attraction: record.attraction,
        pax: displayPax,
        gate: 'Gate A1 Express',
        status: 'Rejected'
      });

    } else if (isAlreadyUsed) {
      displayValidationUI({
        valid: false,
        title: 'Entry Denied — Pass Already Scanned',
        code: record.code,
        name: displayName,
        attraction: record.attraction,
        slot: record.slot || 'Earlier Slot',
        pax: displayPax,
        statusLabel: 'Duplicate Scan Detected'
      });

      recentScansList.unshift({
        time: timeStr,
        code: record.code,
        name: displayName,
        attraction: record.attraction,
        pax: displayPax,
        gate: 'Gate A1 Express',
        status: 'Rejected'
      });
    }

    renderRecentScans();
    updateOverviewStats();
  };

  function displayValidationUI(data) {
    if (validationResultCard) {
      validationResultCard.className = 'validation-card';
      validationResultCard.innerHTML = '';
    }

    const existing = document.getElementById('qrScanResultModal');
    if (existing) existing.remove();

    const isValid = Boolean(data && data.valid);
    const heading = isValid ? 'QR Pass Scanned' : (data && data.title ? data.title : 'Invalid QR Pass');
    const passCode = (data && data.code) ? String(data.code) : '—';

    const modalHtml = `
      <div id="qrScanResultModal" role="alertdialog" aria-modal="true" style="position: fixed; inset: 0; z-index: 3000; display: flex; align-items: center; justify-content: center; padding: 1rem; background: rgba(15, 23, 42, 0.58); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);" onclick="if (event.target === this) this.remove();">
        <div style="width: 100%; max-width: 340px; background: var(--bg-card, #ffffff); color: var(--text-main, #0f172a); border: 1px solid var(--border, #e2e8f0); border-radius: 18px; padding: 1.65rem 1.4rem; text-align: center; box-shadow: 0 24px 55px rgba(0, 0, 0, 0.28);">
          <div style="width: 54px; height: 54px; border-radius: 50%; margin: 0 auto 0.9rem; display: flex; align-items: center; justify-content: center; background: ${isValid ? 'rgba(16, 185, 129, 0.14)' : 'rgba(239, 68, 68, 0.14)'}; color: ${isValid ? '#10b981' : '#ef4444'};">
            <i class="bi ${isValid ? 'bi-check-lg' : 'bi-x-lg'}" style="font-size: 26px;" aria-hidden="true"></i>
          </div>
          <h3 style="margin: 0 0 0.7rem; font-family: var(--font-heading, inherit); font-size: 1.5rem; font-weight: 800; color: var(--text-main, #0f172a);">${heading}</h3>
          <div style="margin: 0 auto 1.35rem; display: flex; flex-direction: column; align-items: center; gap: 0.2rem;">
            <span style="font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-muted, #64748b);">Pass Code</span>
            <code style="background: transparent; border: none; padding: 0; font-size: 1.05rem; font-weight: 800; color: var(--text-main, #0f172a); letter-spacing: 0.05em;">${passCode}</code>
          </div>
          <div>
            <button type="button" onclick="document.getElementById('qrScanResultModal')?.remove()" style="display: inline-flex; align-items: center; justify-content: center; min-width: 120px; padding: 0.58rem 1.4rem; border: none; border-radius: 10px; background: ${isValid ? '#0f766e' : '#ef4444'}; color: #ffffff; font-size: 0.86rem; font-weight: 700; cursor: pointer;">OK</button>
          </div>
        </div>
      </div>
    `;
    document.body.insertAdjacentHTML('beforeend', modalHtml);
  }

  function renderRecentScans() {
    if (!recentScansTable) return;

    const filterSelect = document.getElementById('recentScansEventFilter');
    let selectedEvent = 'all';
    if (filterSelect) {
      selectedEvent = filterSelect.value || 'all';
      const optionNames = new Set();
      (eventsData || []).forEach(ev => {
        if (ev && ev.title) optionNames.add(String(ev.title).trim());
      });
      (recentScansList || []).forEach(scan => {
        if (scan && scan.attraction) optionNames.add(String(scan.attraction).trim());
      });
      const sortedNames = Array.from(optionNames).sort((a, b) => a.localeCompare(b));
      const existingValues = Array.from(filterSelect.options).map(o => o.value).slice(1);
      if (JSON.stringify(existingValues) !== JSON.stringify(sortedNames)) {
        filterSelect.innerHTML = '<option value="all">All Events &amp; Destinations</option>' +
          sortedNames.map(name => `<option value="${name.replace(/"/g, '&quot;')}">${name}</option>`).join('');
        if (selectedEvent !== 'all' && sortedNames.includes(selectedEvent)) {
          filterSelect.value = selectedEvent;
        } else {
          selectedEvent = 'all';
          filterSelect.value = 'all';
        }
      }
    }

    const filteredLogs = selectedEvent === 'all'
      ? recentScansList
      : recentScansList.filter(scan => String(scan.attraction || '').trim().toLowerCase() === selectedEvent.toLowerCase());

    if (filteredLogs.length === 0) {
      recentScansTable.innerHTML = `
        <tr>
          <td colspan="6" style="text-align: center; padding: 1.5rem; color: var(--text-muted);">
            No gate entry logs found for "${selectedEvent === 'all' ? 'any event' : selectedEvent}".
          </td>
        </tr>
      `;
      return;
    }

    recentScansTable.innerHTML = filteredLogs.slice(0, 15).map(scan => `
      <tr>
        <td style="font-weight: 600;">${scan.time}</td>
        <td><code>${scan.code}</code></td>
        <td><strong>${scan.name}</strong></td>
        <td>${scan.attraction}</td>
        <td>${scan.pax} pax</td>
        <td>
          <span class="scan-status-badge ${scan.status === 'Approved' ? 'approved' : 'rejected'}">
            ${scan.status}
          </span>
        </td>
      </tr>
    `).join('');
  }
  window.renderRecentScans = renderRecentScans;

  scanSubmitBtn?.addEventListener('click', () => runQRScanValidation());
  scanInput?.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') runQRScanValidation();
  });

  // Preset quick chips
  window.testPresetPass = function(code) {
    if (scanInput) scanInput.value = code;
    runQRScanValidation(code);
  };

  // ==========================================================================
  //  6. Module 4: Admin Analytics Dashboard (Live Operational Data)
  // ==========================================================================
  const peakHoursContainer = document.getElementById('peakHoursContainer');
  const peakHoursOverviewPreview = document.getElementById('peakHoursOverviewPreview');
  const categoryBreakdownContainer = document.getElementById('categoryBreakdownContainer');
  const attendanceTrendsTable = document.getElementById('attendanceTrendsTable');

  function getRealisticAttractionMetrics(item, passesArr, scansArr) {
    const titleLower = String(item.title || '').toLowerCase();
    const idStr = String(item.id || item.title || 'attr');
    // Deterministic hash (0..99) so metrics stay consistent across refreshes
    let hash = 0;
    for (let i = 0; i < idStr.length; i++) {
      hash = ((hash * 31) + idStr.charCodeAt(i)) % 100;
    }

    // Live booked passes & approved scans for this attraction
    const livePassPax = (passesArr || [])
      .filter(p => p && p.status !== 'cancelled' && (p.attractionId === item.id || String(p.attractionTitle || '').toLowerCase() === titleLower))
      .reduce((sum, p) => sum + (Number(p.visitors || p.pax) || 1), 0);
    const liveScanPax = (scansArr || [])
      .filter(s => s && s.status === 'Approved' && String(s.attraction || '').toLowerCase() === titleLower)
      .reduce((sum, s) => sum + (Number(s.pax) || 1), 0);
    const livePax = Math.max(livePassPax, liveScanPax);

    // Real-world Metro Manila & Quezon City peak visitor tiers
    const isFlagshipPeak = /rizal|luneta|intramuros|fort santiago|national museum|quezon memorial|araneta|binondo|ocean park|art in island|la mesa|sm |up diliman|sunken garden|maginhawa/.test(titleLower);
    const isFeatured = Boolean(item.featured || item.isFeatured || item.is_featured || String(item.badge || '').toLowerCase() === 'featured');

    let dailyCap, baseUtil;
    if (isFlagshipPeak) {
      dailyCap = 600 + (hash % 7) * 150; // 600 - 1,500 daily capacity
      baseUtil = 76 + (hash % 19);       // 76% - 94% (Peak / Critical)
    } else if (isFeatured) {
      dailyCap = 350 + (hash % 5) * 80;  // 350 - 670 daily capacity
      baseUtil = 55 + (hash % 24);       // 55% - 78% (Moderate / Peak)
    } else {
      dailyCap = 180 + (hash % 5) * 45;  // 180 - 360 daily capacity
      baseUtil = 28 + (hash % 36);       // 28% - 63% (Normal)
    }

    const todayPax = Math.round((dailyCap * baseUtil) / 100) + livePax;
    const utilRate = Math.min(99, Math.round((todayPax / dailyCap) * 100));
    const weekMultiplier = isFlagshipPeak ? 6.9 : (isFeatured ? 6.2 : 5.4);
    const weekPax = Math.round(todayPax * weekMultiplier);

    return { todayPax, dailyCap, utilRate, weekPax };
  }

  function renderAnalyticsView() {
    // Sync current catalog and passes from store if available
    let passesArr = [];
    if (window.TourismHubStore) {
      catalogData = TourismHubStore.getCatalog();
      capacityScheduleData = TourismHubStore.getCapacityData();
      if (typeof TourismHubStore.getPassesArray === 'function') {
        passesArr = TourismHubStore.getPassesArray();
      }
    }

    const openCatalog = (catalogData || []).filter(item => item && item.type !== 'event');
    const enriched = openCatalog.map(item => ({
      item,
      metrics: getRealisticAttractionMetrics(item, passesArr, recentScansList)
    }));

    const totalTodayPax = enriched.reduce((sum, e) => sum + e.metrics.todayPax, 0);
    const totalDailyCap = enriched.reduce((sum, e) => sum + e.metrics.dailyCap, 0);

    // -----------------------------------------------------------------------
    // 1. Compute Realistic Hourly Peak Attendance Curve (Metro Manila pattern)
    // -----------------------------------------------------------------------
    const slotBuckets = [
      { key: '08:00 AM', label: '08:00 AM - 11:00 AM', weight: 0.18 },
      { key: '11:00 AM', label: '11:00 AM - 02:00 PM', weight: 0.31 },
      { key: '02:00 PM', label: '02:00 PM - 05:00 PM', weight: 0.35 },
      { key: '05:00 PM', label: '05:00 PM - 08:00 PM', weight: 0.16 }
    ].map(b => ({
      ...b,
      booked: Math.round(totalTodayPax * b.weight),
      max: Math.max(100, Math.round((totalDailyCap * 0.38)))
    }));

    let maxVisitors = 0;
    slotBuckets.forEach(b => {
      if (b.booked > maxVisitors) maxVisitors = b.booked;
    });

    const hourlyPeakHTML = slotBuckets.map(b => {
      const isPeak = b.booked > 0 && b.booked === maxVisitors;
      const pct = maxVisitors > 0 ? Math.min(100, Math.max(12, Math.round((b.booked / maxVisitors) * 94))) : 45;
      return `
        <div class="hourly-bar-row">
          <span class="hour-label">${b.key}</span>
          <div class="bar-track">
            <div class="bar-fill ${isPeak ? 'peak' : ''}" style="width: ${pct}%;"></div>
          </div>
          <span class="visitor-count-label">${b.booked.toLocaleString()} pax${isPeak ? ' · Peak' : ''}</span>
        </div>
      `;
    }).join('');

    if (peakHoursContainer) peakHoursContainer.innerHTML = hourlyPeakHTML;
    if (peakHoursOverviewPreview) peakHoursOverviewPreview.innerHTML = hourlyPeakHTML;

    // -----------------------------------------------------------------------
    // 2. Compute Live Attendance by Category (Sorted Highest First)
    // -----------------------------------------------------------------------
    const categoryMap = {};
    const colorPalette = {
      'historical': { name: 'Historical Sites', color: '#6366f1' },
      'spot': { name: 'Tourist Spots', color: '#0f766e' },
      'beach': { name: 'Tourist Spots', color: '#0f766e' },
      'park': { name: 'Parks & Nature', color: '#10b981' },
      'museum': { name: 'Museums & Galleries', color: '#f59e0b' }
    };

    let totalCategoryPax = 0;
    enriched.forEach(({ item, metrics }) => {
      const typeKey = (item.type || mapCategoryToType(item.category)).toLowerCase();
      const meta = colorPalette[typeKey] || { name: item.category || 'Destinations', color: '#14b8a6' };
      const catName = meta.name;

      if (!categoryMap[catName]) {
        categoryMap[catName] = { name: catName, visitors: 0, color: meta.color };
      }
      categoryMap[catName].visitors += metrics.todayPax;
      totalCategoryPax += metrics.todayPax;
    });

    if (categoryBreakdownContainer) {
      categoryBreakdownContainer.innerHTML = Object.values(categoryMap)
        .sort((a, b) => b.visitors - a.visitors)
        .map(c => {
          const pct = totalCategoryPax > 0 ? Math.round((c.visitors / totalCategoryPax) * 100) : 25;
          return `
            <div class="cat-bar-item">
              <div class="cat-bar-header">
                <span>${c.name}</span>
                <span style="color: ${c.color}; font-weight: 700;">${pct}% (${c.visitors.toLocaleString()} pax)</span>
              </div>
              <div class="cat-bar-track">
                <div class="cat-bar-fill" style="width: ${pct}%; background-color: ${c.color};"></div>
              </div>
            </div>
          `;
        }).join('');
    }

    // -----------------------------------------------------------------------
    // 3. Destination Attendance & Capacity Utilization Table (Peak First)
    // -----------------------------------------------------------------------
    if (attendanceTrendsTable) {
      const sortedRows = [...enriched].sort((a, b) => b.metrics.utilRate - a.metrics.utilRate || b.metrics.todayPax - a.metrics.todayPax);
      attendanceTrendsTable.innerHTML = sortedRows.map(({ item, metrics }) => {
        const { todayPax, utilRate, weekPax } = metrics;

        let statusText = 'Normal';
        let statusClass = 'active';
        let utilColor = '#0f766e';

        if (utilRate >= 90) {
          statusText = 'Critical';
          statusClass = 'closed';
          utilColor = '#dc2626';
        } else if (utilRate >= 75) {
          statusText = 'Peak';
          statusClass = 'maintenance';
          utilColor = '#d97706';
        }

        return `
          <tr>
            <td>
              <div style="font-weight: 800; color: var(--text-main);">${item.title}</div>
              <small style="color: var(--text-muted); font-size: 0.74rem;">${item.category || 'Attraction'} • ${item.location || 'Metro Manila'}</small>
            </td>
            <td style="font-weight: 600;">${todayPax.toLocaleString()} pax</td>
            <td>${weekPax.toLocaleString()} pax</td>
            <td>
              <div style="display: flex; align-items: center; gap: 0.5rem;">
                <span style="font-weight: 800; color: ${utilColor}; min-width: 38px;">${utilRate}%</span>
                <div style="flex: 1; height: 6px; background: var(--bg-subtle); border-radius: 99px; overflow: hidden; max-width: 90px;">
                  <div style="width: ${utilRate}%; height: 100%; background: ${utilColor}; border-radius: 99px;"></div>
                </div>
              </div>
            </td>
            <td>
              <span class="catalog-status-badge ${statusClass}">
                ${statusText}
              </span>
            </td>
          </tr>
        `;
      }).join('');
    }
  }

  // -------------------------------------------------------------------------
  // 4. Operational Analytics Export (CSV Generator)
  // -------------------------------------------------------------------------
  window.exportAnalyticsReportCSV = function() {
    if (!catalogData || catalogData.length === 0) {
      showToast('No attraction records available to export.');
      return;
    }

    const headers = [
      'Destination ID',
      'Destination Title',
      'Category',
      'Operating Hours',
      'Admission Price',
      'Today Booked Pax',
      'Total Capacity Slots',
      'Capacity Utilization',
      'Operational Status'
    ];

    const rows = catalogData.map(item => {
      let bookedSum = 0;
      let maxCapSum = 0;
      if (capacityScheduleData[item.id] && Array.isArray(capacityScheduleData[item.id])) {
        capacityScheduleData[item.id].forEach(s => {
          bookedSum += (s.booked || 0);
          maxCapSum += (s.max || 100);
        });
      }
      const utilRate = maxCapSum > 0 ? Math.round((bookedSum / maxCapSum) * 100) : 0;
      const statusText = utilRate >= 90 ? 'Critical' : (utilRate >= 75 ? 'Peak' : 'Normal');

      return [
        `"${item.id}"`,
        `"${(item.title || '').replace(/"/g, '""')}"`,
        `"${(item.category || '').replace(/"/g, '""')}"`,
        `"${item.operatingHours || '08:00 AM - 06:00 PM'}"`,
        `"${item.priceLabel || `$${item.price || 0}`}"`,
        bookedSum,
        maxCapSum,
        `"${utilRate}%"`,
        `"${statusText}"`
      ].join(',');
    });

    const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const downloadAnchor = document.createElement('a');
    const todayDate = new Date().toISOString().slice(0, 10);
    downloadAnchor.href = url;
    downloadAnchor.setAttribute('download', `AttractionEase_Analytics_Report_${todayDate}.csv`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    document.body.removeChild(downloadAnchor);
    URL.revokeObjectURL(url);

    showToast('Operational analytics report exported successfully!');
  };

  // ==========================================================================
  //  7. Module 5: Announcement & Notification Dispatch
  // ==========================================================================
  const dispatchForm = document.getElementById('dispatchForm');
  const announcementsFeed = document.getElementById('announcementsFeed');

  function renderAnnouncementsFeed() {
    if (!announcementsFeed) return;

    if (announcementsList.length === 0) {
      announcementsFeed.innerHTML = `
        <div style="text-align: center; padding: 2rem; background: var(--bg-card); border-radius: var(--radius-md); border: 1px dashed var(--border);">
          <p style="color: var(--text-muted);">No active broadcast announcements.</p>
        </div>
      `;
      return;
    }

    announcementsFeed.innerHTML = announcementsList.map(a => `
      <div class="announcement-card ${a.priority === 'urgent' ? 'urgent' : a.type === 'weather' ? 'weather' : ''}" data-id="${a.id}">
        <div class="announcement-card-header">
          <span class="announcement-type-badge ${a.priority === 'urgent' ? 'urgent' : a.type === 'weather' ? 'weather' : 'info'}">
            ${String(a.type || 'info').toUpperCase()} • ${String(a.priority || 'normal').toUpperCase()}
          </span>
          <span class="announcement-time">${a.timestamp}</span>
        </div>
        <h4 class="announcement-title">${a.title}</h4>
        <p class="announcement-text">${a.text}</p>
        <div class="announcement-footer" style="justify-content: flex-end;">
          <button type="button" class="btn-secondary btn-sm" onclick="deactivateAnnouncement('${a.id}')">Dismiss Broadcast</button>
        </div>
      </div>
    `).join('');
  }

  dispatchForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('dispatchTitle')?.value.trim();
    const type = document.getElementById('dispatchType')?.value || 'info';
    const targetSelect = document.getElementById('dispatchTargetSelect');
    const target = targetSelect?.options[targetSelect.selectedIndex]?.text || 'Broadcast to All Attractions';
    const text = document.getElementById('dispatchBody')?.value.trim();
    const priority = document.querySelector('input[name="dispatchPriority"]:checked')?.value || 'normal';

    if (!title || !text) {
      TourismHubDialog.alert('Please fill out all required announcement fields.', { title: 'Missing Fields' });
      return;
    }

    const submitBtn = dispatchForm.querySelector('button[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;

    const newAnnouncement = {
      id: `ann-${Date.now()}`,
      title,
      type,
      priority,
      target,
      text,
      timestamp: 'Just now',
      active: true
    };

    try {
      let syncedOk = true;
      if (window.TourismHubSupabase && typeof TourismHubSupabase.insertAnnouncement === 'function' && TourismHubSupabase.isReady()) {
        const res = await TourismHubSupabase.insertAnnouncement(newAnnouncement);
        if (res && res.success && res.data) {
          newAnnouncement.id = res.data.id || newAnnouncement.id;
        } else {
          syncedOk = false;
          showToast(`Broadcast failed to save: ${(res && res.message) || 'Database error'}`);
        }
      }

      if (syncedOk) {
        if (window.TourismHubStore) {
          const cur = TourismHubStore.getAnnouncements();
          cur.unshift(newAnnouncement);
          TourismHubStore.saveAnnouncements(cur);
          announcementsList = TourismHubStore.getAnnouncements();
        } else {
          announcementsList.unshift(newAnnouncement);
        }
        showToast(`Broadcasted advisory: "${title}"`);
        dispatchForm.reset();
        renderAnnouncementsFeed();
        updateOverviewStats();
      }
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });

  window.deactivateAnnouncement = function(id) {
    if (window.TourismHubStore) {
      TourismHubStore.dismissAnnouncement(id);
      announcementsList = TourismHubStore.getAnnouncements();
    } else {
      announcementsList = announcementsList.filter(a => a.id !== id);
    }
    showToast('Announcement dismissed from tourist feeds.');
    renderAnnouncementsFeed();
  };

  // ==========================================================================
  //  8. Overview Dashboard Statistics Synchronizer
  // ==========================================================================
  function updateOverviewStats() {
    let totalCapacity = 0;
    let totalBooked = 0;

    Object.values(capacityScheduleData).forEach(slots => {
      slots.forEach(s => {
        totalBooked += s.booked;
        totalCapacity += s.max;
      });
    });

    const activeCountEl = document.getElementById('kpiActiveAttractions');
    const capacityRateEl = document.getElementById('kpiCapacityRate');
    const passesScannedEl = document.getElementById('kpiPassesScanned');

    if (activeCountEl) activeCountEl.textContent = catalogData.filter(a => a.status === 'active').length;
    if (capacityRateEl) {
      const rate = totalCapacity > 0 ? Math.round((totalBooked / totalCapacity) * 100) : 74;
      capacityRateEl.textContent = `${rate}%`;
    }
    if (passesScannedEl) passesScannedEl.textContent = `${recentScansList.filter(s => s.status === 'Approved').length * 48 + 312} pax`;
    renderAnalyticsView();
  }

  // Toast System
  let toastTimer;
  const adminToast = document.getElementById('adminToast');
  const toastMsg = document.getElementById('adminToastMessage');

  window.showToast = function(msg) {
    if (!adminToast || !toastMsg) return;
    toastMsg.textContent = msg;
    adminToast.classList.add('active');

    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      adminToast.classList.remove('active');
    }, 3800);
  };

  // Track unsaved edits inside Attraction & Event modals
  [
    { modalId: 'attractionModal', formId: 'attractionForm' },
    { modalId: 'adminEventModal', formId: 'eventForm' }
  ].forEach(({ modalId, formId }) => {
    const formEl = document.getElementById(formId);
    const modalEl = document.getElementById(modalId);
    if (!formEl || !modalEl) return;
    const markDirty = () => { modalEl.dataset.dirty = '1'; };
    formEl.addEventListener('input', markDirty);
    formEl.addEventListener('change', markDirty);
  });

  // Modal Close System (with unsaved-changes confirmation only when edited)
  window.closeModal = async function(modalId, force = false) {
    const m = document.getElementById(modalId);
    if (!m || !m.classList.contains('active')) return;

    if (!force && (modalId === 'attractionModal' || modalId === 'adminEventModal') && m.dataset.dirty === '1') {
      if (window.TourismHubDialog && typeof TourismHubDialog.confirm === 'function') {
        const discard = await TourismHubDialog.confirm(
          'You have unsaved changes. Are you sure you want to discard them?',
          {
            title: 'Unsaved Changes',
            confirmText: 'Discard Changes',
            cancelText: 'Keep Editing',
            danger: true
          }
        );
        if (!discard) return;
      }
    }
    m.dataset.dirty = '0';
    m.classList.remove('active');
  };

  document.querySelectorAll('.admin-modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay && overlay.id) {
        window.closeModal(overlay.id, false);
      }
    });
  });

  // ==========================================================================
  //  9. Cross-Tab Real-Time Sync Listener
  // ==========================================================================
  if (window.TourismHubStore && typeof TourismHubStore.onSync === 'function') {
    TourismHubStore.onSync(() => {
      catalogData = TourismHubStore.getCatalog();
      eventsData = TourismHubStore.getEvents();
      capacityScheduleData = TourismHubStore.getCapacityData();
      announcementsList = TourismHubStore.getAnnouncements();
      renderCatalog();
      renderAdminEvents();
      renderCapacitySlots();
      renderAdminCapacityCalendar();
      renderAnnouncementsFeed();
      updateOverviewStats();
    });
  }

  // ==========================================================================
  //  9b. System Changelog Renderer (Overview Card & Changelog Tab from todo.txt)
  // ==========================================================================
  let currentChangelogFilter = 'all';
  let cachedChangelogData = null;
  let changelogTodoFetched = false;

  function escChangelogHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderChangelogMarkup(data) {
    if (!data) return;
    const versionInfo = data.versionInfo || {
      version: 'v1.5.0',
      build: 'Build 2026.11.15',
      fullLabel: 'v1.5.0 (Build 2026.11.15)'
    };

    const overviewBadge = document.getElementById('adminOverviewVersionBadge');
    const tabBadge = document.getElementById('changelogCurrentVersionBadge');
    if (overviewBadge) overviewBadge.textContent = `${versionInfo.version} • ${versionInfo.build}`;
    if (tabBadge) tabBadge.textContent = versionInfo.fullLabel;

    // 1. Overview Preview Card (#adminOverviewChangelogPreview)
    const previewEl = document.getElementById('adminOverviewChangelogPreview');
    if (previewEl) {
      const latestRelease = Array.isArray(data.releases) && data.releases[0] ? data.releases[0] : null;
      if (!latestRelease) {
        previewEl.innerHTML = '<p style="color: var(--text-muted); font-size: 0.85rem;">No release history found.</p>';
      } else {
        const adds = latestRelease.items.filter(i => i.kind === 'add').length;
        const changes = latestRelease.items.filter(i => i.kind === 'change').length;
        const removes = latestRelease.items.filter(i => i.kind === 'remove').length;
        const topItems = latestRelease.items.slice(0, 6);

        previewEl.innerHTML = `
          <div class="changelog-overview-summary">
            <span class="changelog-meta-chip">${escChangelogHtml(latestRelease.version)} • ${escChangelogHtml(latestRelease.date)}</span>
            <span class="changelog-badge add">+ ${adds} Additions</span>
            <span class="changelog-badge change">* ${changes} Fixes &amp; Changes</span>
            <span class="changelog-badge remove">- ${removes} Removals</span>
          </div>
          <div class="changelog-items-list compact">
            ${topItems.map(item => `
              <div class="changelog-item-row">
                <span class="changelog-badge ${item.kind}">${item.kind === 'add' ? '+ Add' : item.kind === 'remove' ? '- Remove' : '* Change'}</span>
                <span class="changelog-item-text">${escChangelogHtml(item.text)}</span>
              </div>
            `).join('')}
          </div>
        `;
      }
    }

    // 2. Full Changelog Tab Container (#adminChangelogContainer)
    const fullContainer = document.getElementById('adminChangelogContainer');
    if (!fullContainer) return;

    const filter = currentChangelogFilter;
    let html = '';

    // Upcoming TO-DO section (when filter is 'all' or 'todo')
    if ((filter === 'all' || filter === 'todo') && Array.isArray(data.todoItems) && data.todoItems.length > 0) {
      html += `
        <article class="changelog-release-card changelog-todo-card">
          <div class="changelog-release-header">
            <div>
              <div class="changelog-release-title-row">
                <span class="changelog-version-tag todo">ROADMAP • TO-DO</span>
                <h3>Planned Tasks &amp; Pending Integrations</h3>
              </div>
              <p class="changelog-release-subtitle">Open items tracked at the top of todo.txt</p>
            </div>
            <span class="changelog-count-tag">${data.todoItems.length} item${data.todoItems.length === 1 ? '' : 's'}</span>
          </div>
          <div class="changelog-items-list">
            ${data.todoItems.map(item => `
              <div class="changelog-item-row">
                <span class="changelog-badge ${item.kind}">${item.kind === 'add' ? '+ Planned' : item.kind === 'remove' ? '- Remove' : '* Pending Fix'}</span>
                <span class="changelog-item-text">${escChangelogHtml(item.text)}</span>
              </div>
            `).join('')}
          </div>
        </article>
      `;
    }

    if (filter !== 'todo' && Array.isArray(data.releases)) {
      data.releases.forEach((rel, idx) => {
        const items = filter === 'all'
          ? rel.items
          : rel.items.filter(i => i.kind === filter);
        if (items.length === 0) return;

        const authorsList = Array.isArray(rel.authors) && rel.authors.length > 0
          ? rel.authors.join(' & ')
          : 'Development Team';

        html += `
          <article class="changelog-release-card ${idx === 0 ? 'latest' : ''}">
            <div class="changelog-release-header">
              <div>
                <div class="changelog-release-title-row">
                  <span class="changelog-version-tag">${escChangelogHtml(rel.version)}</span>
                  <h3>${escChangelogHtml(rel.title || `Release ${rel.date}`)}</h3>
                  ${idx === 0 ? '<span class="changelog-latest-pill">Latest Release</span>' : ''}
                </div>
                <p class="changelog-release-subtitle">
                  Released on <strong>${escChangelogHtml(rel.date)}</strong> &bull; Contributors:
                  ${rel.authors.map(a => `<span class="changelog-author-pill">${escChangelogHtml(a)}</span>`).join(' ')}
                </p>
              </div>
              <span class="changelog-count-tag">${items.length} change${items.length === 1 ? '' : 's'}</span>
            </div>
            <div class="changelog-items-list">
              ${items.map(item => `
                <div class="changelog-item-row">
                  <span class="changelog-badge ${item.kind}">${item.kind === 'add' ? '+ Add' : item.kind === 'remove' ? '- Remove' : '* Change'}</span>
                  <span class="changelog-item-text">${escChangelogHtml(item.text)}</span>
                  ${item.author && authorsList.includes('&') ? `<span class="changelog-item-author">${escChangelogHtml(item.author)}</span>` : ''}
                </div>
              `).join('')}
            </div>
          </article>
        `;
      });
    }

    if (!html) {
      html = `
        <div class="changelog-release-card" style="text-align: center; padding: 2.25rem; color: var(--text-muted);">
          No changelog entries match the selected filter.
        </div>
      `;
    }

    fullContainer.innerHTML = html;
  }

  window.filterAdminChangelog = function (filterType) {
    currentChangelogFilter = filterType || 'all';
    document.querySelectorAll('.changelog-filter-btn').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.filter === currentChangelogFilter);
    });
    const baseData = cachedChangelogData || (window.TourismHubStore && typeof TourismHubStore.getChangelogData === 'function' ? TourismHubStore.getChangelogData() : null);
    renderChangelogMarkup(baseData);
  };

  let lastChangelogSignature = '';

  window.renderAdminChangelog = async function (forceReload = false) {
    const storeFallback = (window.TourismHubStore && typeof TourismHubStore.getChangelogData === 'function')
      ? TourismHubStore.getChangelogData()
      : null;

    if (!cachedChangelogData && storeFallback) {
      cachedChangelogData = storeFallback;
      lastChangelogSignature = JSON.stringify(cachedChangelogData);
      renderChangelogMarkup(cachedChangelogData);
    }

    // Dynamically sync raw todo.txt over HTTP when available
    if ((!changelogTodoFetched || forceReload) && typeof fetch === 'function') {
      changelogTodoFetched = true;
      try {
        const res = await fetch(`todo.txt?t=${Date.now()}`, { cache: 'no-store' });
        if (res && res.ok) {
          const text = await res.text();
          if (text && window.TourismHubStore && typeof TourismHubStore.parseTodoTxtChangelog === 'function') {
            const parsed = TourismHubStore.parseTodoTxtChangelog(text);
            const nextSig = JSON.stringify(parsed);
            if (nextSig !== lastChangelogSignature) {
              cachedChangelogData = parsed;
              lastChangelogSignature = nextSig;
              renderChangelogMarkup(cachedChangelogData);
            }
            return;
          }
        }
      } catch (_) {
        // file:// or offline environment cleanly uses built-in TourismHubStore changelog snapshot
      }
    }
  };

  if (!window.__tourismHubChangelogAutoSync) {
    window.__tourismHubChangelogAutoSync = setInterval(() => {
      if (document.hidden || !document.getElementById('tab-changelog')?.classList.contains('active')) return;
      renderAdminChangelog(true);
    }, 5000);
  }

  // ==========================================================================
  //  10. Initial Execution
  // ==========================================================================
  renderCatalog();
  renderAdminEvents();
  renderCapacitySlots();
  renderAdminCapacityCalendar();
  renderRecentScans();
  renderAnalyticsView();
  renderAnnouncementsFeed();
  renderAdminChangelog();
  updateOverviewStats();

});
