# Douxu local open-source workbench

- This is the FREE local edition. Never reintroduce purchases, membership, quota, redemption, proprietary hosted model keys or background billing calls.
- Run `npm install`, `npm run check`, `npm test`, then `npm start` (Node.js >=24). Use `DOUXU_PORT` to avoid conflicting with another local instance.
- Preserve real generation, image editing, inventory, local persistence and unrestricted exports. Do not replace the app with a static demo.
- Core tools must work without Python, accounts or internet after npm dependencies are installed. Optional local background removal requires `npm run setup:background`, or a user-owned HTTP/local-Agent adapter in config.json.
- External style generation is prompt-copy-and-reimport only. Do not send source images anywhere without an explicit operation selected by the user.
- APIs listen on loopback. Reject cross-origin mutations and arbitrary filesystem paths; never execute model output as commands.
- Data, models, caches, credentials and config.json must remain untracked. Distribute only licensed source and sample data. Do not add personal photos or the old commercial database.
- For local agent integration start with GET /api/agent/capabilities. Upload image bytes to /api/assets, then POST /api/agent/generate; do not automate paid external image generation.
