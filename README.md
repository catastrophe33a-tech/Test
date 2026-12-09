# Archive Desk — Document Archive System

A small local prototype for registering and finding archived documents. It is structured as a multi-file Node.js project so it can also be used to test repository indexing and code-graph tools such as Graphify.

## Features

- Register archive records with title, category, reference number, and description.
- Attach PDF, PNG, or JPG files (10 MB maximum).
- Search across record metadata.
- View an attachment and delete a record.
- Basic dashboard counts.

## Requirements

- Node.js 18 or newer
- npm

## Run locally

```bash
npm install
npm start
```

Open <http://localhost:3000>.

## Main architecture

- `server.js` — HTTP routes, upload handling, validation, persistence, and file delivery.
- `public/app.js` — browser-side API calls, rendering, search, and deletion.
- `public/index.html` — application structure.
- `public/styles.css` — responsive interface styling.
- `data/records.json` — local JSON record store.
- `uploads/` — uploaded documents.

## API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Health check |
| GET | `/api/records?q=...` | List/search records |
| POST | `/api/records` | Create a record with optional attachment |
| GET | `/api/records/:id` | Read one record |
| DELETE | `/api/records/:id` | Delete a record and its attachment |
| GET | `/files/:fileName` | Retrieve an uploaded attachment |

## Important limitations

This is a learning/demo prototype, not a production archive platform. It does not include user accounts, role-based access, audit logs, encryption at rest, malware scanning, database backups, or robust transactional storage. Do not upload sensitive or confidential documents. Before real deployment, add authentication and authorization, secure file storage, a database, audit logging, backup/restore, and security hardening.

## Graphify test ideas

After pushing this project to GitHub and enabling it in Graphify, try asking:

1. "Trace the flow for creating an archive record from the browser form to persistent storage."
2. "What happens when a record is deleted, including its attachment?"
3. "Which files and functions are affected if the upload size limit changes?"
4. "Find the API routes and explain their responsibilities."
