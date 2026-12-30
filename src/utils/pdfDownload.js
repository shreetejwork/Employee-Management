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

export const buildSalarySlipFilename = (_employeeName, monthName, year) => {
  const monthNames = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const fullMonthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ];
  const monthIndex = Number(monthName);
  const normalizedMonth = String(monthName || '').trim();
  let resolvedIndex = Number.isInteger(monthIndex) && monthIndex >= 0 && monthIndex <= 11
    ? monthIndex
    : fullMonthNames.findIndex((name) => name.toLowerCase() === normalizedMonth.toLowerCase());
  if (resolvedIndex < 0) {
    resolvedIndex = monthNames.findIndex((name) => name.toLowerCase() === normalizedMonth.slice(0, 3).toLowerCase());
  }
  const month = resolvedIndex >= 0 ? monthNames[resolvedIndex] : normalizedMonth.slice(0, 3);

  return `Salary_Slip_${month}_${year}.pdf`;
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
    onclone: (clonedDocument) => {
      const slip = clonedDocument.getElementById(elementId);
      if (!slip) return;
      slip.style.width = '794px';
      slip.style.minHeight = '1122px';
      slip.style.transform = 'none';
      slip.style.zoom = '1';
    },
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
  const margin = 0;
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

export const downloadSalarySlipPdf = async (_pdfDoc, filename = 'Salary_Slip.pdf') => {
  printSalarySlip('salary-slip-print', filename);
};

export const getPdfBase64 = (pdfDoc) => {
  if (!pdfDoc) {
    throw new Error('PDF has not been generated yet');
  }
  return pdfDoc.output('datauristring');
};

export const printSalarySlip = (elementId = 'salary-slip-print', filename = 'Salary_Slip.pdf') => {
  const source = document.getElementById(elementId);
  if (!source) {
    throw new Error('Salary slip element not found');
  }

  const clone = source.cloneNode(true);
  const sourceElements = [source, ...source.querySelectorAll('*')];
  const cloneElements = [clone, ...clone.querySelectorAll('*')];

  sourceElements.forEach((sourceElement, index) => {
    const cloneElement = cloneElements[index];
    if (!cloneElement) return;

    const computed = window.getComputedStyle(sourceElement);
    for (let propertyIndex = 0; propertyIndex < computed.length; propertyIndex += 1) {
      const property = computed[propertyIndex];
      cloneElement.style.setProperty(property, computed.getPropertyValue(property));
    }

    if (sourceElement.tagName === 'IMG') {
      cloneElement.src = sourceElement.src;
    }
  });

  clone.style.width = '210mm';
  clone.style.maxWidth = '210mm';
  clone.style.minHeight = '297mm';
  clone.style.margin = '0';
  clone.style.boxSizing = 'border-box';
  clone.style.position = 'relative';

  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const printDocument = iframe.contentDocument;
  if (!printDocument) {
    iframe.remove();
    throw new Error('Could not prepare the salary slip for printing');
  }

  printDocument.open();
  printDocument.write(`<!doctype html>
<html>
  <head>
    <meta charset="utf-8">
    <title>${filename}</title>
    <style>
      @page { size: A4 portrait; margin: 0; }
      * { box-sizing: border-box; }
      html, body { width: 210mm; min-height: 297mm; margin: 0; background: #fff; }
      body { overflow: hidden; }
      img { max-width: none; }
      @media print {
        html, body { width: 210mm; min-height: 297mm; margin: 0; }
      }
    </style>
  </head>
  <body>${clone.outerHTML}</body>
</html>`);
  printDocument.close();

  const startPrint = () => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => iframe.remove(), 1000);
  };

  if (iframe.contentDocument?.readyState === 'complete') {
    startPrint();
  } else {
    iframe.onload = startPrint;
  }
};
