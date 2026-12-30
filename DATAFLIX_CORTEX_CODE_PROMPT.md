# Dataflix — Complete Master Prompt for Snowflake Cortex Code (CoCo)

> **How to use this document:** Feed this entire file (or copy everything below the horizontal rule) into **Snowflake Cortex Code (CoCo)**. It contains **every requirement, role/RBAC assumption, UI/UX design spec, post-click Data Product & Enterprise Agent experience, Snowflake metadata integration, SPCS deployment runbook, and New-to-Novo 4-persona role-play audit protocol** with zero missing details.

---

## MASTER PROMPT FOR CORTEX CODE (CoCo)

You are building, hardening, testing, and deploying **Dataflix** — a production-grade **Snowflake Internal Marketplace & Enterprise Agents Portal** hosted on **Snowpark Container Services (SPCS)** for business users, analysts, data engineers, data scientists, and executives (modeled for an enterprise pharma/commercial context such as **Novo** with Finance, PCOR, Performance, and syndicated vendor domains).

### Reference Sources in Repository
- **GitHub repository:** `https://github.com/codeissexy/Codeid` (branch `main`, also archived as `dataflix-spcs.zip`)
- **Authoritative visual prototype:** `prototypes/dataflix_vision.html` *(pure `#000000` design target — hero artwork embedded inline as base64 JPEG)*
- **Supporting prototypes (reference only for secondary behaviors):**
  - `prototypes/dataflix_home.html` — metadata schematic tiles, hover card, `Cards` / `Table` toggle, `2:3` Top Impact rail
  - `prototypes/dataflix.html` — Netflix Marketplace shelves, Story Sheet, client-side SQL parser, OpenLineage 1.0+
  - `prototypes/data_lineage_4d.html` — strictly left-to-right 2D pan/zoom Data & Column Lineage workbench

---

### 1. Core Architecture & Non-Negotiable Rules

1. **Zero row-level data scans for catalog rendering.** Every landing card, search index entry, lineage edge, freshness dot, and dictionary table MUST come strictly from lightweight Snowflake metadata (`SHOW AVAILABLE LISTINGS`, `DESCRIBE LISTING`, `INFORMATION_SCHEMA`, `ACCOUNT_USAGE`, tags, policies, comments, DMFs — **KB, not TB**).
2. **Scale-first visuals (works identically at 10 or 10,000 listings).** Use **one** bespoke hero visual (3D glowing crimson smoked-glass stack on pure `#000000`). Use **deterministic, lightweight inline SVG geometric motifs** (`<1 ms` render) paired with domain gradients on all Data Product and Enterprise Agent tiles. Never run image generation per table.
3. **Preview-for-all, Access-depends RBAC.** Every authenticated user can **discover and preview** all Internal Marketplace listings and Enterprise Agents (title, domain, business synopsis, owner, grain, freshness, schema & column comments, lineage shape, approval path). **Actual query execution, data previews, unmasked columns, and Enterprise Agent grounded answers strictly inherit the caller's Snowflake role grants.**
4. **Use LLMs only where they add real leverage:**
   - **One-time metadata-only enrichment** via `SNOWFLAKE.CORTEX.COMPLETE`, keyed by `(listing_id, schema_hash)` — generates crisp human `display_name`, 1-sentence `synopsis`, *"When to use / When NOT to use"*, 3 browse tags, and deterministic `motif_key`/`gradient_key`. Never send raw PII rows to Cortex.
   - **Interactive `Ask Dataflix` concierge & Enterprise Agents** — grounded exclusively in authorized catalog metadata, semantic views, Cortex Search indexes, and approved data products. Always show inline citations, `as-of` timestamps, and locked-source disclosures.
5. **Single-container SPCS hosting.** React 18 + TypeScript + Vite builds into static assets served by Python FastAPI (`uvicorn`, port `8080`) inside one `linux/amd64` OCI container. Authenticate to Snowflake via SPCS-mounted `/snowflake/session/token` (never hardcode passwords, PATs, or service keys).

---

### 2. Explicit Roles, Governance & Persona Assumptions

Document and enforce these **distinct role layers** — do NOT conflate them:

#### A. Platform Builder / Deployer Role Assumption (`APP_ADMIN`)
- The user currently holds **`APP_ADMIN`**, used for building Streamlit apps and Cowork prototypes.
- **DO NOT assume `APP_ADMIN` is equivalent to `ACCOUNTADMIN`.** Explicitly assume it may *lack* one or more of:
  - `CREATE COMPUTE POOL` on account
  - `BIND SERVICE ENDPOINT` on account (required for public HTTPS ingress)
  - `CREATE SERVICE` / `CREATE IMAGE REPOSITORY` / `CREATE STAGE` / `CREATE WAREHOUSE`
  - `IMPORTED PRIVILEGES ON DATABASE SNOWFLAKE` (required for `ACCOUNT_USAGE.*` and `DATA_SHARING_USAGE.*`)
  - `DATABASE ROLE SNOWFLAKE.CORTEX_USER` (required for `SNOWFLAKE.CORTEX.COMPLETE`)
  - Listing visibility / cross-database metadata read privileges (`SHOW AVAILABLE LISTINGS`, `DESCRIBE LISTING`)
