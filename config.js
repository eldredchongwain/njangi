// Public settings for the Njangi web app. These values are safe to publish:
// the publishable key only allows what the database's row-level security and
// functions allow. Never put a service-role key here.
window.NJ_CONFIG = {
  url: 'https://tkgeuzmchtypmmpbyjkx.supabase.co',
  key: 'sb_publishable_9jZbzkevI7-6quwim_M5wQ_thYFovhR',
  // Turn on once an SMS provider is connected in Supabase → Authentication → Providers → Phone.
  phoneAuth: false,
  // Turn on once a licensed payment provider is connected (see README → Payments).
  payments: false
};
