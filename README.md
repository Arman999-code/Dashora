# Dashora

Dashora is a responsive quick-commerce demo with an original brand identity and a 10-minute delivery concept. Browse nearby groceries, build a persistent basket, and try a simulated checkout without a backend, payment gateway, or real delivery.

## Technology

- React, JavaScript, and Vite
- Custom responsive CSS, Lucide icons, and Framer Motion
- Browser local storage for basket persistence

## Run locally

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. Create a production build with `npm run build`.

## Features

- Responsive homepage, delivery location sample, product search, and category filters
- 24 Indian grocery and everyday products with product imagery and fallback illustrations
- Persistent basket with quantity controls, free-delivery threshold, and totals in rupees
- Validated demo checkout and order confirmation; no actual payment or delivery

## Project structure

```text
src/
  components/   Shared header, hero, product cards, basket drawer, footer, and logo
  context/      Persistent basket state
  data/         Product and category catalog
  pages/        Home, checkout, and order confirmation
  App.jsx
  main.jsx
  styles.css
```

## MVP limitations

The catalog, delivery location, and prices are sample data. Product photographs and web fonts load from Unsplash and Google Fonts; product cards have an illustration fallback if a photograph cannot load. Checkout is a local demonstration only: orders are not saved to a server, and no payment or delivery is initiated. Authentication, live inventory, and delivery tracking are not included.

## Future development

Keep future work isolated in feature branches, for example:

- `feature/user-authentication`
- `feature/backend-api`
- `feature/admin-dashboard`
- `feature/order-tracking`
- `feature/payment-integration`
- `feature/recommendation-system`
- `feature/delivery-management`

The MVP uses local catalog data and a focused cart context so that APIs, user accounts, and order services can be introduced later without adding backend infrastructure now.
