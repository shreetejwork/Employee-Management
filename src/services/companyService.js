import { api } from "../utils/api";
import { COMPANY } from "../constants/company";
import {
  normalizePhonesForApi,
  parsePhones,
} from "../utils/phones";

const withAssets = (info = {}) => ({
  name: info.name || COMPANY.name,
  shortName: info.shortName || COMPANY.shortName,
  tagline: info.tagline || COMPANY.tagline,
  website: info.website || COMPANY.website,
  email: info.email || COMPANY.email,
  phones: parsePhones(info.phones, COMPANY.phones),
  registeredOffice: info.registeredOffice || COMPANY.registeredOffice,
  manufacturingUnit: info.manufacturingUnit || COMPANY.manufacturingUnit,
  logoIcon: COMPANY.logoIcon,
  logoFull: COMPANY.logoFull,
  appTitle: COMPANY.appTitle,
  appSubtitle: COMPANY.appSubtitle,
});

export const companyService = {
  async getCompanyInfo() {
    const res = await api.get("/company");
    if (res.success && res.data) {
      return withAssets(res.data);
    }
    return withAssets();
  },

  async updateAddresses(registeredOffice, manufacturingUnit) {
    const res = await api.put("/company/addresses", {
      registeredOffice,
      manufacturingUnit,
    });
    return {
      registeredOffice: res.data.registeredOffice,
      manufacturingUnit: res.data.manufacturingUnit,
    };
  },

  async updateCompany(companyData) {
    const payload = {
      name: companyData.name,
      shortName: companyData.shortName,
      tagline: companyData.tagline,
      email: companyData.email,
      website: companyData.website,
      phones: normalizePhonesForApi(companyData.phones),
      registeredOffice: companyData.registeredOffice,
      manufacturingUnit: companyData.manufacturingUnit,
    };

    const res = await api.put("/company", payload);

    if (res.success && res.data) {
      return withAssets(res.data);
    }

    return withAssets(payload);
  },
};
