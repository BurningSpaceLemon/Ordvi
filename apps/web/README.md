# Ordvi Chess Café — first implementation slice

This is an early **local chess demo**, not yet a multiplayer application. It contains a React/Vite board using chess.js, optional move-linked text, three language options, and prototype modules for identity, invitations, and Nostr relay connectivity. The new modules are not yet wired to the UI or a secure multiplayer protocol.

## Run locally

\`\`\`sh
cd apps/web
npm install
npm run dev
\`\`\`

## Known limitations

- Moves and messages only exist in React memory; refreshing loses the game.
- Both colors play on the same device.
- Chess promotion defaults to queen; no promotion choice UI.
- Checkers is not yet implemented.
- Identity module currently stores an unencrypted secret in localStorage. **Prototype only, do not use with real identities or secrets.**
- Invitation links are **not secure or claimable yet**; the invite module is a data-format prototype, not an access-control mechanism.
- Relay module is connectivity/publish/query scaffolding only; **no encrypted game events, peer authentication, replay protection, durable delivery, or reconciliation** yet.
- Manifest needs icons and a service worker before installability can be claimed.
- No Russia connectivity test has been performed.

Keep the original app on main until a verified release.
