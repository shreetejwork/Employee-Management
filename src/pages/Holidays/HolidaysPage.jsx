import { useEffect, useMemo, useState } from 'react';
import { useAuthContext } from '../../context/AuthContext';
import { useToastContext } from '../../context/ToastContext';
import { api } from '../../utils/api';
import Card from '../../components/ui/Card';
import Table from '../../components/ui/Table';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import { TableSkeleton } from '../../components/ui/LoadingSkeleton';
import Badge from '../../components/ui/Badge';
import CompanyLetterhead from '../../components/ui/CompanyLetterhead';
import { generateSalarySlipPdf, downloadSalarySlipPdf } from '../../utils/pdfDownload';

const today = new Date();
const yearOptions = Array.from({ length: 6 }, (_, index) => {
  const year = today.getFullYear() + index;
  return { value: year, label: String(year) };
});

const formatDate = (value) => {
  if (!value) return '';
  const date = new Date(`${String(value).slice(0, 10)}T00:00:00`);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
};

const HolidaysPage = () => {
  const { user } = useAuthContext();
  const { addToast } = useToastContext();
  const [year, setYear] = useState(today.getFullYear());
  const [holidays, setHolidays] = useState([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const [downloading, setDownloading] = useState(false);
  const [dateInputs, setDateInputs] = useState({});
  const [name, setName] = useState('');
  const [holidayDate, setHolidayDate] = useState('');

  const loadHolidays = async (selectedYear = year) => {
    setLoading(true);
    try {
      const response = await api.get(`/holidays?year=${selectedYear}`);
      const data = response.data || [];
      setHolidays(data);
      setDateInputs(Object.fromEntries(
        data.map((holiday) => [holiday.id, String(holiday.holidayDate || '')]),
      ));
    } catch (error) {
      setHolidays([]);
      addToast(error.message || 'Could not load holidays', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHolidays(year);
  }, [year]);

  const handleAdd = async (event) => {
    event.preventDefault();
    if (!name.trim() || !holidayDate) {
      addToast('Enter the event name and holiday date.', 'error');
      return;
    }
    if (Number(holidayDate.slice(0, 4)) !== Number(year)) {
      addToast(`Select a holiday date from ${year}.`, 'error');
      return;
    }

    setAdding(true);
    try {
      await api.post('/holidays', { name: name.trim(), holidayDate });
      setName('');
      setHolidayDate('');
      await loadHolidays(year);
      addToast('Holiday added successfully.', 'success');
    } catch (error) {
      addToast(error.message || 'Could not add holiday', 'error');
    } finally {
      setAdding(false);
    }
  };

  const handleSaveDate = async (holiday) => {
    const holidayDate = dateInputs[holiday.id] || '';
    if (!holidayDate) {
      addToast('Select a date for this holiday.', 'error');
      return;
    }
    setSavingId(holiday.id);
    try {
      const response = await api.put(`/holidays/${holiday.id}`, {
        holidayDate,
        year,
      });
      setHolidays(response.data || []);
      addToast(`${holiday.name} date updated.`, 'success');
    } catch (error) {
      addToast(error.message || 'Could not save holiday date', 'error');
    } finally {
      setSavingId(null);
    }
  };

  const handlePublish = async () => {
    const missingInputs = holidays.filter((holiday) =>
      !dateInputs[holiday.id] ||
      dateInputs[holiday.id] !== String(holiday.holidayDate || ''),
    );
    if (missingInputs.length) {
      addToast('Save all holiday dates before publishing.', 'error');
      return;
    }

    setPublishing(true);
    try {
      const response = await api.post('/holidays/publish', { year });
      setHolidays(response.data || []);
      addToast(`Holiday list for ${year} published to employees.`, 'success');
    } catch (error) {
      addToast(error.message || 'Could not publish holidays', 'error');
    } finally {
      setPublishing(false);
    }
  };

  const handleDownloadPdf = async () => {
    setDownloading(true);
    try {
      const pdf = await generateSalarySlipPdf('holiday-list-print');
      await downloadSalarySlipPdf(pdf, `${year}_Holiday_List.pdf`);
      addToast('Holiday list PDF downloaded successfully.', 'success');
    } catch (error) {
      addToast(error.message || 'Could not download the holiday list PDF', 'error');
    } finally {
      setDownloading(false);
    }
  };

  const rows = useMemo(() => holidays.map((holiday) => ({
    ...holiday,
    date: formatDate(holiday.holidayDate),
    day: holiday.holidayDate
      ? new Date(`${String(holiday.holidayDate).slice(0, 10)}T00:00:00`)
          .toLocaleDateString('en-IN', { weekday: 'long' })
      : '',
    status: holiday.isPublished ? 'Published' : 'Draft',
  })), [holidays]);

  const columns = [
    { key: 'name', label: 'Event' },
    {
      key: 'date',
      label: 'Date',
      render: user?.role === 'admin' ? (row) => (
        <div className="flex items-center gap-2">
          <input
            type="date"
            min={`${year}-01-01`}
            max={`${year}-12-31`}
            value={dateInputs[row.id] || ''}
            onChange={(event) => setDateInputs((current) => ({
              ...current,
              [row.id]: event.target.value,
            }))}
            className="rounded-lg border border-border bg-card px-3 py-2 text-sm text-text"
          />
          <Button
            size="sm"
            variant="outline"
            loading={savingId === row.id}
            disabled={savingId !== null}
            onClick={() => handleSaveDate(row)}
          >
            Save
          </Button>
        </div>
      ) : undefined,
    },
    { key: 'day', label: 'Day' },
    ...(user?.role === 'admin' ? [{
      key: 'status',
      label: 'Status',
      render: (row) => (
        <Badge variant={row.status === 'Published' ? 'success' : 'secondary'}>
          {row.status}
        </Badge>
      ),
    }] : []),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text">Holidays</h1>
        <p className="mt-1 text-sm text-text-secondary">
          {user?.role === 'admin'
            ? 'Add and publish the holiday list for employees.'
            : 'View the published holiday list.'}
        </p>
      </div>

      <div className={`grid grid-cols-1 gap-6 ${user?.role === 'admin' ? 'lg:grid-cols-[280px_minmax(0,1fr)]' : ''}`}>
        <Card title="Holiday Year">
          <Select
            label="Select Year"
            value={year}
            options={yearOptions}
            onChange={(event) => setYear(Number(event.target.value))}
          />
        </Card>

        {user?.role === 'admin' && (
          <Card title="Add Holiday">
            <form onSubmit={handleAdd} className="grid grid-cols-1 gap-4 md:grid-cols-[minmax(0,1fr)_240px_auto] md:items-end">
              <Input
                label="Event"
                placeholder="Enter holiday name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
              <Input
                label="Holiday Date"
                type="date"
                min={`${year}-01-01`}
                max={`${year}-12-31`}
                value={holidayDate}
                onChange={(event) => setHolidayDate(event.target.value)}
                required
              />
              <Button type="submit" loading={adding}>Add Holiday</Button>
            </form>
          </Card>
        )}
      </div>

      <Card
        title={`${year} Holiday List`}
        action={user?.role === 'admin' ? (
          <div className="flex flex-wrap justify-end gap-2">
            <Button size="sm" onClick={handlePublish} loading={publishing}>
              Publish
            </Button>
            {holidays.length > 0 && holidays.every((holiday) => holiday.isPublished) && (
              <Button
                size="sm"
                variant="outline"
                onClick={handleDownloadPdf}
                loading={downloading}
              >
                Download PDF
              </Button>
            )}
          </div>
        ) : null}
        noPadding
      >
        {loading ? (
          <TableSkeleton />
        ) : rows.length === 0 ? (
          <EmptyState
            title="No holidays"
            description={user?.role === 'admin'
              ? 'Add holidays for this year.'
              : 'The holiday list has not been published for this year.'}
          />
        ) : (
          <Table columns={columns} data={rows} />
        )}
      </Card>

      {user?.role === 'admin' && (
        <div
          id="holiday-list-print"
          className="bg-white mx-auto text-text"
          style={{
            width: '794px',
            minHeight: '1122px',
            position: 'fixed',
            left: '-9999px',
            top: 0,
            padding: '36px 44px',
          }}
        >
          <CompanyLetterhead />
          <div className="mb-5 flex items-end justify-between border-b-2 border-primary pb-3">
            <div>
              <p className="text-lg font-bold text-primary tracking-wide">HOLIDAY LIST</p>
              <p className="mt-1 text-sm text-text-secondary">Official Holiday Calendar</p>
            </div>
            <p className="text-2xl font-bold text-primary">{year}</p>
          </div>
          <table
            className="w-full border-collapse"
            style={{ tableLayout: 'fixed', fontSize: '13px' }}
          >
            <thead>
              <tr style={{ backgroundColor: '#1A4DB5', color: '#ffffff' }}>
                <th style={{ width: '48%', padding: '10px 12px', textAlign: 'left' }}>Event</th>
                <th style={{ width: '32%', padding: '10px 12px', textAlign: 'left' }}>Date</th>
                <th style={{ width: '20%', padding: '10px 12px', textAlign: 'left' }}>Day</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((holiday) => (
                <tr key={holiday.id} style={{ borderBottom: '1px solid #E5E7EB' }}>
                  <td style={{ width: '48%', padding: '9px 12px', fontWeight: 600 }}>{holiday.name}</td>
                  <td style={{ width: '32%', padding: '9px 12px', color: '#4B5563' }}>{holiday.date}</td>
                  <td style={{ width: '20%', padding: '9px 12px', color: '#4B5563' }}>{holiday.day}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <div
            className="mt-5 border-t border-border pt-3 text-center"
            style={{ fontSize: '11px', color: '#6B7280' }}
          >
            Published holiday calendar - {year}
          </div>
        </div>
      )}
    </div>
  );
};

export default HolidaysPage;
