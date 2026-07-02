import { CompanyModel } from "../models/company.js";
import { normalizePhones } from "../utils/normalizePhones.js";

export const companyController = {
  async getInfo(req, res) {
    try {
      const companyInfo = await CompanyModel.getInfo();
      return res.status(200).json({ success: true, data: companyInfo });
    } catch (error) {
      console.error("Error fetching company details:", error);
      return res
        .status(500)
        .json({ success: false, message: "Failed to fetch company details" });
    }
  },

  async updateCompany(req, res) {
    const {
      name,
      shortName,
      tagline,
      website,
      email,
      phones,
      registeredOffice,
      manufacturingUnit,
    } = req.body;

    if (!name?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Company name is required",
      });
    }

    if (!registeredOffice?.trim() || !manufacturingUnit?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Registered office and manufacturing unit are required",
      });
    }

    try {
      const updatedCompany = await CompanyModel.updateCompany({
        name: name.trim(),
        shortName: shortName?.trim() || null,
        tagline: tagline?.trim() || null,
        website: website?.trim() || null,
        email: email?.trim() || null,
        phones: normalizePhones(phones),
        registeredOffice: registeredOffice.trim(),
        manufacturingUnit: manufacturingUnit.trim(),
      });

      return res.status(200).json({
        success: true,
        data: updatedCompany,
      });
    } catch (error) {
      console.error("Error updating company information:", error);

      return res.status(500).json({
        success: false,
        message: "Failed to update company information",
      });
    }
  },
};
