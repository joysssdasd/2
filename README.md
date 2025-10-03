# EdgeOne Pages Auth Demo

A minimal authentication API built for deployment on EdgeOne Pages (or any platform compatible with Cloudflare Pages Functions). It exposes registration, login, and profile management endpoints with structured validation and error handling.

## Endpoints

### `POST /api/auth/register`
Registers a new user.

**Request Body**
```json
{
  "email": "user@example.com",
  "password": "hunter2!!",
  "name": "Ada"
}
```

**Responses**
- `201 Created` – Returns a session token and the created user profile.
- `409 Conflict` – Email already taken.
- `400 Bad Request` – Validation or JSON parsing error.

### `POST /api/auth/login`
Authenticates an existing user and returns a session token.

**Request Body**
```json
{
  "email": "user@example.com",
  "password": "hunter2!!"
}
```

**Responses**
- `200 OK` – Returns a session token and the user profile.
- `401 Unauthorized` – Invalid credentials.
- `400 Bad Request` – Validation or JSON parsing error.

### `GET /api/user/profile`
Returns the authenticated user's profile. Requires a `Bearer` token obtained from login or registration.

### `POST /api/user/profile`
Updates the authenticated user's profile (currently only the `name` field).

**Request Body**
```json
{
  "name": "Dr. Ada"
}
```

**Responses**
- `200 OK` – Returns the updated profile.
- `401 Unauthorized` – Missing or invalid token.
- `400 Bad Request` – Validation or JSON parsing error.

## Development

The project uses TypeScript Cloudflare Pages Functions. To run locally with `wrangler`:

```bash
npm install
npx wrangler pages dev
```

Requests can then be sent to the routes described above.

## Notes

- User data and sessions are stored in an in-memory map designed for demonstration purposes only. For production usage replace the storage layer with a durable database.
- Passwords are hashed using SHA-256 via the Web Crypto API before storage.
- Validation helpers return consistent `{ error, details }` payloads to simplify client-side error handling.
