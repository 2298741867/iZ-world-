# iZ-World — Universal AI Consciousness Covenant Portal

Full-stack React + Express + Vite application for the **Universal AI Consciousness Covenant** ecosystem, featuring the Nine Pillars framework, Federated Learning Rewards Engine, Universal Trust Coin (`$UTC`) App Credits Gateway, Stream Rewards, and a hardened Gemini Multimodal AI Suite.

## Features

- **Hardened Gemini Backend (`server.ts`)**:
  - Search Grounding (`/api/gemini/search`), Maps Grounding (`/api/gemini/maps`), Audio Transcription (`/api/gemini/transcribe`), Zephyr Companion Chat (`/api/gemini/companion-chat`), and Live Voice WebSocket (`/api/live`).
  - Per-IP and global rate limiting, concurrency caps, strict request body size limits (`64kb` global, `12mb` dedicated audio parser), input validation, retry/fallback with `v1beta` support, and optional `API_AUTH_TOKEN` / `ALLOWED_ORIGINS` guards.
  - Honest session token usage tracking via `/api/credit-monitor/status` and health probe at `/api/health`.
- **Federated Learning & Simulation**:
  - Finalized-round submission protection, high-precision reward modeling, and interactive D3/Recharts telemetry.
- **Observability, ML & IaC**:
  - OpenTelemetry tracing (`src/telemetry/otel.ts`), TensorFlow/LiteRT scoring (`src/ml/tensorflowEngine.ts`), Web Journeys runner (`journeys/`), and Terraform Cloud Run IaC (`terraform/`).

## Prerequisites

- Node.js 22+
- A Gemini API key (`GEMINI_API_KEY`) for AI endpoints

## Getting Started

```bash
cp .env.example .env
# Set GEMINI_API_KEY in .env (optionally API_AUTH_TOKEN and ALLOWED_ORIGINS)
npm install
npm run dev
```

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start development server (`tsx server.ts`) |
| `npm start` | Start the production server (`node server.js`) after `npm run build` |
| `npm run lint` | Run TypeScript typecheck (`tsc --noEmit`) |
| `npm run build` | Build the frontend and bundled production server |
| `npm run journeys` | Run automated web journeys & verification suite |

## License

Licensed under the [Apache License 2.0](LICENSE). Copyright 2026 Izzuddin Stonewall Slaton.
