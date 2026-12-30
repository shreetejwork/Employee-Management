import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { useEmployeeContext } from '../../context/EmployeeContext';
import { useToastContext } from '../../context/ToastContext';
import {
  GENDERS, BLOOD_GROUPS, DEPARTMENTS, DEPARTMENT_DESIGNATIONS, GRADES,
  EMPLOYMENT_TYPES, EMPLOYEE_STATUS, INDIAN_STATES, COUNTRIES,
} from '../../constants/formOptions';
import { validateEmail, validatePhone, validatePAN, validateAadhar, validateIFSC, validatePIN } from '../../utils/validators';
import { ROUTES } from '../../constants/routes';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import TextArea from '../../components/ui/TextArea';
import FileUpload from '../../components/ui/FileUpload';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import { formatCurrency } from '../../utils/formatters';
import {
  getMonthlyEmployeePfDeduction,
  getMonthlySalaryBreakdownFromAnnualCtc,
} from '../../../utils/salaryPackage';

const packageSalaryFields = [
  { name: 'basicPay', label: 'Basic Pay (50%)' },
  { name: 'hra', label: 'House Rent Allowance (20%)' },
  { name: 'fixedAllowance', label: 'Special Allowance (20%)' },
  { name: 'conveyance', label: 'Conveyance Allowance (5%)' },
  { name: 'medicalAllowance', label: 'Medical Allowance (5%)' },
  { name: 'da', label: 'Dearness Allowance (0%)' },
  { name: 'fba', label: 'F.B.A. (0%)' },
  { name: 'otherAllowances', label: 'Other Allowances (0%)' },
];

