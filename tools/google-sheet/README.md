# Feedback Sheet setup (one time, about 3 minutes)

Comments from the UAT site land as rows in this Google Sheet:
https://docs.google.com/spreadsheets/d/1qKcI9kb3-JHX-xEiWppJDKa7x-Q6nFP-QPLDfA-f9KI/edit

1. Open the Sheet. Go to **Extensions > Apps Script**.
2. Delete the starter code. Paste in all of `Code.gs` from this folder. Save.
3. Click **Deploy > New deployment**. Gear icon > **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
4. Click **Deploy** and approve the permissions prompt (Advanced > Go to project).
5. Copy the **Web app URL** (ends in `/exec`).
6. Put it in `feedback/config.js` as `endpoint`, commit, and push.

Test: open `<web app URL>` in a browser. You should see `{"ok":true,"service":"waypoint-uat-feedback"}`.

Notes
- Anyone with the web app URL can post rows. The URL sits in public site code, so treat the Sheet as untrusted input. The script caps field lengths, blocks formula injection, ignores a hidden bot field and skips duplicate comment IDs.
- Re-deploying after a code change: **Deploy > Manage deployments > Edit > New version**. The URL stays the same.
- Columns S to V (Status, Priority, Owner, Resolution notes) are for your triage. The script never overwrites them.

## Review mode (owner only)
Shows every reviewer's pins and boxes on the screens, in orange.
1. In Apps Script: Project Settings > Script properties > add `REVIEW_KEY` with a long random value.
2. Re-deploy: Deploy > Manage deployments > Edit > New version.
3. Open the site with `?review=YOUR_KEY` on the end, for example `.../index.html?review=YOUR_KEY`.
The key is held for that browser tab only and removed from the address bar. Anyone with the key can read comments (not emails). Never commit it.
