# Ordvi 2.0 — Chess Café PWA

## Product
Private, asynchronous two-player chess and draughts with a message optionally attached to each completed move. Moves without messages are allowed; standalone messages are forbidden.

## V1 requirements
- Installable mobile-first PWA for iOS, Android and desktop; German, English and Russian UI.
- Chess with full legal move validation, promotion, castling, en passant, checkmate, stalemate and draws.
- Draughts with an explicitly chosen ruleset (proposed: 8×8 German draughts); full multi-capture is one turn.
- Local durable player identity using signing keys; encrypted recovery export.
- Single-use private invitation with expiring token; bind two public keys to the game.
- Local drafts and event history, offline reading, queued sends, idempotent retry.
- Transport abstraction with configurable Nostr relays, signed events, duplicate detection and reconciliation.
- Per-move optional text, cryptographically encrypted to the other player. Relay should see as little metadata as practical.
- UI distinguishes queued locally / acknowledged by relay / observed by opponent.
- Relay connectivity diagnostics on both German and Russian networks without VPN.

## Event protocol (version 1)
Event envelope: protocol_version, game_id, event_id, actor_pubkey, previous_event_hash, ply, game_type, encrypted_payload, signature.
Encrypted payload: move (UCI for chess; canonical full turn for draughts), optional message, timestamp.
Canonical serialization, authenticated encryption and key exchange must be specified and audited before live use. Never put invitation secrets in server logs.
A game advances only on a valid signed event from the expected player that follows the last accepted event. Local moves are provisional until reconciled.

## Transport
Use a pluggable adapter: publish(event), query(game, cursor), subscribe(game), healthcheck().
Initial Nostr relay candidates are unverified for Russian reachability. Multiple relay URLs are configurable; relay ACK does not imply opponent receipt. Event persistence and relay policy must be tested. No guarantee of VPN-free access.

## Implementation stages
1. PWA shell, language switcher, identity and invitation UI.
2. Game engines and local move-plus-message composer with tests.
3. Encrypted signed event protocol and relay adapter with synchronization tests.
4. Two-device end-to-end testing and diagnostics in Germany and Russia.
5. Accessibility, offline handling, recovery, release.

## Security / correctness decisions still to finalize
- Draughts variant and draw rules.
- Cryptographic library and Nostr event kinds, retention, relay policies.
- Multi-device identity recovery and conflict resolution.
- Event encryption, metadata leakage, key rotation and lost-device behavior.
- Abuse controls and invitation expiration.

## Deployment
Keep main and existing GitHub Pages deployment untouched until the new PWA is verified. Work on develop/ordvi-chess-cafe. Previous translator version is preserved at archive/ordvi-translator.
