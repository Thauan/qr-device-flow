# qr-device-flow

![CI](https://github.com/YOUR_ORG/qr-device-flow/actions/workflows/ci.yml/badge.svg)
![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![Node 22+](https://img.shields.io/badge/node-22%2B-brightgreen.svg)

Open-source library for QR-based cross-device authentication, implementing [RFC 8628 (OAuth 2.0 Device Authorization Grant)](https://www.rfc-editor.org/rfc/rfc8628).

User has an authenticated mobile app, scans a QR code displayed on a web page, approves on their phone, and the browser is automatically logged in -- no password typed in the browser. Same pattern as WhatsApp Web.

- **Not a SaaS.** No vendor lock-in, runs on your infrastructure.
- **RFC 8628 compliant.** Same spec smart TVs and CLIs use, but with QR UX instead of typed codes.
- **Framework-agnostic.** Pluggable storage, pluggable session issuance, no opinion on your auth stack.

## Packages

| Package | Description | Status |
|---|---|---|
| `@qr-device-flow/core` | Types, state machine, code generators | Stable |
| `@qr-device-flow/server` | HTTP-agnostic server engine, pluggable storage | Stable |
| `@qr-device-flow/web` | Browser client: QR rendering, polling/SSE/WebSocket | Stable |
| `@qr-device-flow/react-native` | Mobile client: QR scanner, approval flow | Stable |
| `@qr-device-flow/storage-redis` | Redis storage with atomic CAS via Lua script | Stable |

## State machine

```
pending ──SCAN──▶ scanned ──APPROVE──▶ approved ──CONSUME──▶ approved-consumed
   │                 │                      │
   │                 └──DENY──▶ denied      │
   │                                        │
   └──EXPIRE──▶ expired ◀──(TTL elapsed)────┘
```

Terminal states: `approved-consumed`, `denied`, `expired`. The `scanned` state is optional -- `APPROVE` can be applied directly from `pending` (fast path).

## Quick start

### 1. Server (Express)

```ts
import express from "express";
import { DeviceFlowServer } from "@qr-device-flow/server";
import { mountDeviceFlowRoutes } from "@qr-device-flow/server/express";
import { MemoryStorage } from "@qr-device-flow/server/storage/memory";

const server = new DeviceFlowServer({
  storage: new MemoryStorage(), // use @qr-device-flow/storage-redis in production
  verificationUri: "https://app.example.com/connect",
  issueSession: async ({ userId }) => ({
    accessToken: `token-for-${userId}`,
    refreshToken: `refresh-for-${userId}`,
    expiresIn: 3600,
  }),
});

const app = express();
app.use(express.json());

mountDeviceFlowRoutes(app, {
  server,
  // Return the logged-in mobile user's ID, or null. Your auth logic goes here.
  authenticate: (req) => verifyBearerToken(req.headers.authorization) ?? null,
});

app.listen(3000);
```

`mountDeviceFlowRoutes` registers every endpoint in [PROTOCOL.md](./PROTOCOL.md) under `/device`, including `GET /device/events` (Server-Sent Events). The browser client uses that stream by default when you pick `transport: "sse"`, and it stops polling on its own. Pass `basePath` to change the prefix, and `renderQr` to also return a `qr_svg` from `/device/code`.

### 2. Browser (`@qr-device-flow/web`)

```ts
import { QRDeviceFlow } from "@qr-device-flow/web";

const flow = new QRDeviceFlow({
  endpoint: "https://api.example.com/device",
  transport: "polling",
  onApproved: (session) => {
    console.log("Logged in!", session);
  },
  onError: (err) => console.error(err),
});

// Render QR into a DOM element
flow.start({ container: "#qr-box" });

// Or headless (bring your own UI)
const { qrDataUrl, userCode, verificationNumber, expiresAt } = await flow.startHeadless();
```

Show `verificationNumber` (two digits) next to the QR code. The user has to type it on the phone before approving, which is how the flow stops a QR code shown from someone else's screen.

### 3. Mobile (React Native)

```tsx
import { DeviceFlowMobileClient, QRScanner } from "@qr-device-flow/react-native";

const client = new DeviceFlowMobileClient({
  endpoint: "https://api.example.com/device",
  getAuthToken: () => userToken, // the logged-in user's token
});

<QRScanner
  onScan={async (userCode) => {
    // 1. Notify the server and get the request details for the consent screen
    const details = await client.fetchChallengeDetails(userCode);

    // 2. The user reviews details.requesterInfo, then types the two-digit number
    //    shown on the login screen. Deny if they don't approve.
    const decision = await showConsentScreen(details); // { approve: true, number: "07" } | { approve: false }

    if (decision.approve) {
      await client.approve(userCode, decision.number);
    } else {
      await client.deny(userCode);
    }
  }}
/>;
```

Or skip the SDK entirely -- the protocol is plain REST. See [PROTOCOL.md](./PROTOCOL.md) for the full endpoint reference.

## Development

**Prerequisites:** Node 22+, pnpm

```bash
pnpm install        # bootstrap all packages
pnpm build          # build all packages
pnpm test           # run all unit tests
pnpm typecheck      # verify types across the monorepo
```

### Live demo

- **Web login (Express):** https://qr-device-flow-api.onrender.com
- **Web login (Next.js, `<qr-device-login>`):** https://qr-device-flow-jy6mjykfk-thauans-projects-992e9913.vercel.app
- **Phone (approval screen):** https://qr-device-flow-api.onrender.com/mobile.html

Open the web login, then approve the request on the phone page with a user ID such as `alice`. The demo runs on a free Render instance, so the first request after a period of inactivity can take up to a minute to respond.

### Running the demo

```bash
cd examples/express-vanilla
docker compose up --build    # Redis + server on http://localhost:3000
```

Or without Docker (in-memory storage): `pnpm install && pnpm --filter qr-device-flow-example run dev`, from the repository root. See [examples/express-vanilla/README.md](./examples/express-vanilla/README.md) for configuration and the end-to-end tests.

## Architecture decisions

- **RFC 8628 compliance** -- reuses a proven standard instead of inventing a custom protocol.
- **TTL capped at 600s** -- limits the phishing window. Integrators can lower it, never raise it above the cap.
- **No auto-approve** -- a consent screen showing `requesterInfo` (browser, OS, location) is mandatory. This is architectural, not configurable.
- **`compareAndSwap` atomicity** -- storage layer guarantees single-use consumption, even under concurrent requests.
- **Dual export in core** -- `@qr-device-flow/core` exposes only types/constants for client bundles; `@qr-device-flow/core/server` adds the state machine and code generators.
- **`issueSession` is your callback** -- the library never emits tokens. It signals "this user approved this challenge" and your auth system issues the session.
- **Browser binding** -- the session can only be claimed by the browser that created the challenge, through an HttpOnly cookie. A copied `device_code` is not enough.
- **Number matching** -- the phone must type the two-digit number shown on the browser before approving. A QR code shown from another screen can't be approved silently. Servers can turn it off with `verification: "none"`, which leaves the consent screen as the only check.

## Security

- **HTTPS required in production.** The library does not enforce it. The `Secure` cookie flag and the QR code's destination depend on it.
- **`userId` from session, not body.** The mobile app's `Authorization` header is the source of truth. Never trust a `user_id` field in the request body.
- **Browser binding and number matching.** See [PROTOCOL.md](./PROTOCOL.md#browser-binding-and-number-matching).
- **Single-use tokens.** `compareAndSwap` ensures only one consumer claims the session.
- **Rate limiting.** The server does not enforce rate limits -- integrators should add rate limiting on `POST /device/code`, `GET /device/status`, `GET /device/events` and `POST /device/approve`.
- **Threat model.** What is and isn't protected, with the residual risks, is in [THREAT_MODEL.md](./THREAT_MODEL.md).

## Native clients

The flow is plain REST. Any HTTP client works -- no SDK required.

See [PROTOCOL.md](./PROTOCOL.md) for the full endpoint specification with examples in Swift, Kotlin, and cURL.

## License

[MIT](./LICENSE)
