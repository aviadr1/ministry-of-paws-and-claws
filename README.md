# Ministry of Paws & Claws

A multiplayer Dogs-vs-Cats political/corporate card game with zero external dependencies (pure Node.js + HTML/CSS/JS + Server-Sent Events).

## Deploy Online (Free, No Login for Players)

Because multiplayer room state lives in memory over SSE, use a long-running Node host (**Render** or **Railway** — not serverless Vercel):

- **Render (1-click free tier)**: [![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/aviadr1/ministry-of-paws-and-claws)
- **Railway**: Create a new project → *Deploy from GitHub repo* → select `aviadr1/ministry-of-paws-and-claws` → Railway automatically runs `node server.js`.

Once deployed, just share the public URL — anyone can enter a name and join with no account or login!

## Run Locally / LAN

```bash
node server.js
# Opens on http://localhost:3456 (or PORT=3457 node server.js)
```

## Quick Rules

- **Stage 1 — Hoarding**: Build Businesses (`🐶 BIZ`), combine 2 Businesses into a **Conglomerate** (`+1 play/turn`), enact table-wide **Conditional Regulations** (`🐱 REG`), and collect **Ministry** (Peace / Education / Love / Wealth) or **Affiliation** (`◆ Oligarchy`, `● Idiocracy`, `▲ Kleptocracy`, `★ Theocracy`) sets.
- **Stage 2 — Cleanout**: Triggered at 3 Businesses (Conglomerates count as 2), a 4-of-a-kind set, or 5 Crises globally. Shed your party down to **1 card** — the moment you reach it on your turn you win — or be the last survivor!
- **Austerity Bombs**: Drawing one eliminates you unless defused by `Hedge`, a face-down `Trap`, or a `Take`-counter; defused Bombs reinsert into the top 20 cards of the deck.
