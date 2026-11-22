# Logistics Route Optimizer

A Next.js application for planning delivery routes across multiple couriers. It compares balanced and geographic assignment, then improves routes with Relocate, Swap, and 2-opt optimization.

## Getting started

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Start the app with `npm run dev` and open [http://localhost:3000](http://localhost:3000).

The default routing provider is the public OSRM demo server. It needs no API key and does not require local map data. The application queues OSRM Demo requests at least 1.1 seconds apart to follow the demo server's one-request-per-second policy. The demo is intended for reasonable non-commercial use and does not guarantee uptime, latency, or data freshness. The routing coordinates are sent to the shared demo server.

## Routing providers

The dashboard offers two OSRM modes:

- **OSRM Demo** — the default online service. No API key or map download is required. It depends on the public demo server and is intended for low-volume educational use.
- **Local OSRM** — runs against a local OSRM backend and map data. It needs no API key, but the regional OSM extract must be downloaded and processed first.

When a provider is unavailable or cannot find a route, the app explains the issue and falls back to straight-line distances or map connections. OSRM Demo requests are rate-limited in the Next.js server process; the limiter is intended for this single-instance educational setup.

## Future improvements

- Add an explicit setup script for Local OSRM that downloads an OSM extract and runs the required preprocessing steps. It should run only when the user chooses Local OSRM; OSRM Demo should remain the no-download default.
- Let users choose the map region and explain the expected download size and preprocessing time before starting.
- Keep downloaded and processed map files outside the Git repository and Next.js image.

## Docker

For normal development, continue using `npm run dev`.

To run the built Next.js application using the public OSRM Demo server:

```bash
docker compose up --build
```

This starts only the Next.js application. It does not start an OSRM container or download map data.

To run the app together with the optional local OSRM service:

```bash
docker compose -f compose.yaml -f compose.osrm.yaml up --build
```

This mounts the already processed Serbia data from `osrm-data/` into the OSRM container and connects the app to it at `http://osrm:5000` over the Compose network. The files stay on your computer and are not copied into the Next.js image. The host port `5001` is also exposed for local checks. OSRM may need time to load its map data after startup; if routing is initially unavailable, wait for the container to start and reload the page.

Both Docker commands read `.env.local` at runtime. The file is excluded from the image build. The Docker image runs the production Next.js server; `npm run dev` remains the local development workflow.
