import { useEffect, useMemo, useState } from 'react';
import { salaryService } from '../../services/salaryService';
import { useToastContext } from '../../context/ToastContext';
import { formatCurrency } from '../../utils/formatters';
import { DEPARTMENTS } from '../../constants/formOptions';
import Card from '../ui/Card';
import Input from '../ui/Input';
import Select from '../ui/Select';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';

const COMPANY_SPEND_OPTIONS = [
  { value: 'salary', label: 'Salary' },
  { value: 'medicalInsurance', label: 'Medical Insurance' },
  { value: 'employerPfDeduction', label: 'Employer PF Deduction' },
  { value: 'otherPerks', label: 'Other Perks' },
];

const COMPANY_SPEND_FIELDS = {
  salary: 'finalPay',
  medicalInsurance: 'medicalInsuranceSpend',
  employerPfDeduction: 'employerPfDeductionSpend',
  otherPerks: 'otherPerksSpend',
};

const toDateKey = (value) => {
  if (value instanceof Date) {
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
  }
  return String(value || '').slice(0, 10);
};

const isDateKey = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

const getCurrentFinancialYearRange = (date) => {
  const year = date.getFullYear();
  const startYear = date.getMonth() >= 3 ? year : year - 1;
  return {
    startDate: `${startYear}-04-01`,
    endDate: `${startYear + 1}-03-31`,
  };
};

const buildMonthlySeries = (slips, startDate, endDate, spendType = 'salary') => {
  if (!isDateKey(startDate) || !isDateKey(endDate) || startDate > endDate) return [];
  const [startYear, startMonth] = startDate.slice(0, 7).split('-').map(Number);
  const [endYear, endMonth] = endDate.slice(0, 7).split('-').map(Number);
  const spendField = COMPANY_SPEND_FIELDS[spendType];
  const slipsByMonth = new Map(slips.map((slip) => [
    `${slip.salaryYear}-${String(Number(slip.salaryMonth) + 1).padStart(2, '0')}`,
    slip,
  ]));
  const series = [];

  for (let year = startYear, month = startMonth; year < endYear || (year === endYear && month <= endMonth);) {
    const key = `${year}-${String(month).padStart(2, '0')}`;
    const date = new Date(Date.UTC(year, month - 1, 1));
    const slip = slipsByMonth.get(key);
    series.push({
      key,
      label: date.toLocaleDateString('en-IN', {
        month: 'short',
        year: '2-digit',
        timeZone: 'UTC',
      }),
      value: slip?.[spendField] == null ? null : Number(slip[spendField]),
      employeeCount: slip == null
        ? null
        : Number(spendType === 'salary' ? slip.employeeCount : slip.benefitEmployeeCount),
    });
    month += 1;
    if (month > 12) {
      year += 1;
      month = 1;
    }
  }

  return series;
};

