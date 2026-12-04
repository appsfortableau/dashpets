# DashPets worldwide counter

A Cloudflare Worker with one Durable Object. DashPets viewers who switch on
**Worldwide counter** (Settings → Behaviour) send `POST /beat` every 30 s with
an anonymous id that changes on every page load, the number of pets on screen,
and how many treats, balls, pets, tricks and hatches happened since the last beat.
The response holds the worldwide numbers for the badge.

```bash
npm install
npm run dev      # http://localhost:8787, DashPets dev already points here (.env.development)
npm run deploy   # then set VITE_COMMUNITY_URL to the Worker URL in ../.env.production and rebuild DashPets
```

Allowed origins are in `ORIGINS` in `src/index.ts`.
