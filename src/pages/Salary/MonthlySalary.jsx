import { useEffect, useMemo, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthContext } from '../../context/AuthContext';
import { useToastContext } from '../../context/ToastContext';
import { MONTHS } from '../../constants/formOptions';
import { ROUTES } from '../../constants/routes';
import { salaryService } from '../../services/salaryService';
import { formatCurrency } from '../../utils/formatters';
import Card from '../../components/ui/Card';
import Select from '../../components/ui/Select';
import Table from '../../components/ui/Table';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import Input from '../../components/ui/Input';
import EmptyState from '../../components/ui/EmptyState';
import { TableSkeleton } from '../../components/ui/LoadingSkeleton';
import SalarySlipPreview from './SalarySlipPreview';
import SalarySlipActions from '../../components/salary/SalarySlipActions';

const today = new Date();
const previousMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
const monthOptions = MONTHS.map((label, value) => ({ value, label }));
const yearOptions = Array.from({ length: 5 }, (_, index) => ({
  value: today.getFullYear() - index,
  label: String(today.getFullYear() - index),
}));

const MonthlySalary = () => {
  const { user } = useAuthContext();
  const { addToast } = useToastContext();
  const [month, setMonth] = useState(previousMonth.getMonth());
  const [year, setYear] = useState(previousMonth.getFullYear());
  const [organization, setOrganization] = useState('WinRender Systems');
  const [payroll, setPayroll] = useState([]);
  const [loading, setLoading] = useState(true);
  const [generatingId, setGeneratingId] = useState(null);
  const [viewSlip, setViewSlip] = useState(null);
  const [bonusEmployee, setBonusEmployee] = useState(null);
  const [bonusAmount, setBonusAmount] = useState('');
  const [savingBonus, setSavingBonus] = useState(false);

  useEffect(() => {
    if (user?.role !== 'admin') return undefined;
    let active = true;
    setLoading(true);
    salaryService.getMonthlyPayroll(month, year, organization)
      .then((data) => {
        if (active) setPayroll(data);
      })
      .catch((error) => {
        if (active) {
          setPayroll([]);
          addToast(error.message || 'Could not load monthly payroll', 'error');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [addToast, month, organization, user?.role, year]);

  useEffect(() => {
    setBonusEmployee(null);
  }, [month, year]);

  const totals = useMemo(() => payroll.reduce((result, row) => ({
    monthlySalary: result.monthlySalary + row.monthlySalary,
    leaveDeduction: result.leaveDeduction + row.leaveDeduction,
    professionalTax: result.professionalTax + row.professionalTax,
    finalPay: result.finalPay + row.finalPay,
  }), { monthlySalary: 0, leaveDeduction: 0, professionalTax: 0, finalPay: 0 }), [payroll]);

  const handleGenerate = async (row) => {
    setGeneratingId(row.id);
    try {
      const slip = await salaryService.generateMonthlySalarySlip(row.id, month, year, organization);
      setPayroll((current) => current.map((item) =>
        item.id === row.id ? { ...item, slip } : item,
      ));
      addToast('Monthly salary slip generated and saved.', 'success');
    } catch (error) {
      addToast(error.message || 'Could not generate the salary slip', 'error');
    } finally {
      setGeneratingId(null);
    }
  };

  const handlePublishPdf = async (slip) => {
    const publishedSlip = await salaryService.publishMonthlySalarySlip(
      slip.employee_id,
      slip.salaryMonth,
      slip.salaryYear,
    );
    setPayroll((current) => current.map((row) =>
      row.id === slip.employee_id ? { ...row, slip: publishedSlip } : row,
    ));
    setViewSlip((current) => current ? { ...current, slip: publishedSlip } : current);
  };

  const handleSaveBonus = async (event) => {
    event.preventDefault();
    const bonus = Number(bonusAmount);
    if (
      !bonusEmployee ||
      bonusAmount.trim() === '' ||
      !Number.isFinite(bonus) ||
      bonus < 0 ||
      bonus > 9999999999.99
    ) {
      addToast('Enter a valid non-negative bonus amount.', 'error');
      return;
    }

    setSavingBonus(true);
    try {
      const slip = await salaryService.updateMonthlySalaryBonus(
        bonusEmployee.id,
        month,
        year,
        bonus,
      );
      const updatedBonus = Number(slip.monthlyBonus) || 0;
      setPayroll((current) => current.map((row) => {
        if (row.id !== bonusEmployee.id) return row;
        return {
          ...row,
          bonus: updatedBonus,
          finalPay: Number(slip.finalPay),
          slip,
        };
      }));
      setViewSlip((current) => (
        current?.slip.employee_id === bonusEmployee.id
          ? { ...current, slip }
          : current
      ));
      setBonusEmployee(null);
      addToast(
        'Bonus saved. Generate and publish the updated PDF for the employee to view it.',
        'success',
      );
    } catch (error) {
      addToast(error.message || 'Could not save the employee bonus.', 'error');
    } finally {
      setSavingBonus(false);
    }
  };

  const columns = [
    {
      key: 'employee',
      label: 'Employee',
      render: (row) => (
        <div>
          <p className="font-medium">{row.employee.fullName}</p>
          <p className="text-xs text-text-secondary">{row.employee.employeeId}</p>
        </div>
      ),
    },
    { key: 'monthlySalary', label: 'Monthly Salary', render: (row) => formatCurrency(row.monthlySalary) },
    { key: 'workingDays', label: 'Working Days' },
    { key: 'eligibleWorkingDays', label: 'Eligible Days' },
    { key: 'presentDays', label: 'Paid Days' },
    { key: 'unpaidLeave', label: 'Unpaid Leave' },
    { key: 'leaveDeduction', label: 'Leave Deduction', render: (row) => formatCurrency(row.leaveDeduction) },
    { key: 'grossEarnings', label: 'Gross After Leave', render: (row) => formatCurrency(row.grossEarnings) },
    { key: 'professionalTax', label: 'Professional Tax', render: (row) => formatCurrency(row.professionalTax) },
    {
      key: 'finalPay',
      label: 'Final Pay',
      render: (row) => <span className="font-semibold text-primary">{formatCurrency(row.finalPay)}</span>,
    },
    {
      key: 'actions',
      label: 'Salary Slip',
      render: (row) => row.slip ? (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              setBonusEmployee(row);
              setBonusAmount(String(row.slip.monthlyBonus ?? ''));
            }}
          >
            {Number(row.slip.monthlyBonus) > 0 ? 'Edit Bonus' : 'Add Bonus'}
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setViewSlip({ slip: row.slip, employee: row.employee })}
          >
            View Slip
          </Button>
        </div>
      ) : row.eligibleWorkingDays > 0 ? (
        <Button
          size="sm"
          loading={generatingId === row.id}
          disabled={generatingId !== null}
          onClick={() => handleGenerate(row)}
        >
          Generate Slip
        </Button>
      ) : (
        <span className="text-xs text-text-secondary">No eligible days</span>
      ),
    },
  ];

  if (user?.role !== 'admin') return <Navigate to={ROUTES.DASHBOARD} replace />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text">Monthly Salary</h1>
        <p className="text-sm text-text-secondary mt-1">
          Review salary calculations, approved unpaid leave deductions, and generate employee salary slips.
        </p>
      </div>

      <Card title="Salary Period">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 max-w-2xl">
          <Select
            label="Organization"
            value={organization}
            options={[
              { value: 'WinRender Systems', label: 'WinRender Systems' },
              { value: 'Enviro Systems', label: 'Enviro Systems' },
            ]}
            onChange={(event) => setOrganization(event.target.value)}
          />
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

      {!loading && payroll.length > 0 && (
        <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
          <Card title="Employees"><p className="text-xl font-bold text-primary">{payroll.length}</p></Card>
          <Card title="Unpaid Leave Deduction"><p className="text-xl font-bold text-danger">{formatCurrency(totals.leaveDeduction)}</p></Card>
          <Card title="Professional Tax"><p className="text-xl font-bold">{formatCurrency(totals.professionalTax)}</p></Card>
          <Card title="Final Monthly Payment"><p className="text-xl font-bold text-primary">{formatCurrency(totals.finalPay)}</p></Card>
        </div>
      )}

      <Card title={`${MONTHS[month]} ${year} Payroll`} noPadding>
        {loading ? (
          <TableSkeleton />
        ) : payroll.length === 0 ? (
          <EmptyState
            title="No eligible employees"
            description="There are no active employees who had joined by the end of this month."
          />
        ) : (
          <Table columns={columns} data={payroll} emptyMessage="No employees found" />
        )}
      </Card>

      <Modal
        isOpen={!!viewSlip}
        onClose={() => setViewSlip(null)}
        title="Salary Slip"
        size="lg"
      >
        {viewSlip && (
          <div className="salary-slip-print-root">
            <SalarySlipPreview slip={viewSlip.slip} employee={viewSlip.employee} />
            <SalarySlipActions
              employee={viewSlip.employee}
              slip={viewSlip.slip}
              onClose={() => setViewSlip(null)}
              onPdfGenerated={() => handlePublishPdf(viewSlip.slip)}
            />
          </div>
        )}
      </Modal>

      <Modal
        isOpen={!!bonusEmployee}
        onClose={() => setBonusEmployee(null)}
        title="Add Bonus"
        size="sm"
      >
        {bonusEmployee && (
          <form onSubmit={handleSaveBonus} className="space-y-4">
            <p className="text-sm text-text-secondary">
              Add Bonus amount for {MONTHS[month]} - {year}
            </p>
            <Input
              label="Bonus Amount (INR)"
              type="number"
              min="0"
              max="9999999999.99"
              step="0.01"
              required
              value={bonusAmount}
              onChange={(event) => setBonusAmount(event.target.value)}
            />
            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setBonusEmployee(null)}
                disabled={savingBonus}
              >
                Cancel
              </Button>
              <Button type="submit" loading={savingBonus}>Save Bonus</Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default MonthlySalary;
