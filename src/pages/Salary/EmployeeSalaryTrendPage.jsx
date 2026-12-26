import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthContext } from '../../context/AuthContext';
import { useToastContext } from '../../context/ToastContext';
import { authService } from '../../services/authService';
import { ROUTES } from '../../constants/routes';
import { formatCurrency } from '../../utils/formatters';
import { getMonthlyEmployeePfDeduction } from '../../../utils/salaryPackage';
import { DashboardSkeleton } from '../../components/ui/LoadingSkeleton';
import Card from '../../components/ui/Card';
import SalaryTrendChart from '../../components/salary/SalaryTrendChart';

const SalaryValue = ({ label, value }) => (
  <div className="rounded-lg bg-card p-4">
    <p className="text-xs text-text-secondary">{label}</p>
    <p className="mt-1 text-sm font-semibold text-text">{value}</p>
  </div>
);

const SalaryBreakdown = ({ employee }) => {
  const annualCtc = employee.annualCtc == null ? null : Number(employee.annualCtc);
  const annualBenefits =
    Number(employee.medicalInsurance || 0) +
    Number(employee.employerPfDeduction || 0) +
    Number(employee.otherPerks || 0);
  const monthlyComponents = [
    { label: 'Basic Pay', value: employee.basicPay },
    { label: 'House Rent Allowance', value: employee.hra },
    { label: 'Special Allowance', value: employee.fixedAllowance },
    { label: 'Medical Allowance', value: employee.medicalAllowance },
    { label: 'Conveyance', value: employee.conveyance },
    { label: 'Dearness Allowance', value: employee.da },
    { label: 'F.B.A.', value: employee.fba },
    { label: 'Other Allowances', value: employee.otherAllowances },
  ];
  const monthlyGross = monthlyComponents.reduce(
    (total, component) => total + (Number(component.value) || 0),
    0,
  );
  const monthlyPf = getMonthlyEmployeePfDeduction(
    employee.basicPay,
    employee.employeePfPercentage,
  );
  const amount = (value) => value == null ? 'Not provided' : formatCurrency(value);

  return (
    <Card
      title="Salary Breakdown"
      subtitle="These salary details are provided and maintained by your administrator."
    >
      <div className="space-y-6">
        <section>
          <h2 className="mb-3 text-sm font-semibold text-primary">Annual CTC Allocation</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <SalaryValue label="Annual CTC" value={amount(annualCtc)} />
            <SalaryValue label="Medical Insurance" value={amount(employee.medicalInsurance)} />
            <SalaryValue label="Employer PF Deduction" value={amount(employee.employerPfDeduction)} />
            <SalaryValue label="Other Perks" value={amount(employee.otherPerks)} />
            <SalaryValue
              label="Annual Salary for Monthly Breakup"
              value={annualCtc == null ? 'Not provided' : formatCurrency(annualCtc - annualBenefits)}
            />
          </div>
        </section>

        <section>
          <h2 className="mb-3 text-sm font-semibold text-primary">Monthly Salary Breakup</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {monthlyComponents.map(({ label, value }) => (
              <SalaryValue key={label} label={label} value={amount(value)} />
            ))}
            <SalaryValue label="Gross Monthly Salary" value={formatCurrency(monthlyGross)} />
          </div>
        </section>

        <section>
          <h2 className="mb-3 text-sm font-semibold text-primary">Monthly Deductions and In-Hand Salary</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <SalaryValue
              label="Employee PF Rate"
              value={employee.employeePfPercentage == null
                ? 'Not configured'
                : `${employee.employeePfPercentage}%`}
            />
            <SalaryValue
              label="Employee PF Deduction"
              value={monthlyPf == null ? 'Not configured' : formatCurrency(monthlyPf)}
            />
            <SalaryValue
              label="Estimated Monthly In-Hand Salary"
              value={formatCurrency(monthlyGross - (monthlyPf || 0))}
            />
          </div>
          <p className="mt-3 text-xs text-text-secondary">
            In-hand salary is estimated after Employee PF; other payroll deductions may vary.
          </p>
        </section>
      </div>
    </Card>
  );
};

const EmployeeSalaryTrendPage = () => {
  const { user } = useAuthContext();
  const { addToast } = useToastContext();
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('breakdown');

  useEffect(() => {
    if (user?.role !== 'employee') return undefined;
    let active = true;
    authService.getProfile()
      .then((profile) => {
        if (active) setEmployee(profile);
      })
      .catch((error) => {
        if (active) addToast(error.message || 'Could not load your salary profile', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [addToast, user?.role]);

  if (user?.role !== 'employee') return <Navigate to={ROUTES.DASHBOARD} replace />;
  if (loading) return <DashboardSkeleton />;
  if (!employee) {
    return <p className="text-danger">Salary history could not be loaded. Refresh or contact your administrator.</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text">Salary Report</h1>
        <p className="mt-1 text-sm text-text-secondary">
          Review your administrator-provided salary details and published salary trends.
        </p>
      </div>

      <div role="tablist" aria-label="Salary report sections" className="flex gap-1 border-b border-border overflow-x-auto">
        {[
          { id: 'breakdown', label: 'Salary Breakdown' },
          { id: 'trend', label: 'My Salary Trend' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px whitespace-nowrap ${
              activeTab === tab.id
                ? 'border-primary text-primary'
                : 'border-transparent text-text-secondary hover:text-text'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div role="tabpanel">
        {activeTab === 'breakdown' ? (
          <SalaryBreakdown employee={employee} />
        ) : (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold text-text">My Salary Trend</h2>
              <p className="mt-1 text-sm text-text-secondary">
                Review your published monthly salary slips from your joining date onward.
              </p>
            </div>
            <SalaryTrendChart
              employeeId={employee.id}
              joiningDate={employee.joiningDate}
              employeeView
            />
          </div>
        )}
      </div>
    </div>
  );
};

export default EmployeeSalaryTrendPage;
