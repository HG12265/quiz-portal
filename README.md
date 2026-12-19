# Quizora

Mobile-first department quiz application. React and Vite in frontend, Node.js and Express in backend, MySQL 8 with InnoDB. One Node process serves both the built website and the API.

## Windows quick start

Install Node.js 24 LTS and MySQL 8.4. Start MySQL. Open MySQL Workbench as a database administrator. Choose a unique password and run the following once on the computer hosting Node.

```sql
CREATE DATABASE quizora CHARACTER SET utf8mb4;
CREATE USER 'quizora_app'@'localhost' IDENTIFIED BY 'replace_with_your_unique_password';
GRANT CREATE, REFERENCES, SELECT, INSERT, UPDATE, DELETE ON quizora.* TO 'quizora_app'@'localhost';
```

Open the extracted Quizora folder containing package.json in VS Code. In PowerShell run

```powershell
Copy-Item .env.example .env
notepad .env
```

Set DB_PASSWORD to the password chosen above. Set ADMIN_EMAIL and a unique ADMIN_PASSWORD of 14–128 characters. Quote values containing #. Save the file, then run

```powershell
npm.cmd install
npm.cmd test
npm.cmd run build
npm.cmd run admin
```

The admin command creates tables and provisions or resets the specified admin. It invalidates existing sessions for that email. Clear ADMIN_PASSWORD in .env after successful setup. Keep DB_PASSWORD. Never commit .env.

```powershell
npm.cmd start
```

Visit http://127.0.0.1:3000/ for students or http://127.0.0.1:3000/#admin for faculty. For later starts only npm.cmd start is needed. Rebuild after frontend edits. If PowerShell reports npm not found, restart VS Code after installing Node.js. For access denied errors check DB_HOST, DB_USER, DB_PASSWORD and the MySQL user host grant.

## Phone testing

For a temporary rehearsal with dummy data on trusted Wi-Fi, set HOST=0.0.0.0 and restart. Run ipconfig and use the PC's Wi-Fi IPv4 address, for example http://192.168.1.25:3000 on both phones. Use the same Wi-Fi and allow inbound TCP 3000 for that private network only. Client isolation on campus Wi-Fi can block this. Keep MySQL private. Use HTTPS for real credentials and student data.

## Faculty walkthrough

1. Sign in, tap New quiz and download the Excel template. Replace both examples. Keep exactly one sheet with headings Question, A, B, C, D, Answer, Marks. Use plain text and numbers. Each question needs four distinct options, one answer letter and 1–100 marks. No formulas. Limit 200 questions, 1 MB compressed and 5 MB expanded.
2. Set 1–240 minutes per student and upload the .xlsx. Inspect questions and keys in the draft. If incorrect, create a corrected draft. Published papers cannot be edited.
3. Generate a code and share only the six characters with the class. Keep the answer key private. New code invalidates the earlier one and leaves active attempts running.
4. On a separate phone enter name, Continue, code, Start quiz. Each student's time starts on successful entry. Tap an option to select, tap again to clear. Use All to navigate. Wait for Saved before refreshing. Returning in the same browser restores the active attempt. Use one tab. Monitor connectivity. Unsaved answers cannot count after expiry.
5. Submit on the last question. Record the receipt to distinguish same-name entries. Server time locks answers at expiry even when the phone is offline. Expired attempts are scored when read. End quiz closes entry and ends all active attempts immediately.
6. The live detail page updates every ten seconds. Search by name or receipt and open a student to see responses. Download PDF after completion. The PDF includes English and Tamil fonts. Check rendering for your content and use browser Print / Save as PDF for other scripts. With the sample sheet, selecting B then skipping Q2 gives 1/3 marks, one correct and one skipped.

## Before a real exam

- Name and shared code allow impersonation and repeat attempts. Verify attendance and receipts separately. Each admin can manage every quiz. This is intended for supervised departmental quizzes.
- Run npm test for isolated domain tests using Node's built-in SQLite in memory. The application always uses MySQL. The included GitHub workflow builds and runs a disposable MySQL plus Chromium smoke test on push when this folder is the repository root. Never run the mobile test against live data.
- Verify admin authentication, expired codes, refresh, simultaneous joins, weak Wi-Fi and timeout on actual devices. Test at expected class size and check the downloaded PDF. Confirm department retention rules, restrict access, schedule backups and test restore.
- Use a maintained Node environment, generate and review package-lock.json, commit the lock and use npm ci on deployment. Review npm audit results and update dependencies before release. Serve HTTPS via a reverse proxy, set SECURE_COOKIE=true, bind Node to loopback, and set TRUST_PROXY=true only for exactly one trusted proxy that replaces forwarded headers. Do not expose the database. Use a single application instance for in-memory rate limiting. Configure process supervision and monitoring.
- No default admin, cloud hosting, email service or sample student records are included. The Excel template contains two examples only.

## Layout

- frontend/src/main.jsx — student entry, timer, navigation and autosave
- frontend/src/Admin.jsx — faculty dashboard, uploads, monitoring and reports
- frontend/src/api.js and style.css — HTTP client and responsive styles
- backend/src/server.js — HTTP endpoints, cookies, access control and limits
- backend/src/core.js — validation, lifecycle, attempt locks and grading
- backend/src/db.js and backend/schema.sql — MySQL pool, transactions and schema
- backend/src/admin.js, excel.js and report.js — provisioning, workbook handling and PDF
- backend/test — isolated tests and browser workflow
