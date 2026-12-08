# RVA Works

Website for **RVA Works**, a Richmond, Virginia nonprofit that helps entrepreneurs start and grow businesses. Live at [rvaworks.org](https://rvaworks.org).

## What it does

- **Resource directory:** entrepreneurs pick their industry and the kinds of help they need (workspace, mentoring, capital, training, accelerators and more). The site then lists matching Richmond-area organizations with their websites.
- **Intake form:** founders share details about their business and goals. Submissions go straight into a Google Sheet so RVA Works staff can follow up.
- **Newsletter sign-up** through Constant Contact.
- **Sponsor page** (the homepage) presenting the mission, impact numbers and leadership.

## Tech stack

| Part | Tools |
| --- | --- |
| Front end (`client/`) | React 18, React Router, CSS Modules, SheetJS for reading the directory spreadsheet |
| Back end (`server/`) | Node.js, Express, Google Sheets API, Constant Contact API |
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
  index.js              API: POST /write-to-sheet, POST /subscribe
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
| `CONSTANT_CONTACT_ACCESS_TOKEN` | Constant Contact API token |
| `CONSTANT_CONTACT_LIST_ID` | Constant Contact list to add subscribers to |

## API

| Route | Purpose |
| --- | --- |
| `GET /` | Health check |
| `POST /write-to-sheet` | Adds a form submission as a new row in the Google Sheet. Fields are checked for size and email format, and values are stored as plain text. |
| `POST /subscribe` | Adds an email address to the Constant Contact list |

## Credits

Built by [Daksh Amin](https://github.com/dakshamin15).
