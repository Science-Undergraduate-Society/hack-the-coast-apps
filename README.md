# Hack the Coast Applications

Applicant portal for Hack the Coast. Applicants sign in with Firebase Auth, fill out an application that autosaves to Firestore, and application data is written to Google Sheets.

Built with Next.js, Firebase (Auth, Firestore and Storage) and the Google Sheets API.

## Setup

### 1. Install Node 24

Firebase needs Node 24.12 or newer. With [nvm](https://github.com/nvm-sh/nvm):

```bash
nvm install 24
nvm use 24
```

The repo has an `.nvmrc`, so after the first install you can run `nvm use` on its own.

### 2. Install dependencies

```bash
npm ci
```

### 3. Get access to the Firebase project

Ask the tech lead to add you to the club's Firebase project. You need access before you can generate a service account key (step 5).

### 4. Create your `.env` file

```bash
cp .env.example .env
```

`.env` is gitignored. Never commit it. Fill in every variable:

| Variable | Where to find it |
| --- | --- |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase console → ⚙️ Project settings → General → Your apps → Web app → SDK setup and configuration → Config |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Same place as above |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Same place as above |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Same place as above |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Same place as above |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Same place as above |
| `GOOGLE_SERVICE_ACCOUNT_EMAIL` | `client_email` in the service account JSON (step 5) |
| `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY` | `private_key` in the service account JSON (step 5) |
| `GOOGLE_SHEETS_ID` | The ID of your own copy of the Sheet ([step 6](#6-make-your-own-test-sheet)). Only the deployed app uses the club Sheet. |
| `SHEETS_RELEASE_SECRET` | Generate your own for local dev with `openssl rand -hex 32`. Only needed to test [releasing decisions](#organizer-decisions) locally. The deployed app's value must match the club Sheet's `RELEASE_SECRET`. |

The dev lead can also send you the Firebase config directly.

A sheet ID is the part of the sheet's URL between `/d/` and `/edit`:
`https://docs.google.com/spreadsheets/d/<SHEET_ID>/edit`

### 5. Generate your service account key

1. Firebase console → ⚙️ Project settings → **Service accounts** → **Generate new private key**.
2. Open the downloaded JSON file.
3. Copy `client_email` into `GOOGLE_SERVICE_ACCOUNT_EMAIL`.
4. Copy `private_key` into `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY`. Wrap it in double quotes and keep the `\n` sequences as they are:

   ```bash
   GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\nMIIE...\n-----END PRIVATE KEY-----\n"
   ```

5. **Don't commit the JSON file.** Delete it, or store it outside the repo.

### 6. Make your own test Sheet

Local dev writes to your own copy of the Sheet, never the club Sheet.

1. Open the club Sheet (ask the tech lead for access) and use File → **Make a copy**. Name it `HTC Applications – <your name> dev`. Leave **Share it with the same people** unticked.
2. Share the copy with your `GOOGLE_SERVICE_ACCOUNT_EMAIL` as **Editor**, with **Notify people** unticked. Google warns that editors can modify and run the attached Apps Script. That's expected.
3. Copying resets the protection so that only you can edit. Go to Data → Protect sheets and ranges → the `Applications` protection → **Change permissions**, and add the service account under **Custom**. Without this, the app's writes fail with a protected-cell error.
4. Delete any applicant rows the copy brought over, leaving only the header row.
5. The copy includes the "Hack the Coast Release" Apps Script and may include its script properties. In the copy, open Extensions → Apps Script → Project Settings → Script properties, and delete `RELEASE_URL`, `SYNC_URL` and `RELEASE_SECRET` if they're there. Otherwise the copy's **Hack the Coast** menu would call the live site, which releases decisions from the club Sheet. If Apps Script shows "unable to open the file", you're signed into several Google accounts. Open the copy in a window signed into only the owning account.
6. Put the copy's ID in your `.env` as `GOOGLE_SHEETS_ID`.
7. Generate your own `SHEETS_RELEASE_SECRET` with `openssl rand -hex 32`. Don't use the production secret locally. Test releases with the [curl command](#setting-up-the-sheet-once-per-event) against localhost (Apps Script can't reach `localhost`). An empty copy returns `{"released":0,"problems":[]}`.

To test the Sheet write, sign in locally, fill out the application and click **Submit Application**. The submit route writes your real answers as a row in your copy. Each account can submit only once, so to test again, either sign in with another account, or delete your row from the copy and your `applications/{uid}` doc in Firebase console → Firestore Database.

### 7. Run the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). It redirects to the login page.

## Applicant data

Every field, status and Sheet column is defined in [`src/lib/applicationSchema.ts`](src/lib/applicationSchema.ts). Start there when you change the form.

- **Firestore holds the real data.** Each application is stored at `applications/{uid}`.
- **The Google Sheet is where organizers review applicants and make decisions.** Once an applicant submits, the server writes one row for them. It updates that same row (matched by UID in column A) whenever their data or status changes, using `upsertApplicationRow` in [`src/lib/sheets.ts`](src/lib/sheets.ts).
- **Each column has one owner.** The server writes the applicant's answers and `Status`. Organizers edit only `Decision` and `Organizer Notes`, and the server never writes those. The server-written columns are protected so organizers can't change them by accident.
- **Drafts are not in the Sheet.** It only shows applications from `submitted` onward.
- **Submitting goes through the server.** [`/api/applications/submit`](src/app/api/applications/submit/route.ts) validates the applicant's saved draft with `validateApplication`, sets `status` to `submitted` and then writes their row. If the Sheet write fails, the application still counts as submitted and the error is logged with the UID. An organizer can then add the missing row (see [Missing applications](#missing-applications)).
- **Resumes are optional PDFs in Firebase Storage**, at `resumes/{uid}.pdf`. On submit, the server checks whether the applicant uploaded one and puts its link in the `Resume` column (see [Resumes](#resumes)).
- **Deadline.** Set `APPLICATION_DEADLINE` in `applicationSchema.ts` to close applications. After it passes, submit returns 403 and the form becomes read-only. `null` keeps applications open.
- **Columns are matched by position, not by name.** Row 1 must contain the headers from `SHEET_COLUMNS`, in that order. When you add a column, add it to the end of `SHEET_COLUMNS` and add its header to the Sheet in the same position.
- **Opening date.** Set `APPLICATION_OPENS` the same way as the deadline. Until then, submit returns 403 and the form is read-only and shows the date. `null` means there's no opening date. Either change needs a deploy.

Statuses:

| Status | Meaning | Set by |
| --- | --- | --- |
| `draft` | Started, not submitted. The applicant can still edit. | App, on first save |
| `submitted` | Applicant submitted. They can no longer edit. | Server |
| `accepted` | Offered a spot | Organizers, on release |
| `waitlisted` | May get a spot later | Organizers, on release |
| `rejected` | Not offered a spot | Organizers, on release |
| `confirmed` | Accepted and RSVP'd yes | Server, on RSVP |
| `declined` | Accepted and RSVP'd no | Server, on RSVP |

### Organizer decisions

1. Organizers pick `accepted`, `waitlisted` or `rejected` in the **Decision** column. Applicants don't see anything yet. `Status` still says `submitted`, so you can tell which decisions haven't gone out.
2. When they're ready, an organizer clicks **Hack the Coast → Release decisions** in the Sheet. The app copies each decision into Firestore and updates `Status` to match. A popup lists any rows it couldn't release.

Rules for releasing:

- A decision only applies to `submitted` or `waitlisted` applicants. An applicant who has already been accepted, rejected, confirmed or declined is left alone, and their row is listed in the popup. This means a release can't undo a decision the applicant has already seen.
- Releasing again is safe. Decisions that were already released are skipped.

### Missing applications

If someone submitted but isn't in the Sheet, click **Hack the Coast → Sync applications**. It adds every submitted application that has no row and fills in rows that were only half written. Complete rows, decisions and notes are left alone, so it's safe to run at any time. Applications submitted in the last minute are skipped, because their row may still be being written.

When many people submit at once, most of their rows will be missing at first, because Google limits how fast rows can be written. Each sync adds about 30. If it says "Not finished yet", wait a minute and run it again until it says "Done".

### Setting up the Sheet (once per event)

Do this in the club account's Sheet. Developers don't set up a Sheet from scratch; they copy the club Sheet instead (see [Make your own test Sheet](#6-make-your-own-test-sheet)).

1. **Header row.** Put the headers from `SHEET_COLUMNS` in row 1 of the `Applications` tab, in order. To get them tab-separated so they paste into A1 across the row:

   ```bash
   grep -oE 'header: "[^"]+"' src/lib/applicationSchema.ts | sed -E 's/header: "(.*)"/\1/' | paste -sd '\t' -
   ```

2. **Decision dropdown.** Select column `D` from row 2 down (`D2:D`). Then go to Data → Data validation → Add rule → Dropdown, with options `accepted`, `waitlisted` and `rejected`, and set it to **Reject the input**.
3. **Protect the server columns.** Go to Data → Protect sheets and ranges → Sheet → `Applications`. Tick **Except certain cells** and add `D2:E`. Under **Set permissions**, restrict editing to the club account **and** `GOOGLE_SERVICE_ACCOUNT_EMAIL`. If you leave out the service account, the app can't write rows.
4. **Share** the Sheet with organizers as **Editor**. They can only change Decision and Organizer Notes.
5. **Add the Hack the Coast menu.**
   1. Go to Extensions → Apps Script. Replace the contents of `Code.gs` with [`scripts/google-sheets/release-decisions.gs`](scripts/google-sheets/release-decisions.gs) and save.
   2. Go to Project Settings → Script properties. Add `RELEASE_URL` (`https://<deployed site>/api/sheets/release-decisions`), `SYNC_URL` (`https://<deployed site>/api/sheets/sync-applications`) and `RELEASE_SECRET` (the same value as `SHEETS_RELEASE_SECRET` in the deployed app).
   3. Reload the Sheet. The **Hack the Coast** menu appears, and Google asks for permission the first time someone uses it.

The menu only works against the deployed site, because Apps Script runs on Google's servers and can't reach `localhost`. To test a release locally, call the endpoint yourself (for a sync, use `sync-applications` instead):

```bash
curl -X POST http://localhost:3000/api/sheets/release-decisions \
  -H "Authorization: Bearer <your SHEETS_RELEASE_SECRET>"
```

Anyone who can edit the Sheet can open its Apps Script and see `RELEASE_SECRET`. That's acceptable, because the secret only triggers a release or a sync, which they can already do from the menu. Don't reuse it anywhere else.

## Firestore security rules

The rules are in [`firestore.rules`](firestore.rules). Each applicant's application is stored at `applications/{uid}`.

- Applicants can only read and edit **their own** application.
- Applicants can create and edit an application only while its `status` is `"draft"`, and they can't change `status`.
- Only the server (using the Firebase Admin SDK, which bypasses the rules) can move an application out of `draft`.
- Applicants can only write the fields listed in `hasOnlyDraftFields()`. **When you add a field to the form, add it there too**, or saves will fail with a permission error.

To deploy the rules (requires access to the Firebase project):

```bash
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules --project htc-hack-application
```

You can also paste the rules into Firebase console → Firestore Database → Rules and click **Publish**.

## Resumes

Applicants upload straight from the browser to Firebase Storage. The rules are in [`storage.rules`](storage.rules): applicants can only access their own resume, it must be a PDF of 5 MB or less, and it can't be changed after they submit.

### Setting up Storage (once per Firebase project)

Do this before deploying the resume field, or uploads will fail.

1. Upgrade the project to the Blaze plan, which Storage requires, and set a budget alert.
2. Firebase console → Storage → **Get started**. Choose production mode. Check that the bucket name matches `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` in the deployed app.
3. Deploy the rules. If it asks to let Storage rules read Firestore, say yes: that's how resumes get locked after submitting.

   ```bash
   npx firebase-tools deploy --only storage --project htc-hack-application
   ```

4. Give organizers access. Google Cloud console → Cloud Storage → the bucket → Permissions → **Grant access**, with the role **Storage Object Viewer**. Resume links in the Sheet only open for Google accounts on this list, so a leaked link doesn't expose anyone's resume.
