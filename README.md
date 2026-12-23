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

The backend also initializes the schema on startup. Importing
[`db_init.sql`](./db_init.sql) beforehand makes the schema visible and ready
to verify in phpMyAdmin; the SQL file does not create or select a database.
