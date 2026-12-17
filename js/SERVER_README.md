# InterviewSurge Ops Dashboard — client ownership and job claims

## Open the dashboard immediately
Extract the archive and open **index.html**. This retains the original browser-only demo. Use the existing demo login switch to test Admin or Sunny (Ops Head); regular personnel see only their assigned clients. The browser demo is not real authentication, and storage remains local to that browser.

## Run the authenticated demo backend
Requires Node.js 18 or later. From the extracted project root, set four distinct passwords (at least 12 characters each). Replace the examples below with your own strong passwords. Do not use real company credentials or upload real client data to this demo.

Windows PowerShell:
```powershell
$env:OPS_PASSWORDS = '{"admin":"replace-admin-password","sunny":"replace-sunny-password","nivedita":"replace-nivedita-password","rashmita":"replace-rashmita-password"}'
node js/server.cjs
```

macOS / Linux:
```bash
OPS_PASSWORDS='{"admin":"replace-admin-password","sunny":"replace-sunny-password","nivedita":"replace-nivedita-password","rashmita":"replace-rashmita-password"}' node js/server.cjs
```

Open **http://127.0.0.1:8080/** (do not open the file directly when testing backend permissions). Sign in using the configured credentials. The backend listens on localhost by default, protects API operations by authenticated role and canonical client ownership, and stores sample state in .ops-demo-store.json. The read and write API checks approval, actor and ownership on every operational request. Client bulk transfers are atomic; stale versions and duplicate claims are rejected. Different signed-in sessions connected to the same running server see the changed workload on the next refresh/poll (about 3 seconds). Browser-local data is separate from authenticated demo data.

## Example
1. Log in as Sunny (Ops Head). Open Assignment Management, filter Nivedita, select Emily and David, then choose a separate recipient per client or a bulk recipient.
2. Confirm with the reason for reassignment. If Emily moves to Sunny and David to Rashmita, all their existing approved jobs and personas move with the client.
3. Sunny and Rashmita can claim unstarted jobs on their own clients. An already-claimed job retains its original claimant and progress; only the new owner can continue its active work. Nivedita loses the transferred client from the active queue.
4. Admin can monitor and transfer clients but cannot claim, update job status or add proof.

## Design choices and limits
- Client ownership starts from the original client-level demo mapping. Previous standalone per-job allocation data does not determine ownership because it may be split among multiple people. Historical claim, status, documents and activity in the existing browser store are not reset.
- Server fixtures contain only sample approved jobs, client data and CV metadata; generated CVs remain placeholders. The backend is a local, single-process, file-backed demo, not a production deployment or integration with the actual InterviewSurge Client Dashboard. Production requires real identity/authentication, confirmed client approval data, a transactional database, secure document storage, deployment/TLS, and reconnecting client notification and external application workflows. The service does not submit real job applications.
- The frontend uses existing components and styling. The password input appears only when the local backend serves the page.
