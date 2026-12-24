import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthContext } from '../../context/AuthContext';
import { useToastContext } from '../../context/ToastContext';
import { authService } from '../../services/authService';
import { ROUTES } from '../../constants/routes';
import { DashboardSkeleton } from '../../components/ui/LoadingSkeleton';
import SalaryTrendChart from '../../components/salary/SalaryTrendChart';

const EmployeeSalaryTrendPage = () => {
  const { user } = useAuthContext();
  const { addToast } = useToastContext();
  const [employee, setEmployee] = useState(null);
  const [loading, setLoading] = useState(true);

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
        <h1 className="text-2xl font-bold text-text">My Salary Trend</h1>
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
  );
};

export default EmployeeSalaryTrendPage;
