import pool from '../config/db.js';
import { randomUUID } from 'node:crypto';

export const HOLIDAY_TEMPLATE = [
  'Republic Day',
  'Dhulivandan (Holi)',
  'Gudi Padwa',
  'Maharashtra Day',
  'Independence Day',
  'Ganesh Chaturthi',
  'Anant Chaturdashi',
  'Vijaya-Dashmi (Dushera)',
  'Diwali',
  'Diwali',
  'Diwali',
  'Diwali',
];

export const HolidayModel = {
  async ensureTemplate(year) {
    const counts = new Map();
    for (const name of HOLIDAY_TEMPLATE) {
      counts.set(name, (counts.get(name) || 0) + 1);
    }
    for (const [name, expectedCount] of counts) {
      const [[{ count }]] = await pool.query(
        'SELECT COUNT(*) AS count FROM holidays WHERE name = ? AND year = ?',
        [name, Number(year)],
      );
      for (let index = Number(count); index < expectedCount; index++) {
        await pool.query(
          'INSERT INTO holidays (id, name, holidayDate, year, isPublished) VALUES (?, ?, NULL, ?, 0)',
          [randomUUID(), name, Number(year)],
        );
      }
    }
  },

  async getByYear(year, publishedOnly = false) {
    await this.ensureTemplate(year);
    const conditions = ['year = ?'];
    const params = [Number(year)];
    // Blank template rows belong to the selected year only through the template query.
    // Existing dated rows are filtered by year.
    if (publishedOnly) conditions.push('isPublished = 1');
    const [rows] = await pool.query(
      `SELECT id, name, DATE_FORMAT(holidayDate, '%Y-%m-%d') AS holidayDate, isPublished
       FROM holidays
       WHERE ${conditions.join(' AND ')}
       ORDER BY CASE name
         WHEN 'Republic Day' THEN 1
         WHEN 'Dhulivandan (Holi)' THEN 2
         WHEN 'Gudi Padwa' THEN 3
         WHEN 'Maharashtra Day' THEN 4
         WHEN 'Independence Day' THEN 5
         WHEN 'Ganesh Chaturthi' THEN 6
         WHEN 'Anant Chaturdashi' THEN 7
         WHEN 'Vijaya-Dashmi (Dushera)' THEN 8
         WHEN 'Diwali' THEN 9
         ELSE 10
       END, id`,
      params,
    );
    return rows.map((row) => ({
      ...row,
      holidayDate: row.holidayDate == null ? null : String(row.holidayDate).slice(0, 10),
    }));
  },

  async create({ name, holidayDate, year }) {
    await pool.query(
      'INSERT INTO holidays (id, name, holidayDate, year) VALUES (?, ?, ?, ?)',
      [randomUUID(), name.trim(), holidayDate, Number(year)],
    );
  },

  async updateDate(id, holidayDate, year) {
    await pool.query(
      'UPDATE holidays SET holidayDate = ?, year = ?, isPublished = 0 WHERE id = ?',
      [holidayDate, Number(year), id],
    );
  },

  async publishYear(year) {
    const [result] = await pool.query(
      'UPDATE holidays SET isPublished = 1 WHERE year = ? AND holidayDate IS NOT NULL',
      [Number(year)],
    );
    return result.affectedRows;
  },
};
