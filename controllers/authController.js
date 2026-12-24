import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import dotenv from 'dotenv';
import { UserModel } from '../models/user.js';
import pool from '../config/db.js';
import { EmployeeModel } from '../models/employee.js';
import { normalizePhones } from '../utils/normalizePhones.js';

dotenv.config();

export const authController = {
  async login(req, res) {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ success: false, message: 'Username and password are required' });
    }

    try {
      const user = await UserModel.getByUsername(username);
      if (!user) {
        return res.status(401).json({ success: false, message: 'Invalid username or password' });
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        return res.status(401).json({ success: false, message: 'Invalid username or password' });
      }

      const employee = user.employee_id
        ? await EmployeeModel.getById(user.employee_id)
        : null;
      if (user.role === 'employee' && (!employee || employee.status !== 'Active')) {
        return res.status(403).json({ success: false, message: 'This employee account is inactive' });
      }

      const profileComplete = user.role !== 'employee' || Boolean(employee.profileComplete);
      const mustChangePassword = Boolean(user.must_change_password);
      const token = jwt.sign({
        id: user.id,
        username: user.username,
        role: user.role,
        employee_id: user.employee_id,
        profileComplete,
        mustChangePassword,
      }, process.env.JWT_SECRET, {
        expiresIn: '24h',
      });

      return res.status(200).json({
        success: true,
        token,
        user: {
          id: user.id,
          username: user.username,
          role: user.role,
          name: user.name,
          employeeId: employee?.employeeId || null,
          profileComplete,
          mustChangePassword,
        }
      });
    } catch (error) {
      console.error('Login error:', error);
      return res.status(500).json({ success: false, message: 'Internal server error' });
    }
  },

  async getProfile(req, res) {
    if (req.user.role !== 'employee' || !req.user.employee_id) {
      return res.status(403).json({ success: false, message: 'Employee account required' });
    }
    try {
      const employee = await EmployeeModel.getById(req.user.employee_id);
      if (!employee) {
        return res.status(404).json({ success: false, message: 'Employee profile not found' });
      }
      return res.status(200).json({ success: true, data: employee });
    } catch (error) {
      console.error('Error fetching employee profile:', error);
      return res.status(500).json({ success: false, message: 'Failed to load employee profile' });
    }
  },

  async completeProfile(req, res) {
    if (req.user.role !== 'employee' || !req.user.employee_id) {
      return res.status(403).json({ success: false, message: 'Employee account required' });
    }

    let employee;
    try {
      employee = await EmployeeModel.getById(req.user.employee_id);
    } catch (error) {
      console.error('Error loading employee profile:', error);
      return res.status(500).json({ success: false, message: 'Failed to load employee profile' });
    }
    if (!employee) {
      return res.status(404).json({ success: false, message: 'Employee profile not found' });
    }

    const profileFields = [
      'fatherName', 'motherName', 'gender', 'dateOfBirth', 'bloodGroup',
      'currentAddress', 'permanentAddress', 'city', 'state', 'country', 'pinCode',
      'panNumber', 'aadharNumber', 'bankName', 'accountNumber', 'ifscCode',
      'emergencyContactName', 'emergencyContactNumber', 'photo', 'remarks',
    ];
    const bankFields = ['bankName', 'accountNumber', 'ifscCode'];
    const bankDetailsLocked = bankFields.some((field) =>
      String(employee[field] || '').trim(),
    );
    const changedBankField = bankDetailsLocked && bankFields.some(
      (field) =>
        Object.hasOwn(req.body, field) &&
        String(req.body[field] ?? '').trim() !== String(employee[field] ?? '').trim(),
    );
    if (changedBankField) {
      return res.status(403).json({
        success: false,
        message: 'Bank details can only be changed by an administrator',
      });
    }
    const editableProfileFields = bankDetailsLocked
      ? profileFields.filter((field) => !bankFields.includes(field))
      : profileFields;
    const contactFields = ['mobile', 'email'];
    const allowedFields = [...editableProfileFields, ...contactFields];
    const profileData = Object.fromEntries(
      allowedFields
        .filter((field) => Object.hasOwn(req.body, field))
        .map((field) => [field, req.body[field]]),
    );

    if (!employee.profileComplete) {
      const requiredFields = [
        ...editableProfileFields.filter((field) => !['bloodGroup', 'photo', 'remarks'].includes(field)),
        ...contactFields,
      ];
      const missing = requiredFields.filter((field) => !String(profileData[field] || '').trim());
      if (missing.length) {
        return res.status(400).json({
          success: false,
          message: `Complete all required profile fields: ${missing.join(', ')}`,
        });
      }
    }

    profileData.mobile = normalizePhones(profileData.mobile ?? employee.mobile);
    if (!/^[6-9]\d{9}$/.test(profileData.mobile)) {
      return res.status(400).json({ success: false, message: 'Enter a valid mobile number' });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profileData.email ?? employee.email)) {
      return res.status(400).json({ success: false, message: 'Enter a valid email address' });
    }
    const valuesToValidate = employee.profileComplete
      ? Object.keys(profileData)
      : editableProfileFields;
    const dateOfBirth = new Date(`${profileData.dateOfBirth}T00:00:00Z`);
    const validDateOfBirth =
      !valuesToValidate.includes('dateOfBirth') ||
      (Number.isFinite(dateOfBirth.getTime()) &&
        dateOfBirth.toISOString().slice(0, 10) === profileData.dateOfBirth);
    if (
      (valuesToValidate.includes('gender') && !['Male', 'Female', 'Other'].includes(profileData.gender)) ||
      (valuesToValidate.includes('fatherName') && !String(profileData.fatherName || '').trim()) ||
      (valuesToValidate.includes('motherName') && !String(profileData.motherName || '').trim()) ||
      (valuesToValidate.includes('currentAddress') && !String(profileData.currentAddress || '').trim()) ||
      (valuesToValidate.includes('permanentAddress') && !String(profileData.permanentAddress || '').trim()) ||
      (valuesToValidate.includes('city') && !String(profileData.city || '').trim()) ||
      (valuesToValidate.includes('state') && !String(profileData.state || '').trim()) ||
      (valuesToValidate.includes('country') && !String(profileData.country || '').trim()) ||
      (valuesToValidate.includes('bankName') && !String(profileData.bankName || '').trim()) ||
      (valuesToValidate.includes('accountNumber') && !String(profileData.accountNumber || '').trim()) ||
      (valuesToValidate.includes('emergencyContactName') && !String(profileData.emergencyContactName || '').trim()) ||
      (valuesToValidate.includes('panNumber') && !/^[A-Z]{5}\d{4}[A-Z]$/i.test(profileData.panNumber || '')) ||
      (valuesToValidate.includes('aadharNumber') && !/^\d{12}$/.test(profileData.aadharNumber || '')) ||
      (valuesToValidate.includes('ifscCode') && !/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(profileData.ifscCode || '')) ||
      (valuesToValidate.includes('pinCode') && !/^\d{6}$/.test(profileData.pinCode || '')) ||
      (valuesToValidate.includes('emergencyContactNumber') && !/^[6-9]\d{9}$/.test(profileData.emergencyContactNumber || '')) ||
      !validDateOfBirth
    ) {
      return res.status(400).json({
        success: false,
        message: 'Check required profile details and enter valid identity, contact, and date information',
      });
    }

    try {
      await EmployeeModel.updateSelfProfile(employee.id, profileData);
      const updatedEmployee = await EmployeeModel.getById(employee.id);
      return res.status(200).json({ success: true, data: updatedEmployee });
    } catch (error) {
      console.error('Error saving employee profile:', error);
      return res.status(500).json({ success: false, message: 'Failed to save employee profile' });
    }
  },

  async changePassword(req, res) {
    const { oldPassword, newPassword } = req.body;
    const userId = req.user.id;

    if (!oldPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Old and new passwords are required' });
    }
    if (!/^(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{6,}$/.test(newPassword)) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters and include an uppercase letter, a number, and a special character',
      });
    }

    try {
      const [rows] = await pool.query('SELECT * FROM users WHERE id = ?', [userId]);
      const user = rows[0];
      if (!user) {
        return res.status(404).json({ success: false, message: 'User not found' });
      }
      if (user.role === 'employee') {
        const employee = await EmployeeModel.getById(user.employee_id);
        if (!employee?.profileComplete) {
          return res.status(403).json({
            success: false,
            message: 'Complete your employee profile before changing your password',
          });
        }
      }

      const isMatch = await bcrypt.compare(oldPassword, user.password);
      if (!isMatch) {
        return res.status(400).json({ success: false, message: 'Current password is incorrect' });
      }

      const hashedNewPassword = await bcrypt.hash(newPassword, 10);
      await UserModel.updatePassword(userId, hashedNewPassword);

      return res.status(200).json({ success: true, message: 'Password changed successfully' });
    } catch (error) {
      console.error('Change password error:', error);
      return res.status(500).json({ success: false, message: 'Internal server error' });
    }
  }
};
