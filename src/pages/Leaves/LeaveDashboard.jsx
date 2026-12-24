import { useMemo } from "react";
import { useLeaveContext } from "../../context/LeaveContext";
import {
  IoCalendarOutline,
  IoPeopleOutline,
} from "react-icons/io5";
import StatCard from "../../components/ui/StatCard";
import Card from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import RecentLeaves from "./RecentLeaves";
import { DashboardSkeleton } from "../../components/ui/LoadingSkeleton";
import { getLeaveDashboardMetrics } from "../../utils/leaveDashboardMetrics";

const LeaveDashboard = () => {
  const { leaves, loading, error, getLeaves } = useLeaveContext();

  const stats = useMemo(() => getLeaveDashboardMetrics(leaves), [leaves]);

  if (loading && leaves.length === 0) return <DashboardSkeleton />;

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-lg border border-danger/30 bg-red-50 px-4 py-3 text-sm text-danger flex items-center justify-between gap-3">
          <span>{error}</span>
          <Button size="sm" variant="outline" onClick={() => getLeaves()}>
            Retry
          </Button>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <StatCard
          title="Pending Leaves"
          value={stats.pendingLeaves}
          icon={<IoCalendarOutline size={22} />}
          color="warning"
        />
        <StatCard
          title="Employees with Leave This Month"
          value={stats.employeesWithLeaveThisMonth}
          icon={<IoPeopleOutline size={22} />}
          color="primary"
        />
      </div>

      <Card title="Recent Leaves" noPadding>
        <RecentLeaves />
      </Card>
    </div>
  );
};

export default LeaveDashboard;
