(function () {
  'use strict';

  let currentAttraction = null;
  let currentGallery = [];
  let currentSlideIndex = 0;

  // Extract requested attraction ID from URL query
  function getRequestedAttractionId() {
    const params = new URLSearchParams(window.location.search);
    return params.get('id') || '';
  }

  function getAttractionNumericPrice(attr) {
    if (!attr) return 0;
    if (window.TourismHubStore && typeof TourismHubStore.parseNumericPriceFromLabel === 'function') {
      return TourismHubStore.parseNumericPriceFromLabel(attr.admission || attr.priceLabel || '', attr.price);
    }
    return (typeof attr.price === 'number' && !isNaN(attr.price)) ? attr.price : 0;
  }

  // --- Leaflet map: attraction pin + nearby HotelEase branch pins ---
  const NEARBY_KM = 3;
  const MAX_NEARBY_HOTELS = 5;
  let leafletMap = null, leafletLayer = null, leafletAttrId = null;

  function mapEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function kmBetween(aLat, aLng, bLat, bLng) {
    const r = Math.PI / 180;
    const dLat = (bLat - aLat) * r, dLng = (bLng - aLng) * r;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLng / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  }

  const GEO_CACHE_KEY = 'tourismhub_geo_cache_v1';
  let activeGeocodeReqId = 0;

  function readGeoCache() {
    try {
      const raw = localStorage.getItem(GEO_CACHE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch (_) {
      return {};
    }
  }

  function writeGeoCache(attrId, lat, lng) {
    if (!attrId || isNaN(lat) || isNaN(lng)) return;
    try {
      const cache = readGeoCache();
      cache[attrId] = { lat, lng };
      localStorage.setItem(GEO_CACHE_KEY, JSON.stringify(cache));
    } catch (_) {}
  }

  function extractCoordsFromMapEmbed(rawStr) {
    const str = String(rawStr || '');
    if (!str) return null;
    // Match Google Maps !3dLAT!4dLNG or @LAT,LNG or q=LAT,LNG
    const m3d = str.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
    if (m3d) return { lat: parseFloat(m3d[1]), lng: parseFloat(m3d[2]) };
    const mAt = str.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (mAt) return { lat: parseFloat(mAt[1]), lng: parseFloat(mAt[2]) };
    const mQ = str.match(/[?&]q=(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)/);
    if (mQ) return { lat: parseFloat(mQ[1]), lng: parseFloat(mQ[2]) };
    return null;
  }

  function resolveSyncCoords(attr) {
    if (!attr) return null;
    const lat = parseFloat(attr.latitude);
    const lng = parseFloat(attr.longitude);
    if (!isNaN(lat) && !isNaN(lng)) return { lat, lng };

    const embedded = extractCoordsFromMapEmbed(attr.rawMapEmbed || attr.mapEmbed || attr.map_embed);
    if (embedded && !isNaN(embedded.lat) && !isNaN(embedded.lng)) return embedded;

    if (attr.id) {
      const cached = readGeoCache()[attr.id];
      if (cached && !isNaN(parseFloat(cached.lat)) && !isNaN(parseFloat(cached.lng))) {
        return { lat: parseFloat(cached.lat), lng: parseFloat(cached.lng) };
      }
    }
    return null;
  }

  // Returns true when the Leaflet map is being shown (attraction has coordinates)
  function renderLeafletMap(attr) {
    const el = document.getElementById('detailsLeafletMap');
    if (!el || !window.L) return false;
    const coords = resolveSyncCoords(attr);
    if (!coords) {
      if (leafletAttrId !== attr.id) {
        el.style.display = 'none';
      }
      return leafletAttrId === attr.id;
    }
    const { lat, lng } = coords;

    el.style.display = 'block';
    if (!leafletMap) {
      leafletMap = L.map(el, { zoomControl: false, scrollWheelZoom: true });
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors', maxZoom: 19
      }).addTo(leafletMap);
    }
    if (leafletLayer) leafletLayer.remove();
    leafletLayer = L.layerGroup().addTo(leafletMap);
    leafletAttrId = attr.id;

    L.marker([lat, lng]).addTo(leafletLayer).bindPopup(`<b>${mapEsc(attr.title)}</b>`);
    window._attractionMapDefaultCenter = [lat, lng];
    leafletMap.setView([lat, lng], 15);
    setTimeout(() => { if (leafletMap) leafletMap.invalidateSize(); }, 50);

    window.resetAttractionMapView = function () {
      if (leafletMap && Array.isArray(window._attractionMapDefaultCenter)) {
        leafletMap.setView(window._attractionMapDefaultCenter, 15, { animate: true });
      }
    };

    const layer = leafletLayer;
    if (window.HotelEaseBranches) {
      HotelEaseBranches.getBranches().then(branches => {
        if (leafletLayer !== layer) return;
        const pts = [[lat, lng]];
        const icon = L.icon({ iconUrl: HotelEaseBranches.logo, iconSize: [44, 44], iconAnchor: [22, 22], popupAnchor: [0, -22] });
        const nearby = branches
          .map(b => {
            const bl = parseFloat(b.latitude), bg = parseFloat(b.longitude);
            if (!Number.isFinite(bl) || !Number.isFinite(bg)) return null;
            const dist = kmBetween(lat, lng, bl, bg);
            return dist <= NEARBY_KM ? { b, bl, bg, dist } : null;
          })
          .filter(Boolean)
          .sort((a, b) => a.dist - b.dist)
          .slice(0, MAX_NEARBY_HOTELS);

        nearby.forEach(({ b, bl, bg, dist }) => {
          L.marker([bl, bg], { icon }).addTo(layer).bindPopup(
            `<b>${mapEsc(b.name)}</b><br>${mapEsc(b.address)}${b.contact ? '<br>' + mapEsc(b.contact) : ''}<br><i>HotelEase branch &bull; ${dist.toFixed(1)} km away</i>`
          );
          pts.push([bl, bg]);
        });
        if (pts.length > 1) leafletMap.fitBounds(pts, { padding: [40, 40], maxZoom: 16 });
      });
    }
    return true;
  }

  async function geocodeAndRenderLeafletMap(attr) {
    if (!attr || !window.L) return;
    const reqToken = ++activeGeocodeReqId;
    const rawTitle = String(attr.title || '').trim();
    const cleanTitle = rawTitle.replace(/\s*[(&•·-].*$/, '').trim();
    const loc = String(attr.location || 'Manila').trim();
    const queries = [
      `${rawTitle}, ${loc}, Philippines`,
      cleanTitle && cleanTitle !== rawTitle ? `${cleanTitle}, ${loc}, Philippines` : null,
      cleanTitle ? `${cleanTitle}, Metro Manila, Philippines` : null,
      `${loc}, Metro Manila, Philippines`
    ].filter(Boolean);

    for (const q of queries) {
      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=ph&q=${encodeURIComponent(q)}`, {
          headers: { 'Accept': 'application/json' }
        });
        if (reqToken !== activeGeocodeReqId) return;
        if (!res.ok) continue;
        const data = await res.json();
        if (reqToken !== activeGeocodeReqId) return;
        if (Array.isArray(data) && data.length > 0 && data[0].lat && data[0].lon) {
          const lat = parseFloat(Number(data[0].lat).toFixed(6));
          const lng = parseFloat(Number(data[0].lon).toFixed(6));
          if (!isNaN(lat) && !isNaN(lng)) {
            writeGeoCache(attr.id, lat, lng);
            attr.latitude = lat;
            attr.longitude = lng;
            if (currentAttraction && currentAttraction.id === attr.id) {
              currentAttraction.latitude = lat;
              currentAttraction.longitude = lng;
              const rendered = renderLeafletMap(currentAttraction);
              const mapIframe = document.getElementById('detailsGoogleMapIframe');
              if (rendered && mapIframe && mapIframe.parentElement) {
                mapIframe.parentElement.style.display = 'none';
              }
            }
            return;
          }
        }
      } catch (_) {}
    }
  }

  function populateAttractionDetailsUI(attr) {    if (!attr) return;
    document.title = `${attr.title} — AttractionEase`;
    const titleEl = document.getElementById('detailsTitle');
    const breadcrumbTitle = document.getElementById('breadcrumbCurrentTitle');
    const topHeading = document.getElementById('topPageHeading');
    if (titleEl) titleEl.textContent = attr.title;
    if (breadcrumbTitle) breadcrumbTitle.textContent = attr.title;
    if (topHeading) topHeading.textContent = attr.title;

    const catEl = document.getElementById('detailsCategory');
    const badgeEl = document.getElementById('detailsBadge');
    if (catEl) catEl.textContent = attr.category || 'Tourist Spot';
    if (badgeEl) {
      const isFeatured = Boolean(attr.featured) || String(attr.badge || '').toLowerCase() === 'featured';
      if (isFeatured) {
        badgeEl.textContent = 'Featured';
        badgeEl.style.display = '';
      } else {
        badgeEl.style.display = 'none';
      }
    }

    const ratingEl = document.getElementById('detailsRating');
    const reviewsEl = document.getElementById('detailsReviews');
    if (ratingEl) ratingEl.textContent = attr.rating || '4.8';
    if (reviewsEl) reviewsEl.textContent = `(${attr.reviews || '1.2k'} verified tourist reviews)`;

    const descEl = document.getElementById('detailsDescription');
    if (descEl) descEl.textContent = attr.description || 'Experience world-class resort amenities and sights with real-time pass issuance and gate verification.';

    const locEl = document.getElementById('detailsLocation');
    const hoursEl = document.getElementById('detailsHours');
    const priceEl = document.getElementById('detailsPrice');
    const numericFee = getAttractionNumericPrice(attr);
    const syncedAdmission = attr.admission || attr.priceLabel || (numericFee > 0 ? `₱${numericFee}` : 'Free Admission');

    if (locEl) locEl.textContent = attr.location || 'Metro Manila';
    if (hoursEl) hoursEl.textContent = attr.operatingHours || '08:00 AM – 06:00 PM';
    if (priceEl) priceEl.textContent = syncedAdmission;

    // Leaflet Interactive Map (Prioritized — No Google Maps Iframe)
    const mapAddrLabel = document.getElementById('detailsMapAddressLabel');
    const mapExtLink = document.getElementById('detailsOpenGoogleMapsLink');

    const usedLeaflet = renderLeafletMap(attr);
    if (!usedLeaflet) {
      // Initialize Leaflet immediately at Metro Manila center while Nominatim resolves exact coordinates
      const el = document.getElementById('detailsLeafletMap');
      if (el && window.L) {
        el.style.display = 'block';
        if (!leafletMap) {
          leafletMap = L.map(el, { zoomControl: false, scrollWheelZoom: true });
          L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors', maxZoom: 19
          }).addTo(leafletMap);
          leafletMap.setView([14.5995, 120.9842], 12);
        }
        setTimeout(() => { if (leafletMap) leafletMap.invalidateSize(); }, 50);
      }
      geocodeAndRenderLeafletMap(attr);
    }
    if (mapAddrLabel) {
      mapAddrLabel.textContent = `${attr.title} · ${attr.location || 'Metro Manila'}, Philippines`;
    }
    if (mapExtLink) {
      const extQuery = encodeURIComponent(`${attr.title}, ${attr.location || 'Manila'}, Philippines`);
      mapExtLink.href = `https://www.openstreetmap.org/search?query=${extQuery}`;
    }
  }

  // Initialize destination data and page UI
  function initDetailsPage() {
    if (!window.TourismHubStore) return;

    const catalog = TourismHubStore.getCatalog();
    if (!catalog || catalog.length === 0) return;

    const reqId = getRequestedAttractionId();
    currentAttraction = catalog.find(a => a.id === reqId) || catalog[0];

    // 1-5. Populate Metadata, Synced Admission Rates & Google Map Embed
    populateAttractionDetailsUI(currentAttraction);

    // Search Input Navigation
    const searchInput = document.getElementById('headerSearchInput');
    if (searchInput && !searchInput.dataset.initialized) {
      searchInput.dataset.initialized = 'true';
      searchInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          const q = encodeURIComponent(this.value.trim());
          if (q) window.location.href = `../pages/attractions.html?search=${q}`;
        }
      });
    }

    // 6. Capacity Meter from Real-Time Store
    updateCapacityUI();

    // 7. Initialize Gallery & Carousel
    initCarousel();

    // 8. Update Favorite Button UI
    updateFavoriteButtonUI();

    window.renderAttractionEvents = function renderAttractionEvents(attractionId) {
      const gridEl = document.getElementById('attractionUpcomingEventsGrid');
      if (!gridEl) return;

      const eventsList = (window.TourismHubStore && typeof TourismHubStore.getEvents === 'function')
        ? TourismHubStore.getEvents(attractionId)
        : [];

      if (!eventsList || eventsList.length === 0) {
        gridEl.innerHTML = `
              <div style="grid-column: 1 / -1; background: var(--bg-card); border: 1px dashed var(--border); border-radius: 14px; padding: 2rem 1.25rem; text-align: center; color: var(--text-muted); font-size: 0.92rem;">
                No upcoming events scheduled for this attraction.
              </div>
            `;
        return;
      }

      const esc = (str) => String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

      function splitScheduleAndTime(ev) {
        const raw = String(ev.operatingHours || '').trim();
        if (raw.includes('·')) {
          const parts = raw.split('·').map(s => s.trim());
          return { schedule: ev.eventDate || parts[0] || 'TBA', time: parts[1] || 'TBA' };
        }
        return { schedule: ev.eventDate || 'TBA', time: raw || 'TBA' };
      }

      gridEl.innerHTML = eventsList.map(ev => {
        const img = (Array.isArray(ev.images) && ev.images[0]) || ev.image || '../assets/no-image.svg';
        const { schedule, time } = splitScheduleAndTime(ev);
        const eventUrl = `../pages/event-details.html?id=${encodeURIComponent(ev.id)}`;
        return `
              <article class="event-catalog-banner" onclick="window.location.href='${eventUrl}'" style="cursor: pointer;">
                <img src="${esc(img)}" alt="${esc(ev.title)}" class="event-catalog-banner-img" referrerpolicy="no-referrer" onerror="this.src='../assets/no-image.svg'">
                <div class="event-catalog-banner-scrim"></div>
                <div class="event-catalog-banner-content">
                  <div style="font-size: 0.84rem; font-weight: 700; color: #5eead4; text-shadow: 0 1px 4px rgba(0, 0, 0, 0.8); margin-bottom: 0.3rem;">${esc(ev.location || 'Featured Venue')} &bull; ${esc(schedule)} &bull; ${esc(time)}</div>
                  <h3 style="margin: 0 0 0.4rem; font-size: 1.35rem; font-weight: 800; line-height: 1.25; color: #ffffff; text-shadow: 0 1px 6px rgba(0, 0, 0, 0.65);">${esc(ev.title)}</h3>
                  <p style="margin: 0 0 0.9rem; font-size: 0.88rem; color: rgba(255, 255, 255, 0.92); line-height: 1.45; max-width: 680px;">${esc((ev.description || 'Special scheduled event at this attraction.').slice(0, 140))}${(ev.description || '').length > 140 ? '...' : ''}</p>
                  <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                    <a href="${eventUrl}" onclick="event.stopPropagation();" class="btn-primary-blue" style="text-decoration: none; font-size: 0.84rem; padding: 0.52rem 1.1rem; border-radius: 999px;">View Event Details</a>
                  </div>
                </div>
              </article>
            `;
      }).join('');
    };

    // 9. Render Upcoming Events & Other Locations Grid
    if (currentAttraction && currentAttraction.id) {
      window.renderAttractionEvents(currentAttraction.id);
    }
    renderOtherLocations(catalog);
    const itinTxtEl = document.getElementById('detailsItineraryBtnText');
    const itinBtnEl = document.getElementById('detailsItineraryBtn');
    if (itinTxtEl && window.TourismHubStore && typeof TourismHubStore.isInItinerary === 'function') {
      const inItin = TourismHubStore.isInItinerary(currentAttraction.id);
      itinTxtEl.textContent = inItin ? 'In My Itinerary ✓' : 'Add to Itinerary';
      if (itinBtnEl) itinBtnEl.style.background = inItin ? '#10b981' : 'var(--primary, #0f766e)';
    }

    // 10. Fetch latest pictures & details directly from Supabase Storage bucket & catalog
    syncAttractionFromSupabase();

    // Set default visit date in booking modal to today
    const dateInput = document.getElementById('bookingPassDate');
    if (dateInput && !dateInput.value) {
      const today = new Date().toISOString().split('T')[0];
      dateInput.value = today;
      dateInput.min = today;
    }

    // Auto-fill visitor name if signed in
    const nameInput = document.getElementById('bookingPrimaryGuestName');
    const activeUser = TourismHubStore.getClientAuth() || TourismHubStore.getAdminAuth();
    if (nameInput && activeUser && activeUser.name) {
      nameInput.value = activeUser.name;
    }
  }

  // Compute and update live capacity
  function updateCapacityUI() {
    if (!currentAttraction || !window.TourismHubStore) return;
    const capacityData = TourismHubStore.getCapacityData();
    const slots = capacityData[currentAttraction.id] || [];

    let booked = 0;
    let max = currentAttraction.capacityPerSlot || 100;

    if (slots.length > 0) {
      booked = slots.reduce((acc, s) => acc + (s.booked || 0), 0);
      max = slots.reduce((acc, s) => acc + (s.max || 0), 0) || max;
    }

    const percentage = max > 0 ? Math.min(100, Math.round((booked / max) * 100)) : 0;
    const bookedEl = document.getElementById('detailsCapacityBooked');
    const maxEl = document.getElementById('detailsCapacityMax');
    const pctEl = document.getElementById('detailsCapacityPercent');
    const fillEl = document.getElementById('detailsCapacityFill');

    if (bookedEl) bookedEl.textContent = booked.toLocaleString();
    if (maxEl) maxEl.textContent = max.toLocaleString();
    if (pctEl) pctEl.textContent = `${percentage}% Capacity`;
    if (fillEl) {
      fillEl.style.width = `${percentage}%`;
      fillEl.className = 'details-capacity-meter-fill ' + (percentage >= 100 ? 'full' : (percentage >= 80 ? 'moderate' : 'normal'));
    }
  }

  // Fetch fresh attraction data & pictures directly from Supabase (skipped when cache is fresh)
  async function syncAttractionFromSupabase() {
    const reqId = getRequestedAttractionId();
    if (!reqId || !window.TourismHubSupabase || !TourismHubSupabase.isReady()) return;

    const lastSyncTs = parseInt(sessionStorage.getItem('tourismhub_last_sync_ts') || '0', 10);
    const hasPhoto = Boolean(currentAttraction && currentAttraction.image && !String(currentAttraction.image).includes('no-image.svg'));
    if (hasPhoto && (Date.now() - lastSyncTs) < 60 * 1000) {
      return;
    }

    try {
      // 1. Fetch live row from Supabase catalog table
      const liveItem = await TourismHubSupabase.fetchCatalogItem(reqId);
      let bucketPhotos = [];

      // 2. Fetch any files stored directly in the attraction's bucket folder: attractions/{attractionId}/*
      try {
        bucketPhotos = await TourismHubSupabase.fetchAttractionImagesFromBucket(reqId);
      } catch (_) { }

      if (liveItem) {
        // Prioritize catalog image first (1 picture limit), falling back to bucket photos
        const liveImages = (Array.isArray(liveItem.images) ? liveItem.images : (liveItem.image ? [liveItem.image] : []))
          .filter(url => url && typeof url === 'string' && !url.includes('images.unsplash.com/photo-') && !url.includes('../assets/no-image.svg'));
        const combinedImages = [
          ...liveImages,
          ...bucketPhotos
        ]
          .filter((url, idx, self) => url && typeof url === 'string' && self.indexOf(url) === idx && !url.includes('images.unsplash.com/photo-'))
          .slice(0, 1);

        if (combinedImages.length > 0) {
          liveItem.images = combinedImages;
          liveItem.image = combinedImages[0];
        }

        const prevAttr = currentAttraction;
        if (!liveItem.rawMapEmbed && !liveItem.mapEmbed && prevAttr) {
          liveItem.rawMapEmbed = prevAttr.rawMapEmbed || '';
          liveItem.mapEmbed = prevAttr.mapEmbed || '';
        }
        if ((liveItem.latitude == null || isNaN(Number(liveItem.latitude))) && prevAttr && prevAttr.latitude != null) {
          liveItem.latitude = prevAttr.latitude;
          liveItem.longitude = prevAttr.longitude;
        }
        const syncedAdmission = liveItem.admission || liveItem.priceLabel || (prevAttr && prevAttr.admission) || '';
        if (syncedAdmission) {
          liveItem.admission = syncedAdmission;
          liveItem.priceLabel = syncedAdmission;
          liveItem.price = getAttractionNumericPrice(liveItem);
        }

        currentAttraction = liveItem;
        populateAttractionDetailsUI(currentAttraction);
        initCarousel();
        if (typeof window.renderAttractionEvents === 'function') {
          window.renderAttractionEvents(currentAttraction.id);
        }
        updateCapacityUI();
        updateFavoriteButtonUI();
      }
    } catch (err) {
      console.warn('[Details] Supabase sync error:', err);
    }
  }

  // Build gallery pictures for current destination (strictly genuine uploaded images or fallback)
  function initCarousel() {
    if (!currentAttraction) return;

    let rawImages = [];
    if (Array.isArray(currentAttraction.images) && currentAttraction.images.length > 0) {
      rawImages = currentAttraction.images;
    } else if (currentAttraction.image) {
      rawImages = [currentAttraction.image];
    }

    // Purge any mock Unsplash URLs and enforce 1 picture limit
    rawImages = rawImages
      .filter(url => url && typeof url === 'string' && !url.includes('images.unsplash.com/photo-'))
      .slice(0, 1);

    // If no images left, use default "No Image Available" picture
    if (rawImages.length === 0) {
      rawImages = ['../assets/no-image.svg'];
    }

    currentGallery = rawImages.map((url, idx) => ({
      url,
      caption: `${currentAttraction.title}${rawImages.length > 1 ? ` — Photo ${idx + 1}` : ''}`
    }));

    currentSlideIndex = 0;
    renderSlide();
    renderThumbnails();
    updateCarouselControlsVisibility();
  }

  function updateCarouselControlsVisibility() {
    const prevBtn = document.getElementById('carouselPrevBtn');
    const nextBtn = document.getElementById('carouselNextBtn');
    const hasMultiple = currentGallery && currentGallery.length > 1;

    if (prevBtn) prevBtn.style.display = hasMultiple ? 'flex' : 'none';
    if (nextBtn) nextBtn.style.display = hasMultiple ? 'flex' : 'none';
  }

  function renderSlide() {
    if (!currentGallery || currentGallery.length === 0) return;
    const slide = currentGallery[currentSlideIndex];
    const mainImg = document.getElementById('carouselMainImg');
    const captionPill = document.getElementById('carouselCaptionPill');
    const counterEl = document.getElementById('carouselCounter');

    if (mainImg) {
      mainImg.decoding = 'async';
      mainImg.setAttribute('fetchpriority', 'high');
      mainImg.referrerPolicy = 'no-referrer';
      mainImg.onerror = function () {
        this.onerror = null;
        this.src = '../assets/no-image.svg';
        this.style.opacity = '1';
      };
      mainImg.onload = function () {
        mainImg.style.opacity = '1';
      };
      mainImg.style.opacity = '0.75';
      mainImg.src = slide.url || '../assets/no-image.svg';
      mainImg.alt = slide.caption || 'Attraction image';
      if (mainImg.complete) {
        mainImg.style.opacity = '1';
      }
    }

    if (captionPill) {
      captionPill.textContent = currentGallery.length > 1
        ? `${currentAttraction.title} (${currentSlideIndex + 1} of ${currentGallery.length})`
        : `${currentAttraction.title}`;
    }
    if (counterEl) {
      counterEl.textContent = currentGallery.length > 1
        ? `${currentSlideIndex + 1} / ${currentGallery.length} Photos`
        : '1 Photo';
    }

    // Update active thumbnail border and auto-scroll into view
    const thumbs = document.querySelectorAll('.carousel-thumb-btn');
    thumbs.forEach((th, idx) => {
      const isActive = idx === currentSlideIndex;
      th.classList.toggle('active', isActive);
      if (isActive) {
        th.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    });
  }

  function renderThumbnails() {
    const strip = document.getElementById('carouselThumbnails');
    if (!strip) return;

    if (currentGallery.length <= 1) {
      strip.style.display = 'none';
      return;
    }
    strip.style.display = 'flex';

    strip.innerHTML = currentGallery.map((slide, idx) => `
          <button type="button" class="carousel-thumb-btn ${idx === currentSlideIndex ? 'active' : ''}" 
                  data-index="${idx}"
                  onclick="jumpToSlide(${idx})" aria-label="Go to slide ${idx + 1}: ${slide.caption}">
            <img src="${slide.url}" alt="${slide.caption}" loading="lazy" referrerpolicy="no-referrer" onerror="this.src='../assets/no-image.svg'">
          </button>
        `).join('');
  }

  window.jumpToSlide = function (index) {
    if (index >= 0 && index < currentGallery.length) {
      currentSlideIndex = index;
      renderSlide();
    }
  };

  // Prev / Next button handlers
  document.getElementById('carouselPrevBtn')?.addEventListener('click', () => {
    if (currentGallery.length <= 1) return;
    currentSlideIndex = (currentSlideIndex - 1 + currentGallery.length) % currentGallery.length;
    renderSlide();
  });

  document.getElementById('carouselNextBtn')?.addEventListener('click', () => {
    if (currentGallery.length <= 1) return;
    currentSlideIndex = (currentSlideIndex + 1) % currentGallery.length;
    renderSlide();
  });

  // Keyboard navigation support
  document.addEventListener('keydown', (e) => {
    if (currentGallery.length <= 1) return;
    if (e.key === 'ArrowLeft') {
      currentSlideIndex = (currentSlideIndex - 1 + currentGallery.length) % currentGallery.length;
      renderSlide();
    } else if (e.key === 'ArrowRight') {
      currentSlideIndex = (currentSlideIndex + 1) % currentGallery.length;
      renderSlide();
    }
  });

  // Mobile Touch Swipe Navigation
  (function setupTouchSwipe() {
    const viewport = document.getElementById('carouselViewport');
    if (!viewport) return;

    let startX = 0;
    let endX = 0;

    viewport.addEventListener('touchstart', (e) => {
      startX = e.touches[0].clientX;
    }, { passive: true });

    viewport.addEventListener('touchend', (e) => {
      if (currentGallery.length <= 1) return;
      endX = e.changedTouches[0].clientX;
      const diff = startX - endX;
      if (Math.abs(diff) > 40) {
        if (diff > 0) {
          // Swiped left -> Next
          currentSlideIndex = (currentSlideIndex + 1) % currentGallery.length;
        } else {
          // Swiped right -> Prev
          currentSlideIndex = (currentSlideIndex - 1 + currentGallery.length) % currentGallery.length;
        }
        renderSlide();
      }
    }, { passive: true });
  })();

  // Update Favorites Button state
  function updateFavoriteButtonUI() {
    if (!currentAttraction || !window.TourismHubStore) return;
    const isFav = TourismHubStore.isFavorite(currentAttraction.id);
    const btn = document.getElementById('detailsFavoriteBtn');

    if (btn) {
      btn.classList.toggle('active', isFav);
      btn.classList.toggle('saved', isFav);
      btn.setAttribute('title', isFav ? 'Remove from Favorites' : 'Save to Favorites');
      btn.setAttribute('aria-label', isFav ? 'Remove from Favorites' : 'Save to Favorites');
      const svg = btn.querySelector('svg');
      if (svg) svg.setAttribute('fill', isFav ? '#ef4444' : 'none');
    }
  }

  window.toggleDetailsFavorite = function () {
    if (!currentAttraction || !window.TourismHubStore) return;
    const res = TourismHubStore.toggleFavorite(currentAttraction.id);
    updateFavoriteButtonUI();

    if (window.showPortalToast) {
      showPortalToast(res.isFavorite
        ? `Saved "${currentAttraction.title}" to your favorites!`
        : `Removed "${currentAttraction.title}" from favorites.`
      );
    }
  };

  // Render Bottom Section: Other Locations Available (Strictly 4 destinations)
  function renderOtherLocations(catalog) {
    const grid = document.getElementById('otherLocationsGrid');
    if (!grid || !catalog) return;

    // Exclude current attraction & events, shuffle for variety, and display up to 6 locations
    const pool = catalog.filter(a => a && a.id !== currentAttraction.id && a.type !== 'event');
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const others = pool.slice(0, 6);
    if (others.length === 0) {
      grid.innerHTML = '<p style="color: var(--text-muted); grid-column: 1 / -1;">No additional locations available at this moment.</p>';
      return;
    }

    const capacityData = TourismHubStore.getCapacityData();

    grid.classList.add('other-locations-swiper-host');
    const slidesHtml = others.map(item => {
      const isFav = TourismHubStore.isFavorite(item.id);
      const slots = capacityData[item.id] || [];
      let capText = `${item.capacityPerSlot || 100} slots`;
      if (slots.length > 0) {
        const firstSlot = slots[0];
        capText = `${firstSlot.booked} / ${firstSlot.max} Pax`;
      }

      const numericPrice = getAttractionNumericPrice(item);
      const priceStr = item.admission || item.priceLabel || (numericPrice > 0 ? `₱${numericPrice}` : 'Free Admission');
      const safeImg = (item.image && !String(item.image).includes('images.unsplash.com/photo-'))
        ? item.image
        : '../assets/no-image.svg';

      return `
            <div class="swiper-slide">
            <article class="other-loc-card" data-id="${item.id}" style="cursor: pointer;" onclick="if (!event.target.closest('button')) window.location.href='../pages/attraction-details.html?id=${item.id}'">
              <div class="other-loc-media">
                <img src="${safeImg}" alt="${item.title}" class="other-loc-img" loading="lazy" referrerpolicy="no-referrer" onerror="this.src='../assets/no-image.svg'">
                <span class="other-loc-badge ${String(item.badge || item.category || 'Featured').trim().toLowerCase() === 'featured' ? 'featured-pill' : ''}">${item.badge || item.category || 'Featured'}</span>
                <button type="button" class="other-loc-fav-btn ${isFav ? 'saved' : ''}" 
                        title="${isFav ? 'Remove from favorites' : 'Save to favorites'}"
                        onclick="event.stopPropagation(); togglePortalFavorite('${item.id}', '${item.title.replace(/'/g, "\\'")}', this, event)">
                  <i class="bi bi-heart" style="font-size:18px" aria-hidden="true"></i>
                </button>
              </div>

              <div class="other-loc-body">
                <h3 class="other-loc-title">${item.title}</h3>
              </div>
            </article>
            </div>
          `;
    }).join('');

    grid.innerHTML = `
      <div class="swiper other-locations-swiper">
        <div class="swiper-wrapper">${slidesHtml}</div>
      </div>
    `;
    if (window._otherLocSwiper && typeof window._otherLocSwiper.destroy === 'function') {
      window._otherLocSwiper.destroy(true, true);
    }
    if (typeof window.Swiper === 'function') {
      window._otherLocSwiper = new window.Swiper('#otherLocationsGrid .other-locations-swiper', {
        slidesPerView: 'auto',
        spaceBetween: 16,
        grabCursor: true,
        freeMode: true
      });
    }
  }

  // Booking Modal Logic
  let activeBookingTarget = null;

  function populateBookingFeeTiers(targetItem) {
    const groupEl = document.getElementById('bookingFeeTierGroup');
    const selectEl = document.getElementById('bookingFeeTierSelect');
    if (!groupEl || !selectEl) return;
    const tiers = (targetItem && Array.isArray(targetItem.feeTiers) && targetItem.feeTiers.length > 0)
      ? targetItem.feeTiers
      : [{ label: targetItem?.admission || targetItem?.priceLabel || 'Standard Admission', price: getAttractionNumericPrice(targetItem) }];
    selectEl.innerHTML = tiers.map(t =>
      `<option value="${Number(t.price) || 0}">${t.label} — ${Number(t.price) > 0 ? `₱${t.price}` : 'Free'}</option>`
    ).join('');
    groupEl.style.display = 'block';
  }

  window.toggleDetailsItinerary = function () {
    if (!currentAttraction || !window.TourismHubStore || typeof TourismHubStore.toggleItinerary !== 'function') return;
    const res = TourismHubStore.toggleItinerary(currentAttraction.id);
    const txtEl = document.getElementById('detailsItineraryBtnText');
    const btnEl = document.getElementById('detailsItineraryBtn');
    if (txtEl) {
      txtEl.textContent = res.inItinerary ? 'In My Itinerary ✓' : 'Add to Itinerary';
    }
    if (btnEl) {
      btnEl.style.background = res.inItinerary ? '#10b981' : 'var(--primary, #0f766e)';
    }
    if (typeof window.showItineraryBriefModal === 'function') {
      window.showItineraryBriefModal(currentAttraction.title, res.inItinerary);
    } else if (typeof window.showPortalToast === 'function') {
      window.showPortalToast(res.inItinerary ? `Added "${currentAttraction.title}" to your itinerary!` : `Removed "${currentAttraction.title}" from your itinerary.`);
    }
  };

  window.openDetailsBookingModal = function (targetOverride = null) {
    const clientAuth = TourismHubStore.getClientAuth ? TourismHubStore.getClientAuth() : null;
    const adminAuth = TourismHubStore.getAdminAuth ? TourismHubStore.getAdminAuth() : null;

    // Unauthenticated visitor check
    if (!clientAuth && !adminAuth) {
      const returnUrl = encodeURIComponent(`attraction-details.html?id=${currentAttraction ? currentAttraction.id : ''}`);
      window.location.href = `auth/login.html?redirect=${returnUrl}`;
      return;
    }

    activeBookingTarget = targetOverride || currentAttraction;
    const modal = document.getElementById('detailsBookingModal');
    const headingEl = document.getElementById('bookingModalHeading');
    const imgEl = document.getElementById('bookingItemImg');
    const priceEl = document.getElementById('bookingItemPrice');
    const eventDetailsBox = document.getElementById('bookingEventDetailsBox');
    const eventMetaRows = document.getElementById('bookingEventMetaRows');
    const eventDescEl = document.getElementById('bookingEventDescription');

    if (headingEl) {
      headingEl.textContent = targetOverride
        ? `Book Tickets: ${targetOverride.title || 'Event'}`
        : 'Reserve Priority Entry Pass';
    }

    if (eventDetailsBox && eventMetaRows && eventDescEl) {
      if (targetOverride) {
        const rawHours = String(targetOverride.operatingHours || '').trim();
        const parts = rawHours.includes('·') ? rawHours.split('·').map(s => s.trim()) : [targetOverride.eventDate || 'TBA', rawHours || 'TBA'];
        const rawDate = targetOverride.eventDate || parts[0] || '';
        let formattedSched = rawDate || 'TBA';
        if (/^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
          const dObj = new Date(rawDate + 'T00:00:00');
          if (!isNaN(dObj.getTime())) {
            formattedSched = dObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
          }
        }
        const tm = parts[1] || 'TBA';
        eventMetaRows.innerHTML = `
              <div><strong>Schedule:</strong> ${formattedSched}</div>
              <div><strong>Time:</strong> ${tm}</div>
              <div><strong>Location:</strong> ${targetOverride.location || 'Manila'}</div>
            `;
        const maxSlots = Number(targetOverride.capacityPerSlot) || 50;
        const bookedSlots = Math.min(maxSlots, Number(targetOverride.bookedCount || 0));
        const pct = maxSlots > 0 ? Math.round((bookedSlots / maxSlots) * 100) : 0;
        const slotsLabel = document.getElementById('bookingEventSlotsLabel');
        const slotsFill = document.getElementById('bookingEventSlotsFill');
        if (slotsLabel) slotsLabel.textContent = `${maxSlots - bookedSlots} / ${maxSlots} left`;
        if (slotsFill) slotsFill.style.width = `${pct}%`;

        if (eventDescEl) eventDescEl.style.display = 'none';
        eventDetailsBox.style.display = 'block';
      } else {
        eventDetailsBox.style.display = 'none';
      }
    }

    const dateInput = document.getElementById('bookingPassDate');
    if (dateInput) {
      if (targetOverride && targetOverride.eventDate && /^\d{4}-\d{2}-\d{2}$/.test(targetOverride.eventDate)) {
        dateInput.value = targetOverride.eventDate;
        dateInput.min = targetOverride.eventDate;
        dateInput.max = targetOverride.eventDate;
        dateInput.readOnly = true;
      } else {
        dateInput.readOnly = false;
        dateInput.removeAttribute('min');
        dateInput.removeAttribute('max');
      }
    }

    const guestNameInput = document.getElementById('bookingPrimaryGuestName');
    const activeUser = clientAuth || adminAuth;
    if (guestNameInput && activeUser && activeUser.name) {
      guestNameInput.value = activeUser.name;
    }

    populateBookingFeeTiers(activeBookingTarget);
    const unitPrice = getActiveBookingUnitPrice();
    const admissionText = activeBookingTarget.admission || activeBookingTarget.priceLabel || '';

    if (imgEl) { imgEl.src = (Array.isArray(activeBookingTarget.images) && activeBookingTarget.images[0]) || activeBookingTarget.image || '../assets/no-image.svg'; imgEl.referrerPolicy = 'no-referrer'; }
    if (priceEl) priceEl.textContent = admissionText || (unitPrice > 0 ? `₱${unitPrice}` : 'Free (₱0)');

    recalculateBookingTotal();
    if (modal) {
      modal.classList.add('active');
      modal.style.display = 'flex';
    }
  };

  window.openEventBookingModal = function (eventId) {
    if (!window.TourismHubStore || typeof TourismHubStore.getEvents !== 'function') return;
    const events = TourismHubStore.getEvents(currentAttraction ? currentAttraction.id : undefined);
    const ev = events.find(item => item.id === eventId);
    if (ev) {
      window.openDetailsBookingModal(ev);
    }
  };

  window.closeDetailsBookingModal = function () {
    const modal = document.getElementById('detailsBookingModal');
    if (modal) {
      modal.classList.remove('active');
      modal.style.display = 'none';
    }
  };

  function getActiveBookingUnitPrice() {
    const groupEl = document.getElementById('bookingFeeTierGroup');
    const selectEl = document.getElementById('bookingFeeTierSelect');
    if (groupEl && groupEl.style.display !== 'none' && selectEl && selectEl.value !== '') {
      return Math.max(0, parseFloat(selectEl.value) || 0);
    }
    return getAttractionNumericPrice(activeBookingTarget || currentAttraction);
  }

  // Recalculate price in PHP (₱)
  const visitorCountInput = document.getElementById('bookingVisitorCount');
  const feeTierSelectEl = document.getElementById('bookingFeeTierSelect');
  function recalculateBookingTotal() {
    const target = activeBookingTarget || currentAttraction;
    if (!target || !visitorCountInput) return;
    const count = Math.max(1, parseInt(visitorCountInput.value, 10) || 1);
    const unitPrice = getActiveBookingUnitPrice();
    const total = unitPrice * count;
    const priceEl = document.getElementById('bookingItemPrice');
    if (priceEl && feeTierSelectEl && document.getElementById('bookingFeeTierGroup')?.style.display !== 'none') {
      priceEl.textContent = unitPrice > 0 ? `₱${unitPrice}` : 'Free (₱0)';
    }
    const totalEl = document.getElementById('bookingCalculatedTotal');
    if (totalEl) totalEl.textContent = total > 0 ? `₱${total}` : '₱0 (Free)';
  }

  if (visitorCountInput) {
    visitorCountInput.addEventListener('input', recalculateBookingTotal);
  }
  if (feeTierSelectEl) {
    feeTierSelectEl.addEventListener('change', recalculateBookingTotal);
  }

  // Handle Pass Reservation Submission
  const bookingForm = document.getElementById('detailsPassBookingForm');
  if (bookingForm) {
    bookingForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!currentAttraction || !window.TourismHubStore) return;

      const activeUser = TourismHubStore.getClientAuth() || TourismHubStore.getAdminAuth();
      const count = parseInt(document.getElementById('bookingVisitorCount')?.value, 10) || 1;
      const guestName = document.getElementById('bookingPrimaryGuestName')?.value || activeUser?.name || 'Tourist Guest';
      const visitDate = document.getElementById('bookingPassDate')?.value || new Date().toISOString().split('T')[0];
      const unitPrice = getAttractionNumericPrice(currentAttraction);
      const totalAmount = unitPrice * count;

      // Generate verified pass reference code
      const randDigits = Math.floor(1000 + Math.random() * 9000);
      const codeSuffix = (currentAttraction.type || 'VIS').substring(0, 3).toUpperCase();
      const passCode = `PASS-${randDigits}-${codeSuffix}`;

      const newPass = {
        code: passCode,
        visitorName: guestName,
        visitorEmail: activeUser?.email || `${guestName.toLowerCase().replace(/\s+/g, '.')}@traveler.ph`,
        bookedByEmail: activeUser?.email || '',
        userId: activeUser?.id || null,
        bookedByUserId: activeUser?.id || null,
        partySize: count,
        attractionId: currentAttraction.id,
        attraction: currentAttraction.title,
        slot: '09:00 AM - 12:00 PM',
        passType: 'Standard Tourist Pass',
        status: 'valid',
        amount: `₱${totalAmount}.00`,
        validDate: visitDate
      };

      TourismHubStore.addPass(newPass);
      closeDetailsBookingModal();
      updateCapacityUI();

      if (window.showPortalToast) {
        showPortalToast(`Pass ${passCode} confirmed! Saved under your account.`);
      }
    });
  }

  // Notifications Modal Trigger (Bell icon)
  window.openNotificationsModal = function () {
    const modal = document.getElementById('notificationsModal');
    const notifBody = document.getElementById('notificationsModalBody');
    if (!modal || !window.TourismHubStore) return;

    const announcements = TourismHubStore.getAnnouncements();
    if (notifBody) {
      if (announcements.length === 0) {
        notifBody.innerHTML = '<p style="text-align: center; color: var(--text-muted); padding: 2rem;">No active broadcasts at this time.</p>';
      } else {
        const recent = announcements.slice(0, 4);
        notifBody.innerHTML = `
              <div style="display: flex; flex-direction: column; gap: 0.85rem;">
                ${recent.map(a => `
                  <div style="display: flex; gap: 0.85rem; padding: 0.85rem; background: ${a.priority === 'urgent' ? '#fef2f2' : 'var(--bg-page)'}; border: 1px solid ${a.priority === 'urgent' ? '#fecaca' : 'var(--border)'}; border-radius: var(--radius-sm);">
                    <div style="width: 36px; height: 36px; border-radius: 99px; background: ${a.priority === 'urgent' ? '#ef4444' : '#0f766e'}; color: #fff; display: flex; align-items: center; justify-content: center; flex-shrink: 0;">
                      <i class="bi bi-geo-alt-fill" style="font-size:18px" aria-hidden="true"></i>
                    </div>
                    <div style="flex: 1;">
                      <div style="display: flex; justify-content: space-between; align-items: baseline;">
                        <span style="font-weight: 700; font-size: 0.92rem; color: ${a.priority === 'urgent' ? '#b91c1c' : 'var(--text-main)'};">${a.title}</span>
                        <span style="font-size: 0.72rem; color: var(--text-light);">${a.timestamp || 'Recent'}</span>
                      </div>
                      <div style="font-size: 0.82rem; color: var(--text-muted); margin-top: 2px;">${a.text}</div>
                    </div>
                  </div>
                `).join('')}
              </div>
              <div style="margin-top: 1.15rem; padding-top: 0.9rem; border-top: 1px solid var(--border); display: flex; justify-content: flex-end;">
                <a href="../pages/notifications.html" class="btn-primary-blue" style="text-decoration: none; display: inline-flex; align-items: center; gap: 0.5rem; padding: 0.65rem 1.25rem; font-weight: 700; font-size: 0.88rem; border-radius: var(--radius-sm);">
                  <span>See More Notifications</span>
                  <i class="bi bi-chevron-right" style="font-size:16px" aria-hidden="true"></i>
                </a>
              </div>
            `;
      }
    }
    modal.classList.add('active');
    modal.style.display = 'flex';
  };

  window.closeNotificationsModal = function () {
    const modal = document.getElementById('notificationsModal');
    if (modal) {
      modal.classList.remove('active');
      modal.style.display = 'none';
    }
  };

  // Close modals when clicking overlay background
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.classList.remove('active');
        overlay.style.display = 'none';
      }
    });
  });

  // Multi-tab real-time sync listener (Live catalog, events & bucket image updates)
  if (window.TourismHubStore && typeof TourismHubStore.onSync === 'function') {
    TourismHubStore.onSync(() => {
      const catalog = TourismHubStore.getCatalog();
      const reqId = getRequestedAttractionId();
      const updated = catalog.find(a => a.id === reqId);
      if (updated) {
        currentAttraction = updated;
        populateAttractionDetailsUI(currentAttraction);
        initCarousel();
      }
      if (typeof window.renderAttractionEvents === 'function') {
        window.renderAttractionEvents((currentAttraction && currentAttraction.id) || reqId);
      }
      updateCapacityUI();
      updateFavoriteButtonUI();
    });
  }

  // Live Search Dropdown on Attraction Details Topbar
  function initDetailsSearchDropdown() {
    const searchInput = document.getElementById('headerSearchInput');
    const dropdown = document.getElementById('detailsSearchDropdown');
    if (!searchInput || !dropdown) return;

    function escHtml(str) {
      return String(str || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    function renderDetailsSearchDropdown(rawQuery) {
      const query = String(rawQuery || '').trim().toLowerCase();
      const catalog = (window.TourismHubStore && typeof TourismHubStore.getCatalog === 'function')
        ? TourismHubStore.getCatalog()
        : [];

      const matches = query
        ? catalog.filter(item => {
            const name = String(item.title || item.name || '').toLowerCase();
            const loc = String(item.location || '').toLowerCase();
            const cat = String(item.category || '').toLowerCase();
            const type = String(item.type || '').toLowerCase();
            return name.includes(query) || loc.includes(query) || cat.includes(query) || type.includes(query);
          })
        : catalog;

      const topMatches = matches.slice(0, 8);
      if (!topMatches.length) {
        dropdown.innerHTML = `<div style="padding: 0.9rem 1rem; font-size: 0.85rem; color: var(--text-muted); text-align: center;">No attractions or events match "${escHtml(rawQuery)}"</div>`;
        dropdown.classList.add('open');
        return;
      }

      dropdown.innerHTML = topMatches.map(item => {
        const thumb = (item.images && item.images[0]) || item.image || '../assets/no-image.svg';
        const title = item.title || item.name || 'Untitled';
        const isEvent = String(item.type || '').toLowerCase() === 'event';
        const badgeText = isEvent ? 'Event' : (item.category || 'Attraction');
        return `
          <a href="../pages/attraction-details.html?id=${encodeURIComponent(item.id)}" class="hero-search-result-item" role="option">
            <img src="${thumb}" alt="${escHtml(title)}" class="hero-search-result-thumb" referrerpolicy="no-referrer" onerror="this.src='../assets/no-image.svg'">
            <div class="hero-search-result-meta">
              <div class="hero-search-result-title">${escHtml(title)}</div>
              <div class="hero-search-result-sub">${escHtml(item.location || 'Philippines')}</div>
            </div>
            <span class="hero-search-result-badge">${escHtml(badgeText)}</span>
          </a>
        `;
      }).join('');
      dropdown.classList.add('open');
    }

    const mobileToggle = document.getElementById('mobileDetailsSearchToggle');
    const searchWrap = document.getElementById('detailsTopbarSearchWrap');

    if (mobileToggle && searchWrap) {
      mobileToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        const isOpen = searchWrap.classList.toggle('open');
        if (isOpen) {
          searchInput.focus();
          renderDetailsSearchDropdown(searchInput.value);
        } else {
          dropdown.classList.remove('open');
        }
      });
    }

    searchInput.addEventListener('focus', () => renderDetailsSearchDropdown(searchInput.value));
    searchInput.addEventListener('input', () => renderDetailsSearchDropdown(searchInput.value));
    searchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        dropdown.classList.remove('open');
        if (searchWrap) searchWrap.classList.remove('open');
        searchInput.blur();
      }
    });

    document.addEventListener('click', (e) => {
      const clickedToggle = mobileToggle && mobileToggle.contains(e.target);
      const clickedWrap = searchWrap && searchWrap.contains(e.target);
      if (!searchInput.contains(e.target) && !dropdown.contains(e.target) && !clickedToggle) {
        dropdown.classList.remove('open');
        if (searchWrap && !clickedWrap) {
          searchWrap.classList.remove('open');
        }
      }
    });
  }

  // Initialize on DOM Ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      initDetailsPage();
      initDetailsSearchDropdown();
    });
  } else {
    initDetailsPage();
    initDetailsSearchDropdown();
  }
})();
