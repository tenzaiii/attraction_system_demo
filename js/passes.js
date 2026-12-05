(function () {
  let activeStatusFilter = 'all';

  function esc(str) {
    return String(str || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function getActiveUser() {
    if (!window.TourismHubStore) return null;
    return (typeof TourismHubStore.getAdminAuth === 'function' && TourismHubStore.getAdminAuth()) ||
      (typeof TourismHubStore.getClientAuth === 'function' && TourismHubStore.getClientAuth()) ||
      null;
  }

  function renderMyPasses() {
    const grid = document.getElementById('myQrPassesGrid');
    const countAllEl = document.getElementById('countAllPasses');
    if (!grid) return;

    const user = getActiveUser();
    if (!user) {
      if (countAllEl) countAllEl.textContent = '0';
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 3rem 1.5rem; background: var(--bg-card); border: 1px dashed var(--border); border-radius: 16px;">
          <h3 style="margin: 0 0 0.5rem; font-size: 1.15rem; font-weight: 800; color: var(--text-main);">Sign In to View Your QR Passes</h3>
          <p style="margin: 0 auto 1.25rem; max-width: 420px; font-size: 0.88rem; color: var(--text-muted);">Log in to your AttractionEase account to access, enlarge, download, or manage your digital QR passes.</p>
          <a href="login.html?redirect=passes.html" class="btn-primary-blue" style="display: inline-flex; text-decoration: none; border-radius: 999px; padding: 0.65rem 1.4rem;">Sign In</a>
        </div>
      `;
      return;
    }

    const allPasses = (window.TourismHubStore && typeof TourismHubStore.getUserPasses === 'function')
      ? TourismHubStore.getUserPasses(user)
      : [];

    if (countAllEl) countAllEl.textContent = String(allPasses.length);

    const filtered = activeStatusFilter === 'all'
      ? allPasses
      : allPasses.filter(p => String(p.status || 'valid').toLowerCase() === activeStatusFilter);

    if (!filtered.length) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 3rem 1.5rem; background: var(--bg-card); border: 1px dashed var(--border); border-radius: 16px;">
          <h3 style="margin: 0 0 0.5rem; font-size: 1.1rem; font-weight: 800; color: var(--text-main);">No QR Passes Found</h3>
          <p style="margin: 0 auto 1.25rem; max-width: 420px; font-size: 0.88rem; color: var(--text-muted);">Browse upcoming events or attractions to book a digital QR pass.</p>
          <a href="attractions.html?mode=events" class="btn-primary-blue" style="display: inline-flex; text-decoration: none; border-radius: 999px; padding: 0.6rem 1.25rem;">Browse Upcoming Events</a>
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered.map(p => {
      const safeAttr = String(p.attraction || 'Event Pass').replace(/'/g, "\\'");
      const safeVisitor = String(p.visitorName || p.touristName || user.name || 'Tourist').replace(/'/g, "\\'");
      const status = String(p.status || 'valid').toLowerCase();
      const badgeClass = status === 'valid' ? 'green' : (status === 'checked_in' ? 'blue' : 'pink');
      const canCancel = status !== 'cancelled' && status !== 'checked_in';

      const safeDate = String(p.validDate || 'Today').replace(/'/g, "\\'");
      const safeSlot = String(p.slot || 'Standard Access').replace(/'/g, "\\'");
      const safeParty = String(p.partySize || 1);
      const safeType = String(p.passType || 'Standard Pass').replace(/'/g, "\\'");

      return `
        <div class="profile-pass-item" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: 14px; padding: 1.15rem; display: flex; flex-direction: column; gap: 0.9rem;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 0.75rem;">
            <div style="min-width: 0;">
              <div style="font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--primary, #0284c7);">${esc(p.passType || 'Standard Pass')}</div>
              <h4 style="font-size: 1.05rem; font-weight: 800; color: var(--text-main); margin: 0.2rem 0 0; line-height: 1.25;">${esc(p.attraction || 'Tourism Pass')}</h4>
            </div>
            <span class="portal-pill-badge ${badgeClass}" style="flex-shrink: 0;">${esc(status.replace('_', ' ').toUpperCase())}</span>
          </div>

          <div onclick="window.openQrZoomModal('${esc(p.code)}', '${safeAttr}', '${safeVisitor}', '${safeDate}', '${safeSlot}', '${safeParty}', '${safeType}')" title="Click to view QR & pass details" style="display: flex; flex-direction: column; align-items: center; gap: 0.5rem; padding: 1rem; background: var(--bg-subtle, var(--bg-page)); border: 1px solid var(--border); border-radius: 12px; cursor: zoom-in;">
            <div style="background: #ffffff; padding: 8px; border-radius: 10px; border: 1px solid var(--border);">
              <img src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=6&data=${encodeURIComponent(p.code)}" alt="QR ${esc(p.code)}" width="120" height="120" style="display: block;" />
            </div>
            <strong style="color: var(--primary, #0284c7); font-family: var(--font-mono, 'Space Mono', monospace); font-size: 0.92rem; letter-spacing: 0.04em;">${esc(p.code)}</strong>
            <span style="font-size: 0.75rem; color: var(--text-muted);">Tap QR or Zoom for full pass details</span>
          </div>

          <div style="display: flex; gap: 0.5rem; align-items: stretch;">
            <button type="button" onclick="window.openQrZoomModal('${esc(p.code)}', '${safeAttr}', '${safeVisitor}', '${safeDate}', '${safeSlot}', '${safeParty}', '${safeType}')" style="flex: 1; min-width: 0; padding: 0.55rem 0.65rem; background: var(--bg-page); border: 1px solid var(--border); border-radius: 8px; font-weight: 700; font-size: 0.8rem; color: var(--text-main); cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 0.35rem; white-space: nowrap;">
              <i class="bi bi-zoom-in"></i><span>Zoom</span>
            </button>
            <button type="button" onclick="window.downloadPassQr('${esc(p.code)}', '${safeAttr}')" class="btn-primary-blue" style="flex: 1; min-width: 0; padding: 0.55rem 0.65rem; border: none; border-radius: 8px; font-weight: 700; font-size: 0.8rem; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 0.35rem; white-space: nowrap;">
              <i class="bi bi-download"></i><span>Download</span>
            </button>
            ${canCancel ? `<button type="button" onclick="window.cancelUserPass('${esc(p.code)}')" title="Cancel Pass" aria-label="Cancel Pass" style="flex: 0 0 38px; width: 38px; padding: 0; background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.35); border-radius: 8px; color: #ef4444; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; font-size: 0.95rem;"><i class="bi bi-trash3"></i></button>` : ''}
          </div>
        </div>
      `;
    }).join('');
  }

  window.openQrZoomModal = function (code, attraction, visitor, date, slot, party, passType) {
    const modal = document.getElementById('qrZoomModal');
    if (!modal) return;
    document.getElementById('zoomModalTitle').textContent = attraction || 'Digital QR Pass';
    document.getElementById('zoomModalQrImg').src = `https://api.qrserver.com/v1/create-qr-code/?size=320x320&margin=10&data=${encodeURIComponent(code)}`;
    document.getElementById('zoomModalCode').textContent = code;
    document.getElementById('zoomModalVisitor').textContent = visitor ? `Guest: ${visitor}` : '';
    const detailsEl = document.getElementById('zoomModalDetails');
    if (detailsEl) {
      detailsEl.innerHTML = `
        <div><span style="color: var(--text-muted); font-size: 0.72rem; display: block;"><i class="bi bi-ticket-perforated"></i> Pass Type</span><strong style="color: var(--text-main);">${esc(passType || 'Standard Pass')}</strong></div>
        <div><span style="color: var(--text-muted); font-size: 0.72rem; display: block;"><i class="bi bi-people"></i> Guests</span><strong style="color: var(--text-main);">${esc(party || 1)} Guest(s)</strong></div>
        <div><span style="color: var(--text-muted); font-size: 0.72rem; display: block;"><i class="bi bi-calendar3"></i> Date</span><strong style="color: var(--text-main);">${esc(date || 'Today')}</strong></div>
        <div><span style="color: var(--text-muted); font-size: 0.72rem; display: block;"><i class="bi bi-clock"></i> Time Slot</span><strong style="color: var(--text-main);">${esc(slot || 'Standard Access')}</strong></div>
      `;
    }
    modal.classList.add('active');
    modal.style.display = 'flex';
  };

  window.closeQrZoomModal = function () {
    const modal = document.getElementById('qrZoomModal');
    if (modal) {
      modal.classList.remove('active');
      modal.style.display = 'none';
    }
  };

  window.downloadPassQr = function (code, attraction) {
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&margin=12&data=${encodeURIComponent(code)}`;
    fetch(qrUrl)
      .then(res => res.blob())
      .then(blob => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `${code}-${String(attraction || 'pass').replace(/[^a-z0-9]+/gi, '_')}.png`;
        document.body.appendChild(a);
        a.click();
        a.remove();
      })
      .catch(() => window.open(qrUrl, '_blank'));
  };

  window.cancelUserPass = async function (code) {
    if (!window.TourismHubStore || typeof TourismHubStore.cancelPass !== 'function') return;
    const ok = window.TourismHubDialog
      ? await TourismHubDialog.confirm(`Are you sure you want to cancel pass ${code}?`, { title: 'Cancel Pass', confirmText: 'Cancel Pass', danger: true })
      : true;
    if (!ok) return;
    const res = TourismHubStore.cancelPass(code);
    if (res && res.success) {
      if (typeof window.showPortalToast === 'function') window.showPortalToast(`Pass ${code} has been cancelled.`);
      renderMyPasses();
    }
  };

  function init() {
    document.querySelectorAll('#passesStatusTabs .catalog-mode-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#passesStatusTabs .catalog-mode-tab').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        activeStatusFilter = btn.dataset.passStatus || 'all';
        renderMyPasses();
      });
    });

    const modal = document.getElementById('qrZoomModal');
    if (modal) {
      modal.addEventListener('click', (e) => {
        if (e.target === modal) window.closeQrZoomModal();
      });
    }

    renderMyPasses();
    window.addEventListener('supabaseSyncComplete', renderMyPasses);
    if (window.TourismHubStore && typeof TourismHubStore.onSync === 'function') {
      TourismHubStore.onSync(renderMyPasses);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
