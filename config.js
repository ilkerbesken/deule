// Deule – backend settings. The only file to change when the backend moves.
// provider: 'supabase' today; another adapter (e.g. 'firebase') can be added in cloud.js later.
// Leave key empty and the app runs as before: no login, data only on this device.
// Only the public (publishable / anon) key goes here – never the database password or a service_role/secret key.
window.DEULE_CONFIG = {
  provider: 'supabase',
  supabase: {
    url: 'https://jjiivofrfttxznbpjudj.supabase.co',
    key: 'sb_publishable_JdSotRxRYSEc8_4FEO0vbg_85X9cApV'
  }
};
