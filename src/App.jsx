import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AppProvider } from './context/AppProvider';
import ToastContainer from './components/ui/Toast';
import ProtectedRoute from './components/layout/ProtectedRoute';
import DashboardLayout from './components/layout/DashboardLayout';
import LoginPage from './pages/Login/LoginPage';
import DashboardHome from './pages/Dashboard/DashboardHome';
import EmployeeDashboard from './pages/Dashboard/EmployeeDashboard';
import EmployeesPage from './pages/Employees/EmployeesPage';
import SalaryPage from './pages/Salary/SalaryPage';
import MonthlySalary from './pages/Salary/MonthlySalary';
import EmployeeSalaryTrendPage from './pages/Salary/EmployeeSalaryTrendPage';
import LeavesPage from './pages/Leaves/LeavesPage';
import ReportsPage from './pages/Reports/ReportsPage';
import SettingsPage from './pages/Settings/SettingsPage';
import CompleteProfile from './pages/Login/CompleteProfile';
import ChangePassword from './pages/Login/ChangePassword';
import HolidaysPage from './pages/Holidays/HolidaysPage';
import { useAuthContext } from './context/AuthContext';
import { ROUTES } from './constants/routes';

const DashboardRoute = () => {
  const { user } = useAuthContext();
  return user?.role === 'employee' ? <EmployeeDashboard /> : <DashboardHome />;
};

function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <ToastContainer />
        <Routes>
          <Route path={ROUTES.LOGIN} element={<LoginPage />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <DashboardLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to={ROUTES.DASHBOARD} replace />} />
            <Route path="dashboard" element={<DashboardRoute />} />
            <Route path="complete-profile" element={<CompleteProfile />} />
            <Route path="change-password" element={<ChangePassword />} />
            <Route path="profile" element={<CompleteProfile />} />
            <Route path="employees/*" element={<EmployeesPage />} />
            <Route path="salary/*" element={<SalaryPage />} />
            <Route path="salary-trend" element={<EmployeeSalaryTrendPage />} />
            <Route path="monthly-salary" element={<MonthlySalary />} />
            <Route path="leaves/*" element={<LeavesPage />} />
            <Route path="holidays" element={<HolidaysPage />} />
            <Route path="reports/*" element={<ReportsPage />} />
            <Route path="settings" element={<SettingsPage />} />
          </Route>
          <Route path="*" element={<Navigate to={ROUTES.DASHBOARD} replace />} />
        </Routes>
      </BrowserRouter>
    </AppProvider>
  );
}

export default App;