- Run the **Phase 0 Audit SQL** below first and output exact `ACCOUNTADMIN` remediation grants for any missing privilege before attempting deployment.

#### B. Runtime Infrastructure Roles
| Role | Purpose | Must Have | Must NOT Have |
| --- | --- | --- | --- |
| `DATAFLIX_SERVICE_ROLE` | Backend FastAPI SPCS runtime role (reads global metadata preview) | `USAGE` on `DATAFLIX_WH`; `IMPORTED PRIVILEGES` on `SNOWFLAKE`; read metadata on marketplace DBs/listings; read/write on `DATAFLIX_SPCS.PUBLIC.{DATAFLIX_META_ENRICHMENT, DATAFLIX_ACCESS_REQUESTS, DATAFLIX_AGENT_REGISTRY, DATAFLIX_AGENT_FEEDBACK}`; `CORTEX_USER` | Write access to business schemas; bypass masking/row-access policies when serving end-user data queries |
| `DATAFLIX_BUSINESS_USER` | Gatekeeper role to open the Dataflix UI | `USAGE ON SERVICE DATAFLIX_SPCS.PUBLIC.DATAFLIX_SERVICE`; `SERVICE ROLE ...!ALL_ENDPOINTS_USAGE` | Automatic `SELECT` on any Marketplace data product (RBAC remains decoupled!) |

#### C. Data Product Consumer Roles & Sample Access Matrix (Assumed Demo + Live Template)
Assume **preview-for-all**, with query/agent access strictly mapped as follows in demo/role-play mode (and resolved live from `Sf-Context-Current-User` / `CURRENT_AVAILABLE_ROLES()` in SPCS):

| Data Product / Agent | Domain | Backing Role Required | `Analyst` | `Finance Lead` | `PCOR Specialist` | `Data Engineer` | `Data Scientist` | `Executive` | Extra Governance Gate |
| --- | --- | --- | :---: | :---: | :---: | :---: | :---: | :---: | --- |
| **Gross-to-Net Sales** (`GOLD`) | Finance | `FIN_GTN_READER` | ✅ | ✅ | 🔒 | ✅ (dev/meta) | ✅ | ✅ | Standard steward approval |
| **Sales Transactions** (`CERTIFIED`) | Finance | `FIN_SALES_READER` | ✅ | ✅ | 🔒 | ✅ | ✅ | ✅ | Standard steward approval |
| **Chargeback Claims** (`CERTIFIED`) | Finance | `FIN_CONTRACTS_READER` | ✅ | ✅ | 🔒 | ✅ | 🔒 | 🔒 | Standard steward approval |
| **Commercial Rebates** (`CERTIFIED`) | Finance | `FIN_REBATES_READER` | ✅ | ✅ | 🔒 | ✅ | ✅ (masked) | 🔒 | **`payer_id` MASKED** unless `FIN_REBATES_UNMASKED` |
| **IQVIA Market Data** (`GOLD`) | PCOR | `PCOR_LICENSED_READER` | 🔒 | 🔒 | ✅ | 🔒 | ✅ (if licensed) | ✅ | **Vendor addendum + License Owner approval** |
| **Payer Mix & Coverage** (`CERTIFIED`) | PCOR | `PCOR_ACCESS_READER` | 🔒 | 🔒 | ✅ | 🔒 | ✅ | ✅ | Health Economics / PCOR owner approval |
| **Commercial Performance** (`GOLD`) | Performance | `PERF_EXEC_READER` | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | Standard steward approval |
| **Forecast Variance** (`GOLD`) | Performance | `PERF_FPA_READER` | ✅ | ✅ | 🔒 | ✅ | ✅ | ✅ | Standard steward approval |
| **Agent: Executive Commercial Copilot** | Performance | Inherits `PERF_EXEC_READER` + `FIN_GTN_READER` | Partial | ✅ | Partial | Partial | Partial | ✅ | Read-only, non-GxP disclaimer |
| **Agent: Market Access Q&A** | PCOR | Inherits `PCOR_LICENSED_READER` + `FIN_REBATES_READER` | 🔒 | Partial | ✅ | 🔒 | Partial | ✅ | IQVIA addendum required for full answers |
| **Agent: GTN Reconciliation Helper** | Finance | Inherits `FIN_GTN_READER` + `FIN_CONTRACTS_READER` | ✅ | ✅ | 🔒 | ✅ | 🔒 | Partial | Read-only; cites SQL & lineage |

> **Important assumption:** If an Enterprise Agent reads 3 datasets and a user only holds grants for 2 of them, **the agent MUST NOT fail silently, leak locked data, or hallucinate.** It must disclose: *"Answering from 2 of 3 connected sources for your role. Request `PCOR_LICENSED_READER` to include IQVIA benchmarks."*

