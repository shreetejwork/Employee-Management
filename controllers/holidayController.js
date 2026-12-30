import { HolidayModel } from '../models/holiday.js';

const isValidDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export const holidayController = {
  async getAll(req, res) {
    const year = Number(req.query.year || new Date().getFullYear());
    if (!Number.isInteger(year) || year < 1900) {
      return res.status(400).json({ success: false, message: 'Choose a valid year' });
    }
    try {
      const data = await HolidayModel.getByYear(
        year,
        req.user.role !== 'admin',
      );
      return res.status(200).json({ success: true, data });
    } catch (error) {
      console.error('Error fetching holidays:', error);
      return res.status(500).json({ success: false, message: 'Failed to fetch holidays' });
    }
  },

  async create(req, res) {
    const name = String(req.body.name || '').trim();
    const holidayDate = String(req.body.holidayDate || '').trim();
    if (!name || !isValidDate(holidayDate)) {
      return res.status(400).json({
        success: false,
        message: 'Event name and a valid holiday date are required',
      });
    }
    try {
      const year = Number(holidayDate.slice(0, 4));
      await HolidayModel.create({ name, holidayDate, year });
      const data = await HolidayModel.getByYear(year);
      return res.status(201).json({ success: true, data });
    } catch (error) {
      if (error.code === 'ER_DUP_ENTRY') {
        return res.status(400).json({ success: false, message: 'This event already exists for that date' });
      }
      console.error('Error creating holiday:', error);
      return res.status(500).json({ success: false, message: 'Failed to add holiday' });
    }
  },

  async publish(req, res) {
    const year = Number(req.body.year);
    if (!Number.isInteger(year) || year < 1900) {
      return res.status(400).json({ success: false, message: 'Choose a valid year' });
    }
    try {
      const holidays = await HolidayModel.getByYear(year);
      const missingDates = holidays.filter((holiday) => !holiday.holidayDate);
      if (missingDates.length) {
        return res.status(400).json({
          success: false,
          message: `Add dates for ${missingDates.length} remaining holiday${missingDates.length === 1 ? '' : 's'} before publishing`,
        });
      }
      await HolidayModel.publishYear(year);
      const data = await HolidayModel.getByYear(year);
      return res.status(200).json({ success: true, data });
    } catch (error) {
      console.error('Error publishing holidays:', error);
      return res.status(500).json({ success: false, message: 'Failed to publish holidays' });
    }
  },

  async update(req, res) {
    const id = String(req.params.id || '');
    const holidayDate = String(req.body.holidayDate || '').trim();
    const year = Number(req.body.year);
    if (!id || !isValidDate(holidayDate) || !Number.isInteger(year) || Number(holidayDate.slice(0, 4)) !== year) {
      return res.status(400).json({
        success: false,
        message: 'Choose a valid holiday date for the selected year',
      });
    }
    try {
      await HolidayModel.updateDate(id, holidayDate, year);
      const data = await HolidayModel.getByYear(year);
      return res.status(200).json({ success: true, data });
    } catch (error) {
      console.error('Error updating holiday:', error);
      return res.status(500).json({ success: false, message: 'Failed to save holiday date' });
    }
  },
};
