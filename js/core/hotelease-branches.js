(function (window) {
  'use strict';

  const HOTELEASE_URL = 'https://zyzxbduynnyxezhamjiw.supabase.co';
  const HOTELEASE_KEY = 'sb_publishable_n1a0xYvzuJ5nNnjYs8USjg_JomcDEa8';

  let client = null;
  let cache = null;

  if (window.supabase && typeof window.supabase.createClient === 'function') {
    client = window.supabase.createClient(HOTELEASE_URL, HOTELEASE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }
    });
  }

  window.HotelEaseBranches = {
    get logo() {
      return typeof window.appUrl === 'function' ? window.appUrl('assets/applogo.png') : '../assets/applogo.png';
    },

    async getBranches() {
      if (cache) return cache;
      try {
        const cachedRaw = sessionStorage.getItem('hotelease_branches_cache_v1');
        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw);
          if (parsed && Array.isArray(parsed.data) && (Date.now() - parsed.ts) < 10 * 60 * 1000) {
            cache = parsed.data;
            return cache;
          }
        }
      } catch (_) {}
      if (!client) return [];
      const { data, error } = await client.from('tourismhub_branches').select('name,address,contact,latitude,longitude');
      if (error) {
        console.warn('[HotelEase] Could not load branches:', error.message);
        return [];
      }
      cache = (data || []).filter(b => isFinite(parseFloat(b.latitude)) && isFinite(parseFloat(b.longitude)));
      try { sessionStorage.setItem('hotelease_branches_cache_v1', JSON.stringify({ ts: Date.now(), data: cache })); } catch (_) {}
      return cache;
    }
  };
})(window);