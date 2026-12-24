import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { useToastContext } from '../../context/ToastContext';
import { useAuthContext } from '../../context/AuthContext';
import { ROUTES } from '../../constants/routes';
import Card from '../../components/ui/Card';
import Input from '../../components/ui/Input';
import Button from '../../components/ui/Button';

const passwordPattern = /^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,}$/;

const ChangePassword = () => {
  const { changePassword, user } = useAuthContext();
  const { addToast } = useToastContext();
  const navigate = useNavigate();
  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm();
  const newPassword = watch('newPassword');

  const onSubmit = async ({ oldPassword, newPassword: nextPassword }) => {
    const result = await changePassword(oldPassword, nextPassword);
    if (result.success) {
      addToast('Password updated. Welcome to the employee portal.', 'success');
      reset();
      if (user?.mustChangePassword) {
        navigate(ROUTES.DASHBOARD, { replace: true });
      }
    } else {
      addToast(result.message || 'Could not update password', 'error');
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-text">
          {user?.mustChangePassword ? 'Set a New Password' : 'Change Password'}
        </h1>
        <p className="text-text-secondary text-sm mt-1">
          {user?.mustChangePassword
            ? 'Your temporary mobile-number password must be replaced before continuing.'
            : 'Update your account password.'}
        </p>
      </div>
      <Card title="Change Password">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input label="Current Password" type="password" required error={errors.oldPassword?.message} {...register('oldPassword', { required: 'Current password is required' })} />
          <Input label="New Password" type="password" required error={errors.newPassword?.message} {...register('newPassword', { required: 'New password is required', pattern: { value: passwordPattern, message: 'Use at least 6 characters with an uppercase letter, a number, and a special character' } })} />
          <Input label="Confirm New Password" type="password" required error={errors.confirmPassword?.message} {...register('confirmPassword', { required: 'Please confirm your new password', validate: (value) => value === newPassword || 'Passwords do not match' })} />
          <p className="text-xs text-text-secondary">At least 6 characters, including one uppercase letter, one number, and one special character.</p>
          <Button type="submit" loading={isSubmitting}>Set New Password</Button>
        </form>
      </Card>
    </div>
  );
};

export default ChangePassword;
