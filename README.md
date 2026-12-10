# Dashora

Dashora is a responsive quick-commerce application for nearby groceries and everyday essentials. The `userauth` feature branch adds local customer registration, sign-in, and profile editing while keeping guest shopping and demo checkout available.

## Technology

- React, JavaScript, and Vite
- Express account API with SQLite persistence (`node:sqlite`)
- Scrypt password hashing and HttpOnly, SameSite session cookies
- Custom responsive CSS, Lucide icons, and Framer Motion

## Requirements and local setup

Use Node.js 22.13 or newer. From the project folder:

```bash
npm install
npm run dev
```

The dev command starts the API and Vite together. Open the Vite URL printed in the terminal (normally `http://localhost:5173`). Account records and hashed passwords are stored in the ignored local database at `server/data/dashora.sqlite`.

Run the production frontend build with `npm run build`. Run the account API integration tests with `npm test`.

## Features

- Responsive product catalog, search, categories, and persistent shopping basket
- Customer registration and sign-in using email and password
- SQLite-backed account and profile persistence
- Profile editing for name, Indian mobile number, and delivery address
- Server-side password hashing; random, expiring sessions stored as hashed tokens in HttpOnly, SameSite cookies
- Login/registration rate limiting, same-origin checks, input validation, and sign-out
- Guest shopping, validated demo checkout, and demo order confirmation

## Project structure

```text
server/
  auth.js         Account API, SQLite schema, password hashing, and sessions
  auth.test.js    Account API integration tests
  index.js        Local API server entry point
src/
  components/     Shared storefront and route protection
  context/        Basket and account state
  data/           Product and category catalog
  pages/          Home, sign-in/register, profile, checkout, and confirmation
  App.jsx
  main.jsx
  styles.css
```

## Account and deployment notes

This feature is intended for local development and demonstration. Sessions expire after 14 days. The local database is not committed to Git. For deployment, configure `APP_ORIGINS` for the deployed app origin and run behind HTTPS so session cookies use the `Secure` flag. Use a managed database and a production-grade secret/session policy before handling real customers.

Email verification, password reset, social sign-in, account deletion, and production deployment hardening are not included. Checkout remains a demonstration; it does not collect payment or create real deliveries.

## Branch roadmap

This work is on `userauth`, based on `main`. Future work can continue in separate branches, for example:

- `feature/backend-api`
- `feature/admin-dashboard`
- `feature/order-tracking`
- `feature/payment-integration`
- `feature/recommendation-system`
- `feature/delivery-management`
