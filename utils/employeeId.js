const departmentCodes = new Map([
  ['human resources', 'HR'],
  ['engineering', 'ENG'],
  ['finance', 'FIN'],
  ['marketing', 'MKT'],
  ['sales', 'SAL'],
  ['operations', 'OPS'],
  ['customer support', 'CS'],
  ['administration', 'ADM'],
  ['mechanical design', 'MD'],
  ['mechanical engineering', 'ME'],
  ['electrical', 'ELEC'],
  ['electronics', 'ELX'],
  ['software', 'SW'],
  ['hr', 'HR'],
  ['accounts', 'ACC'],
  ['sales & marketing', 'SM'],
  ['other', 'OTH'],
]);

export function getDepartmentCode(department) {
  const name = String(department || '').trim();
  const knownCode = departmentCodes.get(name.toLowerCase());
  if (knownCode) return knownCode;

  const code = name
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 4)
    .toUpperCase();
  if (!code) throw new Error('A department is required to generate an employee ID');
  return code;
}

export function getJoiningYear(joiningDate) {
  const date = joiningDate instanceof Date
    ? `${joiningDate.getFullYear()}-${String(joiningDate.getMonth() + 1).padStart(2, '0')}-${String(joiningDate.getDate()).padStart(2, '0')}`
    : String(joiningDate || '').slice(0, 10);
  const parsedDate = new Date(`${date}T00:00:00Z`);

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(parsedDate.getTime()) ||
    parsedDate.toISOString().slice(0, 10) !== date
  ) {
    throw new Error('A valid joining date is required to generate an employee ID');
  }

  return date.slice(0, 4);
}

export function getEmployeeIdPrefix(department, joiningDate) {
  return `EMP-${getDepartmentCode(department)}-${getJoiningYear(joiningDate)}`;
}

export function getEmployeeIdSequence(employeeId, department, joiningDate) {
  const prefix = getEmployeeIdPrefix(department, joiningDate);
  const match = String(employeeId || '').match(new RegExp(`^${prefix}(\\d{2,})$`));
  return match ? Number(match[1]) : 0;
}

export function formatEmployeeId(department, joiningDate, sequence) {
  return `${getEmployeeIdPrefix(department, joiningDate)}${String(sequence).padStart(2, '0')}`;
}
