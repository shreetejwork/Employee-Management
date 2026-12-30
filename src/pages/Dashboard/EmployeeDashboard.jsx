import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { IoCalendarOutline, IoPersonOutline, IoWalletOutline } from 'react-icons/io5';
import { authService } from '../../services/authService';
import { leaveService } from '../../services/leaveService';
import { salaryService } from '../../services/salaryService';
import { useToastContext } from '../../context/ToastContext';
import { ROUTES } from '../../constants/routes';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import StatCard from '../../components/ui/StatCard';

const EmployeeDashboard = () => {
  const [employee, setEmployee] = useState(null);
  const [pendingLeaves, setPendingLeaves] = useState(0);
  const [salaryCount, setSalaryCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToastContext();
  const navigate = useNavigate();

  useEffect(() => {
    Promise.allSettled([
      authService.getProfile(),
      leaveService.getLeaves(),
      salaryService.getSalaryHistory(),
    ])
      .then(([profileResult, leavesResult, salaryResult]) => {
        if (profileResult.status === 'rejected') {
          throw profileResult.reason;
        }

        setEmployee(profileResult.value);
        if (leavesResult.status === 'fulfilled') {
          setPendingLeaves(leavesResult.value.filter((leave) => leave.status === 'Pending').length);
        }
        if (salaryResult.status === 'fulfilled') {
          setSalaryCount(salaryResult.value.length);
        }
        if (leavesResult.status === 'rejected' || salaryResult.status === 'rejected') {
          const secondaryError = leavesResult.status === 'rejected'
            ? leavesResult.reason
            : salaryResult.reason;
          addToast(secondaryError.message || 'Could not load all dashboard details', 'error');
        }
      })
      .catch((error) => addToast(error.message || 'Could not load your dashboard', 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

  if (loading) return <p className="text-text-secondary">Loading your dashboard...</p>;
  if (!employee) return <p className="text-danger">Dashboard data could not be loaded. Refresh or contact your administrator.</p>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text">Welcome, {employee.fullName}</h1>
        <p className="text-text-secondary text-sm mt-1">Your employee self-service portal</p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <StatCard title="Employee ID" value={employee.employeeId} icon={<IoPersonOutline size={22} />} color="primary" />
        <StatCard title="Pending Leave Requests" value={pendingLeaves} icon={<IoCalendarOutline size={22} />} color="secondary" />
        <StatCard title="Available Salary Slips" value={salaryCount} icon={<IoWalletOutline size={22} />} color="success" />
      </div>
      <Card title="Employment Details">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          {[
            ['Department', employee.department],
            ['Designation', employee.designation],
            ['Grade', employee.grade],
            ['Employment Type', employee.employmentType],
            ['Joining Date', employee.joiningDate],
            ['Status', employee.status],
          ].map(([label, value]) => (
            <div key={label}>
              <p className="text-xs text-text-secondary">{label}</p>
              <p className="font-medium">{value || '-'}</p>
            </div>
          ))}
        </div>
      </Card>
      <Card title="Quick Actions">
        <div className="flex flex-wrap gap-3">
          <Button icon={<IoCalendarOutline />} onClick={() => navigate(ROUTES.LEAVES)}>Apply for Leave</Button>
          <Button variant="outline" icon={<IoWalletOutline />} onClick={() => navigate(ROUTES.SALARY)}>View Salary Slips</Button>
          <Button variant="outline" icon={<IoPersonOutline />} onClick={() => navigate('/profile')}>Update Contact Details</Button>
        </div>
      </Card>
    </div>
  );
};

export default EmployeeDashboard;
