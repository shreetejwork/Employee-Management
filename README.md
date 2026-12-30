# Employee Management Portal

Employee management portal built with React, Vite, Express, and MySQL.

## Run locally

Requirements: Node.js 20.19 or newer and a reachable MySQL database.

1. Install dependencies with `npm install`.
2. Configure the ignored `.env` file with `DB_HOST`, `DB_USER`,
   `DB_PASSWORD`, `DB_NAME`, and a strong `JWT_SECRET`. For local development,
   use `PORT=3000` and leave `NODE_ENV` unset.
3. Start the backend and frontend together:

   ```sh
   npm run dev
   ```

   This starts Express on port 3000 and waits for it before starting Vite on
   port 5173. The backend initializes the schema and exposes
   `http://localhost:3000/health`. If you only need the frontend, run
   `npm run dev:frontend`.

4. Open the Vite URL shown in the terminal (normally
   `http://localhost:5173`). Vite proxies `/api` requests to the backend on
   port 3000.

The first database initialization creates an `admin` account with the
temporary password `Admin`. Change it after your first login; do not use the
default credentials in production. If the existing default `admin123` account
is present, startup updates its password to `Admin`; a custom admin password
is left unchanged.

## Employee self-service

Admins create employee accounts from **Employees > Add Employee** with basic
employment and salary details. The employee ID is the login user ID and the
employee's mobile number is the temporary password. On first sign-in, the
employee completes the remaining personal, address, identity, bank, and
emergency-contact details, then sets a password with at least six characters,
one uppercase letter, one number, and one special character. Admin-provided
employment and salary fields are enforced as read-only for employees; employees
can update their mobile number and email address.

Employee IDs use `EMP-{DEPARTMENT}-{JOINING_YEAR}{SEQUENCE}` (for example,
`EMP-HR-202601`), with a sequence per department and joining year. On startup,
existing employee IDs and their login usernames are migrated to this format;
passwords remain unchanged.

Existing employee records without accounts receive employee logins during
database initialization using the same temporary credentials and must change
the password. Employees can submit leave requests for administrator approval
and view/download salary slips after an administrator generates and publishes
them from **Monthly Salary**. Admins can add a per-employee monthly bonus to a
generated slip; it is added to net salary when calculating final pay. Payroll
uses saved employee salary and approved leave records; unpaid leave is deducted
automatically, with professional tax of INR 200 per month and INR 300 in
February. Working-day and leave-day calculations
exclude Sundays and India's three fixed national holidays (26 January,
15 August, and 2 October); Saturdays count as working days. Employee profiles
include a date-filtered salary histogram; employees see published slips, while
administrators can review generated slips.

## Hostinger Node.js deployment

Use Node.js **20.19 or newer** (22.12 or newer is also supported by Vite).
The Hostinger build tools are listed in `dependencies`, so they are installed
even when the host omits development dependencies.

1. In hPanel, create a MySQL database and user, then grant that user access to
   the database. In phpMyAdmin, select that database and import
   [`db_init.sql`](./db_init.sql). The file creates the six application tables;
   Hostinger creates the database itself in hPanel.
2. Set the Node.js application root to this project, build command to
   `npm run build`, and startup command to `npm start`. Deploy the project
   source, including `package.json`, `package-lock.json`, and `db_init.sql`;
   do not deploy only `dist`.
3. Set these environment variables in the Hostinger Node.js application
   settings. Use the exact database hostname, database name, and username
   displayed in hPanel. Use `DB_NAME` and `DB_USER` as shown below; the app
   also accepts the aliases `DB_DATABASE` and `DB_USERNAME`.

   ```text
   NODE_ENV=production
   DB_HOST=<hostname shown in hPanel>
   DB_PORT=3306
   DB_NAME=<full database name shown in hPanel>
   DB_USER=<full database username shown in hPanel>
   DB_PASSWORD=<database password>
   JWT_SECRET=<long random secret>
   FRONTEND_URL=https://employee.winrendersystems.com
   PORT=<provided by Hostinger>
   ```

   `DB_PORT` is optional; MySQL defaults to port 3306. Do not commit real
   credentials. The app serves the built frontend and API from the same
   domain, so leave `VITE_API_URL` unset for this deployment.
4. After deployment, check `https://employee.winrendersystems.com/health`.
   A JSON response with `"status":"ok"` confirms the server started; check the
   Hostinger application log if startup fails.

### Troubleshooting MySQL access denied

`ER_ACCESS_DENIED_ERROR` means MySQL rejected the login, often because the
username/password or allowed connection host is wrong. `ER_DBACCESS_DENIED_ERROR`
means the database account lacks access to the selected database. In hPanel,
verify that `DB_HOST` is the database hostname provided for the application
(not `localhost` unless hPanel explicitly specifies it), and that `DB_NAME`,
`DB_USER`, and `DB_PASSWORD` exactly match the existing database and user.
Assign that user to the database with the required privileges. `DB_PORT=3306`
is only the MySQL port; it is not a hostname or the Express server port.

Save the corrected values in the Node.js application's environment settings
and restart/redeploy the application so the process reloads them. Do not put
credentials in source control or paste them into support logs. Check `/health`
again; it should report `"status":"ok"` once schema initialization succeeds.

The backend also initializes the schema on startup. Importing
[`db_init.sql`](./db_init.sql) beforehand makes the schema visible and ready
to verify in phpMyAdmin; the SQL file does not create or select a database.
