# Dataflix — Snowflake Internal Marketplace (SPCS)

A production-ready **React + TypeScript + Vite** + **Python FastAPI** application hosted in **Snowpark Container Services (SPCS)** that sits on top of your **Snowflake Internal Marketplace**, turning tables, metadata, column lineage, and access requests into a Netflix-inspired discovery experience for business users.

## Architecture

```
Browser (Business Users & Analysts)
        │  HTTPS (SPCS public ingress endpoint)
        ▼
┌──────────────────────────────────────────────────────────┐
│  Snowpark Container Services (single container, :8080)   │
│  ┌─────────────────────┐  ┌───────────────────────────┐  │
│  │  React + TS + Vite  │  │  FastAPI Backend          │  │
│  │  (static /dist)     │◄─┤  /api/catalog             │  │
│  │  • Marketplace Home │  │  /api/products/{id}       │  │
│  │  • Constellations   │  │  /api/access-requests     │  │
│  │  • Story Sheet      │  │  /health                  │  │
│  │  • Data/Col Lineage │  └────────────┬──────────────┘  │
│  └─────────────────────┘               │                 │
└────────────────────────────────────────┼─────────────────┘
                                         │ OAuth token:
                                         │ /snowflake/session/token
                                         ▼
              Snowflake Internal Marketplace & ACCOUNT_USAGE
              (INFORMATION_SCHEMA, OBJECT_DEPENDENCIES, ACCESS_HISTORY)
```

## Key Features
- **Locked Dataflix Cinema Theme** (Dark default + Light toggle) designed for fast executive and analyst scanning.
- **Metadata Constellation Key Art**: Every Hero and card SVG is generated dynamically from its real columns, PK/FK/PII/Aggregate roles, upstream/downstream arcs, and 7-day volume silhouette.
- **Business-First Marketplace Metadata**: Display names, certification badges (`GOLD`, `CERTIFIED`, `INTERNAL`), consumer counts, ratings, refresh cadence, starter Snowsight SQL copy buttons, business glossary terms, and steward contact info.
- **One-Click Access Request Workflow**: Submits to `POST /api/access-requests` and generates ready-to-run Snowsight `GRANT USAGE` / `GRANT SELECT` SQL.
- **Data Lineage & Column Lineage**: Strictly left-to-right 2D pan/zoom DAG with pixel-aligned SVG column-to-column Bezier wires (`users.email → SHA256 → dim_users.email_hash`), overlays (*Clean / SLA Health / PII & Risk / Cost $/d*), and `⌘K` search.
- **Zero-Friction Demo Mode**: Automatically serves the rich 11-product Dataflix demo catalog when run locally or with `DEMO_MODE=true`.

## Local Development

```bash
# 1. Start FastAPI backend (port 8080, auto demo mode)
cd backend
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
DEMO_MODE=true uvicorn app.main:app --reload --port 8080

# 2. Start React + Vite frontend (port 5173, proxies /api -> :8080)
cd frontend
npm install
npm run dev
```

## Deploy to Snowpark Container Services (SPCS)

```bash
# 1. Build production multi-stage image (linux/amd64 required by SPCS)
docker build --platform linux/amd64 -t dataflix-marketplace:1.0.0 .

# 2. Log in to your Snowflake image registry (URL from `spcs/deploy.sql` Step 5)
snow spcs image-registry login
docker tag dataflix-marketplace:1.0.0 <ORG>-<ACCT>.registry.snowflakecomputing.com/dataflix_spcs/public/dataflix_repo/dataflix-marketplace:1.0.0
docker push <ORG>-<ACCT>.registry.snowflakecomputing.com/dataflix_spcs/public/dataflix-marketplace:1.0.0

# 3. Upload service spec & run spcs/deploy.sql in Snowsight
PUT file://spcs/service_spec.yaml @DATAFLIX_SPCS.PUBLIC.DATAFLIX_SPECS AUTO_COMPRESS=FALSE OVERWRITE=TRUE;
```

Once `SYSTEM$GET_SERVICE_STATUS` reports `READY`, run:
```sql
SHOW ENDPOINTS IN SERVICE DATAFLIX_SPCS.PUBLIC.DATAFLIX_SERVICE;
```
Share the `ingress_url` with anyone assigned `DATAFLIX_BUSINESS_USER`.
