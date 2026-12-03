import PDFDocument from "pdfkit";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const fontsPath = path.join(__dirname, "..", "fonts");
const FONT_REGULAR = path.join(fontsPath, "NotoSans-Regular.ttf");
const FONT_BOLD = path.join(fontsPath, "NotoSans-Bold.ttf");

const COLORS = {
    primary: "#111827",
    secondary: "#4B5563",
    muted: "#6B7280",
    border: "#E5E7EB",
    accent: "#F97316",
    accentDark: "#C2410C",
    accentLight: "#FFF7ED",
    accentBorder: "#FED7AA",
    tableHeaderBg: "#F3F4F6",
    zebraRow: "#F9FAFB",
    white: "#FFFFFF",
};

const LAYOUT = {
    left: 40,
    right: 555,
    width: 515,
    firstPageHeaderTop: 40,
    firstPageTableTop: 142,
    nextPageHeaderTop: 34,
    nextPageTableTop: 64,
    tableHeaderHeight: 26,
    pageBottomLimit: 766,
    footerLineY: 784,
    footerTextY: 792,
    summaryBoxHeight: 54,
};

const COLUMNS = [
    { key: "invoiceNumber", label: "Invoice No.", x: 40, width: 95, align: "left" },
    { key: "date", label: "Date", x: 135, width: 72, align: "left" },
    { key: "time", label: "Time", x: 207, width: 62, align: "left" },
    { key: "customerName", label: "Customer Name", x: 269, width: 118, align: "left" },
    { key: "counter", label: "Counter", x: 387, width: 83, align: "left" },
    { key: "totalAmount", label: "Total Amount (₹)", x: 470, width: 85, align: "right" },
];

const safeText = (value, fallback = "-") => {
    if (value === null || value === undefined) return fallback;
    const str = String(value).trim();
    return str || fallback;
};

