import { useEffect, useRef, useState } from 'react';
import { authService } from '../../services/authService';
import { salaryService } from '../../services/salaryService';
import { useToastContext } from '../../context/ToastContext';
import { MONTHS } from '../../constants/formOptions';
import Card from '../../components/ui/Card';
import Select from '../../components/ui/Select';
import SalarySlipPreview from './SalarySlipPreview';
import SalarySlipActions from '../../components/salary/SalarySlipActions';

const currentDate = new Date();
const previousMonth = new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1);
const monthOptions = MONTHS.map((label, value) => ({ value, label }));

const EmployeeSalaryPortal = () => {
  const [month, setMonth] = useState(previousMonth.getMonth());
  const [year, setYear] = useState(previousMonth.getFullYear());
  const [publishedSlip, setPublishedSlip] = useState(null);
  const [loading, setLoading] = useState(true);
  const employeeRef = useRef(null);
  const { addToast } = useToastContext();
  const yearOptions = Array.from({ length: 5 }, (_, index) => ({
    value: currentDate.getFullYear() - index,
    label: String(currentDate.getFullYear() - index),
  }));

  useEffect(() => {
    let active = true;
    setLoading(true);

    salaryService.getEmployeeSlip(month, year)
      .then(async (slip) => {
        if (!active || !slip) {
          if (active) setPublishedSlip(null);
          return;
        }
        const employee = employeeRef.current || await authService.getProfile();
        employeeRef.current = employee;
        if (active) setPublishedSlip({ slip, employee, month, year });
      })
      .catch((error) => {
        if (active) {
          setPublishedSlip(null);
          addToast(error.message || 'Could not load your salary slip', 'error');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [addToast, month, year]);

  const selectedSlip = publishedSlip?.month === month && publishedSlip?.year === year
    ? publishedSlip
    : null;

  return (
    <div className="space-y-6">
      <Card title="Salary Period">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
          <Select
            label="Month"
            value={month}
            options={monthOptions}
            onChange={(event) => setMonth(Number(event.target.value))}
          />
          <Select
            label="Year"
            value={year}
            options={yearOptions}
            onChange={(event) => setYear(Number(event.target.value))}
          />
        </div>
      </Card>

      {loading ? (
        <Card title="Salary Slip"><p className="text-sm text-text-secondary">Loading salary slip...</p></Card>
      ) : selectedSlip ? (
        <Card title={`${selectedSlip.slip.salaryMonthName} ${selectedSlip.slip.salaryYear} Salary Slip`}>
          <div className="salary-slip-print-root">
            <SalarySlipPreview slip={selectedSlip.slip} employee={selectedSlip.employee} />
            <SalarySlipActions
              employee={selectedSlip.employee}
              slip={selectedSlip.slip}
              employeeView
            />
          </div>
        </Card>
      ) : (
        <Card title="Salary Slip">
          <p className="text-sm text-text-secondary">
            No salary slip has been published for the selected month.
          </p>
        </Card>
      )}
    </div>
  );
};

export default EmployeeSalaryPortal;
