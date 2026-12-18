from pathlib import Path
root=Path(__file__).resolve().parents[1]
source=root.parent/'shlokam-attendance'
for name in ['membership-code-action.tsx','membership-dates.tsx','student-code-status.tsx','classes-zoom-panel.tsx','policy-settings.tsx','money-input.tsx','attendance-panel.tsx','attendance-detail.tsx','studio.tsx','revenue-panel.tsx','batch-picker.tsx','student-access-panel.tsx','team-panel.tsx','date-field.tsx','confirm-payment.tsx','receipts-panel.tsx','registration-settings.tsx','phone-field.tsx','payment-tools.tsx']:
 text=(source/'app'/name).read_text().replace("'../lib/","'../../lib/staff/")
 (root/'app/staff-ui'/name).write_text(text)
for name in ['student-access-ui.ts','pricing.ts','access-status.ts','class-schedule.ts','demo-shared.ts','diet-shared.ts','policies.ts','public-validation.ts','attendance-shared.ts','model.ts','revenue-summary.ts','studio-records.ts','form-content.ts','enrollment-config.ts','studio-qr.json','phone.ts','date-format.ts','payment-confirmation.ts','receipt-format.ts']:
 (root/'lib/staff'/name).write_bytes((source/'lib'/name).read_bytes())
(root/'app/staff-ui/studio.css').write_bytes((source/'app/globals.css').read_bytes())

# Keep the student calendar styles aligned with the shared studio component.
learn=root/'app/learn/student-app.css'
text=learn.read_text()
before,found,after=text.partition('\n.attendance-toolbar{')
if found and '\n.learn-attendance{' in after:
 _,_,extra=after.partition('\n.learn-attendance{')
 calendar=(source/'app/globals.css').read_text().split('.attendance-toolbar{',1)[1]
 learn.write_text(before+'\n.attendance-toolbar{'+calendar+'\n.learn-attendance{'+extra)
