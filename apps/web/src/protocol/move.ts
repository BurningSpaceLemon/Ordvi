import { Chess } from 'chess.js';
export type MoveWithMessage={version:1;gameId:string;ply:number;previousFen:string;uci:string;message?:string;createdAt:number};
/** Validate locally. Relay events and opponent keys are NOT yet connected. */
export function createMove(gameId:string,fen:string,from:string,to:string,message:string):MoveWithMessage{const chess=new Chess(fen);const ply=chess.history().length;const result=chess.move({from,to,promotion:'q'});if(!result)throw new Error('Illegal move');if(message.length>1000)throw new Error('Message too long');return {version:1,gameId,ply,previousFen:fen,uci:from+to+(result.promotion||''),...(message.trim()?{message:message.trim()}:{}),createdAt:Date.now()};}
