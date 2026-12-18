# Student plans and payment messages

The primary experience uses manual WhatsApp click-to-chat and email compose links. It does not send messages unattended and does not mark chat opens as sent. Payment settings hold the contact address, optional verified-by-owner UPI ID and payment number, uploaded QR and editable reminder/receipt templates. Uploaded QR files are shared using the browser share sheet, or downloaded for manual attachment; click-to-chat cannot attach an image. Payment confirmations require a recorded full payment for the latest plan. Payments are recorded by the administrator after checking their payment app; there is no payment gateway or bank verification.

New plans support 1–120 calendar months with presets 1, 2, 3, 6 and 12. Expiry is start + selected months, clamped to the last day in a shorter month; valid through is expiry minus one day. Original plans without a months field keep their original 30-day expiry. Existing stored records are normalized with schema defaults on load; a later save persists the settings. Editing plan duration is explicit.

## Optional future automatic sending

This Site must remain owner-private. The platform private boundary protects /api/reminders, including non-visitor service calls. Never publish this endpoint publicly without adding service authentication.

The student manager and attendance use durable D1 data. Automatic reminders are NOT enabled until sending services and a linked cloud schedule are configured and tested. Browser opening is not a scheduler.

Configure hosted secrets listed in .env.example using Sites environment variable tools, then redeploy. The Resend sender must be verified. Twilio requires a registered WhatsApp sender and an approved Content Template with variable 1 = student name and variable 2 = last active date. Obtain student opt-in for each channel using the profile checkboxes. Sender charges apply.

POST /api/reminders checks India-local dates. New plans use calendar-month expiry as described above. Legacy 30-day plans include the start date and end at start +29 days; expiry begins at start +30 days. Reminders are due at 3 days before expiry and on expiry. Paused students and plans with contiguous renewals are skipped. A per-owner/student/plan/milestone/channel key prevents repeat submissions, including overlapping runs. Ambiguous errors remain Needs review to avoid accidental duplicate WhatsApp sends; do not automatically retry them. Accepted by provider is not confirmed delivery.

After connection, verify the endpoint and read GET /api/reminders logs using intended unattended service access. Do not message arbitrary contacts for testing; use a consenting owner-provided test recipient. Then obtain a fresh get_site response, check linked automations, and create a linked daily 08:00 Asia/Kolkata Sites cloud schedule if none covers reminders. Each task should obtain current supported Site service credentials without storing them in the prompt, POST /api/reminders once and review the JSON result. Never expose service tokens. Do not create the schedule before verifying access and service readiness. Set the displayed schedule readiness from actual linked schedule state in a subsequent implementation; current UI truthfully says scheduling awaits setup.


## Configured payment defaults and country selector

The original owner-provided PhonePe QR is stored unchanged as a JPEG data URI in lib/studio-qr.json. Its decoded URI is upi://pay?pa=Q556852357@ybl&pn=PhonePeMerchant&mc=0000&mode=02&purpose=00. The printed label reads Shlokom yoga. The business UPI/QR and personal GPay/PhonePe number 9346994065, account name Ravilla Vinod Kumar, are shown separately. QR decoding confirms the encoded address, not bank ownership or receipt of a payment.

Existing settings without paymentSetupVersion 1 receive the owner-requested payment defaults on schema normalization. Student records, membership dates and balances stay intact. Once version 1 is saved, later user edits or removal of the QR are preserved. Phone fields default to India, support country selection and explicit custom calling codes, and store normalized international phone numbers with country metadata.
