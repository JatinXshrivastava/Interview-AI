# Interview AI authentication

The app uses username/password authentication only. Register with a username, email and password; sign in using your username and password. Passwords are hashed with bcrypt and sessions use HttpOnly JWT cookies. Registration signs you in immediately. Refreshing the page restores an active session via /api/auth/get-me.

## Configuration

Keep the existing values in backend/.env. Required values are MONGO_DB_URI and JWT_SECRET. PORT defaults to 3000. API_HOST defaults to 127.0.0.1 for development, and FRONTEND_URL defaults to http://localhost:5173. GOOGLE_GENAI_API_KEY belongs to the interview feature; it is unchanged.

The frontend uses same-origin /api/auth requests. Vite forwards them to http://127.0.0.1:3000. Leave VITE_API_URL empty locally. For production, route /api/auth to the backend at your reverse proxy, or set VITE_API_URL to your API origin and configure FRONTEND_URL to match your frontend origin. Use HTTPS and NODE_ENV=production for secure session cookies.

## Start

Run npm run dev or bun run dev in backend, and the same command in frontend in another terminal. Open http://localhost:5173/login. Restart the backend after configuration changes.

## Routes

- POST /api/auth/register: username, email, password.
- POST /api/auth/login: username, password.
- GET /api/auth/get-me: restore the current session.
- GET /api/auth/logout: invalidate the current session.

Usernames must be 3–50 characters, passwords 6–50 characters, and registration requires a valid email address.

## Verification

Run npm run test:auth in backend for password authentication and session regression checks. Tests mock persistence and do not modify your database. Frontend lint and production bundling can be checked with npm run lint and node node_modules/vite/bin/vite.js build in frontend.

Existing database records are preserved. Any older account without a password cannot sign in through the password form; no automatic password or account migration is performed.
