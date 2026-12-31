import { NavLink, useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  IoGridOutline,
  IoPeopleOutline,
  IoWalletOutline,
  IoCashOutline,
  IoCalendarOutline,
  IoBarChartOutline,
  IoSettingsOutline,
  IoLogOutOutline,
  IoChevronBack,
  IoChevronForward,
  IoPersonCircleOutline,
} from "react-icons/io5";
import { ROUTES } from "../../constants/routes";
import { useAuthContext } from "../../context/AuthContext";
import { useCompanyContext } from "../../context/CompanyContext";
import { useLeaveContext } from "../../context/LeaveContext";
import CompanyLogo from "../ui/CompanyLogo";

const menuItems = [
  { path: ROUTES.DASHBOARD, label: "Dashboard", icon: IoGridOutline },
  { path: ROUTES.EMPLOYEES, label: "Employees", icon: IoPeopleOutline, adminOnly: true },
  { path: ROUTES.SALARY, label: "Salary Slips", icon: IoWalletOutline },
  { path: ROUTES.EMPLOYEE_SALARY_TREND, label: "Salary Report", icon: IoBarChartOutline, employeeOnly: true },
  { path: ROUTES.MONTHLY_SALARY, label: "Monthly Salary", icon: IoCashOutline, adminOnly: true },
  { path: ROUTES.LEAVES, label: "Leaves", icon: IoCalendarOutline },
  { path: ROUTES.HOLIDAYS, label: "Holidays", icon: IoCalendarOutline },
  { path: ROUTES.REPORTS, label: "Reports", icon: IoBarChartOutline, adminOnly: true },
  { path: ROUTES.SETTINGS, label: "Settings", icon: IoSettingsOutline, adminOnly: true },
  { path: "/profile", label: "My Profile", icon: IoPersonCircleOutline, employeeOnly: true },
];

const adminMenuOrder = [
  ROUTES.DASHBOARD,
  ROUTES.EMPLOYEES,
  ROUTES.LEAVES,
  ROUTES.MONTHLY_SALARY,
  ROUTES.SALARY,
  ROUTES.REPORTS,
  ROUTES.HOLIDAYS,
  ROUTES.SETTINGS,
];

const Sidebar = ({ collapsed, onToggle, mobileOpen = false, onMobileClose }) => {
  const { logout, user } = useAuthContext();
  const { companyInfo } = useCompanyContext();
  const { leaves, getLeaves } = useLeaveContext();
  const navigate = useNavigate();
  const companyName = (companyInfo.name || "WinRender Systems LLP").replace(/\.$/, "").trim();
  const [brandName, ...companyNameSuffix] = companyName.split(/\s+/);
  const pendingLeaveCount = user?.role === "admin"
    ? leaves.filter((leave) => leave.status === "Pending").length
    : 0;
  const visibleMenuItems = menuItems.filter((item) =>
    user?.role === "employee" && (!user.profileComplete || user.mustChangePassword)
      ? false
      : item.employeeOnly
        ? user?.role === "employee"
        : !item.adminOnly || user?.role === "admin"
  );
  if (user?.role === "admin") {
    visibleMenuItems.sort(
      (a, b) => adminMenuOrder.indexOf(a.path) - adminMenuOrder.indexOf(b.path),
    );
  }

  useEffect(() => {
    if (user?.role !== "admin") return undefined;

    const refreshLeaves = () => {
      getLeaves().catch((error) => {
        console.error("Could not refresh pending leave notifications:", error);
      });
    };

    refreshLeaves();
    const intervalId = window.setInterval(refreshLeaves, 30000);
    window.addEventListener("focus", refreshLeaves);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", refreshLeaves);
    };
  }, [user?.role, getLeaves]);

  const renderPendingBadge = (collapsed) => (
    <span
      role="status"
      aria-label={`${pendingLeaveCount} pending leave requests`}
      className={`inline-flex min-w-5 h-5 items-center justify-center rounded-full bg-amber-300 px-1 text-[10px] font-bold leading-none text-primary ring-2 ring-primary ${
        collapsed ? "absolute -right-3 -top-2 z-10" : "ml-auto"
      }`}
    >
      {pendingLeaveCount > 99 ? "99+" : pendingLeaveCount}
    </span>
  );

  const handleLogout = async () => {
    await logout();
    onMobileClose?.();
    navigate(ROUTES.LOGIN);
  };

  return (
    <motion.aside
      animate={{ width: collapsed ? 72 : 260 }}
      transition={{ duration: 0.3 }}
      className={`fixed left-0 top-0 h-full bg-primary z-40 flex flex-col shadow-xl transition-transform duration-300 lg:translate-x-0 ${
        mobileOpen ? 'translate-x-0' : '-translate-x-full'
      }`}
    >
      <div
        title={collapsed ? companyName : undefined}
        className={`flex items-center h-16 border-b border-white/10 ${
          collapsed ? "justify-center px-2" : "gap-3 px-4"
        }`}
      >
        <CompanyLogo
          variant="icon"
          alt={companyName}
          boxed
          boxClassName="w-12 h-12 p-1.5 rounded-xl shadow-sm ring-1 ring-white/20"
        />
        <AnimatePresence>
          {!collapsed && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="min-w-0 overflow-hidden"
            >
              <h1 className="text-white font-bold text-base leading-tight whitespace-nowrap">
                {brandName}
              </h1>
              {companyNameSuffix.length > 0 && (
                <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] leading-tight text-white/70 whitespace-nowrap">
                  {companyNameSuffix.join(" ")}
                </p>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
        {visibleMenuItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            onClick={onMobileClose}
            title={
              collapsed && item.path === ROUTES.LEAVES && pendingLeaveCount > 0
                ? `${pendingLeaveCount} pending leave requests`
                : undefined
            }
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-200 group ${
                isActive
                  ? "bg-white/20 text-white shadow-sm"
                  : "text-white/70 hover:bg-white/10 hover:text-white"
              }`
            }
          >
            <span className="relative flex-shrink-0">
              <item.icon size={20} />
              {item.path === ROUTES.LEAVES && pendingLeaveCount > 0 && collapsed
                ? renderPendingBadge(true)
                : null}
            </span>
            <AnimatePresence>
              {!collapsed && (
                <motion.span
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="flex min-w-0 flex-1 items-center gap-2 text-sm font-medium whitespace-nowrap"
                >
                  {item.label}
                  {item.path === ROUTES.LEAVES && pendingLeaveCount > 0
                    ? renderPendingBadge(false)
                    : null}
                </motion.span>
              )}
            </AnimatePresence>
          </NavLink>
        ))}
      </nav>

      <div className="p-3 border-t border-white/10 space-y-1">
        <button
          onClick={handleLogout}
          className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-white/70 hover:bg-white/10 hover:text-white transition-all w-full cursor-pointer"
        >
          <IoLogOutOutline size={20} />
          {!collapsed && <span className="text-sm font-medium">Logout</span>}
        </button>
        <button
          onClick={onToggle}
          className="flex items-center justify-center w-full py-2 rounded-lg text-white/50 hover:bg-white/10 hover:text-white transition-all cursor-pointer"
        >
          {collapsed ? (
            <IoChevronForward size={18} />
          ) : (
            <IoChevronBack size={18} />
          )}
        </button>
      </div>
    </motion.aside>
  );
};

export default Sidebar;
