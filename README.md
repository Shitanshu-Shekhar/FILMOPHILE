# FILMOPHILE

**"Where Every Mood Finds Its Movie."**

FILMOPHILE is a full-stack, AI-powered personalized movie recommendation and discovery platform built for cinema lovers exploring **Bollywood** and **Hollywood**. It helps users discover real films based on their current mood, natural-language descriptions, taste profile, and viewing history—and shows **verified legal viewing options** in India (OTT subscriptions, rentals, purchases, and authorized free YouTube releases).

> **Important:** FILMOPHILE is a movie discovery and recommendation platform, not an unauthorized streaming or download service. It never fabricates movie metadata, ratings, posters, streaming platforms, or URLs.

---

## Core Features

- **Editorial Cinematic UI:** Obsidian charcoal & warm ivory palette with subtle champagne-gold accents, **Instrument Serif** + **Plus Jakarta Sans** typography, horizontal poster carousels, smooth Framer Motion transitions, and full **Dark & Light Mode** support.
- **Dedicated Industry Discovery:**
  - **Bollywood:** Strictly Hindi-language (`hi`), Indian-origin (`IN`) cinema separated from regional Indian industries—with curated rows and deep filtering (genre, year, rating, actor, director, language, sort).
  - **Hollywood:** English-language (`en`) Western studio cinema (`US|GB|CA|AU|NZ`) with 14 curated shelves and full filtering.
- **AI Mood-Based Movie Finder (Primary USP):** 5-step interactive wizard + free-form natural language prompt. Interprets intent via **Google Gemini**, pulls real candidates from **TMDB**, validates every returned TMDB ID against fetched candidates (zero hallucinations), and ranks picks with tailored explanations and a deterministic hybrid fallback engine.
- **Ask Filmophile:** Floating conversational AI assistant grounded strictly in fetched TMDB results, with persistent conversation history for signed-in users.
- **Where to Watch (India):** Uses TMDB Watch Providers (`IN`) + optional **YouTube Data API v3** verification against an allowlist of official studio/distributor channels. Clearly separates **Free**, **Subscription OTT**, **Rent/Buy**, and **Unavailable** with verification dates and attribution.
- **Your Movie DNA:** Dynamic taste analytics (genre affinity chart, cinema split, storytelling styles, duration profile, mainstream vs. hidden-gem tendency, average liked rating) updated from real user interactions.
- **Find a Movie Together:** Two-person compatibility engine that identifies overlapping tastes and ranks shared recommendations.
- **Auth, Watchlist, Reviews & Onboarding:** JWT authentication, bcrypt hashing (cost 12), taste calibration wizard on first login, personal watchlist, feedback loop (Like / Dislike / Watched / Not Interested), and community movie reviews.
- **Admin Dashboard:** Platform observatory showing total users, synced movies, most searched titles, popular genres, most recommended films, cache hit rates, Gemini usage, API failures, and streaming verification status.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 18, Vite, Tailwind CSS, React Router DOM, Framer Motion, Lucide React, Recharts, Axios |
| Backend | Node.js, Express.js, MongoDB Atlas (Mongoose), JWT, bcrypt, Zod, Helmet, Express Rate Limit |
| AI | Google Gemini API (`@google/genai`) with deterministic hybrid fallback |
| Movie & Availability Data | TMDB API v3, TMDB Watch Providers (`IN`), optional OMDb API (IMDb ratings via verified `imdb_id`), optional YouTube Data API v3 |

---

## Project Structure

```
FILMOPHILE/
├── .env.example
├── .gitignore
├── README.md
├── backend/
│   ├── .env.example
│   ├── package.json
│   ├── server.js
│   ├── src/
│   │   ├── app.js
│   │   ├── config/        # env, db, constants
│   │   ├── models/        # User, Movie, UserPreference, Watchlist, WatchHistory, RecommendationHistory, StreamingAvailability, ChatConversation, Review, ApiEventLog
│   │   ├── services/      # tmdb, gemini, recommendation, streaming, movieSync, auth, preference, analytics
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── middleware/    # auth, errorHandler, rateLimiter, validate
│   │   └── utils/         # cache, errors, movieFormatter
│   └── tests/             # Node test runner unit tests
└── frontend/
    ├── .env.example
    ├── package.json
    ├── index.html
    └── src/
        ├── components/
        ├── context/
        ├── hooks/
        ├── layouts/
        ├── pages/
        ├── services/
        └── utils/
```

