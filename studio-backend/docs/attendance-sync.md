# Unattended Zoom attendance

The owner-private Site exposes GET and POST /api/attendance-sync. Never add this updater to the public bridge. Obtain fresh supported Sites service access using get_site for the linked project. Send OAI-Sites-Authorization: Bearer <returned service token> from server tooling only; do not print or persist the token.

GET returns connected, batches (id/name), reports and lastSynced. If not connected, stop without changing records. For each batch POST JSON {"batch":"<id from GET>"}, with Content-Type application/json and the same service header. The server retrieves its encrypted Zoom credentials; tasks never need those credentials. Read GET again to verify reports/lastSynced. Routine updates never require publication.

The server imports ended meeting instances from the last seven days, from the initial connection date onwards. Reruns upsert the same class IDs and preserve manual participant mappings and roster snapshots. It uses Monday–Friday, paid monthly/yearly access after the first successful login, eligible membership dates, holidays, and 1,800 seconds of non-overlapping participation. One-day, two-day and other day/demo passes do not enroll in attendance. Failed logins and code generation alone do not start tracking. Attendance calendars are shared between Studio and the student app; only the student’s own aggregates are returned to them. Unknown names remain for staff review before confirming absences. Shared meeting IDs across batches are rejected. Empty/unavailable reports do not overwrite saved attendance. On rate limits or transient Zoom failures, leave saved records unchanged and retry at the next run or use Studio Attendance > Class reports > Sync Zoom. Report only actionable failures, with batch name and generic server error; never credentials or student health/payment records.

Owner setup: Studio > Classes & Zoom > Advanced · Zoom attendance connection. Enter Account ID, Client ID and Client Secret from the activated Server-to-Server OAuth app. Required scopes: meeting:read:list_past_participants:admin and meeting:read:list_past_instances:admin. Never submit these secrets through chat. Event subscriptions are not used. After connecting, perform the first manual batch sync to review unknown names.


## Temporary make-up classes

Studio > Student App > choose student > One-day access to another batch issues a separate random code for an explicit Monday–Friday IST class date. Staff posts `temporary` with `student`, `batch`, `day`. It requires a redeemed active regular paid pass and a saved target Zoom link. Access begins on that date (or immediately if today) and ends at midnight at the end of that date, capped at regular access expiry. Unused access is never extended. Previous 24-hour grants retain their original intervals.

Students may activate a scheduled code early, but every join request enforces the assigned date, account, redemption, revocation, membership and batch. Rejoining inside the grant window is allowed. The regular batch, payment and code stay unchanged. `temporaryClasses` exposes metadata only, including scheduled starts. The app expiry does not invalidate a Zoom URL copied outside the app.

Make-up attendance is clipped to the redeemed grant inside existing monthly enrollment. Standalone short-term passes remain excluded. The daily summary merges regular and make-up attendance into one class day. Unknown Zoom names remain for staff review. Shared meeting IDs still block sync until separate links are assigned.

## Code recovery and status

New regular and temporary codes are hashed for login and encrypted with AES-GCM for staff recovery in student_code_vault. The existing server-only key is used with a fresh IV and purpose/owner/account/pass-bound additional data. Issuance writes the pass and ciphertext atomically. No plaintext is returned in lists, backups or student endpoints. Staff must explicitly POST `reveal` with a pass ID to retrieve a currently shareable code; the handler verifies ownership, account, membership, hash, expiry and revocation and audits the event. Managers have the same existing student-access permission; no new public endpoint exists. Hash-only historical codes remain valid but unrecoverable. Resharing never generates a code or changes dates. WhatsApp is a user-sent link; opening it does not claim delivery.

The Studio student list shows code-not-issued, awaiting-login, scheduled, active, expired, blocked or revoked metadata beside payment details. Full code history and reveal/share actions remain in Student App access. Current and historical records are retained.

Membership dates use calendar months, including original historical start dates. Custom expiry is presented as the exclusive access-end/renewal date; the stored endDate remains the inclusive last-access day. Receipts use that last-access day consistently. The saved workspace date correction path updates matching paid membership passes and receipts atomically; first login and code reshare never reset membership dates.
