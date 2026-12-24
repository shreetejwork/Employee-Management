import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

const waitForRender = async (element) => {
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }

  const images = element.querySelectorAll('img');
  await Promise.all(
    Array.from(images).map(
      (img) =>
        new Promise((resolve) => {
          if (img.complete) {
            resolve();
            return;
          }
          img.onload = resolve;
          img.onerror = resolve;
        })
    )
  );

  await new Promise(requestAnimationFrame);
  await new Promise((resolve) => setTimeout(resolve, 150));
};

export const buildSalarySlipFilename = (employeeName, monthName, year) => {
  const safeName = (employeeName || 'Employee').replace(/\s+/g, '_');
  return `${safeName}_${monthName}_${year}_SalarySlip.pdf`;
};

export const generateSalarySlipPdf = async (elementId = 'salary-slip-print') => {
  const element = document.getElementById(elementId);

  if (!element) {
    throw new Error('Salary slip element not found');
  }

  await waitForRender(element);

  const canvas = await html2canvas(element, {
    scale: 2,
    useCORS: true,
    allowTaint: true,
    backgroundColor: '#ffffff',
    logging: false,
    scrollX: 0,
    scrollY: -window.scrollY,
    width: element.scrollWidth,
    height: element.scrollHeight,
    windowWidth: element.scrollWidth,
    windowHeight: element.scrollHeight,
  });

  const pdf = new jsPDF({ orientation: 'p', unit: 'mm', format: 'a4', compress: true });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 10;
  const printableWidth = pageWidth - margin * 2;
  const printableHeight = pageHeight - margin * 2;
  const fullImageHeight = (canvas.height * printableWidth) / canvas.width;

  if (fullImageHeight <= printableHeight * 1.08) {
    const singlePageScale = Math.min(1, printableHeight / fullImageHeight);
    const imageWidth = printableWidth * singlePageScale;
    const imageHeight = fullImageHeight * singlePageScale;
    pdf.addImage(
      canvas.toDataURL('image/png', 1.0),
      'PNG',
      margin + (printableWidth - imageWidth) / 2,
      margin,
      imageWidth,
      imageHeight,
      undefined,
      'FAST',
    );
    return pdf;
  }

  const pageCanvasHeight = Math.floor((printableHeight * canvas.width) / printableWidth);
  const pageCount = Math.ceil(canvas.height / pageCanvasHeight);

  for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
    if (pageIndex > 0) pdf.addPage();

    const sourceY = pageIndex * pageCanvasHeight;
    const sliceHeight = Math.min(pageCanvasHeight, canvas.height - sourceY);
    const pageCanvas = document.createElement('canvas');
    pageCanvas.width = canvas.width;
    pageCanvas.height = sliceHeight;
    const context = pageCanvas.getContext('2d');
    if (!context) {
      throw new Error('Could not prepare the salary slip PDF page');
    }

    context.drawImage(
      canvas,
      0,
      sourceY,
      canvas.width,
      sliceHeight,
      0,
      0,
      canvas.width,
      sliceHeight,
    );
    const imageHeight = (sliceHeight * printableWidth) / canvas.width;
    pdf.addImage(
      pageCanvas.toDataURL('image/png', 1.0),
      'PNG',
      margin,
      margin,
      printableWidth,
      imageHeight,
      undefined,
      'FAST',
    );
  }

  return pdf;
};

export const downloadSalarySlipPdf = async (pdfDoc, filename = 'salary-slip.pdf') => {
  if (!pdfDoc) {
    throw new Error('PDF has not been generated yet');
  }
  pdfDoc.save(filename);
};

export const getPdfBase64 = (pdfDoc) => {
  if (!pdfDoc) {
    throw new Error('PDF has not been generated yet');
  }
  return pdfDoc.output('datauristring');
};

export const printSalarySlip = () => {
  window.print();
};
