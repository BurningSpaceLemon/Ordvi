import { finalizeEvent, verifyEvent, type Event as NostrEvent } from 'nostr-tools/pure';
import * as nip44 from 'nostr-tools/nip44';
import { getOrCreateIdentity } from '../identity/identity';
import { publishToRelays, queryRelays } from '../sync/relays';
import { createInvite, invitationUrl, readInvite, type Invite } from '../invitations/invitations';
import { Chess } from 'chess.js';

const KIND = 2777; // regular, non-replaceable app-specific encrypted events; not NIP-17 gift wraps
const STORE = 'ordvi.games.prototype.v1';
export type GameRecord = { gameId: string; peer: string | null; inviteToken: string | null; side: 'w' | 'b'; createdAt: number };
type Packet = { type: 'accept'; gameId: string; token: string; player: string } |
 { type: 'move'; gameId: string; ply: number; previousFen: string; uci: string; message: string; previousEventId: string | null };
export type MoveRecord = { eventId: string; player: string; ply: number; uci: string; san: string; message: string; fen: string };
export type SyncedGame = { game: GameRecord; fen: string; moves: MoveRecord[]; conflicts: string[] };

const validKey = (s:string) => /^[0-9a-f]{64}$/.test(s);
function games(): GameRecord[] { try { const v=JSON.parse(localStorage.getItem(STORE)||'[]');return Array.isArray(v)?v:[]; } catch{return [];} }
function save(record:GameRecord) { localStorage.setItem(STORE,JSON.stringify([...games().filter(g=>g.gameId!==record.gameId),record])); }
export function listGames():GameRecord[]{return games();}
export function makeInvitation():string { const me=getOrCreateIdentity(); const invite=createInvite(me.publicKey); save({gameId:invite.gameId,peer:null,inviteToken:invite.token,side:'w',createdAt:Date.now()});return invitationUrl(invite); }
function encryptPacket(packet:Packet,recipient:string):NostrEvent {
 const me=getOrCreateIdentity();if(!validKey(recipient))throw new Error('Invalid recipient');
 const key=nip44.getConversationKey(me.secretKey,recipient);
 return finalizeEvent({kind:KIND,created_at:Math.floor(Date.now()/1000),tags:[['p',recipient]],content:nip44.encrypt(JSON.stringify(packet),key)},me.secretKey);
}
function decode(event:NostrEvent):Packet|null {
 if(event.kind!==KIND||!verifyEvent(event)||event.content.length>12000)return null;
 try { const me=getOrCreateIdentity();const key=nip44.getConversationKey(me.secretKey,event.pubkey);const packet=JSON.parse(nip44.decrypt(event.content,key));
 if(packet?.type==='accept' && validKey(packet.player) && packet.player===event.pubkey && /^[a-f0-9]{32}$/.test(packet.gameId) && /^[a-f0-9]{64}$/.test(packet.token))return packet;
 if(packet?.type==='move' && /^[a-f0-9]{32}$/.test(packet.gameId) && Number.isInteger(packet.ply) && packet.ply>=0 && typeof packet.previousFen==='string' && typeof packet.uci==='string' && /^[a-h][1-8][a-h][1-8][qrbn]?$/.test(packet.uci) && typeof packet.message==='string' && packet.message.length<=1000 && (packet.previousEventId===null || /^[a-f0-9]{64}$/.test(packet.previousEventId)))return packet;
 }catch{}return null;
}
async function addressedEvents():Promise<NostrEvent[]> {
 const me=getOrCreateIdentity();const events=await queryRelays([{kinds:[KIND],'#p':[me.publicKey],limit:500}]);
 return [...new Map(events.map(e=>[e.id,e])).values()].filter(e=>e.tags.some(t=>t[0]==='p'&&t[1]===me.publicKey));
}
export async function acceptInvitation(url:string):Promise<GameRecord> {
 const invite=readInvite(url);if(!invite)throw new Error('Invalid invitation');
 if(Date.now()-invite.createdAt>7*86400000||invite.createdAt>Date.now()+600000)throw new Error('Invitation expired');
 const me=getOrCreateIdentity();if(invite.inviterPublicKey===me.publicKey)throw new Error('Cannot invite yourself');
 const existing=games().find(g=>g.gameId===invite.gameId);if(existing)return existing;
 const record:GameRecord={gameId:invite.gameId,peer:invite.inviterPublicKey,inviteToken:null,side:'b',createdAt:Date.now()};
 const packet:Packet={type:'accept',gameId:invite.gameId,token:invite.token,player:me.publicKey};
 const result=await publishToRelays(encryptPacket(packet,invite.inviterPublicKey));
 if(!result.accepted)throw new Error('No relay accepted the invitation');
 save(record);return record;
}
export async function refreshPairing(record:GameRecord):Promise<GameRecord> {
 if(record.peer||!record.inviteToken)return record;
 const events=await addressedEvents();
 for(const event of events){const packet=decode(event);if(packet?.type==='accept'&&packet.gameId===record.gameId&&packet.token===record.inviteToken&&event.pubkey!==getOrCreateIdentity().publicKey){
 const updated={...record,peer:event.pubkey,inviteToken:null};save(updated);return updated;
 }}return record;
}
export async function sendMove(record:GameRecord,fen:string,from:string,to:string,message:string,moves:MoveRecord[]):Promise<void> {
 if(!record.peer)throw new Error('Opponent has not accepted');
 const me=getOrCreateIdentity();const side=record.side;
 const chess=new Chess(fen);if(chess.turn()!==side)throw new Error('Not your turn');
 if(message.length>1000)throw new Error('Message too long');
 const move=chess.move({from,to,promotion:'q'});
 if(!move)throw new Error('Illegal move');
 const packet:Packet={type:'move',gameId:record.gameId,ply:moves.length,previousFen:fen,uci:move.from+move.to+(move.promotion||''),message:message.trim(),previousEventId:moves.at(-1)?.eventId||null};
 const result=await publishToRelays(encryptPacket(packet,record.peer));
 if(!result.accepted)throw new Error('No relay accepted the move');
 // Local event echo and durable outbox are not implemented yet.
}
export async function synchronize(record:GameRecord):Promise<SyncedGame> {
 const me=getOrCreateIdentity();const events=await addressedEvents();
 // Sender must also query own authored events: outbound packets are addressed to the peer.
 const outbound=await queryRelays([{kinds:[KIND],authors:[me.publicKey],limit:500}]);
 const candidates=[...new Map([...events,...outbound].map(e=>[e.id,e])).values()]
  .filter(e=>verifyEvent(e)&&e.kind===KIND&&(e.pubkey===me.publicKey||e.pubkey===record.peer));
 const decoded:{event:NostrEvent;packet:Extract<Packet,{type:'move'}>}[]=[];
 for(const event of candidates){
  let packet:Packet|null=null;
  if(event.pubkey===me.publicKey){if(!record.peer)continue;try{const key=nip44.getConversationKey(me.secretKey,record.peer);packet=JSON.parse(nip44.decrypt(event.content,key));}catch{continue;}}
  else packet=decode(event);
  if(packet?.type==='move'&&packet.gameId===record.gameId&&typeof packet.uci==='string'&&typeof packet.message==='string'&&packet.message.length<=1000&&Number.isInteger(packet.ply))decoded.push({event,packet});
 }
 const board=new Chess();const moves:MoveRecord[]=[];const conflicts:string[]=[];
 while(true){
  const next=decoded.filter(x=>x.packet.ply===moves.length && x.packet.previousFen===board.fen() && x.packet.previousEventId===(moves.at(-1)?.eventId||null) && x.event.pubkey===(board.turn()===record.side?me.publicKey:record.peer));
  if(!next.length)break;
  if(next.length>1){conflicts.push('Conflicting moves at ply '+moves.length);break;}
  const {event,packet}=next[0];
  try{const move=board.move({from:packet.uci.slice(0,2),to:packet.uci.slice(2,4),promotion:packet.uci[4]||'q'});if(!move)break;
  moves.push({eventId:event.id,player:event.pubkey,ply:packet.ply,uci:packet.uci,san:move.san,message:packet.message,fen:board.fen()});}
  catch{conflicts.push('Invalid move at ply '+moves.length);break;}
 }
 return {game:record,fen:board.fen(),moves,conflicts};
}
