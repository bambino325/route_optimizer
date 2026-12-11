# Logistics Route Optimizer

[![CI](../../actions/workflows/ci.yml/badge.svg)](../../actions/workflows/ci.yml)

A Next.js application for planning delivery routes across multiple couriers. It compares balanced and geographic assignment, then improves routes with Relocate, Swap, and 2-opt optimization.

![Map of Belgrade with the optimized road routes of three couriers, numbered stops, and the distance of each route](docs/images/route-map.png)

## Getting started

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env.local`.
3. Start the app with `npm run dev` and open [http://localhost:3000](http://localhost:3000). Scenarios above 51 locations also require the local OSRM container: [prepare the map](#preparing-the-local-osrm-map) once, then start it as described in the [Docker](#docker) section.

The routing provider is selected automatically from the total number of locations, including the warehouse. Scenarios with up to 51 locations use the public OSRM demo server. It needs no API key or local map data. The application queues OSRM Demo requests at least 1.1 seconds apart to follow the demo server's one-request-per-second policy. The demo is intended for reasonable non-commercial use and does not guarantee uptime, latency, or data freshness. The routing coordinates are sent to the shared demo server.

## Scenario CSV files

Use the **Download CSV Template** button for the expected columns: `type`, `name`, `latitude`, `longitude`, and an optional `courier_count` on the warehouse row. Both comma-separated files and semicolon-separated files with decimal commas (as Excel saves them in Serbian and similar locales) are accepted.

## How the optimization works

1. **Geographic assignment** groups nearby deliveries, split evenly between couriers.
2. **Relocate** moves single deliveries between couriers. Each courier may end up about 10% (at least one delivery) above or below the even share.
3. **Swap** exchanges deliveries between two couriers.
4. **2-opt** reorders the stops of each courier.

These are heuristics: they give good routes quickly, but not a guaranteed optimum. The dashboard shows the total after each step:

![Algorithm comparison for the demo scenario: 68.39 km with balanced distribution, reduced to 48.53 km after 2-opt](docs/images/algorithm-comparison.png)

## Tests

Run `npm test` for the algorithm and CSV tests, and `npm run lint` for linting. GitHub Actions runs both, plus a production build, on every push to the main branch and on pull requests.

## Routing providers

The dashboard shows which OSRM mode the current scenario will use:

- **OSRM Demo** — selected for 2–51 total locations. No API key or map download is required. It depends on the public demo server and is intended for low-volume educational use.
- **Local OSRM** — selected for 52–500 total locations. It needs no API key, but requires the local OSRM Compose service and already downloaded and processed map data.

Scenarios above 500 total locations are rejected. If a scenario above 51 locations is applied while Local OSRM is not running, the app explains that the local Compose service is required and displays the straight-line fallback. OSRM Demo requests are rate-limited in the Next.js server process; the limiter is intended for this single-instance educational setup.

## Preparing the Local OSRM map

Local OSRM needs a processed road map. It is too large for the Git repository, so it has to be prepared once on each computer. For Serbia you need Docker running with at least 2 GB of memory, and about 1 GB of free disk space. Processing takes a few minutes.

1. Create an `osrm-data` folder in the project root. Download the [Serbia map from Geofabrik](https://download.geofabrik.de/europe/serbia-latest.osm.pbf) (about 240 MB of OpenStreetMap data) and save it as `osrm-data/serbia-latest.osm.pbf`. The browser may suggest a name with a date, so rename the file if needed.

2. Process the map by running these commands one by one from the project root, in PowerShell or in a Linux/macOS terminal:

   ```bash
   docker run --rm -t -v "${PWD}/osrm-data:/data" ghcr.io/project-osrm/osrm-backend:v26.11.0-debian osrm-extract -p /opt/car.lua /data/serbia-latest.osm.pbf
   docker run --rm -t -v "${PWD}/osrm-data:/data" ghcr.io/project-osrm/osrm-backend:v26.11.0-debian osrm-partition /data/serbia-latest
   docker run --rm -t -v "${PWD}/osrm-data:/data" ghcr.io/project-osrm/osrm-backend:v26.11.0-debian osrm-customize /data/serbia-latest
   ```

3. Start Local OSRM with one of the commands in the [Docker](#docker) section.

If `osrm-extract` stops without a clear error, Docker probably ran out of memory; increase its memory limit and try again.

To use another region, download its `.osm.pbf` file from [Geofabrik](https://download.geofabrik.de/), use its name in the commands above, and set that name without the extension in a `.env` file in the project root, for example `OSRM_MAP_NAME=croatia-latest`.

## Future improvements

- Add an explicit setup script for Local OSRM that downloads an OSM extract and runs the required preprocessing steps. It should run only when the user chooses Local OSRM; OSRM Demo should remain the no-download default.
- Let users choose the map region and explain the expected download size and preprocessing time before starting.
- Keep downloaded and processed map files outside the Git repository and Next.js image.

## Docker

For normal development, continue using `npm run dev`.

To run the built Next.js application (scenarios up to 51 total locations use the public OSRM Demo server):

```bash
docker compose up --build
```

This starts only the Next.js application. It does not start an OSRM container or download map data.

To run the app together with Local OSRM (required for scenarios above 51 locations):

```bash
docker compose -f compose.yaml -f compose.osrm.yaml up --build
```

If Next.js is running on the host with `npm run dev`, start only the Local OSRM service with:

```bash
docker compose -f compose.yaml -f compose.osrm.yaml up -d osrm
```

This mounts the [processed map](#preparing-the-local-osrm-map) from `osrm-data/` into the OSRM container and connects the app to it at `http://osrm:5000` over the Compose network. The local OSRM server is configured to accept table requests up to 500 locations and route requests up to 501 waypoints (a closed route repeats the warehouse). The files stay on your computer and are not copied into the Next.js image. The host port `5001` is exposed only on this computer, for `npm run dev` and local checks. OSRM may need time to load its map data after startup; if routing is initially unavailable, wait for the container to start and reload the page.

Both Docker commands read `.env.local` at runtime. The file is excluded from the image build. The Docker image runs the production Next.js server; `npm run dev` remains the local development workflow.
