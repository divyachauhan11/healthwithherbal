/** Save the rendered invoice element as a paginated A4 PDF. */
export async function downloadInvoicePdf(element, invoiceNumber) {
  if (!element) throw new Error("Invoice preview is not ready.");

  await document.fonts?.ready;
  await Promise.all(
    [...element.querySelectorAll("img")].map((image) => image.complete
      ? Promise.resolve()
      : new Promise((resolve) => {
        image.addEventListener("load", resolve, { once: true });
        image.addEventListener("error", resolve, { once: true });
      })),
  );

  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas"),
    import("jspdf"),
  ]);
  const bounds = element.getBoundingClientRect();
  const scale = Math.min(2, 2400 / Math.max(bounds.width, 1));
  const canvas = await html2canvas(element, {
    backgroundColor: "#ffffff",
    logging: false,
    scale,
    useCORS: true,
    windowWidth: Math.max(element.scrollWidth, Math.ceil(bounds.width)),
    onclone: (clonedDocument) => {
      const host = clonedDocument.querySelector(".invoice-output-host");
      const modal = clonedDocument.querySelector(".invoice-output-host .invoice-preview-modal");
      if (host) host.classList.remove("invoice-output-host");
      if (modal) {
        modal.style.maxHeight = "none";
        modal.style.overflow = "visible";
      }
    },
  });

  const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
  const margin = 10;
  const pageWidth = pdf.internal.pageSize.getWidth() - margin * 2;
  const pageHeight = pdf.internal.pageSize.getHeight() - margin * 2;
  const renderedHeight = (canvas.height * pageWidth) / canvas.width;
  const pageCount = Math.max(1, Math.ceil(renderedHeight / pageHeight));
  const image = canvas.toDataURL("image/jpeg", 0.96);

  for (let page = 0; page < pageCount; page += 1) {
    if (page > 0) pdf.addPage();
    pdf.addImage(image, "JPEG", margin, margin - page * pageHeight, pageWidth, renderedHeight);
  }

  const safeNumber = String(invoiceNumber || "order").replace(/[^a-z0-9-_]/gi, "-");
  pdf.save(`invoice-${safeNumber}.pdf`);
}
