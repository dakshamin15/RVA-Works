# RVA Works

Website for **RVA Works**, a Richmond, Virginia nonprofit that helps entrepreneurs start and grow businesses. Live at [rvaworks.org](https://rvaworks.org).

## What it does

- **Resource directory:** entrepreneurs pick their industry and the kinds of help they need (workspace, mentoring, capital, training, accelerators and more). The site then lists matching Richmond-area organizations with their websites.
- **Intake form:** founders share details about their business and goals. Submissions go straight into a Google Sheet so RVA Works staff can follow up.
- **Newsletter sign-up** through a Constant Contact form.
- **Sponsor page** (the homepage) presenting the mission, impact numbers and leadership.

## Tech stack

| Part | Tools |
| --- | --- |
| Front end (`client/`) | React 18, React Router, CSS Modules, SheetJS for reading the directory spreadsheet |
| Back end (`server/`) | Node.js, Express, Google Sheets API |
| Hosting | Vercel (front end and server deployed separately) |

## Project structure

```
client/                 React app
  public/               static files, including the resource directory spreadsheet
  src/
    sponsorPage.js      homepage (/)
    businessPage.js     entrepreneur page: directory search and intake form (/business)
    filteredCompaniesPage.js   search results (/filtered-companies)
server/
  index.js              API: POST /write-to-sheet
  vercel.json           Vercel deployment config
```

## Running it locally

You'll need Node.js 18 or newer.

**Front end**

```bash
cd client
npm install
npm start          # opens http://localhost:3000
```

**Server**

```bash
cd server
npm install
npm run dev        # http://localhost:3001
```

The server reads its credentials from environment variables. In production they're set in Vercel under Project Settings, then Environment Variables. **Never commit credential files to this repo.**

| Variable | What it is |
| --- | --- |
| `GCP_PROJECT_ID` | Google Cloud project ID |
| `GCP_CLIENT_EMAIL` | Service account email (share the Google Sheet with this address) |
| `GCP_PRIVATE_KEY` | Service account private key |
| `GCP_TOKEN_URI` | Usually `https://oauth2.googleapis.com/token` |

The front end can optionally use `REACT_APP_API_URL` to point at a different server. It defaults to `https://rva-works-server.vercel.app`.

## API

| Route | Purpose |
| --- | --- |
| `GET /` | Health check |
| `POST /write-to-sheet` | Adds an intake form submission as a new row in the Google Sheet. Only the known form fields are saved, in a fixed column order. Required fields, size and email format are checked, values are stored as plain text, each visitor is limited to 5 submissions per 10 minutes, and a hidden honeypot field filters out spam bots. |

## Credits

Built by [Daksh Amin](https://github.com/dakshamin15).
