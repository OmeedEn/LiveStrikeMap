/**
 * Generate VAPID keys for Web Push notifications.
 *
 * Usage: npx tsx scripts/generate-vapid-keys.ts
 *
 * The output public and private keys should be added to your .env files:
 *   - NEXT_PUBLIC_VAPID_PUBLIC_KEY  (frontend .env)
 *   - VAPID_PUBLIC_KEY              (worker .env)
 *   - VAPID_PRIVATE_KEY             (worker .env)
 */

import webPush from 'web-push';

const vapidKeys = webPush.generateVAPIDKeys();

console.log('VAPID Keys Generated');
console.log('====================\n');
console.log('Add these to your .env files:\n');
console.log('# Frontend (.env.local)');
console.log(`NEXT_PUBLIC_VAPID_PUBLIC_KEY=${vapidKeys.publicKey}\n`);
console.log('# Worker (.env)');
console.log(`VAPID_PUBLIC_KEY=${vapidKeys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${vapidKeys.privateKey}`);
console.log(`VAPID_CONTACT=mailto:admin@livestrikemap.com`);