#### D. Human Ownership & Approval Roles (Distinct Contacts!)
Never lump all ownership into one vague email. Model **4 explicit owner slots** per product/agent:
1. **Business Owner** (VP/Director accountable for KPI definitions & executive sign-off)
2. **Data Steward** (Day-to-day metadata quality, column comments, first-line access approver)
3. **Tech Owner** (Data engineering / dbt / Snowflake team owning pipeline reliability & SLAs)
4. **Compliance / License Owner** *(conditional — e.g., IQVIA / vendor data / PII / GxP-adjacent assets)*

#### E. Pharma / Enterprise Compliance Assumptions
- **Third-party syndicated data (e.g., IQVIA):** Requires an explicit **Vendor License Addendum** acknowledgment checkbox during access request before `GRANT` can proceed.
- **PII / Sensitive columns (`payer_id`, `email`, `phone`, `address`):** Surfaced via Snowflake `TAG_REFERENCES` + `POLICY_REFERENCES` (`MASKED`, `ROW_POLICY`, `PII`). Never assume column-name regex is authoritative in production.
- **GxP / Clinical disclaimer:** Flag clearly whether a Data Product or Enterprise Agent is **Non-GxP / Commercial & Analytical only** (not validated for regulated clinical/safety submissions without human review).
- **Approval SLA transparency:** Show expected turnaround (e.g., `Auto-approved`, `~1 business day`, `2–3 business days (vendor check)`) — never show a dead-end lock icon.

---

### 3. Phase 0 — Mandatory Read-Only `APP_ADMIN` Pre-Flight Audit

Run this **read-only** SQL block first and report a pass/fail table with exact missing `ACCOUNTADMIN` grants before creating objects:

```sql
-- 1. Active session & APP_ADMIN grants
SELECT CURRENT_USER(), CURRENT_ROLE(), CURRENT_AVAILABLE_ROLES(), CURRENT_WAREHOUSE(), CURRENT_DATABASE();
SHOW GRANTS TO ROLE APP_ADMIN;
SHOW GRANTS ON ACCOUNT;

-- 2. SPCS & image registry privileges
SHOW COMPUTE POOLS;
SHOW IMAGE REPOSITORIES IN ACCOUNT;

-- 3. Internal Marketplace listings visibility
SHOW AVAILABLE LISTINGS;
-- Inspect one returned listing:
-- DESCRIBE LISTING <listing_global_name>;

-- 4. ACCOUNT_USAGE & DATA_SHARING_USAGE visibility
SELECT 1 FROM SNOWFLAKE.ACCOUNT_USAGE.OBJECT_DEPENDENCIES LIMIT 1;
SELECT 1 FROM SNOWFLAKE.ACCOUNT_USAGE.ACCESS_HISTORY LIMIT 1;
SELECT 1 FROM SNOWFLAKE.ACCOUNT_USAGE.TAG_REFERENCES LIMIT 1;
SELECT 1 FROM SNOWFLAKE.ACCOUNT_USAGE.POLICY_REFERENCES LIMIT 1;
SELECT 1 FROM SNOWFLAKE.DATA_SHARING_USAGE.LISTING_CONSUMPTION_DAILY LIMIT 1;
SELECT 1 FROM SNOWFLAKE.ACCOUNT_USAGE.TASK_HISTORY LIMIT 1;

-- 5. Snowflake Cortex access
SELECT SNOWFLAKE.CORTEX.COMPLETE('llama3.1-8b', 'Reply with OK');

-- 6. Existing Dataflix objects check (avoid overwriting)
SHOW DATABASES LIKE 'DATAFLIX%';
SHOW WAREHOUSES LIKE 'DATAFLIX%';
```

---

### 4. Locked Visual Design System (`prototypes/dataflix_vision.html`)

- **Canvas:** Pure pitch black `#000000` (elevated `#0b0b0e`, surface `#111115`, hover `#19191f`).
- **Borders:** `rgba(255,255,255,0.10)` resting, `rgba(255,255,255,0.22–0.45)` hover/focus.
- **Text:** Primary `#f5f5f7` / `#ffffff`, muted `#a1a1aa`, dim `#71717a`.
- **Accent:** Coral-crimson `#f04d43` (hover `#ff6259`, soft `rgba(240,77,67,0.14)`, border `rgba(240,77,67,0.42)`).
- **Status:** Granted/Healthy `#34d399`, Gold/Warning `#fbbf24`, Locked/PII/Incident `#fca5a5` on `rgba(240,77,67,0.18)`.
- **Typography:** `Inter` (`400–900`), tight tracking (`-0.03em` to `-0.045em`) on titles; `ui-monospace, SFMono-Regular, Menlo, monospace` for FQNs, SQL, and `Ctrl K`.
- **Top Nav (`64px`, fixed):**
  - Left: 3-bar stacked crimson ribbon icon + bold white **`Dataflix`** wordmark (click → `Browse`).
  - Domain tabs: **`Browse`** (`2px` bottom `#f04d43` underline when active), **`Finance`**, **`PCOR`**, **`Performance`**, **`Agents`** (dedicated Enterprise Agents view/filter).
  - Right: **`Search Ctrl K`** dark pill + **`✦ Ask Dataflix`** coral-outlined AI concierge button.
