import { useState, useMemo } from 'react';
import { useLeaveContext } from '../../context/LeaveContext';
import { useToastContext } from '../../context/ToastContext';
import { useDebounce } from '../../hooks/useDebounce';
import { usePagination } from '../../hooks/usePagination';
import { LEAVE_STATUS, LEAVE_TYPES } from '../../constants/formOptions';
import { formatDate } from '../../utils/formatters';
import { getCurrentMonthValue, leaveOverlapsMonth } from '../../utils/monthFilter';
import Table from '../../components/ui/Table';
import SearchInput from '../../components/ui/SearchInput';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Badge from '../../components/ui/Badge';
import Pagination from '../../components/ui/Pagination';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';
import TextArea from '../../components/ui/TextArea';
import Button from '../../components/ui/Button';
import { IoCheckmark, IoClose } from 'react-icons/io5';

const statusVariant = { Pending: 'warning', Approved: 'success', Rejected: 'danger' };

const RecentLeaves = () => {
  const { leaves, filterLeaves, approveLeave, rejectLeave } = useLeaveContext();
  const { addToast } = useToastContext();
  const [search, setSearch] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(() => getCurrentMonthValue());
  const [status, setStatus] = useState('');
  const [leaveType, setLeaveType] = useState('');
  const [rejectingLeave, setRejectingLeave] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [actionLoading, setActionLoading] = useState(null);
  const debouncedSearch = useDebounce(search);

  const filtered = useMemo(
    () => filterLeaves({ search: debouncedSearch, status, leaveType })
      .filter((leave) => leaveOverlapsMonth(leave, selectedMonth)),
    [filterLeaves, debouncedSearch, status, leaveType, selectedMonth]
  );

  const sorted = useMemo(
    () => [...filtered].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
    [filtered]
  );

  const { currentPage, totalPages, paginatedItems, goToPage } = usePagination(sorted, 10);

  const handleApprove = async (leave) => {
    setActionLoading(leave.id);
    try {
      await approveLeave(leave.id);
      addToast(`Leave request for ${leave.employeeName} approved`, 'success');
    } catch (error) {
      addToast(error.message || 'Could not approve leave request', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const closeRejectModal = () => {
    setRejectingLeave(null);
    setRejectionReason('');
  };

  const handleReject = async (event) => {
    event.preventDefault();
    const reason = rejectionReason.trim();
    if (!rejectingLeave || !reason) return;

    setActionLoading(rejectingLeave.id);
    try {
      await rejectLeave(rejectingLeave.id, reason);
      addToast(`Leave request for ${rejectingLeave.employeeName} rejected`, 'success');
      closeRejectModal();
    } catch (error) {
      addToast(error.message || 'Could not reject leave request', 'error');
    } finally {
      setActionLoading(null);
    }
  };

  const columns = [
    { key: 'employeeName', label: 'Employee' },
    { key: 'employeeId', label: 'ID' },
    { key: 'leaveType', label: 'Leave Type' },
    {
      key: 'period',
      label: 'Period',
      render: (row) => `${formatDate(row.startDate)} - ${formatDate(row.endDate)}`,
    },
    { key: 'days', label: 'Days' },
    {
      key: 'reason',
      label: 'Reason',
      render: (row) => (
        <span className="block max-w-48 whitespace-normal" title={row.reason}>
          {row.reason}
        </span>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      render: (row) => <Badge variant={statusVariant[row.status]}>{row.status}</Badge>,
    },
    {
      key: 'actions',
      label: 'Actions',
      render: (row) => row.status === 'Pending' ? (
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label={`Approve leave for ${row.employeeName}`}
            title="Approve"
            onClick={() => handleApprove(row)}
            disabled={Boolean(actionLoading)}
            className="p-1.5 rounded-lg hover:bg-green-50 text-success cursor-pointer disabled:opacity-50"
          >
            <IoCheckmark size={18} />
          </button>
          <button
            type="button"
            aria-label={`Reject leave for ${row.employeeName}`}
            title="Reject"
            onClick={() => setRejectingLeave(row)}
            disabled={Boolean(actionLoading)}
            className="p-1.5 rounded-lg hover:bg-red-50 text-danger cursor-pointer disabled:opacity-50"
          >
            <IoClose size={18} />
          </button>
        </div>
      ) : <span className="text-text-secondary">—</span>,
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 px-5 pt-4">
        <Input
          aria-label="Filter leaves by month"
          type="month"
          value={selectedMonth}
          onChange={(event) => {
            setSelectedMonth(event.target.value);
            goToPage(1);
          }}
          className="sm:max-w-48"
        />
        <SearchInput value={search} onChange={setSearch} placeholder="Search leaves..." className="flex-1" />
        <Select
          options={LEAVE_STATUS}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          placeholder="All Status"
          containerClassName="w-full sm:w-40"
        />
        <Select
          options={LEAVE_TYPES}
          value={leaveType}
          onChange={(e) => setLeaveType(e.target.value)}
          placeholder="All Types"
          containerClassName="w-full sm:w-40"
        />
      </div>

      {leaves.length === 0 ? (
        <EmptyState title="No Leaves Yet" description="Added leaves will appear here." />
      ) : (
        <>
          <Table columns={columns} data={paginatedItems} emptyMessage="No leaves match your filters" />
          <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={goToPage} />
        </>
      )}

      <Modal
        isOpen={Boolean(rejectingLeave)}
        onClose={closeRejectModal}
        title="Reject Leave Request"
        size="sm"
      >
        {rejectingLeave && (
          <form onSubmit={handleReject} className="space-y-4">
            <p className="text-sm text-text-secondary">
              Provide a reason for rejecting {rejectingLeave.employeeName}&apos;s {rejectingLeave.leaveType} leave request.
            </p>
            <TextArea
              label="Reason for rejection"
              required
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
              placeholder="Explain why this request is being rejected"
            />
            <div className="flex justify-end gap-3">
              <Button type="button" variant="secondary" onClick={closeRejectModal}>
                Cancel
              </Button>
              <Button
                type="submit"
                variant="danger"
                loading={actionLoading === rejectingLeave.id}
                disabled={!rejectionReason.trim()}
              >
                Reject Leave
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};

export default RecentLeaves;