const SalaryTrendChart = ({
  employeeId,
  joiningDate,
  employeeView = false,
  companyView = false,
  adminIndividualView = false,
}) => {
  const now = new Date();
  const today = toDateKey(now);
  const joiningDateKey = toDateKey(joiningDate);
  const financialYear = getCurrentFinancialYearRange(now);
  const defaultStartDate = financialYear.startDate;
  const defaultEndDate = financialYear.endDate;
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [endDate, setEndDate] = useState(defaultEndDate);
  const [department, setDepartment] = useState('');
  const [organization, setOrganization] = useState('WinRender Systems');
  const [spendType, setSpendType] = useState('salary');
  const [appliedRange, setAppliedRange] = useState({
    startDate: defaultStartDate,
    endDate: defaultEndDate,
  });
  const [appliedDepartment, setAppliedDepartment] = useState('');
  const [appliedOrganization, setAppliedOrganization] = useState('WinRender Systems');
  const [slips, setSlips] = useState([]);
  const [loading, setLoading] = useState(true);
  const { addToast } = useToastContext();

  useEffect(() => {
    if (!companyView && !employeeView && !employeeId) return undefined;
    let active = true;
    setLoading(true);
    const request = companyView
      ? salaryService.getCompanySalaryTrend(
          appliedRange.startDate,
          appliedRange.endDate,
          appliedDepartment,
          appliedOrganization,
        )
      : employeeView
          ? salaryService.getMySalaryTrend(appliedRange.startDate, appliedRange.endDate)
          : salaryService.getEmployeeSalaryTrend(
              employeeId,
              appliedRange.startDate,
              appliedRange.endDate,
            );

    request
      .then((data) => {
        if (active) setSlips(data);
      })
      .catch((error) => {
        if (active) {
          setSlips([]);
          addToast(error.message || 'Could not load salary history', 'error');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => { active = false; };
  }, [
    addToast,
    appliedDepartment,
    appliedOrganization,
    appliedRange.endDate,
    appliedRange.startDate,
    companyView,
    employeeId,
    employeeView,
  ]);

  const series = useMemo(
    () => buildMonthlySeries(
      slips,
      appliedRange.startDate,
      appliedRange.endDate,
      companyView || adminIndividualView ? spendType : 'salary',
    ),
    [adminIndividualView, appliedRange.endDate, appliedRange.startDate, companyView, slips, spendType],
  );
  const populatedSeries = series.filter((point) => point.value !== null);
  const totalSpend = populatedSeries.reduce((total, point) => total + point.value, 0);
  const averageSpend = populatedSeries.length ? totalSpend / populatedSeries.length : 0;
  const values = populatedSeries.map((point) => point.value);
  const spendLabel = COMPANY_SPEND_OPTIONS.find((option) => option.value === spendType)?.label || 'Salary';
  const minimum = Math.min(0, ...values);
  const maximum = Math.max(1, ...values);
  const valueRange = maximum - minimum || 1;
  const chartWidth = Math.max(760, series.length * 76 + 120);
  const chartHeight = 310;
  const left = 96;
  const right = 24;
  const top = 20;
  const bottom = 58;
  const plotHeight = chartHeight - top - bottom;
  const plotWidth = chartWidth - left - right;
  const slotWidth = series.length ? plotWidth / series.length : 0;
  const barWidth = Math.min(42, slotWidth * 0.56);
  const yPosition = (value) => top + ((maximum - value) / valueRange) * plotHeight;
  const zeroY = yPosition(0);

  const applyDateRange = (event) => {
    event.preventDefault();
    if (!isDateKey(startDate) || !isDateKey(endDate) || startDate > endDate) {
      addToast('Choose a valid start and end date.', 'error');
      return;
    }
    if (!companyView && joiningDateKey && startDate < joiningDateKey) {
      addToast('The start date cannot be before the employee joining date.', 'error');
      return;
    }
    setAppliedRange({ startDate, endDate });
    setAppliedDepartment(department);
    setAppliedOrganization(organization);
  };

  return (
    <Card title={
      (companyView || adminIndividualView) && spendType !== 'salary'
        ? `${spendLabel} Spend Trend`
        : companyView
          ? 'Company Salary Trend'
          : 'Salary Histogram'
    }>
      <div className="space-y-5">
        <div>
          <p className="text-sm text-text-secondary">
            {companyView || adminIndividualView
              ? spendType === 'salary'
                ? adminIndividualView
                  ? 'Monthly final pay recorded for this employee in the selected date range.'
                  : 'Monthly final pay across generated employee salary slips. The selected date range includes each touched salary month.'
                : adminIndividualView
                  ? `Monthly ${spendLabel.toLowerCase()} spend for this employee, based on the annual benefit and joining date.`
                  : `Estimated monthly ${spendLabel.toLowerCase()} spend for active employees, based on annual benefits and their joining dates.`
              : "Monthly final pay from the employee's joining date; choose a date range to filter the histogram."}
            {employeeView ? ' Only published salary slips are shown.' : !companyView ? ' Generated salary slips are shown.' : ''}
          </p>
        </div>

        <form
          onSubmit={applyDateRange}
          className={`grid grid-cols-1 gap-4 items-end ${
            companyView
                ? 'sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1fr_1fr_auto]'
                : adminIndividualView
                  ? 'sm:grid-cols-[1fr_1fr_1fr_auto]'
                  : 'sm:grid-cols-[1fr_1fr_auto]'
          }`}
        >
          <Input
            label="Start Date"
            type="date"
            min={!companyView && joiningDateKey ? joiningDateKey : undefined}
            max={endDate || today}
            required
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
          <Input
            label="End Date"
            type="date"
            min={startDate || joiningDateKey || undefined}
            required
            value={endDate}
            onChange={(event) => setEndDate(event.target.value)}
          />
          {companyView && (
            <Select
              label="Organization"
              options={[
                { value: 'WinRender Systems', label: 'WinRender Systems' },
                { value: 'Enviro Systems', label: 'Enviro Systems' },
              ]}
              value={organization}
              onChange={(event) => setOrganization(event.target.value)}
            />
          )}
          {companyView && (
            <Select
              label="Department"
              placeholder="All Departments"
              options={DEPARTMENTS}
              value={department}
              onChange={(event) => setDepartment(event.target.value)}
            />
          )}
          {companyView && (
            <Select
              label="Company Spend"
              options={COMPANY_SPEND_OPTIONS}
              value={spendType}
              onChange={(event) => setSpendType(event.target.value)}
            />
          )}
          {adminIndividualView && (
            <Select
              label="Company Spend"
              options={COMPANY_SPEND_OPTIONS}
              value={spendType}
              onChange={(event) => setSpendType(event.target.value)}
            />
          )}
          <Button type="submit" loading={loading}>Apply Filter</Button>
        </form>

        {loading ? (
          <p className="py-10 text-center text-sm text-text-secondary">Loading salary history...</p>
        ) : populatedSeries.length === 0 ? (
          <EmptyState
            title={spendType === 'salary' ? 'No salary history in this range' : `No ${spendLabel.toLowerCase()} spend in this range`}
            description={spendType === 'salary'
              ? 'Salary data will appear after a salary slip has been generated for this period.'
              : 'Benefit spend will appear when active employee records include this benefit.'}
          />
        ) : (
          <>
            <div className={`grid grid-cols-1 gap-3 ${companyView || adminIndividualView ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
              <div className="rounded-lg bg-primary-light p-3">
                <p className="text-xs text-text-secondary">
                  {companyView ? 'Total Company Spend' : adminIndividualView ? 'Total Employee Spend' : 'Total Final Pay'}
                </p>
                <p className="mt-1 text-lg font-bold text-primary">{formatCurrency(totalSpend)}</p>
              </div>
              <div className="rounded-lg bg-card p-3">
                <p className="text-xs text-text-secondary">
                  {companyView || adminIndividualView ? 'Average Monthly Spend' : 'Average per Salary Month'}
                </p>
                <p className="mt-1 text-lg font-bold text-text">{formatCurrency(averageSpend)}</p>
              </div>
              {!companyView && !adminIndividualView && (
                <div className="rounded-lg bg-card p-3">
                  <p className="text-xs text-text-secondary">Salary Months</p>
                  <p className="mt-1 text-lg font-bold text-text">{populatedSeries.length}</p>
                </div>
              )}
            </div>

            <div className="overflow-x-auto rounded-xl border border-border bg-white">
              <svg
                width={chartWidth}
                height={chartHeight}
                viewBox={`0 0 ${chartWidth} ${chartHeight}`}
                role="img"
                aria-label={companyView ? `Monthly company ${spendLabel.toLowerCase()} spend` : 'Monthly final salary histogram'}
              >
                <defs>
                  <linearGradient id="salary-trend-gradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0f766e" />
                    <stop offset="100%" stopColor="#14b8a6" />
                  </linearGradient>
                </defs>
                {[0, 0.25, 0.5, 0.75, 1].map((fraction) => {
                  const value = minimum + valueRange * fraction;
                  const y = yPosition(value);
                  return (
                    <g key={fraction}>
                      <line
                        x1={left}
                        x2={chartWidth - right}
                        y1={y}
                        y2={y}
                        stroke="#e5e7eb"
                        strokeDasharray={fraction === 0 ? undefined : '4 4'}
                      />
                      <text
                        x={left - 10}
                        y={y + 4}
                        textAnchor="end"
                        fontSize="11"
                        fill="#6b7280"
                      >
                        {formatCurrency(value)}
                      </text>
                    </g>
                  );
                })}
                <line x1={left} x2={chartWidth - right} y1={zeroY} y2={zeroY} stroke="#9ca3af" />
                {series.map((point, index) => {
                  const centerX = left + slotWidth * index + slotWidth / 2;
                  const hasValue = point.value !== null;
                  const valueY = hasValue ? yPosition(point.value) : zeroY;
                  const barY = Math.min(zeroY, valueY);
                  const barHeight = Math.max(0, Math.abs(zeroY - valueY));
                  return (
                    <g key={point.key}>
                      {hasValue ? (
                        <rect
                          x={centerX - barWidth / 2}
                          y={barY}
                          width={barWidth}
                          height={barHeight}
                          rx="5"
                          fill="url(#salary-trend-gradient)"
                        >
                          <title>
                            {`${point.label}: ${formatCurrency(point.value)}${
                              point.employeeCount === null ? '' : ` (${point.employeeCount} employees)`
                            }`}
                          </title>
                        </rect>
                      ) : (
                        <line
                          x1={centerX - barWidth / 2}
                          x2={centerX + barWidth / 2}
                          y1={zeroY}
                          y2={zeroY}
                          stroke="#cbd5e1"
                          strokeDasharray="3 3"
                        >
                          <title>
                            {`${point.label}: ${spendType === 'salary' ? 'No salary slip' : 'No benefit data'}`}
                          </title>
                        </line>
                      )}
                      <text
                        x={centerX}
                        y={chartHeight - 24}
                        textAnchor="middle"
                        fontSize="11"
                        fill="#6b7280"
                      >
                        {point.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
            <p className="text-xs text-text-secondary">
              {companyView || adminIndividualView
                ? spendType === 'salary'
                  ? adminIndividualView
                    ? 'Each bar shows this employee’s final pay for that month.'
                    : 'Each bar shows combined final pay from generated salary slips; tooltips include employees with a slip.'
                  : adminIndividualView
                    ? 'Benefits are annual amounts divided by 12, shown from this employee’s joining month.'
                    : 'Benefits are annual amounts divided by 12, shown for active employees from their joining month.'
                : 'Each bar shows the final pay recorded on that month’s salary slip. Empty months have no generated slip.'}
            </p>
          </>
        )}
      </div>
    </Card>
  );
};

export default SalaryTrendChart;