- **Split Full-Bleed Hero (`min-height: 458px`):**
  - Left: glowing `6px` crimson dot + domain eyebrow, massive tight bold display headline (`clamp(46px,5.4vw,72px)`), concise 2–3 line description, coral **`Explore product →`** (or **`Request access →`** if locked) + dark bordered **`⑂ View lineage`**.
  - Right: bespoke 3D exploded smoked-glass & glowing crimson architectural stack (`frontend/public/hero-glass-stack.jpg`, extracted from `prototypes/dataflix_vision.html`), seamlessly masked into `#000000` with clear breathing room below the `64px` navbar (`top: 4%; height: 94%`).
- **`Discover data products` + Live Role Switcher (`Sample catalog [Analyst ▾]`):**
  - Above-the-fold target at `1280×860`: Hero + header + **`New and updated`** carousel (**5 full `198×214px` vibrant vertical-gradient cards + generous ~166px peek of 6th card + bottom `Data product` / `Access required` footers**).
  - **Gradients:**
    - Crimson-rose: `linear-gradient(155deg, #c94854 0%, #7d1d29 44%, #18080b 100%)`
    - Amber-gold: `linear-gradient(155deg, #c9922c 0%, #7d5312 45%, #161006 100%)`
    - Violet-purple: `linear-gradient(155deg, #7444d6 0%, #44238a 46%, #110920 100%)`
    - Emerald-teal: `linear-gradient(155deg, #1b998b 0%, #0d5852 46%, #061817 100%)`
    - Cobalt-blue: `linear-gradient(155deg, #3273eb 0%, #1b4298 46%, #071024 100%)`
    - Magenta-plum: `linear-gradient(155deg, #9d3e7e 0%, #5c2049 48%, #160711 100%)`
    - Cyan-ocean: `linear-gradient(155deg, #1b7fa3 0%, #0f4660 48%, #05131a 100%)`
    - Copper-red: `linear-gradient(155deg, #c75b3f 0%, #732f1e 48%, #160906 100%)`
  - **Card rest state (strictly uncluttered!):** Top-left translucent domain pill, top-right `28×28` icon (`↗` unlocked / `🔒` locked), center pure inline SVG geometric motif (`stack`, `bars`, `orbit`, `tiles`, `rings`, `diamonds`), bottom bold `18.5px` white title, outside footer (`▤ Data product` or `🔒 Access required`).
  - **Secondary shelves on `Browse`:** **`Enterprise Agents`** (distinct agent badge + live grounded status dot) and **`Certified & gold standard`** (`X of Y accessible as <Role>` summary).

#### Explicit Anti-Patterns — DO NOT BUILD THESE
- **NO** spinning/orbiting 3D WebGL lineage graphs (rejected by user).
- **NO** non-Netflix light parchment/editorial "Atelier" themes (rejected by user).
- **NO** movie/stock-photo posters (no human silhouettes, vaults, film reels, buildings).
- **NO** organic/nature metaphors (tree rings, river stones, woven textiles, watercolor washes — rejected as unscalable).
- **NO** neon cyberpunk / Tron glow grids.
- **NO** cluttered resting cards (no inline sparklines, engine badges, row counts, or column chip soup on rest state).
- **NO** raw row scans or per-table image generation.

---

### 5. Complete Post-Click Experience Specifications

#### A. Clicking a Data Product Tile — 5-Tab Detail Drawer / Page
**Sticky Header:** Product gradient backdrop, domain pill, cert badge (`GOLD` / `CERTIFIED` / `BETA`), **Access badge** (`ACCESS GRANTED` / `ACCESS REQUIRED` / `REQUEST PENDING`), display title, copyable monospace **FQN**, live freshness indicator (`● Refreshed 14m ago · Meets 60m SLA`), and top action bar:
- Unlocked: **`Open in Snowsight`** (copies starter SQL), **`Ask Dataflix about this`**, **`+ Save` / `✓ Saved`**
- Locked: **`Request Access`** (primary coral button), **`Preview Docs & Schema`** (always allowed)

