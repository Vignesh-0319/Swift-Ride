# SwiftRide

The React and TanStack Start frontend lives in `frontend/`. The Express and MongoDB API lives in `backend/`.

## Run locally

Start MongoDB or use a test MongoDB Atlas database. In one terminal:

```bash
cd backend
cp .env.example .env
npm ci
npm run dev
```

Set `MONGO_URI` and `JWT_SECRET` in `backend/.env`. Use the email and password form to create an account or sign in. No SMS or email-delivery service is needed for new accounts. Existing phone-only accounts can set up email from a signed-in session, or use their legacy phone verification while it is available.

In a second terminal:

```bash
cd frontend
npm ci
npm run dev
```

Open http://localhost:5173. The development frontend uses http://localhost:4000 by default. If your API uses a different address, set `VITE_API_URL` to that origin in `frontend/.env` before starting Vite.

## Deploy

Deploy the backend as a Node web service and set `MONGO_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, and optional legacy phone migration settings in the [backend guide](backend/README.md). Set `VITE_API_URL` in the frontend build environment to the backend origin. Check the backend at `/health` before building the frontend.

### Vercel

Import the repository at its root. Vercel Services (Beta) builds the frontend and API together and routes `/api/*` to Express. In the Vercel project, configure `MONGO_URI`, `JWT_SECRET`, as server environment variables. Twilio is optional for legacy phone migration only. The frontend uses the deployment's same-origin API by default. Check `/api/health` and `/auth` on the deployed URL.
