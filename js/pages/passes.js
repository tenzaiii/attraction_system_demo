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
          <a href="auth/login.html?redirect=passes.html" class="btn-primary-blue" style="display: inline-flex; text-decoration: none; border-radius: 999px; padding: 0.65rem 1.4rem;">Sign In</a>
        </div>
      `;
      return;
    }

    const allPasses = (window.TourismHubStore && typeof TourismHubStore.getUserPasses === 'function')
      ? TourismHubStore.getUserPasses(user)
      : [];

    if (countAllEl) countAllEl.textContent = String(allPasses.length);

    const normalizeStatus = (raw) => {
      const s = String(raw || 'valid').toLowerCase().trim();
      return s.includes('used') ? 'checked_in' : s;
    };

    const filtered = activeStatusFilter === 'all'
      ? allPasses
      : allPasses.filter(p => normalizeStatus(p.status) === activeStatusFilter);

    if (!filtered.length) {
      grid.innerHTML = `
        <div style="grid-column: 1 / -1; text-align: center; padding: 3rem 1.5rem; background: var(--bg-card); border: 1px dashed var(--border); border-radius: 16px;">
          <h3 style="margin: 0 0 0.5rem; font-size: 1.1rem; font-weight: 800; color: var(--text-main);">No QR Passes Found</h3>
          <p style="margin: 0 auto 1.25rem; max-width: 420px; font-size: 0.88rem; color: var(--text-muted);">Browse upcoming events or attractions to book a digital QR pass.</p>
          <a href="../pages/attractions.html?mode=events" class="btn-primary-blue" style="display: inline-flex; text-decoration: none; border-radius: 999px; padding: 0.6rem 1.25rem;">Browse Upcoming Events</a>
        </div>
      `;
      return;
    }

    grid.innerHTML = filtered.map(p => {
      const safeAttr = String(p.attraction || 'Event Pass').replace(/'/g, "\\'");
      const safeVisitor = String(p.visitorName || p.touristName || user.name || 'Tourist').replace(/'/g, "\\'");
      const status = normalizeStatus(p.status);
      const badgeClass = status === 'valid'
        ? 'green'
        : (status === 'pending'
          ? 'yellow'
          : (status === 'cancelled'
            ? 'red'
            : (status === 'checked_in' ? 'blue' : 'pink')));
      const canCancel = status !== 'cancelled' && status !== 'checked_in' && !status.includes('used');

      const safeDate = String(p.validDate || 'Today').replace(/'/g, "\\'");
      const safeSlot = String(p.slot || 'Standard Access').replace(/'/g, "\\'");
      const safeParty = String(p.partySize || 1);
      const safeType = String(p.passType || 'Standard Pass').replace(/'/g, "\\'");

      return `
        <div class="profile-pass-item" style="background: var(--bg-card); border: 1px solid var(--border); border-radius: 14px; padding: 1.15rem; display: flex; flex-direction: column; gap: 0.9rem;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; gap: 0.75rem; min-height: 76px;">
            <div style="min-width: 0;">
              <div style="font-size: 0.72rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; color: var(--primary, #0f766e); white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${esc(p.passType || 'Standard Pass')}</div>
              <h4 style="font-size: 1.02rem; font-weight: 800; color: var(--text-main); margin: 0.25rem 0 0; line-height: 1.25; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;">${esc(p.attraction || 'Tourism Pass')}</h4>
            </div>
            <span class="portal-pill-badge ${badgeClass}" style="flex-shrink: 0;">${esc(status.replace('_', ' ').toUpperCase())}</span>
          </div>

          <div onclick="window.openQrZoomModal('${esc(p.code)}', '${safeAttr}', '${safeVisitor}', '${safeDate}', '${safeSlot}', '${safeParty}', '${safeType}')" title="Click to view QR & pass details" style="display: flex; flex-direction: column; align-items: center; gap: 0.5rem; padding: 1rem; background: var(--bg-subtle, var(--bg-page)); border: 1px solid var(--border); border-radius: 12px; cursor: zoom-in;">
            <div style="background: #ffffff; padding: 8px; border-radius: 10px; border: 1px solid var(--border);">
              <img src="https://api.qrserver.com/v1/create-qr-code/?size=180x180&margin=6&data=${encodeURIComponent(p.code)}" alt="QR ${esc(p.code)}" width="120" height="120" style="display: block;" />
            </div>
            <strong style="color: var(--primary, #0f766e); font-family: var(--font-mono, 'Space Mono', monospace); font-size: 0.92rem; letter-spacing: 0.04em;">${esc(p.code)}</strong>
            <span style="font-size: 0.75rem; color: var(--text-muted);">Tap QR for full pass details</span>
          </div>

          <div style="display: flex; gap: 0.5rem; align-items: center; justify-content: flex-end; margin-top: auto;">
            <button type="button" onclick="window.downloadPassQr('${esc(p.code)}', '${safeAttr}', '${safeVisitor}', '${safeDate}', '${safeSlot}', '${safeParty}', '${safeType}', '${esc(status)}')" class="btn-primary-blue" title="Download QR Pass" aria-label="Download QR Pass" style="width: 38px; height: 38px; padding: 0; border: none; border-radius: 8px; font-size: 1rem; cursor: pointer; display: inline-flex; align-items: center; justify-content: center;">
              <i class="bi bi-download" aria-hidden="true"></i>
            </button>
            <button type="button" onclick="window.handleDeleteOrCancelPass('${esc(p.code)}', '${esc(status)}')" title="${canCancel ? 'Cancel Pass' : 'Delete Pass'}" aria-label="${canCancel ? 'Cancel Pass' : 'Delete Pass'}" style="width: 38px; height: 38px; padding: 0; background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.35); border-radius: 8px; color: #ef4444; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; font-size: 0.95rem;">
              <i class="bi bi-trash3" aria-hidden="true"></i>
            </button>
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

  function drawRoundedRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  window.downloadPassQr = async function (code, attraction, visitor = '', date = 'Today', slot = 'Standard Access', party = '1', passType = 'Standard Tourist Pass', status = 'valid') {
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&margin=10&data=${encodeURIComponent(code)}`;
    const fileName = `${code}-${String(attraction || 'pass').replace(/[^a-z0-9]+/gi, '_')}.png`;
    try {
      const res = await fetch(qrUrl);
      const qrBlob = await res.blob();
      const qrObjUrl = URL.createObjectURL(qrBlob);
      const qrImg = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = qrObjUrl;
      });

      const W = 720;
      const H = 920;
      const canvas = document.createElement('canvas');
      canvas.width = W;
      canvas.height = H;
      const ctx = canvas.getContext('2d');

      // Outer background
      ctx.fillStyle = '#f5f8fb';
      ctx.fillRect(0, 0, W, H);

      // Card container
      drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 28);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#c9d9e7';
      ctx.stroke();

      // Header: Pass Type
      ctx.fillStyle = '#0f766e';
      ctx.font = '700 20px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(String(passType || 'STANDARD TOURIST PASS').toUpperCase(), 64, 92);

      // Header: Status Pill
      const statusText = String(status || 'valid').replace('_', ' ').toUpperCase();
      const isValid = status === 'valid';
      const isChecked = status === 'checked_in';
      const pillBg = isValid ? '#d1fae5' : (isChecked ? '#e2f2f0' : '#fee2e2');
      const pillFg = isValid ? '#047857' : (isChecked ? '#0f766e' : '#b91c1c');
      ctx.font = '700 18px "Plus Jakarta Sans", system-ui, sans-serif';
      const pillW = Math.max(108, ctx.measureText(statusText).width + 36);
      const pillX = W - 64 - pillW;
      drawRoundedRect(ctx, pillX, 66, pillW, 42, 21);
      ctx.fillStyle = pillBg;
      ctx.fill();
      ctx.fillStyle = pillFg;
      ctx.textAlign = 'center';
      ctx.fillText(statusText, pillX + pillW / 2, 93);

      // Header: Attraction Title
      ctx.fillStyle = '#102a43';
      ctx.font = '800 34px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'left';
      const titleStr = String(attraction || 'Attraction Pass');
      const maxTitleW = W - 128 - pillW - 16;
      let displayTitle = titleStr;
      while (ctx.measureText(displayTitle).width > maxTitleW && displayTitle.length > 3) {
        displayTitle = displayTitle.slice(0, -1);
      }
      if (displayTitle !== titleStr) displayTitle = displayTitle.trim() + '…';
      ctx.fillText(displayTitle, 64, 142);

      // Center QR Box
      drawRoundedRect(ctx, 64, 182, W - 128, 430, 22);
      ctx.fillStyle = '#f5f8fb';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#c9d9e7';
      ctx.stroke();

      // White QR Frame
      const qrBoxSize = 292;
      const qrBoxX = (W - qrBoxSize) / 2;
      const qrBoxY = 216;
      drawRoundedRect(ctx, qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 18);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = '#c9d9e7';
      ctx.stroke();

      ctx.drawImage(qrImg, qrBoxX + 16, qrBoxY + 16, qrBoxSize - 32, qrBoxSize - 32);
      URL.revokeObjectURL(qrObjUrl);

      // Pass Code
      ctx.fillStyle = '#0f766e';
      ctx.font = '700 30px "Space Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(code), W / 2, 566);

      // Footer Details Strip (2x2 Grid)
      drawRoundedRect(ctx, 64, 640, W - 128, 176, 18);
      ctx.fillStyle = '#eaf1f7';
      ctx.fill();

      const details = [
        { label: 'GUEST NAME', value: visitor || 'Registered Visitor', x: 92, y: 682 },
        { label: 'PARTY SIZE', value: `${party || 1} Guest(s)`, x: W / 2 + 20, y: 682 },
        { label: 'VISIT DATE', value: date || 'Today', x: 92, y: 758 },
        { label: 'TIME SLOT', value: slot || 'Standard Access', x: W / 2 + 20, y: 758 }
      ];
      ctx.textAlign = 'left';
      details.forEach(d => {
        ctx.fillStyle = '#627d98';
        ctx.font = '700 15px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(d.label, d.x, d.y);
        ctx.fillStyle = '#102a43';
        ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(String(d.value).slice(0, 24), d.x, d.y + 30);
      });

      // Brand Footer
      ctx.fillStyle = '#627d98';
      ctx.font = '600 16px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('AttractionEase Digital Entry Pass • Present QR at Gate', W / 2, 858);

      const pngBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
      const dlUrl = URL.createObjectURL(pngBlob);
      const a = document.createElement('a');
      a.href = dlUrl;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(dlUrl), 1500);
    } catch (_) {
      window.open(qrUrl, '_blank');
    }
  };

  window.handleDeleteOrCancelPass = async function (code, status) {
    if (!window.TourismHubStore) return;
    const normStatus = String(status || '').toLowerCase();
    const isCancelable = normStatus !== 'cancelled' && normStatus !== 'checked_in' && !normStatus.includes('used');
    if (isCancelable) {
      if (typeof TourismHubStore.cancelPass !== 'function') return;
      const ok = window.TourismHubDialog
        ? await TourismHubDialog.confirm(`Are you sure you want to cancel pass ${code}?`, { title: 'Cancel Pass', confirmText: 'Cancel Pass', danger: true })
        : confirm(`Are you sure you want to cancel pass ${code}?`);
      if (!ok) return;
      const res = TourismHubStore.cancelPass(code);
      if (res && res.success) {
        if (typeof window.showPortalToast === 'function') window.showPortalToast(`Pass ${code} has been cancelled.`);
        renderMyPasses();
      }
    } else {
      if (typeof TourismHubStore.deletePass !== 'function') return;
      const ok = window.TourismHubDialog
        ? await TourismHubDialog.confirm(`Permanently delete pass ${code} from your history? This cannot be undone.`, { title: 'Delete Pass', confirmText: 'Delete Permanently', danger: true })
        : confirm(`Permanently delete pass ${code}?`);
      if (!ok) return;
      const res = TourismHubStore.deletePass(code);
      if (res && res.success) {
        if (typeof window.showPortalToast === 'function') window.showPortalToast(`Pass ${code} has been deleted.`);
        renderMyPasses();
      }
    }
  };
  window.cancelUserPass = (code) => window.handleDeleteOrCancelPass(code, 'valid');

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
    window.addEventListener('passesUpdated', renderMyPasses);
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
