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

  async updateAddresses(req, res) {
    const { registeredOffice, manufacturingUnit } = req.body;
    if (!registeredOffice || !manufacturingUnit) {
      return res
        .status(400)
        .json({
          success: false,
          message: "Both registered office and manufacturing unit are required",
        });
    }

    try {
      await CompanyModel.updateAddresses(registeredOffice, manufacturingUnit);
      return res.status(200).json({
        success: true,
        data: { registeredOffice, manufacturingUnit },
      });
    } catch (error) {
      console.error("Error updating company addresses:", error);
      return res
        .status(500)
        .json({
          success: false,
          message: "Failed to update company addresses",
        });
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

    if (!name) {
      return res.status(400).json({
        success: false,
        message: "Company name is required",
      });
    }

    try {
      const updatedCompany = await CompanyModel.updateCompany({
        name,
        shortName,
        tagline,
        website,
        email,
        phones: normalizePhones(phones),
        registeredOffice,
        manufacturingUnit,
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
