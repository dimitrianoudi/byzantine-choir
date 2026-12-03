# Φροντιστήριο Ψαλτικής Ευόσμου

## Features
- Google sign-in with member and administrator allowlists
- Podcast (MP3/M4A) and PDF listing from S3-compatible storage
- Preview/playback via presigned URLs · file download
- Upload page for the teacher (admin)
- Dynamic publication catalog and publication administration
- Private departments and attendance backed by Google Sheets
- Modern UI with Tailwind CSS
- Ready to deploy on Vercel

## Environment
Create a `.env.local` with:
```
# Iron Session
IRON_SESSION_PASSWORD=change_me_to_at_least_32_characters
IRON_SESSION_COOKIE_NAME=choir_session

# Google login
GOOGLE_CLIENT_ID=...
NEXT_PUBLIC_GOOGLE_CLIENT_ID=...
ADMIN_GOOGLE_EMAILS=teacher@example.com
ALLOWED_GOOGLE_EMAILS=member1@example.com,member2@example.com

# Google service account and registry
GCAL_CLIENT_EMAIL=service-account@project.iam.gserviceaccount.com
GCAL_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
GCAL_CALENDAR_ID=...
GSHEETS_REGISTRY_ID=1T-P-DfuM59mJs7qtd7Wc3MMKeviXu58gc2aQZ2wSW1I

# S3 / R2 / Backblaze etc.
S3_ENDPOINT=https://<endpoint>
S3_REGION=auto
S3_ACCESS_KEY=...
S3_SECRET_KEY=...
S3_BUCKET=byzantine-choir
S3_FORCE_PATH_STYLE=1               # optional
```

For the private registry:

1. Enable Google Sheets API in the Google Cloud project used by the service
   account.
2. Share the registry spreadsheet with `GCAL_CLIENT_EMAIL` as Editor.
3. Keep `REGISTRY_DEMO_MODE` disabled in production. It is only for local
   previews with fictional data.

Lesson log («Ημερολόγιο» tab of each department):

- Leaders and admins record what was taught per lesson («Τι κάναμε») and
  private notes («Ιδιωτικές σημειώσεις»). Notes are never shown to members.
- Entries are stored in a tab named `Ημερολόγιο Μαθημάτων` in the same
  spreadsheet. The tab and its header row are created on the first save, so
  do not rename the tab. Columns: department id, date (YYYY-MM-DD), summary,
  notes, updated at (ISO), updated by.
- Members see the summaries on `/lessons`, which requires login.

## Setup
```
pnpm i    # or npm i / yarn
pnpm dev  # http://localhost:3000
```