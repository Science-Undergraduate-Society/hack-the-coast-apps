/**
 * Hack the Coast: adds a "Hack the Coast" menu to the applications Sheet, with
 * "Release decisions" and "Sync applications".
 *
 * This file is not part of the Next.js app. Paste it into the Sheet's
 * Extensions → Apps Script editor. Setup steps are in the README under
 * "Setting up the Sheet".
 *
 * Needs three Script properties (Apps Script → Project Settings → Script
 * properties):
 *   RELEASE_URL     https://<deployed site>/api/sheets/release-decisions
 *   SYNC_URL        https://<deployed site>/api/sheets/sync-applications
 *   RELEASE_SECRET  the same value as SHEETS_RELEASE_SECRET in the app
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Hack the Coast')
    .addItem('Release decisions', 'releaseDecisions')
    .addItem('Sync applications', 'syncApplications')
    .addToUi();
}

function releaseDecisions() {
  const ui = SpreadsheetApp.getUi();

  const answer = ui.alert(
    'Release decisions?',
    'Every applicant with a Decision that has not been released yet will ' +
      'see it in the portal. Accepted applicants cannot be changed back. ' +
      'Continue?',
    ui.ButtonSet.YES_NO
  );
  if (answer !== ui.Button.YES) return;

  const response = callPortal('RELEASE_URL');
  if (!response) return;

  const body = response.body;

  if (response.code !== 200) {
    ui.alert(
      'Release failed',
      (body.error || 'The server responded with ' + response.code) +
        '. Some decisions may not have been released. It is safe to try ' +
        'again. If it keeps failing, contact the dev team.',
      ui.ButtonSet.OK
    );
    return;
  }

  let message = body.released + ' decision(s) released.';
  if (body.problems && body.problems.length) {
    message += '\n\nNeeds attention:\n' + body.problems.join('\n');
  }

  ui.alert('Done', message, ui.ButtonSet.OK);
}

// Adds submitted applications that are missing from the Sheet.
function syncApplications() {
  const ui = SpreadsheetApp.getUi();

  // Two syncs at the same time could add the same applicant twice.
  const lock = LockService.getDocumentLock();
  if (!lock.tryLock(1000)) {
    ui.alert(
      'Already syncing',
      'Someone else is syncing right now. Try again in a minute.',
      ui.ButtonSet.OK
    );
    return;
  }

  let response;
  try {
    response = callPortal('SYNC_URL');
  } finally {
    lock.releaseLock();
  }
  if (!response) return;

  const body = response.body;

  // Google limits how fast rows can be written, so a big sync takes a few runs.
  if (response.code !== 200 && body.added > 0) {
    ui.alert(
      'Not finished yet',
      body.added + ' application(s) added or updated so far. Wait a minute, then ' +
        'click Sync applications again. Repeat until it says "Done".',
      ui.ButtonSet.OK
    );
    return;
  }

  if (response.code !== 200) {
    ui.alert(
      'Sync failed',
      (body.error || 'The server responded with ' + response.code) +
        '. Wait a minute and try again. If it keeps failing, contact the ' +
        'dev team.',
      ui.ButtonSet.OK
    );
    return;
  }

  ui.alert(
    'Done',
    body.added + ' application(s) added or updated.\n\n' +
      'Applications submitted in the last minute are not included.',
    ui.ButtonSet.OK
  );
}

// Calls the portal at the URL stored in the given Script property. Returns the
// response code and JSON body, or null (after telling the user) if the
// Script properties are missing.
function callPortal(urlProperty) {
  const ui = SpreadsheetApp.getUi();
  const properties = PropertiesService.getScriptProperties();
  const url = properties.getProperty(urlProperty);
  const secret = properties.getProperty('RELEASE_SECRET');

  if (!url || !secret) {
    ui.alert(
      'Not set up yet',
      'Ask the dev team to add ' + urlProperty + ' and RELEASE_SECRET in ' +
        'Extensions → Apps Script → Project Settings → Script properties.',
      ui.ButtonSet.OK
    );
    return null;
  }

  const response = UrlFetchApp.fetch(url, {
    method: 'post',
    headers: { Authorization: 'Bearer ' + secret },
    muteHttpExceptions: true,
  });

  let body = {};
  try {
    body = JSON.parse(response.getContentText());
  } catch (error) {
    // Not JSON. The caller checks the response code.
  }

  return { code: response.getResponseCode(), body: body };
}
