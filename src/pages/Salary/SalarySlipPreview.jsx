import { useCompanyContext } from '../../context/CompanyContext';
import { useEffect, useState } from 'react';
import { employeeService } from '../../services/employeeService';
import { formatCurrencyDecimal, formatDate } from '../../utils/formatters';
import { amountToWords } from '../../utils/numberToWords';
import CompanyLetterhead from '../../components/ui/CompanyLetterhead';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const SalarySlipPreview = ({ slip, employee: employeeProp }) => {
  const { companyInfo } = useCompanyContext();
  const [fullEmployee, setFullEmployee] = useState(employeeProp || null);

  useEffect(() => {
    setFullEmployee(employeeProp || null);
    if (!employeeProp?.id) return;

    let active = true;
    employeeService.getEmployee(employeeProp.id)
      .then((details) => {
        if (active && details) setFullEmployee({ ...employeeProp, ...details });
      })
      .catch(() => {});

    return () => { active = false; };
  }, [employeeProp]);

  if (!slip || !fullEmployee) return null;

  const currentMonthName = MONTH_NAMES[Number(slip.salaryMonth)] || slip.salaryMonthName || '';
  const cumulative = slip.aprilToDate || {};
  const payableDays = Number(slip.workingDays || slip.eligibleWorkingDays || 0);
  const paidDays = Number(slip.presentDays || 0);
  const finalPay = Number(slip.finalPay ?? slip.netSalary ?? 0);

  const earningRows = [
    ['Basic + DA', slip.basicPlusDA, cumulative.basicPlusDA],
    ['House Rent Allowance', slip.adjustedHra, cumulative.adjustedHra],
    ['Fixed Allowance', slip.fixedAllowance, cumulative.fixedAllowance],
    ['Medical Allowance', slip.medicalAllowance, cumulative.medicalAllowance],
    ['Conveyance', slip.conveyance, cumulative.conveyance],
    ['Special Allowance', slip.fba, cumulative.fba],
    ['Bonus (Statutory)', Number(slip.monthlyBonus || slip.bonus || 0), Number(cumulative.bonus || slip.monthlyBonus || slip.bonus || 0)],
  ];
  const deductionRows = [
    ['Provident Fund', slip.pf, cumulative.pf],
    ['Profession Tax', slip.professionalTax, cumulative.professionalTax],
    ['Income Tax', slip.incomeTax, cumulative.incomeTax],
    ['Labour Welfare Fund', 0, 0],
  ];

  const currentEarnings = earningRows.reduce((sum, [, amount]) => sum + Number(amount || 0), 0);
  const currentDeductions = deductionRows.reduce((sum, [, amount]) => sum + Number(amount || 0), 0);
  const aprilEarnings = earningRows.reduce((sum, [, , amount]) => sum + Number(amount || 0), 0);
  const aprilDeductions = deductionRows.reduce((sum, [, , amount]) => sum + Number(amount || 0), 0);

  const personalDetails = [
    ['Employee Name', fullEmployee.fullName],
    ['Employee Code', fullEmployee.employeeId],
    ['Designation', fullEmployee.designation],
    ['Department', fullEmployee.department],
    ['Grade', fullEmployee.grade],
    ['Joining Date', formatDate(fullEmployee.joiningDate)],
    ['Location', fullEmployee.location || 'Pune'],
  ];
  const accountDetails = [
    ['Bank Name', fullEmployee.bankName],
    ['Bank Account No', fullEmployee.accountNumber],
    ['Provident Fund No', fullEmployee.providentFundNumber],
    ['UAN', fullEmployee.uan],
    ['PAN', fullEmployee.panNumber],
    ['Aadhar No.', fullEmployee.aadharNumber || fullEmployee.aadhaarNumber],
    ['ESIC IP', fullEmployee.esiIp],
  ];

  return (
    <div
      id="salary-slip-print"
      className="bg-white mx-auto text-text"
      style={{ width: '794px', minHeight: '1122px', padding: '28px 32px' }}
    >
      <CompanyLetterhead compact black organization={fullEmployee.organization} />

      <div
        className="text-center font-bold"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '34px',
          color: '#000000',
          borderTop: '1.5px solid #000000',
          borderRight: '1.5px solid #000000',
          borderBottom: '1.5px solid #000000',
          borderLeft: '1.5px solid #000000',
          boxSizing: 'border-box',
          padding: '6px 7px',
          margin: '10px 0',
          fontSize: '15px',
        }}
      >
        Payslip for the Month of {currentMonthName} {slip.salaryYear}
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(2, 1fr)',
          border: '1.5px solid #000000',
          fontSize: '11px',
        }}
      >
        {[
          personalDetails,
          accountDetails,
        ].map((rows, panelIndex) => (
          <div
            key={panelIndex}
            style={{
              display: 'grid',
              gridTemplateColumns: '118px 1fr',
              gridAutoRows: 'auto',
              borderLeft: panelIndex > 0 ? '1px solid #000000' : 0,
            }}
          >
            {rows.map(([label, value]) => (
              <div key={label} style={{ display: 'contents' }}>
                <div
                  style={{
                    borderBottom: '1px solid #9CA3AF',
                    borderRight: '1px solid #9CA3AF',
                    padding: '4px 6px',
                    color: '#1F2937',
                    fontWeight: 600,
                  }}
                >
                  {label}
                </div>
                <div
                  style={{
                    borderBottom: '1px solid #9CA3AF',
                    padding: '4px 6px',
                    color: '#374151',
                  }}
                >
                  {value || '-'}
                </div>
              </div>
            ))}
          </div>
        ))}
      </div>

      <div
        style={{
          borderTop: '1.5px solid #000000',
          borderRight: '1.5px solid #000000',
          borderBottom: '1.5px solid #000000',
          borderLeft: '1.5px solid #000000',
          marginTop: '10px',
          fontSize: '11px',
        }}
      >
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr 1fr 1fr 1fr',
            textAlign: 'center',
            borderBottom: '1px solid #000000',
          }}
        >
          <div style={{ borderRight: '1px solid #000000', padding: '4px' }}>Attendance</div>
          <div style={{ borderRight: '1px solid #000000', padding: '4px' }}>
            Working Days: <strong>{slip.workingDays || 0}</strong>
          </div>
          <div style={{ borderRight: '1px solid #000000', padding: '4px' }}>
            Sundays: <strong>{slip.sundays || 0}</strong>
          </div>
          <div style={{ padding: '4px' }}>
            Present: <strong>{paidDays}</strong>
          </div>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            textAlign: 'center',
          }}
        >
          {[
            ['Casual Leave', slip.casualLeave, slip.balanceCL],
            ['Sick Leave', slip.sickLeave, slip.balanceSL],
            ['Earned Leave', slip.earnedLeave, slip.balanceEL],
            ['C/OFF Taken', slip.cOffTaken, slip.balanceCOff],
          ].map(([label, taken, balance]) => (
            <div key={label} style={{ borderRight: '1px solid #9CA3AF', padding: '4px' }}>
              {label}: <strong>{taken || 0}</strong>{' '}
              <span style={{ color: '#6B7280' }}>Bal. {balance || 0}</span>
            </div>
          ))}
        </div>
      </div>

      <table
        style={{
          width: '100%',
          marginTop: '10px',
          borderCollapse: 'collapse',
          border: '1.5px solid #000000',
          tableLayout: 'fixed',
          fontSize: '11px',
        }}
      >
        <thead>
          <tr style={{ borderBottom: '1px solid #000000', textAlign: 'center', color: '#000000' }}>
            <th
              rowSpan={2}
              style={{
                width: '28%',
                padding: '8px 6px',
                textAlign: 'left',
                borderRight: '1px solid #000000',
                verticalAlign: 'middle',
              }}
            >
              Head
            </th>
            <th
              colSpan={2}
              style={{
                width: '36%',
                padding: '5px',
                borderRight: '1.5px solid #000000',
                backgroundColor: '#FFFFFF',
              }}
            >
              Current Month
            </th>
            <th colSpan={2} style={{ width: '36%', padding: '5px' }}>
              April To Date
            </th>
          </tr>
          <tr style={{ borderBottom: '1.5px solid #000000', textAlign: 'center', color: '#000000' }}>
            <th style={{ width: '18%', padding: '5px', borderRight: '1px solid #9CA3AF' }}>Earning</th>
            <th style={{ width: '18%', padding: '5px', borderRight: '1.5px solid #000000' }}>Deduction</th>
            <th style={{ width: '18%', padding: '5px', borderRight: '1px solid #9CA3AF', backgroundColor: '#FFFFFF' }}>Earning</th>
            <th style={{ width: '18%', padding: '5px' }}>Deduction</th>
          </tr>
        </thead>
        <tbody>
          {earningRows.map(([label, current, cumulativeAmount]) => (
            <tr key={`earning-${label}`} style={{ borderBottom: '1px solid #9CA3AF' }}>
              <td style={{ padding: '5px 6px', fontWeight: 600, borderRight: '1px solid #000000' }}>{label}</td>
              <td style={{ padding: '5px 6px', textAlign: 'right', borderRight: '1px solid #9CA3AF' }}>{formatCurrencyDecimal(current)}</td>
              <td style={{ padding: '5px 6px', textAlign: 'right', borderRight: '1.5px solid #000000' }}>0.00</td>
              <td style={{ padding: '5px 6px', textAlign: 'right', borderRight: '1px solid #9CA3AF', backgroundColor: '#FFFFFF' }}>{formatCurrencyDecimal(cumulativeAmount)}</td>
              <td style={{ padding: '5px 6px', textAlign: 'right', backgroundColor: '#FFFFFF' }}>0.00</td>
            </tr>
          ))}
          {deductionRows.map(([label, current, cumulativeAmount]) => (
            <tr key={`deduction-${label}`} style={{ borderBottom: '1px solid #9CA3AF' }}>
              <td style={{ padding: '5px 6px', fontWeight: 600, borderRight: '1px solid #000000' }}>{label}</td>
              <td style={{ padding: '5px 6px', textAlign: 'right', borderRight: '1px solid #9CA3AF' }}>0.00</td>
              <td style={{ padding: '5px 6px', textAlign: 'right', borderRight: '1.5px solid #000000' }}>{formatCurrencyDecimal(current)}</td>
              <td style={{ padding: '5px 6px', textAlign: 'right', borderRight: '1px solid #9CA3AF', backgroundColor: '#FFFFFF' }}>0.00</td>
              <td style={{ padding: '5px 6px', textAlign: 'right', backgroundColor: '#FFFFFF' }}>{formatCurrencyDecimal(cumulativeAmount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr style={{ borderTop: '1.5px solid #000000', fontWeight: 700 }}>
            <td style={{ padding: '7px 6px', borderRight: '1px solid #000000' }}>Total</td>
            <td style={{ padding: '7px 6px', textAlign: 'right', borderRight: '1px solid #9CA3AF' }}>{formatCurrencyDecimal(currentEarnings)}</td>
            <td style={{ padding: '7px 6px', textAlign: 'right', borderRight: '1.5px solid #000000' }}>{formatCurrencyDecimal(currentDeductions)}</td>
            <td style={{ padding: '7px 6px', textAlign: 'right', borderRight: '1px solid #9CA3AF', backgroundColor: '#FFFFFF' }}>{formatCurrencyDecimal(aprilEarnings)}</td>
            <td style={{ padding: '7px 6px', textAlign: 'right', backgroundColor: '#FFFFFF' }}>{formatCurrencyDecimal(aprilDeductions)}</td>
          </tr>
          <tr>
            <td colSpan={5} style={{ padding: '7px 6px', borderTop: '1px solid #000000', fontWeight: 700 }}>
              Net Salary : {formatCurrencyDecimal(finalPay)} (Rs. {amountToWords(finalPay)})
              {' '}Credited to A/c No. {fullEmployee.accountNumber || '-'}
            </td>
          </tr>
        </tfoot>
      </table>

      <p
        className="text-center"
        style={{ marginTop: '16px', border: '1px solid #000000', padding: '7px', fontSize: '10px', color: '#374151' }}
      >
        This is a computer generated statement and does not require any signature or stamp.
      </p>
      <p style={{ display: 'none' }}>{companyInfo.name}</p>
    </div>
  );
};

export default SalarySlipPreview;
