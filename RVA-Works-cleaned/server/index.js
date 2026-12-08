const express = require('express');
const { google } = require('googleapis');
const bodyParser = require('body-parser');
const cors = require('cors');
const axios = require('axios');

const app = express();

// Only the RVA Works site may call this server from a browser.
// (Origins never include a path, so "/business" entries aren't needed.)
app.use(cors({
    origin: ["https://rva-works.vercel.app", "https://rvaworks.org", "https://www.rvaworks.org"],
    methods: "GET,POST,PUT,DELETE",
    allowedHeaders: "Content-Type",
    credentials: true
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

// Constant Contact setup (set these in Vercel -> Project Settings -> Environment Variables)
const CONSTANT_CONTACT_ACCESS_TOKEN = process.env.CONSTANT_CONTACT_ACCESS_TOKEN;
const CONSTANT_CONTACT_LIST_ID = process.env.CONSTANT_CONTACT_LIST_ID || 'Open Trellis';

// Debugging - Ensure env variables are loaded
console.log("Google Credentials Loaded:", {
    project_id: credentials.project_id,
    client_email: credentials.client_email
});

console.log("Authenticating with Google Sheets API...");

auth.getClient()
    .then(client => {
        console.log("✅ Authentication successful with Google Sheets API!");
    })
    .catch(error => {
        // Don't kill the process here: on Vercel that crashes every request.
        // Requests that need Google Sheets will return a clear error instead.
        console.error("❌ Error during Google Sheets authentication:", error.message || error);
    });

// Limits for form submissions, so nobody can flood the sheet with huge or odd rows.
const MAX_FIELDS = 25;
const MAX_FIELD_LENGTH = 2000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Checks a form submission and turns it into one spreadsheet row.
// Returns { row } on success or { error } describing what's wrong.
function toSheetRow(body) {
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
        return { error: 'Request body must be a JSON object.' };
    }
    const values = Object.values(body);
    if (values.length === 0 || values.length > MAX_FIELDS) {
        return { error: `Expected between 1 and ${MAX_FIELDS} fields.` };
    }
    const row = [];
    for (const value of values) {
        if (value !== null && typeof value === 'object') {
            return { error: 'Field values must be plain text.' };
        }
        const text = value == null ? '' : String(value).trim();
        if (text.length > MAX_FIELD_LENGTH) {
            return { error: `Each field must be under ${MAX_FIELD_LENGTH} characters.` };
        }
        row.push(text);
    }
    if (body.email !== undefined && !EMAIL_PATTERN.test(String(body.email).trim())) {
        return { error: 'Please enter a valid email address.' };
    }
    return { row };
}

// Route for writing data to Google Sheets
app.post('/write-to-sheet', async (req, res) => {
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
        console.error("❌ Error writing to Google Sheets:", error.message || error);
        res.status(500).send({ message: 'Failed to write data to the sheet.' });
    }
});

// Route for subscribing emails to Constant Contact
app.post('/subscribe', async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    if (!EMAIL_PATTERN.test(email) || email.length > 254) {
        return res.status(400).send({ message: 'Please enter a valid email address.' });
    }

    try {

        const response = await axios.post(
            'https://api.cc.email/v3/contacts/sign_up_form',
            {
                email_address: email,
                list_memberships: [CONSTANT_CONTACT_LIST_ID],
            },
            {
                headers: {
                    Authorization: `Bearer ${CONSTANT_CONTACT_ACCESS_TOKEN}`,
                    'Content-Type': 'application/json',
                },
            }
        );

        console.log("✅ Successfully subscribed to Constant Contact.");
        res.status(200).send({ message: 'Successfully subscribed to Constant Contact!' });
    } catch (error) {
        console.error('❌ Error subscribing to Constant Contact:', error.response?.data || error.message);
        res.status(500).send({ message: 'Failed to subscribe to Constant Contact.' });
    }
});

// Start the server locally (`npm start`). On Vercel the exported app is used instead.
if (require.main === module) {
    const PORT = process.env.PORT || 3001;
    app.listen(PORT, () => console.log(`🚀 Server is running on port ${PORT}`));
}

module.exports = app;
