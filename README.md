# ShopX – AI-Powered Smart Retail Platform

ShopX is a voice-first retail prototype for Indian local shops. Customers can search products and shopkeepers can manage sample inventory, record sales, and use supported English/Telugu voice commands.

## Features in this prototype

- Customer and shopkeeper demo flows.
- Product search across demo stores, including stock and aisle/rack/shelf locations.
- Shopkeeper dashboard with inventory add/edit/delete, categories, low-stock alerts and sales records.
- Browser speech recognition where supported; typed commands are available as a fallback.
- Confirmation before voice-driven inventory changes.
- Optional Gemini-powered assistant for inventory questions and advisory restocking insights.
- Browser demo data is stored in `localStorage` on the current device/browser.

## Important prototype limitations

This is a hackathon prototype, not a production-ready multi-user retail system.

- Login and core inventory data still use browser `localStorage`. Demo accounts are not secure production authentication.
- `supabase/schema.sql` is a database/RLS foundation only. The front-end is **not yet connected** to Supabase Auth or its database.
- Gemini is an optional server-side assistant. It works only when `GEMINI_API_KEY` is configured on the server. The AI gives advice based on the inventory snapshot sent by the browser; it does not update stock or place orders.
- Voice recognition and Telugu speech depend on browser/device support. Test in Chrome or Edge over HTTPS or localhost. Typed input remains available as fallback.
- Product locations are entered manually. Camera/CCTV product recognition is not implemented.

Do not enter real customer data, real passwords, or confidential business information into this demo.

## Run locally (Node.js 20+)

No third-party Node packages are required.

```bash
npm start
```

Open `http://localhost:3000`.

To enable the AI assistant locally, set the key in your terminal before starting the server. Do not commit it:

```bash
# macOS/Linux
export GEMINI_API_KEY="your_key_here"
npm start

# Windows PowerShell
$env:GEMINI_API_KEY="your_key_here"
npm start
```

Health check: `http://localhost:3000/healthz`.

## Run with Docker

Build the image from the project root:

```bash
docker build -t shopx .
```

Run the demo:

```bash
docker run --rm -p 3000:3000 shopx
```

Open `http://localhost:3000`.

To enable Gemini, pass the key at runtime (never bake it into the image):

```bash
docker run --rm -p 3000:3000 -e GEMINI_API_KEY="your_key_here" shopx
```

## Deploy on Vercel

The project includes `api/assistant.js` as a Vercel serverless function. Import this repository into Vercel and add `GEMINI_API_KEY` under **Project → Settings → Environment Variables**, then redeploy. The static `index.html` and `app.js` are served from the project root.

Never put the Gemini key in `app.js`, `index.html`, a committed `.env` file, or a `NEXT_PUBLIC_`/public variable. `.env.example` contains placeholders only.

## Supabase foundation (not connected to the UI)

1. Create a Supabase project.
2. Run `supabase/schema.sql` in the Supabase SQL Editor.
3. Keep Row Level Security enabled.
4. Before treating this as a real multi-user app, implement Supabase Auth and replace the `localStorage` data layer with authorized Supabase queries. Never expose a service-role key in browser code.

## Demo accounts

- Shopkeeper: `owner@shopx.demo` / `shop123`
- Customer: `customer@shopx.demo` / `cust123`

Clear this site's browser storage to reset the demo data.

## Project structure

```text
ShopX/
├── index.html
├── app.js
├── server.js
├── package.json
├── Dockerfile
├── .dockerignore
├── .gitignore
├── .env.example
├── README.md
├── api/
│   └── assistant.js
└── supabase/
    └── schema.sql
```

## GitHub checklist

- Upload the extracted project files and folders (not only the ZIP archive).
- Keep the repository public for hackathon review.
- Do not commit `.env`, API keys, passwords, or private customer data.
- Verify the app locally and with Docker before submitting.