const QuickEmployeeForm = ({ onCancel }) => {
  const { getNextEmployeeId, addEmployee } = useEmployeeContext();
  const { addToast } = useToastContext();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: {
      employeeId: '',
      department: '',
      designation: '',
      grade: '',
      employmentType: '',
      status: 'Active',
      organization: 'WinRender Systems',
      location: '',
      providentFundNumber: '',
      uan: '',
      esiIp: '',
      joiningDate: '',
      annualCtc: '',
      medicalInsurance: 0,
      employerPfDeduction: 0,
      otherPerks: 0,
      employeePfPercentage: '',
      basicPay: '',
      da: 0,
      hra: 0,
      fixedAllowance: 0,
      medicalAllowance: 0,
      conveyance: 0,
      fba: 0,
      otherAllowances: 0,
    },
  });

  const selectedDepartment = watch('department');
  const designations = DEPARTMENT_DESIGNATIONS[selectedDepartment] || [];
  const joiningDate = watch('joiningDate');
  const annualCtc = watch('annualCtc');
  const medicalInsurance = watch('medicalInsurance');
  const employerPfDeduction = watch('employerPfDeduction');
  const otherPerks = watch('otherPerks');
  const employeePfPercentage = watch('employeePfPercentage');
  const salaryBreakdown = getMonthlySalaryBreakdownFromAnnualCtc(annualCtc, {
    medicalInsurance,
    employerPfDeduction,
    otherPerks,
  });
  const monthlyEmployeePf = getMonthlyEmployeePfDeduction(
    salaryBreakdown?.basicPay,
    employeePfPercentage,
  );
  const monthlyInHandSalary = salaryBreakdown
    ? packageSalaryFields.reduce(
        (total, { name }) => total + Number(salaryBreakdown[name] || 0),
        0,
      ) - (monthlyEmployeePf || 0)
    : null;

  useEffect(() => {
    packageSalaryFields.forEach(({ name }) => {
      setValue(name, salaryBreakdown ? salaryBreakdown[name] : '', {
        shouldDirty: true,
        shouldValidate: true,
      });
    });
  }, [salaryBreakdown?.basicPay, salaryBreakdown?.hra, salaryBreakdown?.fixedAllowance,
    salaryBreakdown?.conveyance, salaryBreakdown?.medicalAllowance, setValue]);

  useEffect(() => {
    let active = true;
    setValue('employeeId', '');
    if (!selectedDepartment || !joiningDate) return () => { active = false; };

    getNextEmployeeId(selectedDepartment, joiningDate)
      .then((id) => {
        if (active) setValue('employeeId', id);
      })
      .catch((error) => {
        if (active) {
          addToast(error.message || 'Could not generate the employee ID', 'error');
        }
      });

    return () => { active = false; };
  }, [addToast, getNextEmployeeId, joiningDate, selectedDepartment, setValue]);

  const onSubmit = async (data) => {
    setSubmitting(true);
    try {
      const createdEmployee = await addEmployee({
        ...data,
        profileComplete: false,
        email: '',
        annualCtc: Number(data.annualCtc),
        medicalInsurance: Number(data.medicalInsurance || 0),
        employerPfDeduction: Number(data.employerPfDeduction || 0),
        otherPerks: Number(data.otherPerks || 0),
        employeePfPercentage: data.employeePfPercentage === ''
          ? null
          : Number(data.employeePfPercentage),
        basicPay: Number(data.basicPay),
        da: Number(data.da || 0),
        hra: Number(data.hra || 0),
        fixedAllowance: Number(data.fixedAllowance || 0),
        medicalAllowance: Number(data.medicalAllowance || 0),
        conveyance: Number(data.conveyance || 0),
        fba: Number(data.fba || 0),
        otherAllowances: Number(data.otherAllowances || 0),
      });
      addToast(`Employee account created. Login ID: ${createdEmployee.employeeId}; initial password: mobile number.`, 'success');
      navigate(ROUTES.EMPLOYEES);
    } catch (error) {
      addToast(error.message || 'Failed to create employee account', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <Card title="Basic Information">
        <p className="text-sm text-text-secondary mb-4">
          The employee will complete their personal, identity, bank, and address details after their first sign-in.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Input label="Employee ID (Login ID)" placeholder="Select department and joining date" {...register('employeeId')} readOnly disabled />
          <Input label="Full Name" required error={errors.fullName?.message} {...register('fullName', { required: 'Full name is required' })} />
          <Input label="Mobile Number (Initial Password)" required error={errors.mobile?.message} {...register('mobile', { required: 'Mobile is required', validate: (v) => validatePhone(v) || 'Enter valid 10-digit mobile number' })} />
          <Select label="Department" required error={errors.department?.message} options={DEPARTMENTS} {...register('department', { required: 'Department is required', onChange: () => setValue('designation', '') })} />
          <Select label="Designation" required error={errors.designation?.message} options={designations} {...register('designation', { required: 'Designation is required' })} />
          <Select label="Grade" required error={errors.grade?.message} options={GRADES} {...register('grade', { required: 'Grade is required' })} />
          <Input label="Joining Date" type="date" required error={errors.joiningDate?.message} {...register('joiningDate', { required: 'Joining date is required' })} />
          <Select label="Employee Type" required error={errors.employmentType?.message} options={EMPLOYMENT_TYPES} {...register('employmentType', { required: 'Employee type is required' })} />
          <Select label="Status" required options={EMPLOYEE_STATUS} {...register('status', { required: 'Status is required' })} />
        </div>
      </Card>

      <Card title="Salary Details">
        <div className="mb-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Input label="Location" {...register('location')} />
          <Input label="Provident Fund No." {...register('providentFundNumber')} />
          <Input label="UAN" {...register('uan')} />
          <Input label="ESIC IP" {...register('esiIp')} />
        </div>
        <fieldset className="mb-4">
          <legend className="mb-2 text-sm font-medium text-primary">Organization</legend>
          <div className="flex flex-wrap gap-6">
            {['WinRender Systems', 'Enviro Systems'].map((organization) => (
              <label key={organization} className="flex items-center gap-2 text-sm text-text">
                <input
                  type="radio"
                  value={organization}
                  className="accent-primary"
                  {...register('organization', { required: 'Organization is required' })}
                />
                {organization}
              </label>
            ))}
          </div>
          {errors.organization && (
            <p className="mt-1 text-xs text-danger">{errors.organization.message}</p>
          )}
        </fieldset>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Input
            label="Annual CTC (₹)"
            type="number"
            min="0.01"
            max="9999999999.99"
            step="0.01"
            placeholder="e.g. 600000"
            required
            error={errors.annualCtc?.message}
            {...register('annualCtc', {
              required: 'Annual CTC is required',
              validate: (value) => getMonthlySalaryBreakdownFromAnnualCtc(value, {
                medicalInsurance,
                employerPfDeduction,
                otherPerks,
              })
                ? true
                : 'CTC must be greater than the annual benefits',
            })}
          />
          <Input label="Medical Insurance (Annual ₹)" type="number" min="0" step="0.01" {...register('medicalInsurance')} />
          <Input label="Employer PF Deduction (Annual ₹)" type="number" min="0" step="0.01" {...register('employerPfDeduction')} />
          <Input label="Other Perks (Annual ₹)" type="number" min="0" step="0.01" {...register('otherPerks')} />
        </div>

        <div className="mt-4 rounded-lg bg-primary-light p-4">
          <p className="text-sm text-text-secondary">Annual salary available for monthly breakup</p>
          <p className="mt-1 text-lg font-bold text-primary">
            {salaryBreakdown ? formatCurrency(salaryBreakdown.remainingAnnualCtc) : 'Enter a valid CTC and benefits'}
          </p>
        </div>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Input
            label="Employee PF Deduction (%)"
            type="number"
            min="0"
            max="100"
            step="0.01"
            error={errors.employeePfPercentage?.message}
            {...register('employeePfPercentage', {
              min: { value: 0, message: 'Percentage cannot be negative' },
              max: { value: 100, message: 'Percentage cannot exceed 100' },
            })}
          />
          <Input
            label="Monthly Employee PF Deduction (₹)"
            type="number"
            value={monthlyEmployeePf ?? ''}
            readOnly
          />
        </div>

        <p className="mt-5 mb-3 text-sm font-medium text-primary">Monthly Salary Breakup</p>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {packageSalaryFields.map(({ name, label }) => (
            <Input
              key={name}
              label={label}
              type="number"
              min="0"
              readOnly
              error={errors[name]?.message}
              {...register(name, name === 'basicPay'
                ? {
                  required: 'Basic pay is required',
                  min: { value: 1, message: 'Must be greater than 0' },
                }
                : {})}
            />
          ))}
        </div>
        <div className="mt-4 rounded-lg bg-primary-light p-4">
          <p className="text-sm text-text-secondary">Estimated Monthly In-Hand Salary</p>
          <p className="mt-1 text-lg font-bold text-primary">
            {monthlyInHandSalary === null
              ? 'Enter a valid CTC and benefits'
              : formatCurrency(monthlyInHandSalary)}
          </p>
        </div>
      </Card>

      <div className="flex justify-end gap-3">
        <Button type="button" variant="secondary" onClick={onCancel || (() => navigate(ROUTES.EMPLOYEES))}>Cancel</Button>
        <Button type="submit" loading={submitting}>Create Employee Account</Button>
      </div>
    </form>
  );
};

const FullEmployeeForm = ({ editData = null, onCancel }) => {
  const { getNextEmployeeId, addEmployee, updateEmployee } = useEmployeeContext();
  const { addToast } = useToastContext();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [photo, setPhoto] = useState(editData?.photo || null);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm({
    defaultValues: editData || {
      gender: '', bloodGroup: '', department: '', designation: '', grade: '',
      employmentType: '', status: 'Active', organization: 'WinRender Systems', country: 'India',
      basicPay: '', hra: '', da: '', medicalAllowance: '', fixedAllowance: '', conveyance: '', fba: '', otherAllowances: '',
    },
  });

  const selectedDepartment = watch('department');
  const designations = DEPARTMENT_DESIGNATIONS[selectedDepartment] || [];
  const joiningDate = watch('joiningDate');

  useEffect(() => {
    let active = true;
    if (editData) return () => { active = false; };
    setValue('employeeId', '');
    if (!selectedDepartment || !joiningDate) return () => { active = false; };

    getNextEmployeeId(selectedDepartment, joiningDate)
      .then((id) => {
        if (active) setValue('employeeId', id);
      })
      .catch((error) => {
        if (active) {
          addToast(error.message || 'Could not generate the employee ID', 'error');
        }
      });

    return () => { active = false; };
  }, [addToast, editData, getNextEmployeeId, joiningDate, selectedDepartment, setValue]);

  const onSubmit = async (data) => {
    setSubmitting(true);
    try {
      const payload = {
        ...data,
        photo,
        basicPay: Number(data.basicPay),
        hra: Number(data.hra || 0),
        da: Number(data.da || 0),
        medicalAllowance: Number(data.medicalAllowance || 0),
        fixedAllowance: Number(data.fixedAllowance || 0),
        conveyance: Number(data.conveyance || 0),
        fba: Number(data.fba || 0),
        otherAllowances: Number(data.otherAllowances || 0),
      };
      if (editData) {
        await updateEmployee(editData.id, payload);
        addToast('Employee updated successfully!', 'success');
      } else {
        await addEmployee(payload);
        addToast('Employee registered successfully!', 'success');
      }
      navigate(ROUTES.EMPLOYEES);
    } catch {
      addToast('Something went wrong. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    if (editData) {
      reset(editData);
      setPhoto(editData.photo);
    } else {
      reset();
      setPhoto(null);
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {editData && (
        <p className="text-sm text-text-secondary">
          Employee-entered profile details are read-only here. Administrators can update employment, salary, and bank details.
        </p>
      )}
      <Card title="Personal Information">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Input label="Employee ID" {...register('employeeId')} readOnly disabled />
          <Input label="Full Name" required error={errors.fullName?.message} {...register('fullName', { required: 'Full name is required' })} />
          <Input label="Father Name" required error={errors.fatherName?.message} {...register('fatherName', { required: 'Father name is required' })} disabled={Boolean(editData)} />
          <Input label="Mother Name" required error={errors.motherName?.message} {...register('motherName', { required: 'Mother name is required' })} disabled={Boolean(editData)} />
          <Select label="Gender" required error={errors.gender?.message} options={GENDERS} {...register('gender', { required: 'Gender is required' })} disabled={Boolean(editData)} />
          <Input label="Date of Birth" type="date" required error={errors.dateOfBirth?.message} {...register('dateOfBirth', { required: 'Date of birth is required' })} disabled={Boolean(editData)} />
          <Select label="Blood Group" options={BLOOD_GROUPS} {...register('bloodGroup')} disabled={Boolean(editData)} />
          <Input label="Mobile Number" required error={errors.mobile?.message} {...register('mobile', { required: 'Mobile is required', validate: (v) => validatePhone(v) || 'Enter valid 10-digit mobile number' })} disabled={Boolean(editData)} />
          <Input label="Email Address" required error={errors.email?.message} {...register('email', { required: 'Email is required', validate: (v) => validateEmail(v) || 'Enter valid email' })} disabled={Boolean(editData)} />
        </div>
      </Card>

      <Card title="Address Information">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <TextArea label="Current Address" required containerClassName="md:col-span-2" error={errors.currentAddress?.message} {...register('currentAddress', { required: 'Current address is required' })} disabled={Boolean(editData)} />
          <TextArea label="Permanent Address" required containerClassName="md:col-span-2" error={errors.permanentAddress?.message} {...register('permanentAddress', { required: 'Permanent address is required' })} disabled={Boolean(editData)} />
          <Input label="City" required error={errors.city?.message} {...register('city', { required: 'City is required' })} disabled={Boolean(editData)} />
          <Select label="State" required error={errors.state?.message} options={INDIAN_STATES} {...register('state', { required: 'State is required' })} disabled={Boolean(editData)} />
          <Select label="Country" required options={COUNTRIES} {...register('country')} disabled={Boolean(editData)} />
          <Input label="PIN Code" required error={errors.pinCode?.message} {...register('pinCode', { required: 'PIN code is required', validate: (v) => validatePIN(v) || 'Enter valid 6-digit PIN' })} disabled={Boolean(editData)} />
        </div>
      </Card>

      <Card title="Employment Information">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Select label="Department" required error={errors.department?.message} options={DEPARTMENTS} {...register('department', { required: 'Department is required', onChange: () => setValue('designation', '') })} />
          <Select label="Designation" required error={errors.designation?.message} options={designations} {...register('designation', { required: 'Designation is required' })} />
          <Select label="Grade" required error={errors.grade?.message} options={GRADES} {...register('grade', { required: 'Grade is required' })} />
          <Input label="Joining Date" type="date" required error={errors.joiningDate?.message} {...register('joiningDate', { required: 'Joining date is required' })} />
          <Select label="Employment Type" required error={errors.employmentType?.message} options={EMPLOYMENT_TYPES} {...register('employmentType', { required: 'Employment type is required' })} />
          <Select label="Status" required options={EMPLOYEE_STATUS} {...register('status', { required: 'Status is required' })} />
        </div>
      </Card>

      <Card title="Salary Information">
        <fieldset className="mb-4">
          <legend className="mb-2 text-sm font-medium text-primary">Organization</legend>
          <div className="flex flex-wrap gap-6">
            {['WinRender Systems', 'Enviro Systems'].map((organization) => (
              <label key={organization} className="flex items-center gap-2 text-sm text-text">
                <input
                  type="radio"
                  value={organization}
                  className="accent-primary"
                  {...register('organization', { required: 'Organization is required' })}
                />
                {organization}
              </label>
            ))}
          </div>
          {errors.organization && (
            <p className="mt-1 text-xs text-danger">{errors.organization.message}</p>
          )}
        </fieldset>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Input label="Basic Pay" type="number" required error={errors.basicPay?.message} {...register('basicPay', { required: 'Basic pay is required', min: { value: 1, message: 'Must be greater than 0' } })} />
          <Input label="Dearness Allowance (DA)" type="number" {...register('da')} />
          <Input label="House Rent Allowance (H.R.A.)" type="number" {...register('hra')} />
          <Input label="Fixed Allowance" type="number" {...register('fixedAllowance')} />
          <Input label="Medical Allowance" type="number" {...register('medicalAllowance')} />
          <Input label="Conveyance" type="number" {...register('conveyance')} />
          <Input label="F.B.A." type="number" {...register('fba')} />
          <Input label="Other Allowances" type="number" {...register('otherAllowances')} />
        </div>
      </Card>

      <Card title="Bank & Identity Information">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <Input label="PAN Number" required error={errors.panNumber?.message} {...register('panNumber', { required: 'PAN is required', validate: (v) => validatePAN(v) || 'Enter valid PAN (e.g. ABCDE1234F)' })} disabled={Boolean(editData)} />
          <Input label="Aadhar Number" required error={errors.aadharNumber?.message} {...register('aadharNumber', { required: 'Aadhar is required', validate: (v) => validateAadhar(v) || 'Enter valid 12-digit Aadhar' })} disabled={Boolean(editData)} />
          <Input label="Bank Name" required error={errors.bankName?.message} {...register('bankName', { required: 'Bank name is required' })} />
          <Input label="Account Number" required error={errors.accountNumber?.message} {...register('accountNumber', { required: 'Account number is required' })} />
          <Input label="IFSC Code" required error={errors.ifscCode?.message} {...register('ifscCode', { required: 'IFSC is required', validate: (v) => validateIFSC(v) || 'Enter valid IFSC code' })} />
          <Input label="Location" {...register('location')} />
          <Input label="Provident Fund No." {...register('providentFundNumber')} />
          <Input label="UAN" {...register('uan')} />
          <Input label="ESIC IP" {...register('esiIp')} />
        </div>
      </Card>

      <Card title="Emergency Contact">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Input label="Emergency Contact Name" required error={errors.emergencyContactName?.message} {...register('emergencyContactName', { required: 'Emergency contact name is required' })} disabled={Boolean(editData)} />
          <Input label="Emergency Contact Number" required error={errors.emergencyContactNumber?.message} {...register('emergencyContactNumber', { required: 'Emergency contact number is required', validate: (v) => validatePhone(v) || 'Enter valid 10-digit number' })} disabled={Boolean(editData)} />
        </div>
      </Card>

      <Card title="Additional Information">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {editData ? (
            <div className="flex flex-col gap-1">
              <p className="text-sm font-medium text-primary">Employee Photograph</p>
              {photo ? (
                <img src={photo} alt="Employee" className="w-24 h-24 object-cover rounded-lg" />
              ) : (
                <p className="text-sm text-text-secondary">No photograph provided</p>
              )}
            </div>
          ) : (
            <FileUpload label="Employee Photograph" value={photo} onChange={setPhoto} />
          )}
          <TextArea label="Remarks" {...register('remarks')} disabled={Boolean(editData)} />
        </div>
      </Card>

      <div className="flex flex-wrap gap-3 justify-end">
        <Button type="button" variant="secondary" onClick={onCancel || (() => navigate(ROUTES.EMPLOYEES))}>
          Cancel
        </Button>
        <Button type="button" variant="outline" onClick={handleReset}>
          Reset
        </Button>
        <Button type="submit" loading={submitting}>
          {editData ? 'Update Employee' : 'Save Employee'}
        </Button>
      </div>
    </form>
  );
};

const EmployeeForm = ({ editData = null, onCancel }) =>
  editData ? <FullEmployeeForm editData={editData} onCancel={onCancel} /> : <QuickEmployeeForm onCancel={onCancel} />;

export default EmployeeForm;
