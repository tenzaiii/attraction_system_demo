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
    logo: 'assets/applogo.png',

    async getBranches() {
      if (cache) return cache;
      if (!client) return [];
      const { data, error } = await client.from('tourismhub_branches').select('*');
      if (error) {
        console.warn('[HotelEase] Could not load branches:', error.message);
        return [];
      }
      cache = (data || []).filter(b => isFinite(parseFloat(b.latitude)) && isFinite(parseFloat(b.longitude)));
      return cache;
    }
  };
})(window);