| Tab | Required Contents |
| --- | --- |
| **1. Overview** *(default)* | Business synopsis; **When to use / When NOT to use** callouts; Key facts strip (`Grain`, `History Coverage`, `Row Count`, `Active Users (30d)`, `Refresh Cadence`, `Last Refreshed` UTC + local, `Next Expected Run`); **4-role Ownership block** (Business Owner, Data Steward, Tech Owner, Compliance/License Owner with email/Slack/Teams); **Related Enterprise Agents** (clickable cards); 2–3 copy-ready **Starter SQL** queries. |
| **2. Schema & Glossary** | Searchable column table: `Column Name`, `Type`, **Snowflake `COMMENT` / business description** (flag blank comments clearly as "Description pending steward review"), `Classification` (`PK`, `FK`, `PII`, `MASKED`, `ROW_POLICY`, `GxP`, `VENDOR`), optional DMF stats (`Null %`, `Distinct / Unique %`), and linked **Business Glossary** term definitions. |
| **3. Lineage** | Strictly **left-to-right 2D pan/zoom DAG** (`Source → Silver → Data Product → Downstream Dashboards & Agents`). Mode toggle: **`Data Lineage`** (table-level) and **`Column Lineage`** (exact Bezier column wires + `DIRECT` / `DERIVED` / `AGG` / `SHA256` labels on active trace). Auto-fit zoom with bottom clearance above zoom bar. Clicking any node refocuses or opens preview; clearly mark downstream **Enterprise Agents & BI dashboards** impacted by schema changes or lag. |
| **4. Freshness & Quality** | Plain-English status banner (`Healthy` / `Delayed` / `Incident`), exact **Last refreshed timestamp** (UTC + local) + **SLA target** + **Next run**, **7-day run timeline** (green/amber/red ticks with root-cause summary on any warning/failure), and active **Snowflake DMF / DQ checks** (freshness, row-count delta, duplicate PK, null spike). |
| **5. Access & Approvals** | Visual **5-step Approval Stepper** tailored to caller's role: `1. Check current roles` → `2. Select target Snowflake role` → `3. Business justification` (+ mandatory **Vendor Addendum checkbox** for third-party listings like IQVIA) → `4. Auto-routed approvals` (Data Steward + License/Compliance Owner with names & expected SLA e.g. `~1 business day`) → `5. Grant applied & confirmation`. Also shows: **Snowflake roles with existing access**, **active masking/row-access policy summary** (e.g. "`payer_id` returns masked hash under `ANALYST_ROLE`"), **pending/historical request status tracker**, and copy-ready **`GRANT` SQL** for stewards. |

#### B. Clicking an Enterprise Agent Tile — "Try + Trust" Dual-Panel Experience
Do NOT dump users into an unexplained empty chat box. Every Enterprise Agent tile opens a **two-column Try + Trust view**:

- **Header:** Domain gradient + **`AGENT`** pill + certification (`VERIFIED` / `BETA` / `PILOT`), agent name, 1-line purpose, grounded status (`● Live · Grounded 18m ago`), and caller access badge (`Ready to use` / `Partial sources (2/3)` / `Needs access`).
- **Left / Main Panel — Try the Agent:**
  - **3–4 role-tailored clickable starter prompts** (specific to that agent's domain).
  - **Partial-access disclosure banner** if user lacks a backing dataset role (e.g., *"Answering from 2 of 3 sources for your role. Request `PCOR_LICENSED_READER` to include IQVIA benchmarks."*).
  - Grounded streaming/conversational response with:
    - **Inline clickable source citations** (links directly back to the Data Product Detail drawer with `GOLD` badge + `Refreshed Xm ago` timestamp + active role/row filters).
    - **Expandable `"Show SQL / Tool trace"`** accordion (transparency for Engineers, Analysts, and Data Scientists).
    - **`Helpful` / `Flag wrong answer`** feedback buttons (`POST /api/agents/{id}/feedback` routed to Agent Owner).
- **Right Sidebar — Trust, Scope & Governance:**
  - **What it CAN answer** vs **What it CANNOT answer** (prevents misuse).
  - **Connected Data Products & Semantic Views** — clickable list with live per-user `✓ Accessible` / `🔒 Locked` badges.
  - **Model & Knowledge Metadata** — Cortex model / Cortex Analyst semantic view / Cortex Search index name, **Last data refresh**, **Evaluation score & last steward review date**.
  - **Guardrails & Compliance** — read-only, inherits Snowflake RBAC & masking/row-access policies, zero raw PII output, **Non-GxP / human-review-required** notice.
  - **Owners & Channels** — Business Owner, Builder/Maintainer team, Slack/Teams support channel, optional deep links (`Open in Snowsight`, `Open in Teams / Copilot`).

---

### 6. Existing Codebase Map (`codeissexy/Codeid`) & Required Backend Upgrades

```text
.
├── .dockerignore
├── .gitignore
├── Dockerfile                      # Multi-stage: node:22-alpine -> python:3.12-slim (:8080)
├── README.md
├── backend/
│   ├── requirements.txt            # fastapi, uvicorn[standard], pydantic, snowflake-connector-python
│   └── app/
│       ├── __init__.py
│       ├── main.py                 # FastAPI API + static SPA hosting
│       ├── models.py               # Pydantic schemas
│       ├── snowflake_client.py     # SPCS OAuth (/snowflake/session/token) + metadata + demo fallback
│       └── catalog_seed.py         # Demo seed (11 products)
├── frontend/
│   ├── index.html
│   ├── package.json                # react 18.3, vite 5.4, typescript 5.6, lucide-react 0.460
│   ├── tsconfig.json
│   ├── vite.config.ts              # Proxies /api & /health -> http://localhost:8080
│   └── src/{App.tsx, main.tsx, index.css, components/*, lib/*, types/*}
├── spcs/{deploy.sql, service_spec.yaml}
└── prototypes/{dataflix_vision.html, dataflix_home.html, dataflix.html, data_lineage_4d.html}
```

#### Already Implemented in `backend/app/snowflake_client.py`
- SPCS OAuth session token reading (`/snowflake/session/token`)
- `INFORMATION_SCHEMA.TABLES` & `COLUMNS` (including `COMMENT`, `ROW_COUNT`, `BYTES`, `LAST_ALTERED`) for single DB
- `ACCOUNT_USAGE.OBJECT_DEPENDENCIES` (`LIMIT 250`) & 7-day `ACCOUNT_USAGE.ACCESS_HISTORY` column lineage (`LIMIT 300`)
- Demo fallback & basic `DATAFLIX_ACCESS_REQUESTS` insert

#### Required Backend Additions & Fixes
1. **Multi-DB Marketplace completeness:** Query `SHOW AVAILABLE LISTINGS` + `DESCRIBE LISTING '<global_name>'` across all backing databases (not just `DATAFLIX_MKT`).
2. **Real per-user RBAC:** Read SPCS header **`Sf-Context-Current-User`**. Serve global preview under `DATAFLIX_SERVICE_ROLE`, compute per-user `accessStatus` (`GRANTED` / `AVAILABLE` / `REQUEST_ACCESS`) and per-column masking flags against caller's Snowflake role grants (or `executeAsCaller` service spec mode).
3. **Governance tags & policies:** Query `SNOWFLAKE.ACCOUNT_USAGE.TAG_REFERENCES` (domain, cert, owner/steward/tech owner, compliance/GxP, PII tags) and `POLICY_REFERENCES` (masking/row-access policies).
4. **Popularity, freshness & quality:** Query `DATA_SHARING_USAGE.LISTING_CONSUMPTION_DAILY` (or 30d `ACCESS_HISTORY` distinct users), `DYNAMIC_TABLE_REFRESH_HISTORY` / `TASK_HISTORY`, and `DATA_QUALITY_MONITORING_RESULTS` (DMFs).
5. **New Snowflake persistence tables (`DATAFLIX_SPCS.PUBLIC`):**
   ```sql
   -- 1. One-time Cortex metadata-only text enrichment (NEVER re-called on page load)
   CREATE TABLE IF NOT EXISTS DATAFLIX_SPCS.PUBLIC.DATAFLIX_META_ENRICHMENT (
     LISTING_ID       VARCHAR PRIMARY KEY,
     SCHEMA_HASH      VARCHAR NOT NULL,
     DISPLAY_NAME     VARCHAR,
     SYNOPSIS         VARCHAR,
     WHEN_TO_USE      VARCHAR,
     WHEN_NOT_TO_USE  VARCHAR,
     DOMAIN_NAME      VARCHAR,
     BROWSE_TAGS      VARIANT,          -- 3 short browse tags
     MOTIF_KEY        VARCHAR,          -- stack | bars | orbit | tiles | rings | diamonds
     GRADIENT_KEY     VARCHAR,          -- crimson | amber | violet | emerald | cobalt | plum | cyan | copper
     UPDATED_AT       TIMESTAMP_TZ DEFAULT CURRENT_TIMESTAMP()
   );

   -- 2. Persistent access requests (replace in-memory _access_requests list!)
   CREATE TABLE IF NOT EXISTS DATAFLIX_SPCS.PUBLIC.DATAFLIX_ACCESS_REQUESTS (
     REQUEST_ID          VARCHAR PRIMARY KEY,
     PRODUCT_ID          VARCHAR NOT NULL,
     FULL_NAME           VARCHAR NOT NULL,
     REQUESTER           VARCHAR NOT NULL,
     ROLE_NAME           VARCHAR NOT NULL,
     JUSTIFICATION       VARCHAR,
     ADDENDUM_ACCEPTED   BOOLEAN DEFAULT FALSE,
     APPROVERS           VARIANT,       -- [{role, email, status, sla}]
     STATUS              VARCHAR DEFAULT 'PENDING',
     GRANT_SQL           VARCHAR,
     CREATED_AT          TIMESTAMP_TZ DEFAULT CURRENT_TIMESTAMP()
   );

   -- 3. Enterprise Agent registry
   CREATE TABLE IF NOT EXISTS DATAFLIX_SPCS.PUBLIC.DATAFLIX_AGENT_REGISTRY (
     AGENT_ID            VARCHAR PRIMARY KEY,
     NAME                VARCHAR NOT NULL,
     DOMAIN              VARCHAR,
     CERTIFICATION       VARCHAR,       -- VERIFIED | BETA | PILOT
     PURPOSE             VARCHAR,
     CAN_ANSWER          VARIANT,
     CANNOT_ANSWER       VARIANT,
     CONNECTED_PRODUCTS  VARIANT,       -- list of product IDs / semantic views
     CORTEX_MODEL        VARCHAR,
     SEARCH_INDEX_FQN    VARCHAR,
     BUSINESS_OWNER      VARCHAR,
     MAINTAINER_TEAM     VARCHAR,
     SUPPORT_CHANNEL     VARCHAR,
     GUARDRAILS          VARIANT,
     STARTER_PROMPTS     VARIANT,
     LAST_REVIEWED_AT    TIMESTAMP_TZ,
     ACCURACY_NOTE       VARCHAR
   );

   -- 4. Agent answer feedback loop
   CREATE TABLE IF NOT EXISTS DATAFLIX_SPCS.PUBLIC.DATAFLIX_AGENT_FEEDBACK (
     FEEDBACK_ID   VARCHAR PRIMARY KEY,
     AGENT_ID      VARCHAR NOT NULL,
     USER_NAME     VARCHAR,
     QUESTION      VARCHAR,
     ANSWER_HASH   VARCHAR,
     RATING        VARCHAR,             -- UP | DOWN
     COMMENT       VARCHAR,
     CREATED_AT    TIMESTAMP_TZ DEFAULT CURRENT_TIMESTAMP()
   );
   ```
6. **New & Updated API Endpoints:**
   - `GET /health` (SPCS probe)
   - `GET /api/catalog?refresh=false` (TTL cache `CATALOG_CACHE_TTL_SEC=300`, per-user `accessStatus`)
   - `GET /api/products/{id}` (full 5-tab detail payload incl. related agents, owners, DMFs, approval steps)
   - `GET /api/agents` & `GET /api/agents/{id}` (per-user connected-source access flags)
   - `POST /api/agents/{id}/chat` (metadata/authorized-source grounded Cortex call + citations + SQL/tool trace + partial-access disclosure)
   - `POST /api/agents/{id}/feedback`
   - `POST /api/ask` (global `Ask Dataflix` Cortex concierge, metadata-only!)
   - `GET /api/access-requests` & `POST /api/access-requests` (backed by Snowflake table)
7. **Security Hardening:** Validate dynamic SQL identifiers (`^[A-Za-z0-9_]+$`), use bind parameters (`%s`) for all values, restrict `CORS_ALLOW_ORIGINS` to SPCS ingress origin in production, never log `/snowflake/session/token`, enforce rate limiting & prompt/context length caps on Cortex endpoints.

---

### 7. Frontend Refactor Map (`frontend/src/`)

- `src/index.css` — pure `#000000` design tokens matching `prototypes/dataflix_vision.html`.
- `src/components/GeometricMotif.tsx` *(new)* — inline SVG motif renderer (`stack`, `bars`, `orbit`, `tiles`, `rings`, `diamonds`) + domain gradients.
- `src/components/HeroBillboard.tsx` — split hero (`● Domain`, bold title, description, **`Explore product →` / `Request access →`**, **`⑂ View lineage`**, blended `hero-glass-stack.jpg` extracted from `prototypes/dataflix_vision.html`).
- `src/components/DataProductCard.tsx` — clean `198×214px` vibrant gradient tile + outside footer (`▤ Data product` / `🔒 Access required`).
- `src/components/EnterpriseAgentsShelf.tsx` *(new)* — distinct Agent cards showing live grounded status, connected dataset count, and caller access state (`Ready` / `Partial` / `Locked`).
- `src/components/HomePage.tsx` — `Discover data products` + role switcher + `New and updated` carousel (`←` `→`) + `Enterprise Agents` shelf + `Certified & gold standard` shelf + domain grids.
- `src/components/StorySheet.tsx` — full **5-tab Data Product Detail** drawer (`Overview`, `Schema & Glossary`, `Lineage`, `Freshness & Quality`, `Access & Approvals`).
- `src/components/AgentDetailModal.tsx` *(new)* — full **Try + Trust** Enterprise Agent dual-panel experience.
- `src/components/LineageCanvas.tsx` — strictly left-to-right 2D pan/zoom DAG (`Data Lineage` + `Column Lineage`, Bezier wires, auto-fit with bottom zoom-bar clearance).
- `src/components/SearchModal.tsx` — `Ctrl K` fuzzy search across products, agents, domains, FQNs, glossary, and **column names + column comments**.
- `src/components/AskDataflixDrawer.tsx` *(new)* — global AI concierge drawer wired to `POST /api/ask`.
- `src/components/RequestAccessModal.tsx` — 5-step approval tracker + mandatory vendor addendum checkbox + persistent request submission.

---

### 8. SPCS Deployment Runbook (Docker & AWS S3 Note)

SPCS runs **OCI container images** stored in the Snowflake Image Registry (`DATAFLIX_REPO`) — raw files in AWS S3 cannot be executed directly by SPCS. Use local Docker Desktop, **GitHub Actions** (`linux/amd64` runner on push to `main`), or **AWS CodeBuild**:

```bash
# 1. Build linux/amd64 production image (multi-stage: node:22-alpine -> python:3.12-slim)
docker build --platform linux/amd64 -t dataflix-marketplace:1.0.0 .

# 2. Authenticate to Snowflake Image Registry & push
snow spcs image-registry login
REPO_URL=$(snow sql -q "SHOW IMAGE REPOSITORIES IN SCHEMA DATAFLIX_SPCS.PUBLIC;" --format json | jq -r '.[0].repository_url')
docker tag dataflix-marketplace:1.0.0 "${REPO_URL}/dataflix-marketplace:1.0.0"
docker push "${REPO_URL}/dataflix-marketplace:1.0.0"

# 3. Upload service spec to SSE stage
PUT file://spcs/service_spec.yaml @DATAFLIX_SPCS.PUBLIC.DATAFLIX_SPECS AUTO_COMPRESS=FALSE OVERWRITE=TRUE;

# 4. Run spcs/deploy.sql (roles, DB/repo/stage, DATAFLIX_WH, DATAFLIX_POOL, DATAFLIX_SERVICE, grants)
# 5. Check readiness & get public HTTPS endpoint
CALL SYSTEM$GET_SERVICE_STATUS('DATAFLIX_SPCS.PUBLIC.DATAFLIX_SERVICE');
SHOW ENDPOINTS IN SERVICE DATAFLIX_SPCS.PUBLIC.DATAFLIX_SERVICE;
```

---

### 9. Mandatory New-to-Novo 4-Persona Role-Play Test Protocol (Read-Only!)

Once the app is built (and before final sign-off), **CoCo must execute a strict read-only role-play audit** pretending to be **Week 2 at Novo** with zero tribal knowledge. Do **NOT** grant real roles or mutate business data during testing.

| Persona | Role Tested | End-to-End Tasks to Complete | Pass Criteria |
| --- | --- | --- | --- |
| **1. Data Engineer** | `DATA_ENGINEER_ROLE` | Search `"chargeback"` (`Ctrl K`) → open `Chargeback Claims` → switch to **Column Lineage** & trace `claimed_usd → Gross-to-Net Sales` → check **Freshness & Quality** (7-day lag/warnings) → find **Tech Owner** → copy FQN → check which role grants `SELECT` | Clear `RAW`/`SILVER`/`GOLD` separation, zero overlapping DAG nodes, root-cause note on warnings, FQN copy works, role name explicit |
| **2. Data Analyst** | `ANALYST_ROLE` | Filter `Finance` → open `GOLD` `Gross-to-Net Sales` → read *When to use / When NOT to use* → confirm refreshed today → check `net_sales_usd` comment → copy starter SQL → click locked `IQVIA Market Data` → inspect 2-step approval chain + vendor addendum + ETA → submit request & verify tracking | Unambiguous KPI definition, accurate `Refreshed Xm ago`, no opaque lock icon, approval owner + SLA visible, request persists |
| **3. Data Scientist** | `DATA_SCIENTIST_ROLE` | Filter `PCOR` / `Performance` → inspect `Commercial Rebates` & `Forecast Variance` → verify grain, history range, `MASKED`/`PII` policy tags (`payer_id`), null/quality stats → visit **Agents** → open `Market Access Q&A` → inspect connected semantic views, model details, review date, RBAC status | Zero surprise masked columns, DMF/null stats visible, existing semantic views/agents discoverable, clear guardrails |
| **4. Executive** | `EXECUTIVE_ROLE` | Zero SQL! Stay on `Browse` → confirm `Gross-to-Net Sales` freshness & `GOLD` badge → open **`Executive Commercial Copilot`** → run starter prompt *"Compare Q4 net demand vs AOP by region"* → check inline citation, `as-of` timestamp, Business Owner contact → switch to a restricted view (`Analyst`) and confirm locked-source disclosure (no hallucination!) | Plain-English UX first, citations clickable back to dataset, visible owner + timestamp, honest partial-access banner |

#### Required Output Format for Role-Play Audit
For **each** of the 4 personas, report:
1. **Exact path taken** (clicks, searches, tabs, drawers)
2. **Click count / friction rating** (`Smooth` / `Minor Friction` / `Blocked`)
3. **Missing metadata or dead ends** (blank `COMMENT`, missing owner, vague lock, unclear refresh time, missing citation)
4. **RBAC / Governance verification** (confirm preview-for-all + access-depends with zero PII leakage)
5. **Top 3 concrete fixes** (exact file path, SQL view, or UI component)

End with a **Prioritized Fix Matrix** (`P0 Blocker` / `P1 Trust Gap` / `P2 Polish`) across Data Products, Enterprise Agents, Backend Snowflake queries, and SPCS security.

---

### 10. Suggested Execution Order
1. **Run Phase 0 `APP_ADMIN` Audit** → report missing grants before changing account objects.
2. **Inspect `codeissexy/Codeid`** (`prototypes/dataflix_vision.html`, `backend/app/snowflake_client.py`, `spcs/*`).
3. **Extract hero artwork** from `prototypes/dataflix_vision.html` → `frontend/public/hero-glass-stack.jpg`.
4. **Upgrade Backend** (multi-DB listings, `Sf-Context-Current-User` RBAC, tags/policies, DMFs/freshness, 4 persistence tables, `/api/agents*`, `/api/ask`, SQL parameterization, TTL cache, CORS hardening).
5. **Upgrade Frontend** to pixel-match `prototypes/dataflix_vision.html` + add **5-tab Data Product Detail**, **Enterprise Agents shelf**, **Try + Trust Agent Modal**, and **Ask Dataflix Drawer**.
6. **Build & Verify Locally** (`npm run build` = 0 errors, `0` console/JS errors, `1280×860` above-the-fold QA, `curl` endpoint tests).
7. **Run Section 9 4-Persona Role-Play Audit** → fix all `P0` / `P1` items.
8. **Build `linux/amd64` container & deploy to SPCS** → verify `READY`, test HTTPS `ingress_url` with **two distinct Snowflake user roles** to prove preview-for-all + access-depends RBAC end-to-end.
