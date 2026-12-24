import { generateSecretKey, getPublicKey } from 'nostr-tools/pure';
const KEY = 'ordvi.identity.v1';
export type Identity = { publicKey: string; secretKey: Uint8Array };
function hex(bytes: Uint8Array): string { return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join(''); }
function unhex(value:string): Uint8Array { if(!/^[a-f0-9]{64}$/i.test(value))throw new Error('Invalid secret key');return new Uint8Array(value.match(/../g)!.map(x=>parseInt(x,16))); }
/** V1 prototype: localStorage is NOT safe against XSS or shared-device access. Replace with encrypted recovery and protected storage before release. */
export function getOrCreateIdentity(): Identity {
 let secret=localStorage.getItem(KEY);
 if(!secret){secret=hex(generateSecretKey());localStorage.setItem(KEY,secret);}
 const secretKey=unhex(secret);
 return {secretKey,publicKey:getPublicKey(secretKey)};
}
export function exportIdentityWarning():string {return 'Identity is stored on this browser only. Clearing browser data will lose access. Do not use for important games yet.';}
