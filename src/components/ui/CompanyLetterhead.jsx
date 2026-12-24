import { useCompanyContext } from "../../context/CompanyContext";
import CompanyLogo from "../ui/CompanyLogo";

/** Official letterhead block — salary slips & printable documents */
const CompanyLetterhead = () => {
  const { companyInfo } = useCompanyContext();

  return (
  <div className="border-b-2 border-primary pb-4 mb-4">
    <div className="flex items-start justify-between gap-4">
      <div className="flex items-center gap-4 min-w-0">
        <CompanyLogo
          variant="icon"
          boxed
          boxClassName="w-25 h-25"
          className="w-25 h-auto"
        />
        <div className="min-w-0">
          <h2 className="text-3xl font-bold text-primary leading-tight">
            {companyInfo.name}
          </h2>
          <div className="text-[11px] text-text-secondary mt-1">
            <div>{companyInfo.website}</div>

            <div>{companyInfo.email}</div>
          </div>
        </div>
      </div>
    </div>

    <div
      className="mt-3 pt-3 border-t space-y-1"
      style={{ borderTopColor: 'rgba(229, 231, 235, 0.6)' }}
    >
      <p className="text-[10px] text-text-secondary leading-relaxed">
        {companyInfo.registeredOffice}
      </p>
      <p className="text-[10px] text-text-secondary leading-relaxed">
        {companyInfo.manufacturingUnit}
      </p>
    </div>
  </div>
  );
};

export default CompanyLetterhead;
