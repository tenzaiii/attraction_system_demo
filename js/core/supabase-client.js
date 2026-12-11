// supabaseconnection

(function (window) {
  'use strict';

  const config = window.SUPABASE_CONFIG || {};
  let supabaseClient = null;

  // Validate configuration: check if URL and anonKey are populated and not default templates
  const isDummyConfig = !config.url ||
    config.url.includes('xxxxxxxxxxxxxxxxxxxx') ||
    !config.anonKey ||
    config.anonKey.includes('your-anon-key');

  if (window.supabase && typeof window.supabase.createClient === 'function' && !isDummyConfig) {
    try {
      supabaseClient = window.supabase.createClient(config.url, config.anonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true
        }
      });
      console.log('⚡ [AttractionEase] Supabase client connected to project:', config.url);
    } catch (err) {
      console.error('❌ [AttractionEase] Failed to initialize Supabase client:', err);
    }
  } else {
    console.info('ℹ️ [AttractionEase] Running in offline demo mode. Fill in credentials in js/supabase-config.js to connect to live Supabase.');
  }

  const TourismHubSupabase = {
    /**
     * Check if Supabase client is connected and configured
     */
    isReady() {
      return Boolean(supabaseClient);
    },

    getClient() {
      return supabaseClient;
    },

    /**
     * Test connection to the profiles table
     */
    async testConnection() {
      if (!supabaseClient) {
        return { success: false, message: 'Supabase client is not configured with live credentials in js/supabase-config.js.' };
      }
      try {
        const { data, error } = await supabaseClient.from('profiles').select('count', { count: 'exact', head: true });
        if (error) throw error;
        return { success: true, message: 'Connected to Supabase database successfully!' };
      } catch (err) {
        return { success: false, message: err.message || 'Database connection error' };
      }
    },

    // =========================================================================
    // USER PROFILE & AUTHENTICATION (Online Database Integration)
    // =========================================================================

    /**
     * Fetch user profile by email from Supabase `profiles` table
     */
    async getProfileByEmail(email) {
      if (!supabaseClient) return null;
      try {
        const cleanEmail = (email || '').trim().toLowerCase();
        const { data, error } = await supabaseClient
          .from('profiles')
          .select('*')
          .ilike('email', cleanEmail)
          .maybeSingle();

        if (error) {
          console.warn('[Supabase] getProfileByEmail error:', error.message);
          return null;
        }
        return data;
      } catch (e) {
        console.error('[Supabase] Network error in getProfileByEmail:', e);
        return null;
      }
    },

    /**
     * Fetch all registered profiles from Supabase `profiles` table
     */
    async fetchProfiles() {
      if (!supabaseClient) return null;
      try {
        const { data, error } = await supabaseClient
          .from('profiles')
          .select('*')
          .order('created_at', { ascending: true });

        if (error) throw error;
        return Array.isArray(data) ? data : [];
      } catch (err) {
        console.warn('⚠️ [Supabase] Failed to fetch profiles:', err.message);
        return null;
      }
    },

    /**
     * Authenticate user credentials against Supabase `profiles` table
     */
    async loginUser(email, password) {
      if (!supabaseClient) {
        return null; // Return null so TourismHubStore falls back to local demo accounts
      }

      try {
        const cleanEmail = (email || '').trim().toLowerCase();
        const profile = await this.getProfileByEmail(cleanEmail);

        if (!profile) {
          return {
            success: false,
            message: 'No registered user profile found with this email in the database.'
          };
        }

        if (profile.password_hash !== password) {
          return {
            success: false,
            message: 'Incorrect password. Please verify your credentials and try again.'
          };
        }

        const roleKey = profile.role || 'tourist';
        const rawAvatar = profile.avatar && !String(profile.avatar).includes('images.unsplash.com/photo-') ? profile.avatar : '';
        const sessionUser = {
          id: profile.id,
          name: profile.name,
          email: profile.email,
          role: roleKey,
          roleKey: roleKey,
          city: profile.city || 'Manila',
          favorites: Array.isArray(profile.favorites) ? profile.favorites : undefined,
          itinerary: Array.isArray(profile.itinerary) ? profile.itinerary : undefined,
          itineraryVisited: Array.isArray(profile.itinerary_visited) ? profile.itinerary_visited : undefined,
          digitalId: profile.digital_id || '',
          avatar: rawAvatar,
          authenticatedAt: new Date().toISOString()
        };

        return { success: true, user: sessionUser };
      } catch (err) {
        return {
          success: false,
          message: 'Database authentication error: ' + (err.message || 'Network failure')
        };
      }
    },

    async cancelPass(code) {
      if (!supabaseClient || !code) return { success: false };
      try {
        const cleanCode = String(code).toUpperCase().trim();
        const [passRes, resvRes] = await Promise.allSettled([
          supabaseClient.from('passes').update({ status: 'cancelled' }).ilike('pass_code', cleanCode),
          supabaseClient.from('catalog_reservations').update({ status: 'cancelled' }).ilike('booking_reference', cleanCode)
        ]);
        const passErr = passRes.status === 'fulfilled' ? passRes.value.error : passRes.reason;
        const resvErr = resvRes.status === 'fulfilled' ? resvRes.value.error : resvRes.reason;
        if (passErr && resvErr) console.warn('⚠️ [Supabase] cancelPass error:', passErr.message || resvErr.message);
        return { success: !passErr || !resvErr, message: (passErr && resvErr) ? (passErr.message || 'Cancel failed') : 'Pass cancelled.' };
      } catch (e) {
        console.warn('⚠️ [Supabase] cancelPass exception:', e.message);
        return { success: false, message: e.message };
      }
    },

    async deletePass(code) {
      if (!supabaseClient || !code) return { success: false };
      try {
        const cleanCode = String(code).toUpperCase().trim();
        const { error } = await supabaseClient
          .from('passes')
          .delete()
          .ilike('pass_code', cleanCode);
        if (error) console.warn('⚠️ [Supabase] deletePass error:', error.message);
        return { success: !error, message: error ? error.message : 'Pass deleted.' };
      } catch (e) {
        console.warn('⚠️ [Supabase] deletePass exception:', e.message);
        return { success: false, message: e.message };
      }
    },

    async fetchScanLogs() {
      if (!supabaseClient) return null;
      try {
        const { data, error } = await supabaseClient
          .from('scan_logs')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(100);
        if (error) return null;
        return Array.isArray(data) ? data.map(r => ({
          id: r.id,
          code: r.pass_code || r.code || '',
          visitor: r.visitor_name || r.visitor || 'Visitor',
          attraction: r.attraction_title || r.attraction || 'Attraction',
          status: r.status || 'Valid',
          time: r.scanned_time || new Date(r.created_at || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        })) : [];
      } catch (_) {
        return null;
      }
    },

    async insertScanLog(logEntry) {
      if (!supabaseClient || !logEntry) return { success: false };
      try {
        const { error } = await supabaseClient
          .from('scan_logs')
          .insert([{
            pass_code: logEntry.code || '',
            visitor_name: logEntry.visitor || 'Visitor',
            attraction_title: logEntry.attraction || 'Attraction',
            status: logEntry.status || 'Valid',
            scanned_time: logEntry.time || new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }]);
        return { success: !error };
      } catch (_) {
        return { success: false };
      }
    },

    async updateUserLists(userIdentifier, lists) {
      if (!supabaseClient || !userIdentifier || !lists) return { success: false };
      try {
        const payload = {};
        if (Array.isArray(lists.favorites)) payload.favorites = lists.favorites;
        if (Array.isArray(lists.itinerary)) payload.itinerary = lists.itinerary;
        if (Array.isArray(lists.itineraryVisited)) payload.itinerary_visited = lists.itineraryVisited;
        if (typeof lists.digitalId === 'string' && lists.digitalId.trim()) payload.digital_id = lists.digitalId.trim();
        if (Object.keys(payload).length === 0) return { success: true };

        const isObj = typeof userIdentifier === 'object' && userIdentifier !== null;
        const rawId = isObj ? userIdentifier.id : userIdentifier;
        const rawEmail = isObj ? userIdentifier.email : (String(userIdentifier).includes('@') ? userIdentifier : '');
        const isUuid = rawId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(rawId));

        let query = supabaseClient.from('profiles').update(payload);
        if (isUuid) {
          query = query.eq('id', String(rawId));
        } else if (rawEmail) {
          query = query.ilike('email', String(rawEmail).trim().toLowerCase());
        } else {
          return { success: false, message: 'No valid user id or email' };
        }

        const { error } = await query;
        if (error) {
          console.warn('⚠️ [Supabase] updateUserLists error:', error.message);
          return { success: false, message: error.message };
        }
        return { success: true };
      } catch (err) {
        console.warn('⚠️ [Supabase] updateUserLists exception:', err.message);
        return { success: false, message: err.message };
      }
    },

    async sendPasswordResetEmail(email, redirectTo) {
      if (!supabaseClient) return { success: false, message: 'Offline mode: cannot send verification email.' };
      try {
        const cleanEmail = String(email || '').trim().toLowerCase();
        if (!cleanEmail || !cleanEmail.includes('@')) {
          return { success: false, message: 'Please enter a valid registered email address.' };
        }
        const profile = await this.getProfileByEmail(cleanEmail);
        if (!profile) {
          return { success: false, message: 'No account found with that email address.' };
        }
        const targetUrl = redirectTo || (window.location.origin + window.location.pathname);
        const { error } = await supabaseClient.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: targetUrl
        });
        if (error) {
          const msg = String(error.message || '');
          if (msg.toLowerCase().includes('rate limit')) {
            return { success: false, message: 'Email rate limit reached. Please wait a bit before requesting another reset link.' };
          }
          return { success: false, message: msg || 'Failed to send password reset email.' };
        }
        return {
          success: true,
          email: cleanEmail,
          message: `Verification link sent to ${cleanEmail}. Check your inbox (and spam folder) and click the link to set a new password.`
        };
      } catch (e) {
        return { success: false, message: e.message || 'Failed to send password reset email.' };
      }
    },

    async completePasswordRecovery(newPassword) {
      if (!supabaseClient) return { success: false, message: 'Offline mode: cannot update password.' };
      try {
        if (!newPassword || String(newPassword).length < 6) {
          return { success: false, message: 'New password must be at least 6 characters.' };
        }
        const { data: userData, error: userErr } = await supabaseClient.auth.getUser();
        const authUser = userData?.user;
        if (userErr || !authUser) {
          return { success: false, message: 'Recovery session expired or invalid. Please request a new reset link.' };
        }
        const { error: updAuthErr } = await supabaseClient.auth.updateUser({ password: newPassword });
        if (updAuthErr) {
          return { success: false, message: updAuthErr.message || 'Failed to update auth password.' };
        }
        const cleanEmail = String(authUser.email || '').trim().toLowerCase();
        const { error: profErr } = await supabaseClient
          .from('profiles')
          .update({ password_hash: newPassword, updated_at: new Date().toISOString() })
          .ilike('email', cleanEmail);
        if (profErr) {
          return { success: false, message: profErr.message || 'Auth password updated, but profile sync failed.' };
        }
        try { await supabaseClient.auth.signOut(); } catch (_) { }
        return { success: true, email: cleanEmail, message: 'Email verified and password updated! You can now sign in.' };
      } catch (e) {
        return { success: false, message: e.message || 'Password recovery failed.' };
      }
    },

    onPasswordRecovery(callback) {
      if (!supabaseClient || !supabaseClient.auth || typeof supabaseClient.auth.onAuthStateChange !== 'function') return;
      supabaseClient.auth.onAuthStateChange((event, session) => {
        if (event === 'PASSWORD_RECOVERY' && session?.user) {
          callback(session.user);
        }
      });
    },

    async resetPasswordByEmail(email, city, newPassword) {
      if (!supabaseClient) return { success: false, message: 'Offline mode: cannot verify cloud account.' };
      try {
        const cleanEmail = String(email || '').trim().toLowerCase();
        const cleanCity = String(city || '').trim().toLowerCase();
        if (!cleanEmail || !cleanEmail.includes('@')) {
          return { success: false, message: 'Please enter a valid registered email address.' };
        }
        if (!newPassword || String(newPassword).length < 6) {
          return { success: false, message: 'New password must be at least 6 characters.' };
        }
        const profile = await this.getProfileByEmail(cleanEmail);
        if (!profile) return { success: false, message: 'No account found with that email address.' };
        if (profile.city && cleanCity && String(profile.city).trim().toLowerCase() !== cleanCity) {
          return { success: false, message: 'City does not match our records for this account.' };
        }
        const { error } = await supabaseClient
          .from('profiles')
          .update({ password_hash: newPassword, updated_at: new Date().toISOString() })
          .eq('id', profile.id);
        if (error) return { success: false, message: error.message };
        return { success: true, email: profile.email || cleanEmail, message: 'Password reset successfully! You can now sign in.' };
      } catch (e) {
        return { success: false, message: e.message || 'Password reset failed.' };
      }
    },

    /**
     * Register new tourist user in Supabase `profiles` table
     */
    async registerTourist(name, email, password, city) {
      if (!supabaseClient) {
        return null; // Return null to fall back to local demo registration
      }

      try {
        const cleanEmail = (email || '').trim().toLowerCase();
        const cleanName = (name || '').trim();

        // 1. Check if profile already exists
        const existing = await this.getProfileByEmail(cleanEmail);
        if (existing) {
          return {
            success: false,
            message: 'An account with this email address already exists. Please sign in instead.'
          };
        }

        // 2. Create auth.users record first so profiles.id satisfies profiles_id_fkey
        let profileId = null;
        let authRateLimited = false;
        if (supabaseClient.auth && typeof supabaseClient.auth.signUp === 'function') {
          const { data: authData, error: authErr } = await supabaseClient.auth.signUp({
            email: cleanEmail,
            password: password,
            options: { data: { name: cleanName, city: city || 'Manila', role: 'tourist' } }
          });
          if (authErr) {
            const msg = String(authErr.message || '').toLowerCase();
            if (msg.includes('already registered') && typeof supabaseClient.auth.signInWithPassword === 'function') {
              const { data: signInData } = await supabaseClient.auth.signInWithPassword({
                email: cleanEmail,
                password: password
              });
              profileId = signInData?.user?.id || null;
            }
            if (!profileId) {
              authRateLimited = true;
              console.warn('[Supabase] Auth signUp fallback to direct profiles insert:', authErr.message);
            }
          } else {
            profileId = authData?.user?.id || null;
          }
        }
        if (!profileId) {
          profileId = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
            ? crypto.randomUUID()
            : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
              const r = (Math.random() * 16) | 0;
              return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
            });
        }

        // 3. Upsert profile into public.profiles (handles any auth trigger that auto-creates the row)
        const newProfile = {
          id: profileId,
          name: cleanName,
          email: cleanEmail,
          password_hash: password,
          role: 'tourist',
          role_key: 'tourist',
          badge: 'Verified Tourist',
          city: city || 'Manila',
          avatar: ''
        };

        const { data, error } = await supabaseClient
          .from('profiles')
          .upsert([newProfile], { onConflict: 'id' })
          .select()
          .single();

        if (error) {
          if (authRateLimited) {
            throw new Error('Supabase email rate limit reached. Turn OFF "Confirm email" in Supabase Dashboard → Authentication → Providers → Email, or drop profiles_id_fkey.');
          }
          console.error('[Supabase] Registration insert error:', error);
          throw error;
        }

        const sessionUser = {
          id: data.id,
          name: data.name,
          email: data.email,
          role: data.role || 'tourist',
          roleKey: data.role_key || data.role || 'tourist',
          badge: data.badge || 'Verified Tourist',
          city: data.city || city || 'Manila',
          travelStyle: data.travel_style || 'balanced',
          digitalId: data.digital_id || '',
          favorites: Array.isArray(data.favorites) ? data.favorites : [],
          itinerary: Array.isArray(data.itinerary) ? data.itinerary : [],
          avatar: data.avatar || '',
          authenticatedAt: new Date().toISOString()
        };

        return { success: true, user: sessionUser };
      } catch (err) {
        return {
          success: false,
          message: 'Registration failed: ' + (err.message || 'Database error occurred')
        };
      }
    },

    async updateUserProfileAvatar(emailOrId, avatarUrl) {
      if (!supabaseClient) {
        return { success: false, message: 'Database client is not connected.' };
      }
      if (typeof avatarUrl !== 'string' || !avatarUrl.startsWith('data:image/')) {
        return { success: false, message: 'The profile photo data is invalid.' };
      }

      try {
        const identity = String(emailOrId || '').trim();
        if (!identity) {
          return { success: false, message: 'The signed-in profile could not be identified.' };
        }

        let query = supabaseClient.from('profiles').select('id');
        query = identity.includes('@')
          ? query.ilike('email', identity.toLowerCase())
          : query.eq('id', identity);
        const { data: profile, error: lookupError } = await query.maybeSingle();
        if (lookupError) throw lookupError;
        if (!profile) {
          return { success: false, message: 'The profile was not found in the database.' };
        }

        const { data: updatedProfile, error: updateError } = await supabaseClient
          .from('profiles')
          .update({ avatar: avatarUrl, updated_at: new Date().toISOString() })
          .eq('id', profile.id)
          .select('id')
          .maybeSingle();
        if (updateError) throw updateError;
        if (!updatedProfile) {
          return { success: false, message: 'The database did not update this profile photo.' };
        }

        return { success: true, avatar: avatarUrl };
      } catch (error) {
        console.error('[Supabase] Profile photo update failed:', error);
        return { success: false, message: error.message || 'The database could not save the profile photo.' };
      }
    },

    async updateUserPassword(emailOrId, currentPassword, newPassword) {
      if (!supabaseClient) {
        return { success: false, message: 'Database client is not connected.' };
      }
      try {
        const identity = String(emailOrId || '').trim();
        if (!identity) {
          return { success: false, message: 'The signed-in profile could not be identified.' };
        }

        let query = supabaseClient.from('profiles').select('id, password_hash');
        query = identity.includes('@')
          ? query.ilike('email', identity.toLowerCase())
          : query.eq('id', identity);
        const { data: profile, error: lookupError } = await query.maybeSingle();
        if (lookupError) throw lookupError;
        if (!profile) {
          return { success: false, notFound: true, message: 'The profile was not found in the database.' };
        }

        if (profile.password_hash !== currentPassword) {
          return { success: false, message: 'Current password is incorrect.' };
        }

        const { data: updatedProfile, error: updateError } = await supabaseClient
          .from('profiles')
          .update({ password_hash: newPassword, updated_at: new Date().toISOString() })
          .eq('id', profile.id)
          .select('id')
          .maybeSingle();
        if (updateError) throw updateError;
        if (!updatedProfile) {
          return { success: false, message: 'The database did not update the password.' };
        }

        return { success: true };
      } catch (error) {
        console.error('[Supabase] Password update failed:', error);
        return { success: false, message: error.message || 'Could not update password in database.' };
      }
    },

    // =========================================================================
    // CATALOG & ATTRACTIONS DATA (Supabase Sync)
    // =========================================================================

    /**
     * Map database row (snake_case) to client attraction object (camelCase)
     */
    mapCatalogFromDb(row) {
      if (!row) return null;

      // Extract and sanitize images array (filter out placeholders)
      const isValidImg = (url) => {
        if (!url || typeof url !== 'string') return false;
        const trimmed = url.trim();
        return Boolean(trimmed && !trimmed.includes('no-image.svg'));
      };
      let parsedImages = [];
      if (Array.isArray(row.images)) {
        parsedImages = row.images;
      } else if (typeof row.images === 'string' && row.images.trim().startsWith('[')) {
        try { parsedImages = JSON.parse(row.images); } catch (_) { parsedImages = []; }
      }
      parsedImages = parsedImages.filter(isValidImg).map(u => u.trim()).slice(0, 1);

      const rawImage = isValidImg(row.image)
        ? row.image.trim()
        : (parsedImages[0] || 'assets/no-image.svg');

      parsedImages = [rawImage];

      const isEvent = row.type === 'event';
      const rawAdmission = row.admission ? String(row.admission).replace(/\$(\d+)/g, '₱$1') : '';
      const rawPriceLabel = row.price_label ? String(row.price_label).replace(/\$(\d+)/g, '₱$1') : '';
      const syncedLabel = rawAdmission || rawPriceLabel || (row.price ? `₱${row.price}` : 'Free Admission');
      const eventDate = (isEvent && /^\d{4}-\d{2}-\d{2}$/.test(rawPriceLabel.trim())) ? rawPriceLabel.trim() : undefined;

      return {
        id: row.id,
        title: row.title || '',
        category: row.category || 'Tourist Spot',
        type: row.type || 'attraction',
        parentAttractionId: isEvent ? (row.badge || '') : undefined,
        attractionTitle: isEvent ? (row.category || 'Attraction Event') : undefined,
        eventDate,
        status: row.status || 'active',
        rating: row.rating ? String(row.rating) : '4.8',
        reviews: row.reviews ? String(row.reviews) : '1.2k',
        price: row.price !== null && row.price !== undefined ? Number(row.price) : 0,
        priceLabel: isEvent ? (rawPriceLabel || '') : syncedLabel,
        admission: rawAdmission || syncedLabel,
        operatingHours: row.operating_hours || '08:00 AM - 06:00 PM',
        capacityPerSlot: row.capacity_per_slot || 100,
        image: rawImage,
        images: parsedImages,
        location: row.location || 'Manila',
        featured: (row.is_featured !== undefined && row.is_featured !== null)
          ? Boolean(row.is_featured)
          : (String(row.badge || '').toLowerCase() === 'featured'),
        badge: isEvent
          ? (row.badge || '')
          : (((row.is_featured !== undefined && row.is_featured !== null) ? Boolean(row.is_featured) : (String(row.badge || '').toLowerCase() === 'featured')) ? 'Featured' : ''),
        ...(Array.isArray(row.fee_tiers) && row.fee_tiers.length > 0 ? { feeTiers: row.fee_tiers } : {}),
        description: row.description || '',
        ...(row.map_embed ? { mapEmbed: row.map_embed, rawMapEmbed: row.map_embed } : {}),
        latitude: row.latitude != null ? Number(row.latitude) : undefined,
        longitude: row.longitude != null ? Number(row.longitude) : undefined,
        created_at: row.created_at,
        updated_at: row.updated_at
      };
    },

    /**
     * Map client attraction object (camelCase) to database row (snake_case)
     */
    mapCatalogToDb(item) {
      if (!item) return null;
      const priceVal = typeof item.price === 'number' && !isNaN(item.price) ? item.price : (parseFloat(item.price) || 0);
      const isEvent = item.type === 'event';
      const syncedAdmission = item.admission || item.priceLabel || (priceVal ? `₱${priceVal}` : 'Free Admission');

      // Ensure max 1 picture and purge any mock unsplash links
      let cleanImages = (Array.isArray(item.images) ? item.images : (item.image ? [item.image] : []))
        .filter(url => url && typeof url === 'string' && !url.includes('images.unsplash.com/photo-'))
        .slice(0, 1);

      if (cleanImages.length === 0) {
        cleanImages = ['assets/no-image.svg'];
      }

      const primaryImg = cleanImages[0];

      return {
        id: String(item.id || (isEvent ? 'event-' : 'attraction-') + Date.now()),
        title: item.title || '',
        category: isEvent ? (item.attractionTitle || item.category || 'Attraction Event') : (item.category || 'Tourist Spot'),
        type: item.type || 'attraction',
        status: item.status || 'active',
        rating: String(item.rating || '4.8'),
        reviews: String(item.reviews || '100'),
        price: priceVal,
        price_label: isEvent ? (item.eventDate || item.priceLabel || '') : syncedAdmission,
        admission: syncedAdmission,
        operating_hours: item.operatingHours || item.operating_hours || '08:00 AM - 06:00 PM',
        capacity_per_slot: Number(item.capacityPerSlot || item.capacity_per_slot || 100),
        image: primaryImg,
        images: cleanImages,
        location: item.location || 'Manila',
        is_featured: isEvent ? false : (Boolean(item.featured) || String(item.badge || '').toLowerCase() === 'featured'),
        badge: isEvent ? (item.parentAttractionId || item.badge || '') : ((Boolean(item.featured) || String(item.badge || '').toLowerCase() === 'featured') ? 'Featured' : ''),
        fee_tiers: Array.isArray(item.feeTiers) ? item.feeTiers : [],
        map_embed: item.rawMapEmbed || item.mapEmbed || '',
        latitude: (item.latitude !== undefined && item.latitude !== null && item.latitude !== '' && !isNaN(Number(item.latitude))) ? Number(item.latitude) : null,
        longitude: (item.longitude !== undefined && item.longitude !== null && item.longitude !== '' && !isNaN(Number(item.longitude))) ? Number(item.longitude) : null,
        description: item.description || ''
      };
    },

    /**
     * Fetch catalog items from Supabase `catalog` table
     */
    async fetchCatalog() {
      if (!supabaseClient) return null;
      try {
        const { data, error } = await supabaseClient
          .from('catalog')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) throw error;
        if (!Array.isArray(data)) return [];
        return data.map(row => this.mapCatalogFromDb(row));
      } catch (err) {
        console.warn('⚠️ [Supabase] Failed to fetch catalog:', err.message);
        return null;
      }
    },

    /**
     * Save/Insert or Update an attraction in Supabase `catalog`
     */
    async upsertCatalogItem(item) {
      if (!supabaseClient) return null;
      try {
        const dbPayload = this.mapCatalogToDb(item);
        let { error } = await supabaseClient
          .from('catalog')
          .upsert([dbPayload], { onConflict: 'id' });

        // Graceful fallback if optional columns (`images`, `map_embed`, `latitude`, `longitude`) are missing in live Supabase schema
        let fallbackPayload = { ...dbPayload };
        let attempts = 0;
        while (error && error.message && attempts < 3) {
          const msg = error.message.toLowerCase();
          if (msg.includes('is_featured') || msg.includes('fee_tiers')) {
            if (msg.includes('is_featured')) delete fallbackPayload.is_featured;
            if (msg.includes('fee_tiers')) delete fallbackPayload.fee_tiers;
            const retry = await supabaseClient.from('catalog').upsert([fallbackPayload], { onConflict: 'id' });
            error = retry.error;
            attempts++;
            continue;
          }
          let stripped = false;
          if (msg.includes('images') && Object.prototype.hasOwnProperty.call(fallbackPayload, 'images')) {
            console.warn('⚠️ [Supabase] Retrying catalog upsert without `images` column...');
            delete fallbackPayload.images;
            stripped = true;
          }
          if (msg.includes('map_embed') && Object.prototype.hasOwnProperty.call(fallbackPayload, 'map_embed')) {
            console.warn('⚠️ [Supabase] Retrying catalog upsert without `map_embed` column...');
            delete fallbackPayload.map_embed;
            stripped = true;
          }
          if ((msg.includes('latitude') || msg.includes('longitude')) && (Object.prototype.hasOwnProperty.call(fallbackPayload, 'latitude') || Object.prototype.hasOwnProperty.call(fallbackPayload, 'longitude'))) {
            console.warn('⚠️ [Supabase] Retrying catalog upsert without `latitude`/`longitude` columns...');
            delete fallbackPayload.latitude;
            delete fallbackPayload.longitude;
            stripped = true;
          }
          if (!stripped) break;
          attempts++;
          const retryRes = await supabaseClient
            .from('catalog')
            .upsert([fallbackPayload], { onConflict: 'id' });
          error = retryRes.error;
        }

        if (error) throw error;
        console.log('⚡ [Supabase] Synced catalog item:', item.title);
        return { success: true, data: item };
      } catch (err) {
        console.warn('⚠️ [Supabase] Failed to upsert catalog item:', err.message);
        return { success: false, message: err.message };
      }
    },

    /**
     * Delete an attraction from Supabase `catalog`
     */
    async deleteCatalogItem(id) {
      if (!supabaseClient) return null;
      try {
        const { error } = await supabaseClient
          .from('catalog')
          .delete()
          .eq('id', id);

        if (error) throw error;
        console.log('⚡ [Supabase] Deleted catalog item:', id);
        return { success: true };
      } catch (err) {
        console.warn('⚠️ [Supabase] Failed to delete catalog item:', err.message);
        return { success: false, message: err.message };
      }
    },

    // =========================================================================
    // DEDICATED EVENTS TABLE (public.events)
    // =========================================================================
    mapEventFromDb(row) {
      if (!row) return null;
      const images = Array.isArray(row.images) && row.images.length > 0
        ? row.images
        : (row.image ? [row.image] : []);
      return {
        id: row.id,
        title: row.title || 'Untitled Event',
        type: 'event',
        parentAttractionId: row.parent_attraction_id || '',
        attractionTitle: row.attraction_title || row.category || 'Featured Venue',
        category: row.category || row.attraction_title || 'Event',
        badge: row.parent_attraction_id || '',
        location: row.location || 'Manila',
        eventDate: row.event_date || '',
        priceLabel: row.event_date || '',
        operatingHours: row.operating_hours || 'TBA',
        admission: row.admission || 'Free',
        price: Number(row.price) || 0,
        feeTiers: Array.isArray(row.fee_tiers) ? row.fee_tiers : [],
        capacityPerSlot: Number(row.capacity_per_slot) || 100,
        status: row.status || 'active',
        description: row.description || '',
        image: row.image || images[0] || '',
        images,
        created_at: row.created_at,
        updated_at: row.updated_at
      };
    },

    mapEventToDb(ev) {
      const images = Array.isArray(ev.images) && ev.images.length > 0
        ? ev.images
        : (ev.image ? [ev.image] : []);
      return {
        id: ev.id,
        title: ev.title || 'Untitled Event',
        parent_attraction_id: ev.parentAttractionId || ev.badge || '',
        attraction_title: ev.attractionTitle || ev.category || '',
        category: ev.category || ev.attractionTitle || 'Event',
        location: ev.location || 'Manila',
        event_date: ev.eventDate || ev.priceLabel || '',
        operating_hours: ev.operatingHours || 'TBA',
        admission: ev.admission || 'Free',
        price: Number(ev.price) || 0,
        fee_tiers: Array.isArray(ev.feeTiers) ? ev.feeTiers : [],
        capacity_per_slot: Number(ev.capacityPerSlot) || 100,
        status: ev.status || 'active',
        description: ev.description || '',
        image: ev.image || images[0] || '',
        images,
        updated_at: new Date().toISOString()
      };
    },

    async fetchEvents() {
      if (!supabaseClient) return null;
      const cols = 'id,title,parent_attraction_id,attraction_title,category,location,event_date,operating_hours,admission,price,fee_tiers,capacity_per_slot,status,description,image,images,created_at';
      try {
        let { data, error } = await supabaseClient
          .from('events')
          .select(cols)
          .order('created_at', { ascending: false });
        if (error) {
          console.warn('⚠️ [Supabase] fetchEvents ordered query failed, retrying unordered:', error.message);
          const retry = await supabaseClient.from('events').select(cols);
          data = retry.data;
          error = retry.error;
        }
        if (error) {
          console.warn('⚠️ [Supabase] fetchEvents failed:', error.message);
          return null;
        }
        return Array.isArray(data) ? data.map(r => this.mapEventFromDb(r)) : [];
      } catch (err) {
        console.warn('⚠️ [Supabase] fetchEvents exception:', err.message || err);
        return null;
      }
    },

    async upsertEvent(ev) {
      if (!supabaseClient || !ev) return null;
      try {
        const payload = this.mapEventToDb(ev);
        const { error } = await supabaseClient
          .from('events')
          .upsert([payload], { onConflict: 'id' });
        if (error) {
          const msg = String(error.message || '').toLowerCase();
          if (msg.includes('relation') || msg.includes('events')) {
            return this.upsertCatalogItem(ev);
          }
          throw error;
        }
        return { success: true };
      } catch (err) {
        console.warn('⚠️ [Supabase] upsertEvent failed:', err.message);
        return null;
      }
    },

    async deleteEvent(id) {
      if (!supabaseClient || !id) return { success: false };
      try {
        const { error } = await supabaseClient.from('events').delete().eq('id', id);
        if (error) {
          return this.deleteCatalogItem(id);
        }
        return { success: true };
      } catch (_) {
        return { success: false };
      }
    },

    /**
     * Fetch a single attraction item from Supabase `catalog`
     */
    async fetchCatalogItem(id) {
      if (!supabaseClient || !id) return null;
      try {
        const { data, error } = await supabaseClient
          .from('catalog')
          .select('*')
          .eq('id', id)
          .single();

        if (error) throw error;
        return data ? this.mapCatalogFromDb(data) : null;
      } catch (err) {
        console.warn(`⚠️ [Supabase] Failed to fetch catalog item ${id}:`, err.message);
        return null;
      }
    },

    // =========================================================================
    // STORAGE BUCKET: ATTRACTION PHOTOS (Organized by Attraction Folder)
    // =========================================================================

    /**
     * Compress & resize an image Blob to WebP (max 1280px wide, 0.78 quality) to cut Supabase Storage egress
     */
    async optimizeImageBlob(blob, maxWidth = 1280, quality = 0.78) {
      if (!blob || typeof document === 'undefined' || typeof createImageBitmap === 'undefined') {
        return { blob, ext: 'jpg' };
      }
      try {
        const bitmap = await createImageBitmap(blob);
        const scale = bitmap.width > maxWidth ? (maxWidth / bitmap.width) : 1;
        const targetW = Math.max(1, Math.round(bitmap.width * scale));
        const targetH = Math.max(1, Math.round(bitmap.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(bitmap, 0, 0, targetW, targetH);
        if (typeof bitmap.close === 'function') bitmap.close();

        const webpBlob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
        if (webpBlob && webpBlob.size > 0 && webpBlob.size < blob.size) {
          return { blob: webpBlob, ext: 'webp' };
        }
        return { blob, ext: (blob.type && blob.type.split('/')[1]) || 'jpg' };
      } catch (_) {
        return { blob, ext: (blob.type && blob.type.split('/')[1]) || 'jpg' };
      }
    },

    /**
     * Upload an attraction image to Supabase Storage bucket 'attractions'
     * Separated into a folder for each attraction: `attractions/{attractionId}/photo_{timestamp}_{index}.webp`
     */
    async uploadAttractionImage(attractionId, fileOrBlob, index = 1) {
      if (!supabaseClient) {
        return { success: false, message: 'Supabase client is offline.' };
      }

      try {
        const cleanFolder = String(attractionId || 'general')
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, '-')
          .replace(/-+/g, '-');

        let blobToUpload = fileOrBlob;
        let ext = 'jpg';

        // If a data URL string is passed, convert to Blob
        if (typeof fileOrBlob === 'string' && fileOrBlob.startsWith('data:')) {
          const parts = fileOrBlob.split(',');
          const mimeMatch = parts[0].match(/:(.*?);/);
          const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
          ext = mime.split('/')[1] || 'jpg';
          const binary = atob(parts[1]);
          const array = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            array[i] = binary.charCodeAt(i);
          }
          blobToUpload = new Blob([array], { type: mime });
        } else if (fileOrBlob && fileOrBlob.name) {
          const nameParts = fileOrBlob.name.split('.');
          if (nameParts.length > 1) ext = nameParts.pop().toLowerCase();
        }

        // Compress & resize to WebP before uploading to minimize Supabase Storage egress
        const optimized = await this.optimizeImageBlob(blobToUpload, 1280, 0.78);
        blobToUpload = optimized.blob;
        ext = optimized.ext || ext;

        const fileName = `photo_${Date.now()}_${index}.${ext}`;
        const filePath = `${cleanFolder}/${fileName}`;

        console.log(`⚡ [Supabase Storage] Uploading optimized photo (${Math.round(blobToUpload.size / 1024)}KB) to "${cleanFolder}": ${fileName}`);

        const { data, error } = await supabaseClient.storage
          .from('attractions')
          .upload(filePath, blobToUpload, {
            cacheControl: '31536000',
            upsert: true,
            contentType: blobToUpload.type || 'image/webp'
          });

        if (error) throw error;

        // Obtain public URL for the uploaded photo in bucket
        const { data: urlData } = supabaseClient.storage
          .from('attractions')
          .getPublicUrl(filePath);

        const publicUrl = urlData ? urlData.publicUrl : '';
        console.log(`⚡ [Supabase Storage] Uploaded to bucket successfully:`, publicUrl);

        return {
          success: true,
          publicUrl,
          filePath,
          folder: cleanFolder
        };
      } catch (err) {
        console.warn('⚠️ [Supabase Storage] Failed to upload attraction image:', err.message);
        return { success: false, message: err.message };
      }
    },

    /**
     * Fetch list of pictures stored in the Supabase Storage bucket under the attraction's folder:
     * `attractions/{attractionId}/*`
     */
    async fetchAttractionImagesFromBucket(attractionId) {
      if (!supabaseClient || !attractionId) return [];

      try {
        const cleanFolder = String(attractionId)
          .toLowerCase()
          .replace(/[^a-z0-9_-]/g, '-')
          .replace(/-+/g, '-');

        const { data, error } = await supabaseClient.storage
          .from('attractions')
          .list(cleanFolder, {
            limit: 10,
            sortBy: { column: 'name', order: 'desc' }
          });

        if (error) throw error;
        if (!Array.isArray(data) || data.length === 0) return [];

        const publicUrls = data
          .filter(file => file.name && !file.name.startsWith('.'))
          .map(file => {
            const { data: urlData } = supabaseClient.storage
              .from('attractions')
              .getPublicUrl(`${cleanFolder}/${file.name}`);
            return urlData ? urlData.publicUrl : '';
          })
          .filter(Boolean)
          .slice(0, 1);

        return publicUrls;
      } catch (err) {
        console.warn(`⚠️ [Supabase Storage] Could not list bucket folder "${attractionId}":`, err.message);
        return [];
      }
    },

    // =========================================================================
    // ANNOUNCEMENTS DATA (Supabase Sync)
    // =========================================================================

    /**
     * Map database row to client announcement object
     */
    mapAnnouncementFromDb(row) {
      if (!row) return null;

      // Compute relative timestamp
      let timeStr = 'Recently';
      if (row.created_at) {
        const diffMs = Date.now() - new Date(row.created_at).getTime();
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMins / 60);
        const diffDays = Math.floor(diffHours / 24);
        if (diffMins < 1) timeStr = 'Just now';
        else if (diffMins < 60) timeStr = `${diffMins} min${diffMins > 1 ? 's' : ''} ago`;
        else if (diffHours < 24) timeStr = `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
        else timeStr = `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
      }

      return {
        id: String(row.id),
        title: row.title || 'Broadcast Advisory',
        type: row.type || 'announcement',
        priority: row.priority || 'normal',
        target: row.author || 'All Visitors',
        author: row.author || 'Operations Desk',
        text: row.message || '',
        message: row.message || '',
        timestamp: timeStr,
        created_at: row.created_at,
        active: true
      };
    },

    /**
     * Map client announcement object to database row
     */
    mapAnnouncementToDb(ann) {
      if (!ann) return null;
      const numericId = typeof ann.id === 'number'
        ? ann.id
        : (/^\d+$/.test(String(ann.id || '')) ? parseInt(ann.id, 10) : Date.now());
      const payload = {
        id: numericId,
        title: ann.title || 'Broadcast Advisory',
        message: ann.text || ann.message || '',
        type: ann.type || 'announcement',
        priority: ann.priority || 'normal',
        author: ann.target || ann.author || 'Operations Desk'
      };
      return payload;
    },

    /**
     * Fetch announcements from Supabase `announcements` table
     */
    async fetchAnnouncements() {
      if (!supabaseClient) return null;
      try {
        const { data, error } = await supabaseClient
          .from('announcements')
          .select('*')
          .order('created_at', { ascending: false });

        if (error) throw error;
        if (!Array.isArray(data)) return [];
        return data.map(row => this.mapAnnouncementFromDb(row));
      } catch (err) {
        console.warn('⚠️ [Supabase] Failed to fetch announcements:', err.message);
        return null;
      }
    },

    /**
     * Insert a new broadcast announcement into Supabase `announcements`
     */
    async insertAnnouncement(ann) {
      if (!supabaseClient) return null;
      try {
        const dbPayload = this.mapAnnouncementToDb(ann);
        let { data, error } = await supabaseClient
          .from('announcements')
          .insert([dbPayload])
          .select('*')
          .single();

        // Fallback if table schema uses minimal columns (title, message, type)
        if (error && /column .* does not exist/i.test(error.message || '')) {
          const minimalPayload = {
            id: dbPayload.id,
            title: dbPayload.title,
            message: dbPayload.message,
            type: dbPayload.type
          };
          const retry = await supabaseClient
            .from('announcements')
            .insert([minimalPayload])
            .select('*')
            .single();
          data = retry.data;
          error = retry.error;
        }

        if (error) throw error;
        const saved = this.mapAnnouncementFromDb(data);
        console.log('⚡ [Supabase] Inserted announcement broadcast:', saved.title);
        return { success: true, data: saved };
      } catch (err) {
        console.warn('⚠️ [Supabase] Failed to insert announcement:', err.message);
        return { success: false, message: err.message };
      }
    },

    /**
     * Delete/Dismiss an announcement from Supabase `announcements`
     */
    async deleteAnnouncement(id) {
      if (!supabaseClient) return null;
      try {
        let query = supabaseClient.from('announcements').delete();
        if (/^\d+$/.test(String(id))) {
          query = query.eq('id', parseInt(id, 10));
        } else {
          query = query.eq('title', id);
        }
        const { error } = await query;
        if (error) throw error;
        console.log('⚡ [Supabase] Deleted announcement:', id);
        return { success: true };
      } catch (err) {
        console.warn('⚠️ [Supabase] Failed to delete announcement:', err.message);
        return { success: false, message: err.message };
      }
    },

    // =========================================================================
    // TOURIST PASSES & QR SCANNER INTEGRATION (Supabase Sync)
    // =========================================================================

    /**
     * Map database row from `passes` table to client pass object
     */
    mapPassFromDb(row) {
      if (!row || !row.pass_code) return null;
      const amtNum = row.amount_paid !== null && row.amount_paid !== undefined ? Number(row.amount_paid) : 0;
      let checkedInTime = null;
      if (row.scanned_at) {
        try {
          checkedInTime = new Date(row.scanned_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        } catch (e) {
          checkedInTime = row.scanned_at;
        }
      }
      return {
        id: row.id,
        code: String(row.pass_code).toUpperCase().trim(),
        visitorName: row.visitor_name || 'Tourist Guest',
        touristName: row.visitor_name || 'Tourist Guest',
        visitorEmail: row.visitor_email || '',
        userId: row.user_id || null,
        attractionId: row.attraction_id || 'rizal-monument',
        attraction: row.attraction_title || 'Rizal Monument',
        partySize: Number(row.party_size || 1),
        pax: Number(row.party_size || 1),
        validDate: row.pass_date || 'Today',
        date: row.pass_date || 'Today',
        slot: row.time_slot || '09:00 AM - 12:00 PM',
        passType: 'Standard Tourist Pass',
        amount: `₱${amtNum.toFixed(2)}`,
        status: row.status || 'valid',
        checkedInAt: checkedInTime,
        scannedAt: row.scanned_at || null,
        scannedBy: row.scanned_by || null,
        created_at: row.created_at
      };
    },

    /**
     * Map client pass object to database row for `passes` table
     */
    mapPassToDb(pass) {
      if (!pass) return null;
      const rawAmt = typeof pass.amount === 'number'
        ? pass.amount
        : parseFloat(String(pass.amount || '0').replace(/[^0-9.-]+/g, '')) || 0;
      const rawUserId = pass.userId || pass.bookedByUserId || null;
      const validUuid = rawUserId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(String(rawUserId))
        ? String(rawUserId)
        : null;
      return {
        pass_code: String(pass.code || '').toUpperCase().trim(),
        visitor_name: pass.visitorName || pass.touristName || 'Tourist Guest',
        visitor_email: pass.bookedByEmail || pass.visitorEmail || null,
        user_id: validUuid,
        attraction_id: pass.attractionId || null,
        attraction_title: pass.attraction || 'Attraction Entry',
        party_size: Number(pass.partySize || pass.pax || 1),
        pass_date: pass.validDate || pass.date || new Date().toISOString().split('T')[0],
        time_slot: pass.slot || '09:00 AM - 12:00 PM',
        amount_paid: rawAmt,
        status: pass.status || 'valid'
      };
    },

    /**
     * Map database row from `catalog_reservations` table to client pass object
     * Uses `booking_reference` as `pass_code` and `catalog_title` as `attraction_title`
     */
    mapCatalogReservationFromDb(row) {
      if (!row || !row.booking_reference) return null;
      const rawAmt = row.total_amount ?? row.amount_paid ?? row.amount ?? 0;
      const amtNum = typeof rawAmt === 'number'
        ? rawAmt
        : (parseFloat(String(rawAmt || '0').replace(/[^0-9.-]+/g, '')) || 0);
      const rawStatus = String(row.status || 'valid').toLowerCase().trim();
      const normalizedStatus = (rawStatus === 'confirmed' || rawStatus === 'paid' || rawStatus === 'active' || rawStatus === 'booked')
        ? 'valid'
        : rawStatus;
      let checkedInTime = null;
      if (row.scanned_at) {
        try {
          checkedInTime = new Date(row.scanned_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        } catch (_) {
          checkedInTime = row.scanned_at;
        }
      }
      const visitorName = row.visitor_name || row.guest_name || row.customer_name || row.full_name || 'Tourist Guest';
      const visitorEmail = row.visitor_email || row.guest_email || row.customer_email || row.email || '';
      const validDate = row.reservation_date || row.visit_date || row.booking_date || row.pass_date || row.date || 'Today';
      const slot = row.time_slot || row.slot || row.schedule || 'All Day';
      const partySize = Number(row.party_size || row.guests || row.guest_count || row.quantity || 1);
      return {
        id: row.id,
        code: String(row.booking_reference).toUpperCase().trim(),
        visitorName,
        touristName: visitorName,
        visitorEmail,
        bookedByEmail: visitorEmail,
        userId: row.user_id || null,
        bookedByUserId: row.user_id || null,
        attractionId: row.catalog_id || row.attraction_id || '',
        attraction: row.catalog_title || row.attraction_title || 'Catalog Reservation',
        partySize,
        pax: partySize,
        validDate,
        date: validDate,
        slot,
        passType: 'Catalog Reservation Pass',
        sourceTable: 'catalog_reservations',
        amount: `₱${amtNum.toFixed(2)}`,
        status: normalizedStatus,
        checkedInAt: checkedInTime,
        scannedAt: row.scanned_at || null,
        scannedBy: row.scanned_by || null,
        created_at: row.created_at
      };
    },

    /**
     * Fetch all passes from Supabase `passes` and `catalog_reservations` tables
     */
    async fetchPasses() {
      if (!supabaseClient) return null;
      try {
        const [passesRes, resvRes] = await Promise.allSettled([
          supabaseClient.from('passes').select('*').order('created_at', { ascending: false }),
          supabaseClient.from('catalog_reservations').select('*').order('created_at', { ascending: false })
        ]);

        const passesMap = {};
        let hadSuccess = false;

        if (resvRes.status === 'fulfilled' && !resvRes.value.error && Array.isArray(resvRes.value.data)) {
          hadSuccess = true;
          resvRes.value.data.forEach(row => {
            const mapped = this.mapCatalogReservationFromDb(row);
            if (mapped && mapped.code) {
              passesMap[mapped.code] = mapped;
            }
          });
        } else if (resvRes.status === 'fulfilled' && resvRes.value.error) {
          console.warn('⚠️ [Supabase] Failed to fetch catalog_reservations:', resvRes.value.error.message);
        }

        if (passesRes.status === 'fulfilled' && !passesRes.value.error && Array.isArray(passesRes.value.data)) {
          hadSuccess = true;
          passesRes.value.data.forEach(row => {
            const mapped = this.mapPassFromDb(row);
            if (mapped && mapped.code) {
              passesMap[mapped.code] = mapped;
            }
          });
        } else if (passesRes.status === 'fulfilled' && passesRes.value.error) {
          console.warn('⚠️ [Supabase] Failed to fetch passes:', passesRes.value.error.message);
        }

        return hadSuccess ? passesMap : null;
      } catch (err) {
        console.warn('⚠️ [Supabase] Failed to fetch passes:', err.message);
        return null;
      }
    },

    /**
     * Fetch a single pass by its pass_code (or catalog_reservations.booking_reference)
     */
    async getPassByCode(code) {
      if (!supabaseClient || !code) return null;
      try {
        const cleanCode = String(code).trim().toUpperCase();
        const { data, error } = await supabaseClient
          .from('passes')
          .select('*')
          .ilike('pass_code', cleanCode)
          .maybeSingle();

        if (!error && data) return this.mapPassFromDb(data);

        const { data: resvData, error: resvErr } = await supabaseClient
          .from('catalog_reservations')
          .select('*')
          .ilike('booking_reference', cleanCode)
          .maybeSingle();

        if (!resvErr && resvData) return this.mapCatalogReservationFromDb(resvData);
        return null;
      } catch (err) {
        console.warn('⚠️ [Supabase] getPassByCode error:', err.message);
        return null;
      }
    },

    /**
     * Insert or upsert a newly booked pass into Supabase `passes` table
     */
    async insertPass(pass) {
      if (!supabaseClient || !pass) return null;
      try {
        const dbPayload = this.mapPassToDb(pass);
        let { error } = await supabaseClient
          .from('passes')
          .upsert([dbPayload], { onConflict: 'pass_code' });

        // If attraction_id fails a foreign-key constraint (e.g. standalone event), retry with attraction_id: null
        if (error && dbPayload.attraction_id && /foreign key|violates|23503/i.test(error.message || '')) {
          const retryPayload = { ...dbPayload, attraction_id: null };
          const retryRes = await supabaseClient
            .from('passes')
            .upsert([retryPayload], { onConflict: 'pass_code' });
          error = retryRes.error;
        }

        if (error) throw error;
        console.log('⚡ [Supabase] Saved new tourist pass:', dbPayload.pass_code);
        return { success: true, data: pass };
      } catch (err) {
        console.warn('⚠️ [Supabase] Failed to insert pass:', err.message);
        return { success: false, message: err.message };
      }
    },

    /**
     * Update pass status in Supabase `passes` and `catalog_reservations` when scanned at entrance gate
     */
    async updatePassScanStatus(code, status, scannedBy = 'Digital Gate Scanner') {
      if (!supabaseClient || !code) return null;
      try {
        const cleanCode = String(code).trim().toUpperCase();
        const [passRes, resvRes] = await Promise.allSettled([
          supabaseClient
            .from('passes')
            .update({
              status: status,
              scanned_at: new Date().toISOString(),
              scanned_by: scannedBy
            })
            .ilike('pass_code', cleanCode),
          supabaseClient
            .from('catalog_reservations')
            .update({ status: status })
            .ilike('booking_reference', cleanCode)
        ]);

        const passErr = passRes.status === 'fulfilled' ? passRes.value.error : passRes.reason;
        const resvErr = resvRes.status === 'fulfilled' ? resvRes.value.error : resvRes.reason;
        if (passErr && resvErr) throw passErr;
        console.log(`⚡ [Supabase] Updated pass ${cleanCode} status to "${status}"`);
        return { success: true };
      } catch (err) {
        console.warn('⚠️ [Supabase] Failed to update pass scan status:', err.message);
        return { success: false, message: err.message };
      }
    },

    /**
     * Fetch capacity slots grouped by attraction_id from Supabase `capacity_slots` table
     */
    async fetchCapacitySlots() {
      if (!supabaseClient) return null;
      try {
        const { data, error } = await supabaseClient
          .from('capacity_slots')
          .select('*')
          .order('id', { ascending: true });
        if (error) throw error;
        const grouped = {};
        (data || []).forEach(row => {
          const attrId = row.attraction_id || row.attractionId;
          if (!attrId) return;
          if (!grouped[attrId]) grouped[attrId] = [];
          grouped[attrId].push({
            id: String(row.id),
            time: row.slot_time || row.time || '09:00 AM - 12:00 PM',
            booked: Number(row.booked_count ?? row.booked ?? 0),
            max: Number(row.max_capacity ?? row.max ?? 100),
            status: row.status || 'open'
          });
        });
        return grouped;
      } catch (err) {
        console.warn('⚠️ [Supabase] Failed to fetch capacity_slots:', err.message);
        return null;
      }
    },

    /**
     * Upsert a capacity slot into Supabase `capacity_slots` table
     */
    async upsertCapacitySlot(attractionId, slot) {
      if (!supabaseClient || !attractionId || !slot || !slot.id) return null;
      try {
        const payload = {
          id: String(slot.id),
          attraction_id: String(attractionId),
          slot_time: slot.time || '09:00 AM - 12:00 PM',
          booked_count: Number(slot.booked || 0),
          max_capacity: Number(slot.max || 100),
          status: slot.status || (Number(slot.booked || 0) >= Number(slot.max || 100) ? 'sold-out' : 'open')
        };
        const { error } = await supabaseClient
          .from('capacity_slots')
          .upsert(payload, { onConflict: 'id' });
        if (error) throw error;
        return { success: true };
      } catch (err) {
        console.warn('⚠️ [Supabase] Failed to upsert capacity slot:', err.message);
        return { success: false, message: err.message };
      }
    },

    /**
     * Subscribe to real-time changes on public catalog, announcements, and passes
     */
    subscribeToChanges(callbacks = {}) {
      if (!supabaseClient) return null;
      try {
        const channel = supabaseClient
          .channel('tourismhub-realtime-feed')
          .on('postgres_changes', { event: '*', schema: 'public', table: 'catalog' }, (payload) => {
            console.log('⚡ [Supabase Realtime] Catalog table event:', payload.eventType);
            if (typeof callbacks.onCatalogChange === 'function') callbacks.onCatalogChange(payload);
          })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, (payload) => {
            console.log('⚡ [Supabase Realtime] Announcements table event:', payload.eventType);
            if (typeof callbacks.onAnnouncementChange === 'function') callbacks.onAnnouncementChange(payload);
          })
          .on('postgres_changes', { event: '*', schema: 'public', table: 'passes' }, (payload) => {
            console.log('⚡ [Supabase Realtime] Passes table event:', payload.eventType);
            if (typeof callbacks.onPassChange === 'function') callbacks.onPassChange(payload);
          })
          .subscribe();

        return channel;
      } catch (err) {
        console.warn('⚠️ [Supabase Realtime] Failed to subscribe:', err.message);
        return null;
      }
    }
  };

  window.TourismHubSupabase = TourismHubSupabase;

})(window);