const formatCurrencyINR = (value) => {
    const amount = Number(value || 0);
    return `₹${amount.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
};

const formatDate = (value) => {
    if (!value) return "-";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "-";
    return d.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });
};

const formatTime = (value) => {
    if (!value) return "-";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "-";
    return d.toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
    });
};

const formatGeneratedAt = (date = new Date()) => {
    return `${formatDate(date)}, ${formatTime(date)}`;
};

export const resolveReportCounterLabel = (bill) => {
    if (bill?.billingAccountId && typeof bill.billingAccountId === "object") {
        return (
            bill.billingAccountId.name ||
            bill.billingAccountId.accountNumber ||
            "Counter information unavailable"
        );
    }
    if (bill?.ownerId) {
        return "Owner Desk";
    }
    return "-";
};

const drawFirstPageHeader = (doc, shop, totalInvoices, generatedAt) => {
    doc
        .rect(LAYOUT.left, 34, LAYOUT.width, 3)
        .fill(COLORS.accent);

    doc
        .font("NotoBold")
        .fontSize(13)
        .fillColor(COLORS.accentDark)
        .text("VYAPIX", LAYOUT.left, 46, { width: 240 });

    doc
        .font("NotoBold")
        .fontSize(18)
        .fillColor(COLORS.primary)
        .text("Invoice Report", LAYOUT.left, 64, { width: 260 });

    doc
        .font("NotoRegular")
        .fontSize(8.5)
        .fillColor(COLORS.secondary)
        .text(`Generated: ${formatGeneratedAt(generatedAt)}`, LAYOUT.left, 90, {
            width: 260,
        });

    doc
        .font("NotoRegular")
        .fontSize(8.5)
        .fillColor(COLORS.secondary)
        .text(`Total Invoices: ${totalInvoices}`, LAYOUT.left, 104, {
            width: 260,
        });

    const shopName = safeText(shop?.shopName, "Vyapix Store");
    doc
        .font("NotoBold")
        .fontSize(12)
        .fillColor(COLORS.primary)
        .text(shopName, 310, 48, { width: 245, align: "right" });

    const shopMetaParts = [];
    if (shop?.phone) shopMetaParts.push(`Ph: ${shop.phone}`);
    if (shop?.gstNumber) shopMetaParts.push(`GSTIN: ${shop.gstNumber}`);
    const shopMeta = shopMetaParts.join("  |  ");

    if (shopMeta) {
        doc
            .font("NotoRegular")
            .fontSize(8)
            .fillColor(COLORS.secondary)
            .text(shopMeta, 310, 68, { width: 245, align: "right" });
    }

    if (shop?.address) {
        doc
            .font("NotoRegular")
            .fontSize(8)
            .fillColor(COLORS.muted)
            .text(safeText(shop.address, ""), 310, shopMeta ? 82 : 68, {
                width: 245,
                align: "right",
                height: 36,
                ellipsis: true,
            });
    }

    doc
        .moveTo(LAYOUT.left, 128)
        .lineTo(LAYOUT.right, 128)
        .lineWidth(0.75)
        .strokeColor(COLORS.border)
        .stroke();

    return LAYOUT.firstPageTableTop;
};

const drawContinuationHeader = (doc, shop) => {
    const shopName = safeText(shop?.shopName, "Vyapix Store");

    doc
        .font("NotoBold")
        .fontSize(9.5)
        .fillColor(COLORS.accentDark)
        .text("VYAPIX  •  Invoice Report", LAYOUT.left, LAYOUT.nextPageHeaderTop, {
            width: 260,
        });

    doc
        .font("NotoRegular")
        .fontSize(8.5)
        .fillColor(COLORS.secondary)
        .text(shopName, 300, LAYOUT.nextPageHeaderTop, {
            width: 255,
            align: "right",
        });

    doc
        .moveTo(LAYOUT.left, 52)
        .lineTo(LAYOUT.right, 52)
        .lineWidth(0.5)
        .strokeColor(COLORS.border)
        .stroke();

    return LAYOUT.nextPageTableTop;
};

const drawTableHeader = (doc, y) => {
    doc
        .rect(LAYOUT.left, y, LAYOUT.width, LAYOUT.tableHeaderHeight)
        .fill(COLORS.tableHeaderBg);

    doc
        .moveTo(LAYOUT.left, y)
        .lineTo(LAYOUT.right, y)
        .lineWidth(0.5)
        .strokeColor(COLORS.border)
        .stroke();

    doc
        .moveTo(LAYOUT.left, y + LAYOUT.tableHeaderHeight)
        .lineTo(LAYOUT.right, y + LAYOUT.tableHeaderHeight)
        .lineWidth(1.2)
        .strokeColor(COLORS.accent)
        .stroke();

    doc.font("NotoBold").fontSize(8).fillColor(COLORS.primary);

    for (const col of COLUMNS) {
        doc.text(col.label, col.x + 6, y + 8, {
            width: col.width - 12,
            align: col.align,
            lineBreak: false,
        });
    }

    return y + LAYOUT.tableHeaderHeight;
};

const drawSummarySection = (doc, y, totalInvoices, grandTotal) => {
    doc
        .rect(LAYOUT.left, y, LAYOUT.width, LAYOUT.summaryBoxHeight)
        .fill(COLORS.accentLight);

    doc
        .rect(LAYOUT.left, y, LAYOUT.width, LAYOUT.summaryBoxHeight)
        .lineWidth(0.75)
        .strokeColor(COLORS.accentBorder)
        .stroke();

    doc
        .moveTo(LAYOUT.left, y)
        .lineTo(LAYOUT.right, y)
        .lineWidth(1.5)
        .strokeColor(COLORS.accent)
        .stroke();

    doc
        .font("NotoBold")
        .fontSize(9.5)
        .fillColor(COLORS.accentDark)
        .text("REPORT SUMMARY", LAYOUT.left + 12, y + 10, {
            width: 240,
            lineBreak: false,
        });

    doc
        .font("NotoRegular")
        .fontSize(9.5)
        .fillColor(COLORS.primary)
        .text(`Total Invoices: ${totalInvoices}`, LAYOUT.left + 12, y + 28, {
            width: 240,
            lineBreak: false,
        });

    doc
        .font("NotoRegular")
        .fontSize(8.5)
        .fillColor(COLORS.secondary)
        .text("Grand Total Amount", LAYOUT.right - 220, y + 10, {
            width: 208,
            align: "right",
            lineBreak: false,
        });

    doc
        .font("NotoBold")
        .fontSize(13)
        .fillColor(COLORS.primary)
        .text(formatCurrencyINR(grandTotal), LAYOUT.right - 220, y + 25, {
            width: 208,
            align: "right",
            lineBreak: false,
        });

    return y + LAYOUT.summaryBoxHeight;
};

const drawFooter = (doc, shopName, totalInvoices, pageNumber, totalPages) => {
    doc
        .moveTo(LAYOUT.left, LAYOUT.footerLineY)
        .lineTo(LAYOUT.right, LAYOUT.footerLineY)
        .lineWidth(0.5)
        .strokeColor(COLORS.border)
        .stroke();

    doc
        .font("NotoRegular")
        .fontSize(8)
        .fillColor(COLORS.muted)
        .text(
            `Vyapix  •  ${shopName}  •  Total Invoices: ${totalInvoices}`,
            LAYOUT.left,
            LAYOUT.footerTextY,
            {
                width: 380,
                height: 12,
                ellipsis: true,
            }
        );

    doc
        .font("NotoRegular")
        .fontSize(8)
        .fillColor(COLORS.muted)
        .text(
            `Page ${pageNumber} of ${totalPages}`,
            LAYOUT.right - 120,
            LAYOUT.footerTextY,
            {
                width: 120,
                align: "right",
                lineBreak: false,
            }
        );
};

export const generateInvoiceReportPDF = (
    bills = [],
    shop = {},
    outputStream,
    { generatedAt = new Date() } = {}
) => {
    const safeBills = Array.isArray(bills) ? bills : [];
    const shopName = safeText(shop?.shopName, "Vyapix Store");
    const totalInvoices = safeBills.length;
    const dateSlug = new Date(generatedAt).toISOString().slice(0, 10);

    if (typeof outputStream?.setHeader === "function") {
        outputStream.setHeader("Content-Type", "application/pdf");
        outputStream.setHeader(
            "Content-Disposition",
            `attachment; filename="vyapix-invoice-report-${dateSlug}.pdf"`
        );
        outputStream.setHeader(
            "Cache-Control",
            "no-store, no-cache, must-revalidate, private"
        );
    }

    const doc = new PDFDocument({
        size: "A4",
        margins: { top: 40, left: 40, right: 40, bottom: 16 },
        bufferPages: true,
        info: {
            Title: `${shopName} - Invoice Report`,
            Author: "Vyapix",
            Subject: "Complete Shop Invoice Report",
        },
    });

    doc.registerFont("NotoRegular", FONT_REGULAR);
    doc.registerFont("NotoBold", FONT_BOLD);
    doc.pipe(outputStream);

    let y = drawFirstPageHeader(doc, shop, totalInvoices, generatedAt);
    y = drawTableHeader(doc, y);

    let grandTotal = 0;

    safeBills.forEach((bill, index) => {
        const amount = Number(bill?.grandTotal || 0);
        grandTotal += Number.isFinite(amount) ? amount : 0;

        const rowValues = {
            invoiceNumber: bill?.invoiceNumber ? `#${bill.invoiceNumber}` : "-",
            date: formatDate(bill?.createdAt),
            time: formatTime(bill?.createdAt),
            customerName: safeText(bill?.customerName, "Walk-in Customer"),
            counter: resolveReportCounterLabel(bill),
            totalAmount: formatCurrencyINR(amount),
        };

        doc.font("NotoBold").fontSize(8.2);
        const invoiceH = doc.heightOfString(rowValues.invoiceNumber, {
            width: COLUMNS[0].width - 12,
        });
        doc.font("NotoRegular").fontSize(8.2);
        const customerH = doc.heightOfString(rowValues.customerName, {
            width: COLUMNS[3].width - 12,
        });
        const counterH = doc.heightOfString(rowValues.counter, {
            width: COLUMNS[4].width - 12,
        });

        const rowHeight = Math.max(24, Math.ceil(Math.max(invoiceH, customerH, counterH)) + 12);

        if (y + rowHeight > LAYOUT.pageBottomLimit) {
            doc.addPage();
            const nextTop = drawContinuationHeader(doc, shop);
            y = drawTableHeader(doc, nextTop);
        }

        const bgColor = index % 2 === 1 ? COLORS.zebraRow : COLORS.white;
        doc.rect(LAYOUT.left, y, LAYOUT.width, rowHeight).fill(bgColor);

        const textTop = y + 7;

        for (const col of COLUMNS) {
            const isEmphasisCol = col.key === "invoiceNumber" || col.key === "totalAmount";
            doc
                .font(isEmphasisCol ? "NotoBold" : "NotoRegular")
                .fontSize(8.2)
                .fillColor(isEmphasisCol ? COLORS.primary : COLORS.secondary)
                .text(rowValues[col.key], col.x + 6, textTop, {
                    width: col.width - 12,
                    align: col.align,
                });
        }

        doc
            .moveTo(LAYOUT.left, y + rowHeight)
            .lineTo(LAYOUT.right, y + rowHeight)
            .lineWidth(0.5)
            .strokeColor(COLORS.border)
            .stroke();

        y += rowHeight;
    });

    const summarySpacing = 14;
    if (y + summarySpacing + LAYOUT.summaryBoxHeight > LAYOUT.pageBottomLimit) {
        doc.addPage();
        y = drawContinuationHeader(doc, shop);
    } else {
        y += summarySpacing;
    }

    drawSummarySection(doc, y, totalInvoices, grandTotal);

    const pageRange = doc.bufferedPageRange();
    const totalPages = pageRange.count;

    for (
        let pageIndex = pageRange.start;
        pageIndex < pageRange.start + pageRange.count;
        pageIndex += 1
    ) {
        doc.switchToPage(pageIndex);
        drawFooter(
            doc,
            shopName,
            totalInvoices,
            pageIndex - pageRange.start + 1,
            totalPages
        );
    }

    doc.end();
};

export default generateInvoiceReportPDF;
