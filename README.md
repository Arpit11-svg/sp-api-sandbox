# 📦 SP-API Sandbox Tester

> Minimal, dependency-light Node.js client for authenticating against Amazon's **Selling Partner API (SP-API) Sandbox** and making test calls.

![Node](https://img.shields.io/badge/node-%3E%3D18-339933?logo=node.js&logoColor=white)
![Auth](https://img.shields.io/badge/auth-LWA%20OAuth%202.0-orange)
![Environment](https://img.shields.io/badge/environment-Sandbox-blue)
![Status](https://img.shields.io/badge/status-active%20development-brightgreen)

---

## 📖 Table of Contents

- [What This Is](#-what-this-is)
- [Authentication Model](#-authentication-model)
- [Full Request Flow](#-full-request-flow)
- [Project Structure](#-project-structure)
- [Prerequisites](#-prerequisites)
- [Setup](#-setup)
- [Environment Variables](#-environment-variables)
- [Running a Test](#-running-a-test)
- [Understanding Sandbox Test Cases](#-understanding-sandbox-test-cases)
- [Accessing PII (Restricted Data)](#-accessing-pii-restricted-data)
- [Security](#-security)

---

## 🚀 What This Is

Amazon's SP-API no longer requires AWS IAM / Signature V4 signing — as of October 2023, every request only needs a **Login with Amazon (LWA) bearer token**. This project is a small, readable reference implementation of that flow, aimed at learning and verifying credentials before building production integrations.

It intentionally avoids heavyweight SDKs so every step of the auth flow is visible and easy to reason about.

---

## 🔐 Authentication Model

SP-API authentication is a two-step token exchange, not a single API key:

1. **Long-lived Refresh Token** → obtained once, via self-authorization (draft/sandbox apps) or OAuth consent (public apps).
2. **Short-lived Access Token** → exchanged from the refresh token, valid for **1 hour**, sent as a header on every actual API call.

```mermaid
flowchart LR
    A[Client ID + Client Secret + Refresh Token] -->|POST /auth/o2/token| B[LWA Authorization Server]
    B -->|access_token, 1hr TTL| C[Your Application]
    C -->|x-amz-access-token header| D[SP-API Sandbox Endpoint]
    D -->|Static mock JSON| C
```

No AWS keys, no request signing, no IAM roles — just this bearer token.

---

## 🔄 Full Request Flow

```mermaid
sequenceDiagram
    participant You as testGetOrders.js
    participant Auth as auth.js
    participant LWA as Amazon LWA Server
    participant SBX as sandboxClient.js
    participant API as SP-API Sandbox

    You->>Auth: getAccessToken(clientId, clientSecret, refreshToken)
    Auth->>LWA: POST https://api.amazon.com/auth/o2/token
    LWA-->>Auth: { access_token, expires_in: 3600 }
    Auth-->>You: access_token

    You->>SBX: callSandbox(path, query, access_token)
    SBX->>API: GET /orders/v0/orders?CreatedAfter=TEST_CASE_200
    Note over API: x-amz-access-token header only<br/>No AWS signing required
    API-->>SBX: 200 OK — static mock order payload
    SBX-->>You: parsed JSON response
```

**Step by step:**

1. `testGetOrders.js` loads credentials from `.env` via `dotenv`.
2. `auth.js` exchanges the refresh token for a fresh access token — this happens **every run**, since tokens expire hourly and aren't cached to disk.
3. `sandboxClient.js` builds the sandbox request URL, attaches the access token in `x-amz-access-token`, and fires a plain `fetch` GET request.
4. Amazon's sandbox matches your request parameters against a **static fixture** (see below) and returns a canned JSON response.
5. The result is printed to the console.

---

## 📁 Project Structure

```
sp-api-sandbox/
├── package.json          # Project manifest & dependencies
├── .env                  # Real credentials (gitignored, never committed)
├── .env.example          # Safe template of required variable names
├── .gitignore            # Excludes .env and node_modules from git
├── README.md             # You are here
└── src/
    ├── auth.js            # LWA token exchange (refresh → access token)
    ├── sandboxClient.js   # Sandbox HTTP wrapper (headers, base URL)
    └── testGetOrders.js   # Runnable test: fetches a mock Orders response
```

---

## ✅ Prerequisites

- Node.js **v18+** (native `fetch` support required)
- An SP-API app registered in [Solution Provider Portal](https://solutionproviderportal.amazon.com/) — status **Sandbox** is sufficient
- A self-authorized **sandbox** refresh token for that app

---

## ⚙️ Setup

```bash
git clone https://github.com/Arpit11-svg/sp-api-sandbox
cd sp-api-sandbox
npm install
```

Then copy the template and fill in your real credentials:

```bash
cp .env.example .env
```

---

## 🔑 Environment Variables

| Variable | Description | Where to get it |
|---|---|---|
| `SPAPI_CLIENT_ID` | LWA Client ID for your app | Solution Provider Portal → *View sandbox credentials* |
| `SPAPI_CLIENT_SECRET` | LWA Client Secret for your app | Solution Provider Portal → *View sandbox credentials* |
| `SPAPI_REFRESH_TOKEN` | Long-lived token from self-authorization | Solution Provider Portal → *Create Token* |
| `SPAPI_SANDBOX_BASE_URL` | Regional sandbox host | `https://sandbox.sellingpartnerapi-na.amazon.com` (NA) |
| `SPAPI_MARKETPLACE_ID` | Target marketplace | `ATVPDKIKX0DER` = Amazon.com (US) |

---

## ▶️ Running a Test

```bash
npm run test:orders
```

Expected output:

```
=======Obtained new LWA access token (expires in 3600 seconds)=======
==========Sandbox response is==========
{
  "payload": {
    "Orders": [ ... two mock "Unshipped" orders ... ]
  }
}
```

If this succeeds, your Client ID, Client Secret, and Refresh Token are all correctly paired for the sandbox environment.

---

## 🧪 Understanding Sandbox Test Cases

SP-API's sandbox doesn't run real logic — it matches specific **trigger values** against a static fixture table published per operation. For `GetOrders`, the documented cases are:

| Value sent as `CreatedAfter` | Simulates |
|---|---|
| `TEST_CASE_200` | ✅ Success — returns 2 mock orders |
| `TEST_CASE_200_NEXT_TOKEN` | ✅ Success with pagination — 1 order + a `NextToken` |
| `TEST_CASE_400` | ❌ Failure — simulates a `400 Bad Request` |

The naming pattern is `TEST_CASE_<expected HTTP status>`. Every SP-API operation defines its own set of cases in Amazon's public [selling-partner-api-models](https://github.com/amzn/selling-partner-api-models) repo — check the relevant model file's `x-amzn-api-sandbox` section before testing a new operation.

---

## 🔒 Accessing PII (Restricted Data)

Operations that return personal data (buyer name, email, shipping address — e.g. `GetOrderBuyerInfo`, `GetOrderAddress`) require a separate **Restricted Data Token (RDT)**, obtained via `createRestrictedDataToken`.

> Important: `createRestrictedDataToken` **must be called against production**, even if the resulting RDT is then used against a sandbox call. It cannot itself be exercised in sandbox. This means PII testing requires an Amazon-approved production app with the relevant role granted — not just a sandbox/draft app.

This is not yet implemented here — see [Roadmap](#-roadmap).

---

## 🛡️ Security

- `.env` holds live, working credentials once filled in — treat it like a password file.
- `.gitignore` already excludes `.env` and `node_modules/`.
- Access tokens are never written to disk — they exist only in memory for the life of a single script run.
- If a credential is ever accidentally exposed (committed, pasted, screenshotted), rotate it immediately from Solution Provider Portal.

---

## 👤 Author

**Arpit Choudhary** — [LinkedIn](https://www.linkedin.com/in/arpit-choudhary-092706328/)

---