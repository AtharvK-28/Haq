import type { MetadataRoute } from 'next';

/** Installable like a phone app ("Add to Home screen"); works with no signal once opened. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'मज़दूरी हिसाब · Mazdoori Hisaab',
    short_name: 'हिसाब',
    description: 'A voice wage diary for daily-wage workers. Works with no signal; entries are sealed when the connection returns.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    // Manifest colours must be literal values: the light theme's --bg and --primary.
    background_color: '#f6f3ee',
    theme_color: '#b5481f',
    lang: 'hi',
    icons: [{ src: '/icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }],
    // "Share → Mazdoori Hisaab" from the SMS app: a bank credit SMS becomes a payment to confirm.
    // (Next's type wants a list of params; the Web Share Target spec wants this object.)
    share_target: { action: '/sms', method: 'get', params: { title: 'title', text: 'text' } } as unknown as MetadataRoute.Manifest['share_target'],
  };
}
