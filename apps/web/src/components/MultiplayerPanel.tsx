import { useEffect, useState } from 'react';
import { getOrCreateIdentity } from '../identity/identity';
import { acceptInvitation, listGames, makeInvitation, refreshPairing, synchronize, type GameRecord, type SyncedGame } from '../multiplayer/session';
import { relayList, setRelayList, testRelays } from '../sync/relays';

export function MultiplayerPanel({onOpen}:{onOpen:(game:SyncedGame)=>void}){
 const [id,setId]=useState('');const [games,setGames]=useState<GameRecord[]>([]);
 const [link,setLink]=useState('');const [input,setInput]=useState('');const [busy,setBusy]=useState(false);
 const [status,setStatus]=useState('');const [relays,setRelays]=useState(relayList().join('\n'));
 useEffect(()=>{try{setId(getOrCreateIdentity().publicKey);setGames(listGames());}catch(e){setStatus(String(e));}},[]);
 async function act(task:()=>Promise<void>){setBusy(true);try{await task();setGames(listGames());}catch(e){setStatus(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
 return <section className="panel multiplayer"><h2>♜ Private Partien · Private games · Частные партии</h2>
 <p className="muted">Prototype: relay availability and delivery are not guaranteed. Identity keys are not yet safely backed up.</p>
 <div className="identity"><small>Player ID</small><code>{id? id.slice(0,14)+'…'+id.slice(-8):'…'}</code></div>
 <button className="secondary" disabled={busy} onClick={()=>{try{setLink(makeInvitation());setGames(listGames());setStatus('Share this invitation privately.');}catch(e){setStatus(String(e));}}}>Create private invitation</button>
 {link&&<div className="invite"><textarea readOnly value={link}/><button className="secondary" onClick={()=>navigator.clipboard.writeText(link).then(()=>setStatus('Copied')).catch(()=>setStatus('Copy failed'))}>Copy invitation</button></div>}
 <div className="invite"><input aria-label="Invitation URL" placeholder="Paste invitation link…" value={input} onChange={e=>setInput(e.target.value)}/><button disabled={busy||!input} onClick={()=>act(async()=>{await acceptInvitation(input);setInput('');setStatus('Invitation accepted on at least one relay.');})}>Join game</button></div>
 <div className="gamelist">{games.map(g=><div className="gameitem" key={g.gameId}><span>{g.gameId.slice(0,10)}… · {g.side==='w'?'White':'Black'} · {g.peer?'Paired':'Waiting for opponent'}</span><button disabled={busy} onClick={()=>act(async()=>{const paired=await refreshPairing(g);if(!paired.peer){setStatus('No acceptance found yet.');return;}const synced=await synchronize(paired);onOpen(synced);setStatus(synced.conflicts.join('; ')||'Synchronized.');})}>Sync & open</button></div>)}</div>
 <details><summary>Relay diagnostics</summary><textarea value={relays} onChange={e=>setRelays(e.target.value)} aria-label="Relay addresses"/><button className="secondary" onClick={()=>{try{setRelayList(relays.split(/\s+/).filter(Boolean));setStatus('Relay list saved');}catch(e){setStatus(String(e));}}}>Save relays</button><button className="secondary" disabled={busy} onClick={()=>act(async()=>{const results=await testRelays();setStatus(results.map(r=>r.url+': '+(r.connected?r.latencyMs+' ms':'unreachable')).join(' | '));})}>Test relays</button></details>
 {status&&<p role="status" className="note">{status}</p>}
 </section>;
}
