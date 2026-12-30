import { useCompanyContext } from "../../context/CompanyContext";
import CompanyLogo from "../ui/CompanyLogo";
import salaryLogo from "../../assets/wrs-pdf-logo.png";

/** Official letterhead block — salary slips & printable documents */
const CompanyLetterhead = ({ compact = false, black = false }) => {
  const { companyInfo } = useCompanyContext();

  if (compact) {
    return (
      <div
        className="border-b-2"
        style={{ borderBottomColor: black ? '#000000' : undefined, paddingBottom: '8px', marginBottom: '8px' }}
      >
        <div className="flex items-center gap-3">
          <img
            src={salaryLogo}
            alt="WinRender Systems LLP"
            draggable={false}
            style={{ width: '168px', height: '56px', objectFit: 'contain', flexShrink: 0 }}
          />
          <div className="min-w-0 flex-1">
            <div className="text-right">
              <h2
                className="font-bold"
                style={{ color: black ? '#1A4DB5' : undefined, fontSize: '19px', lineHeight: '1.1' }}
              >
                {companyInfo.name}
              </h2>
              <div style={{ fontSize: '8px', lineHeight: '1.25', color: '#6B7280', marginTop: '2px' }}>
                <div>{companyInfo.registeredOffice}</div>
                <div>{companyInfo.manufacturingUnit}</div>
              </div>
            </div>
          </div>
        </div>
        <div
          className="border-t"
          style={{
            borderTopColor: 'rgba(229, 231, 235, 0.8)',
            marginTop: '6px',
            paddingTop: '5px',
            display: 'flex',
            flexDirection: 'column',
            fontSize: '8px',
            lineHeight: '1.25',
            color: '#6B7280',
          }}
        >
          <p>{companyInfo.website}</p>
          <p>{companyInfo.email}</p>
        </div>
      </div>
    );
  }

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
