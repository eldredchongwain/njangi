// Public settings for the NjangiKwat app. Everything here is safe to publish:
// the publishable key and the push "public" key only allow what the
// database rules allow. Never put a service-role key or a private key here.
window.NJ_CONFIG = {
  url: 'https://tkgeuzmchtypmmpbyjkx.supabase.co',
  key: 'sb_publishable_9jZbzkevI7-6quwim_M5wQ_thYFovhR',
  // Address of the web app; used for invite and share links (also from inside the phone apps).
  siteUrl: 'https://njangikwat.ayongnestudio.com/',
  // Web push (browser and installed web app). The matching private key is a Supabase secret.
  vapidPublicKey: 'BG8_bHiqB8u1Cm7FtKcNHCivW6uLXaGUhAKCDwbUU7i0UCJE4ppJouMQniZrFjX1lkh-vTgTO6TZ_tAyr78a4lU',
  // Turn on once an SMS provider is connected in Supabase → Authentication → Providers → Phone.
  phoneAuth: false,
  // Turn on once the SMS provider (e.g. Twilio) has WhatsApp enabled.
  whatsappAuth: false,
  // Turn on once a licensed payment provider is connected (README → Payments).
  payments: false // unused since migration 021: the admin switch and each group's choice decide
};
