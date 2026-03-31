# TripCon - AI-based Travel Recommendation System

TripCon is a diploma project prototype for an AI travel assistant that recommends tours dynamically based on user budget, trip duration, preferences, and popularity trends.

## Stack

- Frontend: React + TypeScript + Vite + Tailwind CSS
- Backend: Node.js + Express + PostgreSQL
- AI: OpenAI (optional, with deterministic fallback)
- SQL schema and seed scripts: `supabase/*.sql`

## What is implemented

- Chat API endpoint that understands travel questions and returns recommendations.
- Recommendation ranking with weighted scoring based on:
  - budget fit
  - duration fit
  - interest match
  - popularity trend
- Popular tours endpoint for trending tours among Mongolian travelers.
- Conversation context persistence by chat session.
- Event tracking for search, booking, and click interactions.
- Frontend chat UI integrated with backend (`/api/chat`).
- Role-based auth with `user` and `admin` accounts.
- Hidden admin dashboard at `/admin` for creating users, destinations, tours, and bulk JSON imports.

## Project structure

- `src/` - frontend app
- `backend/src/` - API server and recommendation logic
- `supabase/schema.sql` - PostgreSQL schema
- `supabase/seed.sql` - initial tour/destination data
- `supabase/policies.sql` - RLS policies (for Supabase deployments)

## Environment variables

Copy `.env.example` to `.env` and set values.

Required for backend:

- `DATABASE_URL` - PostgreSQL connection string
- `PORT` - backend port (default: `8787`)
- `FRONTEND_ORIGIN` - allowed CORS origin (default: `http://localhost:5173`)

Optional:

- `OPENAI_API_KEY` - enables LLM response rewriting
- `OPENAI_MODEL` - default `gpt-4.1-mini`
- `VITE_API_PROXY_TARGET` - Vite proxy target for `/api`
- `AUTH_TOKEN_SECRET` - signing secret for role-based auth tokens
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` - bootstrap admin credentials
- `DEFAULT_USER_EMAIL` / `DEFAULT_USER_PASSWORD` - bootstrap regular user credentials

## Local setup

1. Install dependencies:

```bash
npm install
```

2. Create and seed PostgreSQL database:

```bash
psql "$DATABASE_URL" -f supabase/schema.sql
psql "$DATABASE_URL" -f supabase/seed.sql
```

3. Run backend API:

```bash
npm run dev:api
```

4. Run frontend app:

```bash
npm run dev
```

5. Open the hidden admin dashboard:

```bash
http://localhost:5173/admin
```

Use the configured admin credentials to sign in and upload tours/destinations without exposing the dashboard in the public navigation.

## API endpoints

- `GET /api/health`
- `POST /api/auth/login`
- `GET /api/auth/session`
- `POST /api/chat`
- `GET /api/tours/popular?limit=4`
- `POST /api/events`
- `GET /api/admin/overview`
- `POST /api/admin/users`
- `POST /api/admin/destinations`
- `POST /api/admin/tours`
- `POST /api/admin/import`

### Example chat request

```json
{
  "message": "I have 5 days vacation, where can I go with 3 million MNT?",
  "context": {
    "interests": ["beach", "food"],
    "travelerOrigin": "Mongolia"
  }
}
```

### Example chat response fields

- `sessionId`
- `assistantMessage`
- `followUpQuestion`
- `recommendations[]`
- `context`

## Notes for thesis

This implementation is an **AI-based Travel Recommendation System** with:

- hybrid architecture (deterministic recommender + optional LLM layer)
- context-aware conversational interaction
- explainable recommendation reasons
- trend-informed ranking from behavioral events

These terms align well with academic framing for diploma documentation.
