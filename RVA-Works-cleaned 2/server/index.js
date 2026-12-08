const express = require('express');
const { google } = require('googleapis');
const bodyParser = require('body-parser');
const cors = require('cors');

const app = express();

// Vercel sits in front of the app, so trust its forwarded IP header for rate limiting.
app.set('trust proxy', 1);

// Only the RVA Works site may call this server from a browser.
// (Origins never include a path, so "/business" entries aren't needed.)
app.use(cors({
    origin: ["https://rva-works.vercel.app", "https://rvaworks.org", "https://www.rvaworks.org"],
    methods: "GET,POST",
    allowedHeaders: "Content-Type",
}));

app.use(bodyParser.json({ limit: '20kb' }));

// Health check so you can open the server URL in a browser and see it's alive
app.get('/', (req, res) => {
    res.status(200).send({ status: 'ok' });
});

// Load Google Sheets credentials from environment variables
const credentials = {
    type: "service_account",
    project_id: process.env.GCP_PROJECT_ID,
    private_key: process.env.GCP_PRIVATE_KEY?.replace(/\\n/g, '\n'), // Fix newline formatting
    client_email: process.env.GCP_CLIENT_EMAIL,
    token_uri: process.env.GCP_TOKEN_URI
};

// Authenticate with Google Sheets API
const auth = new google.auth.GoogleAuth({
    credentials, // Use credentials from env vars
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
});

const sheets = google.sheets({ version: 'v4', auth });
const SPREADSHEET_ID = '1es8VQeum21udzQMSS-xswd6IOF7drcYZSFsND5jGRew';

auth.getClient()
    .then(() => {
        console.log("Authenticated with Google Sheets API.");
    })
    .catch(error => {
        // Don't kill the process here: on Vercel that crashes every request.
        // Requests that need Google Sheets will return a clear error instead.
        console.error("Error during Google Sheets authentication:", error.message || error);
    });

// The intake form's fields, in the order of the sheet's columns.
// Anything else in the request is ignored, so columns never shift.
const SHEET_COLUMNS = [
    'name',
    'businessName',
    'email',
    'phone',
    'address',
    'operatingBusiness',
    'businessPlan',
    'coachMentor',
    'hiring',
    'planToSell',
    'experience',
    'incomeLevel',
    'businessGoal',
    'timestamp',
];
const REQUIRED_FIELDS = ['name', 'email', 'phone', 'address', 'incomeLevel'];
const MAX_FIELD_LENGTH = 2000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Hidden form field that people never see. Bots that fill in every field fill it in too.
const HONEYPOT_FIELD = 'companyWebsite';

// Checks a form submission and turns it into one spreadsheet row.
// Returns { row } on success or { error } describing what's wrong.
function toSheetRow(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return { error: 'Request body must be a JSON object.' };
    }
    const row = [];
    for (const field of SHEET_COLUMNS) {
        const value = body[field];
        if (value !== undefined && value !== null && typeof value === 'object') {
            return { error: 'Field values must be plain text.' };
        }
        const text = value == null ? '' : String(value).trim();
        if (text.length > MAX_FIELD_LENGTH) {
            return { error: `Each field must be under ${MAX_FIELD_LENGTH} characters.` };
        }
        row.push(text);
    }
    const missing = REQUIRED_FIELDS.filter(field => !row[SHEET_COLUMNS.indexOf(field)]);
    if (missing.length > 0) {
        return { error: 'Please fill in all required fields.' };
    }
    if (!EMAIL_PATTERN.test(row[SHEET_COLUMNS.indexOf('email')])) {
        return { error: 'Please enter a valid email address.' };
    }
    return { row };
}

// Simple rate limit: each visitor (by IP) can submit a few times per window.
// Memory is per server instance, so this slows down floods rather than stopping a determined attacker.
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const RATE_LIMIT_MAX = 5;
const recentSubmissions = new Map();

function isRateLimited(ip) {
    const now = Date.now();
    const times = (recentSubmissions.get(ip) || []).filter(t => now - t < RATE_LIMIT_WINDOW_MS);
    if (times.length >= RATE_LIMIT_MAX) {
        recentSubmissions.set(ip, times);
        return true;
    }
    times.push(now);
    recentSubmissions.set(ip, times);
    // Keep the map from growing forever.
    if (recentSubmissions.size > 5000) {
        for (const [key, value] of recentSubmissions) {
            if (value.every(t => now - t >= RATE_LIMIT_WINDOW_MS)) recentSubmissions.delete(key);
        }
    }
    return false;
}

// Route for writing data to Google Sheets
app.post('/write-to-sheet', async (req, res) => {
    // A filled-in honeypot means a bot. Pretend it worked so it doesn't retry.
    if (req.body && req.body[HONEYPOT_FIELD]) {
        return res.status(200).send({ message: 'Data successfully written to Google Sheets!' });
    }

    if (isRateLimited(req.ip)) {
        return res.status(429).send({ message: 'Too many submissions. Please wait a few minutes and try again.' });
    }

    const { row, error } = toSheetRow(req.body);
    if (error) {
        return res.status(400).send({ message: error });
    }

    try {
        await sheets.spreadsheets.values.append({
            spreadsheetId: SPREADSHEET_ID,
            range: 'Sheet1!A1',
            // RAW stores text exactly as typed, so a value like "=IMPORTXML(...)"
            // is saved as text instead of being run as a spreadsheet formula.
            valueInputOption: 'RAW',
            insertDataOption: 'INSERT_ROWS',
            resource: { values: [row] },
        });

        res.status(200).send({ message: 'Data successfully written to Google Sheets!' });
    } catch (error) {
        // Log the details for us, but don't send internal error text to the browser.
        console.error("Error writing to Google Sheets:", error.message || error);
        res.status(500).send({ message: 'Failed to write data to the sheet.' });
    }
});

// Start the server locally (`npm start`). On Vercel the exported app is used instead.
if (require.main === module) {
    const PORT = process.env.PORT || 3001;
    app.listen(PORT, () => console.log(`Server is running on port ${PORT}`));
}

module.exports = app;
