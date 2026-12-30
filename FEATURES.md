# Employee Management Portal Features

This document describes the features currently implemented in the Employee
Management Portal.

## Authentication and access control

- Admin and employee login with role-based access to pages and API endpoints.
- Employee accounts use the employee ID as the username and the employee's
  mobile number as the temporary password.
- First-time employee sign-in requires profile completion and a password change.
- Password changes require at least six characters, one uppercase letter, one
  number, and one special character.
- Inactive employee accounts cannot log in.
- Employee records without linked accounts are provisioned during database
  initialization.

## Employee management

- Administrators can create, view, edit, and delete employee records.
- Employee records support employment, contact, identity, emergency-contact,
  bank, and salary information.
- Employee IDs follow the format `EMP-{DEPARTMENT}-{JOINING_YEAR}{SEQUENCE}`.
  Sequence numbers are maintained per department and joining year.
- Existing employee IDs and linked employee login names are migrated to the
  current format during database initialization.
- The employee form calculates salary components from an annual package or
  annual CTC and benefits.
- Employees can complete their profile and update their mobile number and
  email address.
- Employment and salary fields are managed by administrators. Once bank details
  are set, employees cannot change those details themselves.

## Leave management

- Employees can submit leave requests and view their own leave history and
  available leave balances.
- Administrators can review leave requests, approve them, or reject them with a
  required reason.
- Pending leave request counts are displayed to administrators in the
  navigation.
- Leave duration uses working days: Sundays and India's fixed national
  holidays (26 January, 15 August, and 2 October) are excluded; Saturdays
  count as working days.
- Approved unpaid leave is used in monthly payroll calculations.

## Salary and payroll

- Administrators can calculate monthly payroll and generate salary slips for
  active employees.
- Payroll includes salary components, working days, leave balances, unpaid
  leave deductions, professional tax, net salary, and final pay.
- Payroll supports partial-month calculations for employees who join during the
  selected month.
- Professional tax is INR 200 per month and INR 300 in February.
- Administrators can add a per-employee monthly bonus to a generated salary
  slip; the bonus is included in final pay.
- Administrators can publish salary slips. Employees can view only published
  slips belonging to their own account.
- Employees and administrators can view salary history according to their
  access level.
- Salary slips can be previewed, downloaded as PDF, and emailed when mail
  delivery is configured.
- Salary trend charts are available for employees and as an administrator
  company report.

## Dashboards, reports, and company settings

- The administrator dashboard summarizes employee counts, recent hires,
  generated salary slips, and pending and approved leave.
- Employees have a separate dashboard.
- Reports include department-wise employee counts, company salary trends, and
  leave counts by leave type.
- Administrators can update company name, contact details, and registered and
  manufacturing addresses.
- Administrators can change their account password.

## Application and deployment

- React and Vite frontend with an Express and MySQL backend.
- The Express application serves the built frontend in production.
- The `/health` endpoint reports server and database readiness.
- Database schema initialization runs during backend startup and retries after
  a database connection failure.
- Hostinger deployment and database configuration guidance is documented in
  `README.md`.

## Current scope notes

- Reports currently provide summaries and charts; they are not a full
  customizable analytics or report-export suite.
- Leave calculations use configured leave records and fixed calendar rules;
  this is not an attendance clock-in/clock-out system.