---

## Quick Start

### 1. Prerequisites
- Node.js 18+ (tested on Node v24)
- A **TMDB API key** or **Read Access Token** ([themoviedb.org/settings/api](https://www.themoviedb.org/settings/api))
- A **MongoDB Atlas** connection URI (required for accounts, watchlists, Movie DNA, reviews, and admin analytics)
- *(Recommended)* A **Google Gemini API key** ([aistudio.google.com](https://aistudio.google.com/app/apikey)) — without it, FILMOPHILE runs smoothly on its deterministic hybrid ranking fallback.
- *(Optional)* **OMDb API key** for IMDb ratings via verified `imdb_id`.
- *(Optional)* **YouTube Data API v3 key** for verifying official free full-movie YouTube channels.

### 2. Configure Environment Variables

Copy the example files (never commit real `.env` files):

```powershell
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

Fill in `backend/.env`:

```env
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/filmophile?retryWrites=true&w=majority
JWT_SECRET=use_a_long_random_secret_here
ADMIN_EMAILS=admin@filmophile.app
TMDB_API_KEY=your_tmdb_v3_api_key
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
DEFAULT_REGION=IN
```

`frontend/.env` only ever contains the backend API URL—never secret API keys:

```env
VITE_API_URL=http://localhost:5000/api
```

### 3. Install & Run

Dependencies are installed separately in `backend/` and `frontend/`:

```powershell
npm install --prefix backend
npm install --prefix frontend
```

Start the backend (in one terminal):
```powershell
npm run dev --prefix backend
```

Start the frontend (in a second terminal):
```powershell
npm run dev --prefix frontend
```

Open `http://localhost:5173`.

---

## Key API Endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Service, database, and integration status (no secrets leaked) |
| `GET` | `/api/movies/home` | Homepage spotlight + carousels (+ personalized shelf if signed in) |
| `GET` | `/api/movies/bollywood` | Dedicated Bollywood shelves |
| `GET` | `/api/movies/hollywood` | Dedicated Hollywood shelves |
| `GET` | `/api/movies/discover` | Filterable TMDB discovery with pagination |
| `GET` | `/api/movies/trending` | Trending films (All / Bollywood / Hollywood) |
| `GET` | `/api/movies/hidden-gems` | High-rated, low-vote-count gems |
| `GET` | `/api/movies/search?q=...` | TMDB title search |
| `GET` | `/api/movies/:tmdbId` | Full movie details, cast, director, trailer, similar, optional IMDb rating |
| `GET` | `/api/movies/:tmdbId/where-to-watch` | Verified India OTT / rent / buy / official free YouTube availability |
| `POST` | `/api/ai/mood-finder` | AI Movie Finder pipeline (Gemini interpret → TMDB fetch → Gemini rank + validate) |
| `POST` | `/api/ai/ask` | Ask Filmophile grounded conversational assistant |
| `POST` | `/api/ai/match` | Two-person movie compatibility matching |
| `POST` | `/api/auth/register` / `login` / `onboarding` | JWT authentication & first-login taste wizard |
| `GET` | `/api/user/dashboard` / `movie-dna` | User dashboard and computed Movie DNA analytics |
| `POST` | `/api/user/feedback` | Like / dislike / watched / not_interested feedback loop |
| `GET/POST/DELETE` | `/api/watchlist` | Personal watchlist management |
| `GET/POST/DELETE` | `/api/reviews/:tmdbId` | Community movie reviews |
| `GET` | `/api/admin/overview` | Admin-only observatory & monitoring metrics |

---

## Verification

Run backend unit tests:
```powershell
npm test --prefix backend
```

Build frontend for production:
```powershell
npm run build --prefix frontend
```

---

## Attribution & Legal Notice

- Movie metadata, posters, backdrops, cast, trailers, and watch-provider availability are powered by the **TMDB API** (watch availability data provided by JustWatch). This product uses the TMDB API but is not endorsed or certified by TMDB.
- Optional YouTube availability checks query only official verified studio/distributor channels via the YouTube Data API v3.
