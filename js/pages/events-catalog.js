(function () {
  let activeFilter = 'all';
  let activeLocation = 'all';
  let activeSort = 'soonest';
  let searchQuery = '';

  function esc(str) {
    return String(str || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function getAllEvents() {
    if (window.TourismHubStore && typeof TourismHubStore.getEvents === 'function') {
      return TourismHubStore.getEvents();
    }
    return [];
  }

  function formatEventDate(ev) {
    if (ev.date) {
      const d = new Date(ev.date + 'T00:00:00');
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
      }
      return ev.date;
    }
    return ev.operatingHours || 'Scheduled Event';
  }

  function filterAndSortEvents(events) {
    const q = searchQuery.trim().toLowerCase();
    const todayIso = new Date().toISOString().slice(0, 10);

    let list = events.filter(ev => {
      if (q) {
        const hay = `${ev.title || ''} ${ev.attractionTitle || ''} ${ev.location || ''} ${ev.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (activeLocation !== 'all') {
        const loc = String(ev.location || '').toLowerCase();
        if (!loc.includes(activeLocation.toLowerCase())) return false;
      }
      if (activeFilter === 'free') {
        const adm = String(ev.admission || 'Free').toLowerCase();
        if (!adm.includes('free') && adm !== '0' && adm !== '₱0') return false;
      } else if (activeFilter === 'upcoming') {
        if (ev.date && ev.date < todayIso) return false;
      }
      return true;
    });

    if (activeSort === 'soonest') {
      list.sort((a, b) => String(a.date || '9999-99-99').localeCompare(String(b.date || '9999-99-99')));
    } else if (activeSort === 'capacity') {
      list.sort((a, b) => (Number(b.capacityPerSlot) || 0) - (Number(a.capacityPerSlot) || 0));
    } else {
      list.reverse();
    }
    return list;
  }

  function renderEventsCatalog() {
    const grid = document.getElementById('eventsCatalogGrid');
    const countEl = document.getElementById('eventsCatalogCount');
    if (!grid) return;

    const allEvents = getAllEvents();
    if (!allEvents.length && !window.__eventsDirectFetchTried && window.TourismHubSupabase && typeof TourismHubSupabase.fetchEvents === 'function' && TourismHubSupabase.isReady()) {
      window.__eventsDirectFetchTried = true;
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 2.5rem 1.5rem; color: var(--text-muted); font-size: 0.9rem;">
          Loading events...
        </div>
      `;
      TourismHubSupabase.fetchEvents().then(evList => {
        if (Array.isArray(evList) && evList.length > 0 && window.TourismHubStore && typeof TourismHubStore.saveEvents === 'function') {
          TourismHubStore.saveEvents(evList);
        }
        renderEventsCatalog();
      });
      return;
    }

    const events = filterAndSortEvents(allEvents);

    if (!events.length) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 3rem 1.5rem; background: var(--bg-card); border: 1px solid var(--border); border-radius: 16px;">
          <h3 style="margin: 0 0 0.5rem; color: var(--text-main);">No events found</h3>
          <p style="margin: 0 0 1rem; color: var(--text-muted); font-size: 0.9rem;">Try adjusting your search or filter criteria.</p>
          <button type="button" class="btn-outline-sm" onclick="window.resetEventsCatalogFilters()">Reset Filters</button>
        </div>
      `;
      return;
    }

    grid.innerHTML = events.map(ev => {
      const thumb = (ev.images && ev.images[0]) || ev.image || '../assets/no-image.svg';
      const dateStr = formatEventDate(ev);
      const timeStr = ev.operatingHours || 'All Day';
      const venue = ev.attractionTitle || ev.location || 'Featured Venue';
      const admission = ev.admission || 'Free Entry';
      const cap = Number(ev.capacityPerSlot) || 100;
      const booked = Number(ev.bookedCount) || 0;
      const fillPct = Math.min(100, Math.round((booked / Math.max(1, cap)) * 100));

      const evUrl = `../pages/event-details.html?id=${encodeURIComponent(ev.id)}`;
      const inItin = (window.TourismHubStore && typeof TourismHubStore.getItinerary === 'function')
        ? TourismHubStore.getItinerary().includes(ev.id)
        : false;
      const scheduleMeta = (timeStr && dateStr && timeStr.toLowerCase().includes(dateStr.toLowerCase()))
        ? timeStr
        : (dateStr && timeStr && dateStr !== timeStr ? `${dateStr} · ${timeStr}` : (timeStr || dateStr || 'TBA'));
      const isTbaCap = ev.status === 'tba' || cap <= 0;
      const remaining = Math.max(0, cap - booked);
      const slotsText = isTbaCap ? 'Slots: TBA' : `${remaining.toLocaleString()} / ${cap.toLocaleString()} slots left`;
      const locLabel = ev.location && venue.toLowerCase() !== String(ev.location).toLowerCase()
        ? `${venue} (${ev.location})`
        : venue;

      return `
        <article class="event-catalog-banner" onclick="window.location.href='${evUrl}'" style="cursor: pointer;">
          <img src="${thumb}" alt="${esc(ev.title)}" class="event-catalog-banner-img" loading="lazy" decoding="async" onerror="this.src='../assets/no-image.svg'">
          <div class="event-catalog-banner-scrim"></div>
          <div class="event-catalog-banner-content event-banner-bottom-bar">
            <div style="min-width: 0; flex: 1;">
              <div style="font-size: 0.82rem; font-weight: 700; color: #5eead4; text-shadow: 0 2px 6px rgba(0, 0, 0, 0.85); margin-bottom: 0.3rem;">${esc(locLabel)} &bull; ${esc(scheduleMeta)}</div>
              <h3 style="margin: 0 0 0.3rem; font-size: clamp(1.15rem, 3.2vw, 1.45rem); font-weight: 800; line-height: 1.22; color: #ffffff; text-shadow: 0 2px 8px rgba(0, 0, 0, 0.8);">${esc(ev.title)}</h3>
              <p style="margin: 0; font-size: 0.84rem; color: rgba(255, 255, 255, 0.92); line-height: 1.45; max-width: 660px; text-shadow: 0 1px 6px rgba(0, 0, 0, 0.85); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">
                ${esc(ev.description || 'Join this special scheduled tourism event.')}
              </p>
            </div>
            <div style="flex-shrink: 0; display: flex; align-items: center;">
              <a href="${evUrl}" onclick="event.stopPropagation();" class="btn-primary-blue" style="text-decoration: none; font-size: 0.82rem; padding: 0.58rem 1.2rem; border-radius: 999px; white-space: nowrap; box-shadow: 0 6px 18px rgba(0, 0, 0, 0.32);">
                <span>View Details</span>
                <i class="bi bi-arrow-right" style="font-size: 14px;" aria-hidden="true"></i>
              </a>
            </div>
          </div>
        </article>
      `;
    }).join('');
  }

  function initEventsSearchInput() {
    const input = document.getElementById('eventsSearchInput');
    if (!input) return;
    input.addEventListener('input', () => {
      searchQuery = input.value;
      renderEventsCatalog();
    });
  }

  window.resetEventsCatalogFilters = function () {
    activeFilter = 'all';
    activeLocation = 'all';
    activeSort = 'soonest';
    searchQuery = '';
    const locSel = document.getElementById('eventsLocationFilter');
    if (locSel) locSel.value = 'all';
    const input = document.getElementById('eventsSearchInput');
    if (input) input.value = '';
    const sortEl = document.getElementById('eventsSortSelect');
    if (sortEl) sortEl.value = 'soonest';
    document.querySelectorAll('#eventsFilterTabs .portal-filter-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.eventFilter === 'all');
    });
    renderEventsCatalog();
  };

  window.addEventVenueToItinerary = function (eventId, eventTitle, btnEl) {
    if (!window.TourismHubStore) return;
    let added = true;
    if (typeof TourismHubStore.toggleItinerary === 'function') {
      const res = TourismHubStore.toggleItinerary(eventId);
      added = Boolean(res && res.inItinerary);
    } else if (typeof TourismHubStore.addToItinerary === 'function') {
      TourismHubStore.addToItinerary(eventId);
    }
    if (btnEl) {
      btnEl.textContent = added ? '✓ Added to Itinerary' : '+ Itinerary';
      btnEl.style.background = added ? '#0f766e' : 'rgba(15,23,42,0.55)';
      btnEl.style.borderColor = added ? '#0f766e' : 'rgba(255,255,255,0.35)';
    }
    if (window.showPortalToast) {
      showPortalToast(added ? `Added "${eventTitle}" to My Itinerary!` : `Removed "${eventTitle}" from My Itinerary.`);
    }
  };

  function init() {
    document.querySelectorAll('#eventsFilterTabs .portal-filter-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#eventsFilterTabs .portal-filter-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeFilter = btn.dataset.eventFilter || 'all';
        renderEventsCatalog();
      });
    });

    const locSel = document.getElementById('eventsLocationFilter');
    if (locSel) {
      locSel.addEventListener('change', () => {
        activeLocation = locSel.value || 'all';
        renderEventsCatalog();
      });
    }

    const sortEl = document.getElementById('eventsSortSelect');
    if (sortEl) {
      sortEl.addEventListener('change', () => {
        activeSort = sortEl.value;
        renderEventsCatalog();
      });
    }

    initEventsSearchInput();
    renderEventsCatalog();

    // Re-render live whenever Supabase finishes syncing or local store updates events
    window.addEventListener('supabaseSyncComplete', renderEventsCatalog);
    if (window.TourismHubStore && typeof TourismHubStore.subscribe === 'function') {
      TourismHubStore.subscribe((key) => {
        if (!key || key.includes('events')) renderEventsCatalog();
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
