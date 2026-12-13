// Prints a new web-push key pair for production. Put them in the host's secret settings, never in git.
import { generateVAPIDKeys } from 'web-push';

const keys = generateVAPIDKeys();
console.log(`VAPID_PUBLIC_KEY=${keys.publicKey}\nVAPID_PRIVATE_KEY=${keys.privateKey}`);
