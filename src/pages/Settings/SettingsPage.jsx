import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { motion } from "framer-motion";
import { useCompanyContext } from "../../context/CompanyContext";
import { useAuthContext } from "../../context/AuthContext";
import { useToastContext } from "../../context/ToastContext";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import TextArea from "../../components/ui/TextArea";
import Button from "../../components/ui/Button";

const SettingsPage = () => {
  const { companyInfo, updateCompany } = useCompanyContext();
  const { changePassword } = useAuthContext();
  const { addToast } = useToastContext();
  const [savingCompany, setSavingCompany] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  const {
    register: registerCompany,
    handleSubmit: handleCompanySubmit,
    reset: resetCompanyForm,
    formState: { errors: companyErrors },
  } = useForm({
    defaultValues: {
      name: "",
      email: "",
      website: "",
      phones: "",
      registeredOffice: "",
      manufacturingUnit: "",
    },
  });

  useEffect(() => {
    if (companyInfo) {
      resetCompanyForm({
        name: companyInfo.name || "",
        email: companyInfo.email || "",
        website: companyInfo.website || "",
        phones: Array.isArray(companyInfo.phones)
          ? companyInfo.phones.join(", ")
          : companyInfo.phones || "",
        registeredOffice: companyInfo.registeredOffice || "",
        manufacturingUnit: companyInfo.manufacturingUnit || "",
      });
    }
  }, [companyInfo, resetCompanyForm]);

  const {
    register: registerPassword,
    handleSubmit: handlePasswordSubmit,
    watch,
    reset: resetPasswordForm,
    formState: { errors: passwordErrors },
  } = useForm({
    defaultValues: { oldPassword: "", newPassword: "", confirmPassword: "" },
  });

  const newPassword = watch("newPassword");

  const onSaveCompany = async (data) => {
    setSavingCompany(true);

    try {
      await updateCompany(data);

      addToast("Company information updated successfully", "success");
    } catch (err) {
      addToast("Failed to update company information", "error");
    } finally {
      setSavingCompany(false);
    }
  };

  const onChangePassword = async (data) => {
    setChangingPassword(true);
    try {
      const result = await changePassword(data.oldPassword, data.newPassword);
      if (result.success) {
        addToast("Password changed successfully", "success");
        resetPasswordForm();
      } else {
        addToast(result.message || "Failed to change password", "error");
      }
    } catch {
      addToast("Failed to change password", "error");
    } finally {
      setChangingPassword(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
    >
      <div>
        <h1 className="text-2xl font-bold text-text">Settings</h1>
        <p className="text-text-secondary text-sm mt-1">
          Manage company addresses and admin account settings
        </p>
      </div>

      <Card
        title="Company Information"
        subtitle="Update company information used throughout the application."
      >
        <form
          onSubmit={handleCompanySubmit(onSaveCompany)}
          className="space-y-5 max-w-4xl"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Company Name"
              required
              error={companyErrors.name?.message}
              {...registerCompany("name", {
                required: "Company name is required",
              })}
            />

            <Input label="Email" type="email" {...registerCompany("email")} />

            <Input label="Website" {...registerCompany("website")} />

            <Input label="Phone Number" {...registerCompany("phones")} />
          </div>

          <TextArea
            label="Registered Office Address"
            rows={3}
            required
            error={companyErrors.registeredOffice?.message}
            {...registerCompany("registeredOffice", {
              required: "Registered office is required",
            })}
          />

          <TextArea
            label="Manufacturing Unit Address"
            rows={3}
            required
            error={companyErrors.manufacturingUnit?.message}
            {...registerCompany("manufacturingUnit", {
              required: "Manufacturing unit is required",
            })}
          />

          <Button type="submit" loading={savingCompany}>
            Save Company Information
          </Button>
        </form>
      </Card>

      <Card
        title="Change Admin Password"
        subtitle="Update the login password for the admin account"
      >
        <form
          onSubmit={handlePasswordSubmit(onChangePassword)}
          className="space-y-4 max-w-md"
        >
          <Input
            label="Current Password"
            type="password"
            required
            autoComplete="current-password"
            error={passwordErrors.oldPassword?.message}
            {...registerPassword("oldPassword", {
              required: "Current password is required",
            })}
          />
          <Input
            label="New Password"
            type="password"
            required
            autoComplete="new-password"
            error={passwordErrors.newPassword?.message}
            {...registerPassword("newPassword", {
              required: "New password is required",
              minLength: {
                value: 6,
                message: "Password must be at least 6 characters",
              },
            })}
          />
          <Input
            label="Confirm New Password"
            type="password"
            required
            autoComplete="new-password"
            error={passwordErrors.confirmPassword?.message}
            {...registerPassword("confirmPassword", {
              required: "Please confirm your new password",
              validate: (value) =>
                value === newPassword || "Passwords do not match",
            })}
          />
          <Button type="submit" loading={changingPassword}>
            Update Password
          </Button>
        </form>
      </Card>
    </motion.div>
  );
};

export default SettingsPage;
