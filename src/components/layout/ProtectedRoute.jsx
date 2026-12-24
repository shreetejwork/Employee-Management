import { Navigate, useLocation } from 'react-router-dom';
import { useAuthContext } from '../../context/AuthContext';
import { ROUTES } from '../../constants/routes';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, user } = useAuthContext();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to={ROUTES.LOGIN} replace />;
  }
  if (user?.role === 'employee') {
    if (!user.profileComplete && location.pathname !== '/complete-profile') {
      return <Navigate to="/complete-profile" replace />;
    }
    if (user.profileComplete && user.mustChangePassword && location.pathname !== '/change-password') {
      return <Navigate to="/change-password" replace />;
    }
    if (user.profileComplete && !user.mustChangePassword && location.pathname === '/complete-profile') {
      return <Navigate to={ROUTES.DASHBOARD} replace />;
    }
    if (
      location.pathname.startsWith('/employees') ||
      location.pathname.startsWith('/reports') ||
      location.pathname === '/settings'
    ) {
      return <Navigate to={ROUTES.DASHBOARD} replace />;
    }
  }

  return children;
};

export default ProtectedRoute;
