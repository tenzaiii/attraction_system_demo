(function() {
  'use strict';

  function initSidebar() {
    const sideNav = document.getElementById('sideNav');
    const sidebarToggleBtn = document.getElementById('sidebarToggleBtn');
    const sidebarCollapseBtn = document.getElementById('sidebarCollapseBtn');
    const sidebarCloseBtn = document.getElementById('sidebarCloseBtn');
    const sidebarBackdrop = document.getElementById('sidebarBackdrop');
    const sidebarLinks = document.querySelectorAll('.sidebar-menu-link');

    if (!sideNav) return;

    // Guard against multiple initializations
    if (sideNav.dataset.sidebarInitialized === 'true') return;
    sideNav.dataset.sidebarInitialized = 'true';

    function openSidebar() {
      sideNav.classList.add('active');
      if (sidebarBackdrop) sidebarBackdrop.classList.add('active');
      document.body.style.overflow = window.innerWidth < 1024 ? 'hidden' : '';
    }

    function closeSidebar() {
      sideNav.classList.remove('active');
      if (sidebarBackdrop) sidebarBackdrop.classList.remove('active');
      document.body.style.overflow = '';
    }

    // Expose globally
    window.openSidebar = openSidebar;
    window.closeSidebar = closeSidebar;

    // Toggle button on header (Hamburger icon)
    if (sidebarToggleBtn) {
      sidebarToggleBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (sideNav.classList.contains('active')) {
          closeSidebar();
        } else {
          openSidebar();
        }
        // Show mobile bottom nav only after scrolling down
  function updateMobileBottomNavVisibility() {
    const bottomNav = document.querySelector('.mobile-bottom-nav');
    if (!bottomNav) return;
    const scrollTop = window.scrollY || document.documentElement.scrollTop || document.body.scrollTop || 0;
    bottomNav.classList.toggle('visible', scrollTop > 80);
  }
  window.addEventListener('scroll', updateMobileBottomNavVisibility, { passive: true });
  document.addEventListener('scroll', updateMobileBottomNavVisibility, { passive: true });
  updateMobileBottomNavVisibility();
});
    }

    // Backdrop click closes sidebar
    if (sidebarBackdrop) {
      sidebarBackdrop.addEventListener('click', (e) => {
        e.preventDefault();
        closeSidebar();
});
    }

    // Close button / Collapse button inside sidebar header
    const closeTrigger = sidebarCloseBtn || sidebarCollapseBtn;
    if (closeTrigger) {
      closeTrigger.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        closeSidebar();
});
    }

    // Auto-close sidebar on ANY link selection
    sidebarLinks.forEach(link => {
      link.addEventListener('click', () => {
        // Close sidebar immediately when a page or action is selected
        closeSidebar();

        // Highlight active link if staying on same page
        const href = link.getAttribute('href');
        if (href && (href.startsWith('#') || href.startsWith('javascript:'))) {
          sidebarLinks.forEach(l => l.classList.remove('active'));
          link.classList.add('active');
        }
});
});

    // Close on Escape key press
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && sideNav.classList.contains('active')) {
        closeSidebar();
      }
});

    // Highlight active link based on current page URL
    const currentPath = window.location.pathname.toLowerCase();
    const pageNavMap = {
      'index.html': 'dashboard',
      'attractions.html': 'attractions',
      'attraction-details.html': 'attractions',
      'capacity.html': 'capacity',
      'scanner.html': 'scanner',
      'notifications.html': 'notifications',
      'profile.html': 'profile',
      'about.html': 'about'
    };
    const currentPageFile = currentPath.split('/').pop() || 'index.html';
    const mappedNav = pageNavMap[currentPageFile];

    sidebarLinks.forEach(link => {
      const href = (link.getAttribute('href') || '').toLowerCase();
      const navKey = link.getAttribute('data-nav');
      if (
        (mappedNav && navKey === mappedNav) ||
        (href && href !== '#' && href !== 'javascript:void(0)' && (currentPath.endsWith(href) || (currentPath.endsWith('/') && href === 'index.html')))
      ) {
        sidebarLinks.forEach(l => l.classList.remove('active'));
        link.classList.add('active');
      }
});

    // Modal helpers for standalone pages
    window.openPortalModal = function(modalId) {
      closeSidebar();
      const modal = document.getElementById(modalId);
      if (modal) modal.classList.add('active');
    };

    window.closePortalModal = function(modalId) {
      const modal = document.getElementById(modalId);
      if (modal) modal.classList.remove('active');
    };

    // Unified Mobile Bottom Navigation Bar (All Visitor Pages — Excludes Notifications & Admin)
    if (!/\/pages\/(admin|auth)\//i.test(currentPath)) {
      const resolve = (p) => (typeof window.appUrl === 'function' ? window.appUrl(p) : p);
      const navItems = [
        { key: 'home', label: 'Home', href: resolve('index.html'), icon: 'bi-house-fill', match: ['index.html', ''] },
        { key: 'explore', label: 'Explore', href: resolve('attractions.html'), icon: 'bi-compass-fill', match: ['attractions.html', 'attraction-details.html', 'event-details.html'] },
        { key: 'itinerary', label: 'Itinerary', href: resolve('capacity.html'), icon: 'bi-calendar-event-fill', match: ['capacity.html'] },
        { key: 'passes', label: 'Passes', href: resolve('passes.html'), icon: 'bi-qr-code', match: ['passes.html'] },
        { key: 'about', label: 'About', href: resolve('about.html'), icon: 'bi-info-circle-fill', match: ['about.html'] }
      ];

      let bottomNav = document.querySelector('nav.mobile-bottom-nav');
      if (!bottomNav) {
        bottomNav = document.createElement('nav');
        bottomNav.className = 'mobile-bottom-nav visible';
        bottomNav.setAttribute('aria-label', 'Mobile Navigation Bar');
        document.body.appendChild(bottomNav);
      } else {
        bottomNav.classList.add('visible');
      }

      bottomNav.innerHTML = navItems.map(item => {
        const isActive = item.match.includes(currentPageFile);
        return `
          <a href="${item.href}" class="bottom-nav-item ${isActive ? 'active' : ''}" data-mobile-nav="${item.key}">
            <i class="bi ${item.icon}" aria-hidden="true"></i>
            <span>${item.label}</span>
          </a>
        `;
      }).join('');

      // Floating Bottom-Right Admin Dashboard FAB on Mobile UI (Admin Only — attached to body so backdrop-filter headers never trap it)
      const isAdmin = window.TourismHubStore && typeof TourismHubStore.getAdminAuth === 'function' && Boolean(TourismHubStore.getAdminAuth());
      let adminFab = document.querySelector('a.mobile-admin-fab');
      if (isAdmin) {
        if (!adminFab) {
          adminFab = document.createElement('a');
          adminFab.className = 'mobile-admin-fab admin-only-feature';
          adminFab.href = resolve('admin.html');
          adminFab.title = 'Admin Operator Dashboard';
          adminFab.setAttribute('aria-label', 'Admin Operator Dashboard');
          adminFab.innerHTML = '<i class="bi bi-grid-1x2" aria-hidden="true"></i>';
          document.body.appendChild(adminFab);
        }
      } else if (adminFab) {
        adminFab.remove();
      }

      if (typeof window.applyHideAdminBtnPref === 'function') {
        window.applyHideAdminBtnPref();
      }
    }
  }

  window.applyHideAdminBtnPref = function () {
    const hidden = localStorage.getItem('tourismhub_hide_admin_btn') === '1';
    document.body.classList.toggle('hide-admin-quick-btn', hidden);
    const toggle = document.getElementById('hideAdminBtnToggle');
    if (toggle) toggle.checked = hidden;
  };

  window.toggleHideAdminBtn = function (hidden) {
    localStorage.setItem('tourismhub_hide_admin_btn', hidden ? '1' : '0');
    window.applyHideAdminBtnPref();
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initSidebar);
  } else {
    initSidebar();
  }
})();
