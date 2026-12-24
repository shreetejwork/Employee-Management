import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useAuthContext } from '../../context/AuthContext';
import { useToastContext } from '../../context/ToastContext';
import { authService } from '../../services/authService';
import {
  BLOOD_GROUPS, COUNTRIES, GENDERS, INDIAN_STATES,
} from '../../constants/formOptions';
import {
  validateAadhar, validateEmail, validateIFSC, validatePAN, validatePhone, validatePIN,
} from '../../utils/validators';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Select from '../../components/ui/Select';
import TextArea from '../../components/ui/TextArea';
import FileUpload from '../../components/ui/FileUpload';
import Button from '../../components/ui/Button';
import { Link } from 'react-router-dom';

const CompleteProfile = () => {
  const { user, updateProfile } = useAuthContext();
  const { addToast } = useToastContext();
  const [employee, setEmployee] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({ defaultValues: { country: 'India' } });

  useEffect(() => {
    authService.getProfile()
      .then((data) => {
        setEmployee(data);
        setPhoto(data.photo || null);
        reset({
          ...data,
          dateOfBirth: data.dateOfBirth ? String(data.dateOfBirth).slice(0, 10) : '',
          country: data.country || 'India',
        });
      })
      .catch((error) => addToast(error.message || 'Could not load your profile', 'error'))
      .finally(() => setLoading(false));
  }, [addToast, reset]);

  const onSubmit = async (data) => {
    setSaving(true);
    try {
      const updated = await updateProfile({ ...data, photo });
      setEmployee(updated);
      addToast(employee.profileComplete ? 'Profile updated successfully' : 'Profile completed successfully', 'success');
    } catch (error) {
      addToast(error.message || 'Could not save your profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  const bankDetailsLocked = [
    employee?.bankName,
    employee?.accountNumber,
    employee?.ifscCode,
  ].some((value) => String(value || '').trim());

  if (loading) return <p className="text-text-secondary">Loading your profile...</p>;
  if (!employee) return <p className="text-danger">Your employee profile could not be loaded. Please refresh or contact your administrator.</p>;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text">{employee.profileComplete ? 'My Profile' : 'Complete Your Profile'}</h1>
        <p className="text-text-secondary text-sm mt-1">
          {employee.profileComplete
            ? 'Update your personal details and contact information. Administrator-provided work and salary details are read-only.'
            : 'Complete the remaining details before using the employee portal. Admin-provided work and salary details are read-only.'}
        </p>
      </div>

      <Card title="Administrator-Provided Details">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
          {[
            ['Employee ID', employee.employeeId],
            ['Name', employee.fullName],
            ['Department', employee.department],
            ['Designation', employee.designation],
            ['Grade', employee.grade],
            ['Joining Date', employee.joiningDate],
            ['Employee Type', employee.employmentType],
            ['Basic Pay', employee.basicPay],
            ['DA', employee.da],
            ['HRA', employee.hra],
            ['Fixed Allowance', employee.fixedAllowance],
            ['Medical Allowance', employee.medicalAllowance],
            ['Conveyance', employee.conveyance],
            ['Other Allowances', employee.otherAllowances],
          ].map(([label, value]) => (
            <div key={label}>
              <p className="text-xs text-text-secondary">{label}</p>
              <p className="font-medium">{value || '-'}</p>
            </div>
          ))}
          <p className="col-span-full text-xs text-text-secondary">
            Signed-in user: {user?.username}. These administrator-provided values cannot be changed here.
          </p>
        </div>
      </Card>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <Card title="Personal Information">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <Input label="Father Name" required error={errors.fatherName?.message} {...register('fatherName', { required: 'Father name is required' })} />
              <Input label="Mother Name" required error={errors.motherName?.message} {...register('motherName', { required: 'Mother name is required' })} />
              <Select label="Gender" required options={GENDERS} error={errors.gender?.message} {...register('gender', { required: 'Gender is required' })} />
              <Input label="Date of Birth" type="date" required error={errors.dateOfBirth?.message} {...register('dateOfBirth', { required: 'Date of birth is required' })} />
              <Select label="Blood Group" options={BLOOD_GROUPS} {...register('bloodGroup')} />
              <Input label="Mobile Number" required error={errors.mobile?.message} {...register('mobile', { required: 'Mobile is required', validate: (value) => validatePhone(value) || 'Enter valid 10-digit mobile number' })} />
              <Input label="Email Address" type="email" required error={errors.email?.message} {...register('email', { required: 'Email is required', validate: (value) => validateEmail(value) || 'Enter a valid email address' })} />
            </div>
          </Card>

          <Card title="Address Information">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <TextArea label="Current Address" required containerClassName="md:col-span-2" error={errors.currentAddress?.message} {...register('currentAddress', { required: 'Current address is required' })} />
              <TextArea label="Permanent Address" required containerClassName="md:col-span-2" error={errors.permanentAddress?.message} {...register('permanentAddress', { required: 'Permanent address is required' })} />
              <Input label="City" required error={errors.city?.message} {...register('city', { required: 'City is required' })} />
              <Select label="State" required options={INDIAN_STATES} error={errors.state?.message} {...register('state', { required: 'State is required' })} />
              <Select label="Country" required options={COUNTRIES} {...register('country', { required: 'Country is required' })} />
              <Input label="PIN Code" required error={errors.pinCode?.message} {...register('pinCode', { required: 'PIN code is required', validate: (value) => validatePIN(value) || 'Enter valid 6-digit PIN' })} />
            </div>
          </Card>

          <Card title="Bank & Identity Information">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <Input label="PAN Number" required error={errors.panNumber?.message} {...register('panNumber', { required: 'PAN is required', validate: (value) => validatePAN(value) || 'Enter valid PAN' })} />
              <Input label="Aadhar Number" required error={errors.aadharNumber?.message} {...register('aadharNumber', { required: 'Aadhar is required', validate: (value) => validateAadhar(value) || 'Enter valid 12-digit Aadhar' })} />
              {bankDetailsLocked ? (
                <div className="md:col-span-2 lg:col-span-3 space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {[
                      ['Bank Name', employee.bankName],
                      ['Account Number', employee.accountNumber],
                      ['IFSC Code', employee.ifscCode],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <p className="text-xs text-text-secondary">{label}</p>
                        <p className="font-medium">{value || '-'}</p>
                      </div>
                    ))}
                  </div>
                  <p className="text-xs text-text-secondary">
                    Bank details are locked after saving. Contact an administrator to change them.
                  </p>
                </div>
              ) : (
                <>
                  <Input label="Bank Name" required error={errors.bankName?.message} {...register('bankName', { required: 'Bank name is required' })} />
                  <Input label="Account Number" required error={errors.accountNumber?.message} {...register('accountNumber', { required: 'Account number is required' })} />
                  <Input label="IFSC Code" required error={errors.ifscCode?.message} {...register('ifscCode', { required: 'IFSC is required', validate: (value) => validateIFSC(value) || 'Enter valid IFSC code' })} />
                  <p className="md:col-span-2 lg:col-span-3 text-xs text-text-secondary">
                    After saving, bank details can only be changed by an administrator.
                  </p>
                </>
              )}
              <Input label="Emergency Contact Name" required error={errors.emergencyContactName?.message} {...register('emergencyContactName', { required: 'Emergency contact name is required' })} />
              <Input label="Emergency Contact Number" required error={errors.emergencyContactNumber?.message} {...register('emergencyContactNumber', { required: 'Emergency contact number is required', validate: (value) => validatePhone(value) || 'Enter valid 10-digit number' })} />
              <FileUpload label="Employee Photograph" value={photo} onChange={setPhoto} />
              <TextArea label="Remarks" {...register('remarks')} />
            </div>
          </Card>
          <div className="flex justify-end">
            <Button type="submit" loading={saving}>
              {employee.profileComplete ? 'Save Profile' : 'Save Profile and Continue'}
            </Button>
          </div>
          {employee.profileComplete && (
            <p className="text-sm text-right">
              <Link to="/change-password" className="text-primary font-medium hover:underline">Change your password</Link>
            </p>
          )}
      </form>
    </div>
  );
};

export default CompleteProfile;
