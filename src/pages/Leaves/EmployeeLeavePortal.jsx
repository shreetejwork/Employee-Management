import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { leaveService } from '../../services/leaveService';
import { authService } from '../../services/authService';
import { useToastContext } from '../../context/ToastContext';
import { LEAVE_TYPES } from '../../constants/formOptions';
import { calculateWorkingDays } from '../../utils/salaryCalculations';
import { formatDate } from '../../utils/formatters';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import TextArea from '../../components/ui/TextArea';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';

const statusVariant = { Pending: 'warning', Approved: 'success', Rejected: 'danger' };

const EmployeeLeavePortal = () => {
  const [leaves, setLeaves] = useState([]);
  const [balances, setBalances] = useState([]);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToastContext();
  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm();
  const startDate = watch('startDate');
  const endDate = watch('endDate');
  const workingDays = calculateWorkingDays(startDate, endDate);

  const loadLeaves = async () => {
    const [profile, requests] = await Promise.all([
      authService.getProfile(),
      leaveService.getLeaves(),
    ]);
    const leaveBalances = await leaveService.getBalances(profile.id);
    setLeaves(requests);
    setBalances(leaveBalances);
  };
  useEffect(() => {
    loadLeaves()
      .catch((error) => addToast(error.message || 'Could not load leave information', 'error'))
      .finally(() => setLoading(false));
  }, [addToast]);

  const onSubmit = async (data) => {
    try {
      await leaveService.requestLeave(data);
      await loadLeaves();
      reset();
      addToast('Leave request submitted for administrator approval', 'success');
    } catch (error) {
      addToast(error.message || 'Could not submit leave request', 'error');
    }
  };

  if (loading) return <p className="text-text-secondary">Loading leave information...</p>;

  return (
    <div className="space-y-6">
      <Card title="My Leave Balance">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
          {balances.map((balance) => (
            <div key={balance.leaveType} className="rounded-lg bg-card p-3">
              <p className="text-xs text-text-secondary">{balance.leaveType}</p>
              <p className="font-semibold">{balance.remaining} remaining</p>
            </div>
          ))}
        </div>
      </Card>
      <Card title="Apply for Leave">
        <form onSubmit={handleSubmit(onSubmit)} className="max-w-3xl space-y-4">
          <Select label="Leave Type" required options={LEAVE_TYPES} error={errors.leaveType?.message} {...register('leaveType', { required: 'Please select a leave type' })} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Start Date" type="date" required error={errors.startDate?.message} {...register('startDate', { required: 'Start date is required' })} />
            <Input label="End Date" type="date" required error={errors.endDate?.message} {...register('endDate', { required: 'End date is required', validate: (value) => !startDate || value >= startDate || 'End date cannot be before start date' })} />
          </div>
          {startDate && endDate && (
            <p className="text-sm text-primary font-medium">
              Working days requested: {workingDays} (Sundays and India&apos;s three national holidays are excluded)
            </p>
          )}
          <TextArea label="Reason" required error={errors.reason?.message} {...register('reason', { required: 'Please provide a reason' })} />
          <Button type="submit" loading={isSubmitting} disabled={workingDays <= 0}>Submit Leave Request</Button>
        </form>
      </Card>

      <Card title="My Leave Requests">
        {leaves.length === 0 ? (
          <p className="text-sm text-text-secondary">You have no leave requests.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead><tr className="text-left text-text-secondary border-b border-border">
                <th className="py-3 pr-4">Type</th><th className="py-3 pr-4">Dates</th><th className="py-3 pr-4">Working days</th><th className="py-3">Status / Admin message</th>
              </tr></thead>
              <tbody>{leaves.map((leave) => (
                <tr key={leave.id} className="border-b border-border last:border-0">
                  <td className="py-3 pr-4">{leave.leaveType}</td>
                  <td className="py-3 pr-4">{formatDate(leave.startDate)} - {formatDate(leave.endDate)}</td>
                  <td className="py-3 pr-4">{leave.days}</td>
                  <td className="py-3">
                    <Badge variant={statusVariant[leave.status]}>{leave.status}</Badge>
                    {leave.status === 'Rejected' && leave.rejectionReason && (
                      <p className="mt-1 max-w-sm whitespace-normal text-xs text-danger">
                        {leave.rejectionReason}
                      </p>
                    )}
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};

export default EmployeeLeavePortal;
