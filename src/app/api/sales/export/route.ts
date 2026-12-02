import { NextRequest, NextResponse } from "next/server";
import ExcelJS from "exceljs";
import fs from "fs";
import path from "path";
import { querySales, readFilters, summarise } from "@/lib/salesQuery";
import { CURRENCY } from "@/lib/format";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UPLOAD_DIR = process.env.UPLOADS_PATH || path.join(process.cwd(), "public", "uploads");

// Excel can embed these image types (webp is not supported, so those rows just have no photo).
const EXCEL_IMAGE_TYPES: Record<string, "jpeg" | "png" | "gif"> = {
  jpg: "jpeg",
  jpeg: "jpeg",
  png: "png",
  gif: "gif",
};

export async function GET(req: NextRequest) {
  const filters = readFilters(new URL(req.url).searchParams);
  const rows = querySales(filters);
  const totals = summarise(rows);

  const wb = new ExcelJS.Workbook();
  wb.creator = "Shelf — Shop Inventory";
  wb.created = new Date();
  const ws = wb.addWorksheet("Sales", { views: [{ state: "frozen", ySplit: 1 }] });

  ws.columns = [
    { header: "#", key: "n", width: 6 },
    { header: "Date", key: "date", width: 13 },
    { header: "Time", key: "time", width: 10 },
    { header: "Product code", key: "code", width: 14 },
    { header: "Category", key: "category", width: 18 },
    { header: "Product name", key: "name", width: 30 },
    { header: "Origin", key: "origin", width: 12 },
    { header: "Photo", key: "photo", width: 13 },
    { header: "Qty", key: "qty", width: 7 },
    { header: `Selling price (${CURRENCY})`, key: "unit", width: 18 },
    { header: `Total (${CURRENCY})`, key: "total", width: 16 },
    { header: `Cost price (${CURRENCY})`, key: "cost", width: 16 },
    { header: `Profit (${CURRENCY})`, key: "profit", width: 16 },
  ];

  const header = ws.getRow(1);
  header.height = 24;
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1B212B" } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
  });

  const imageIds = new Map<string, number>();
  const PHOTO_COL_INDEX = 7; // zero-based index of the "Photo" column

  rows.forEach((r, i) => {
    const utc = new Date(r.saleDate);
    // Excel shows dates exactly as stored, so shift to the shop PC's local clock time.
    const when = new Date(
      Date.UTC(utc.getFullYear(), utc.getMonth(), utc.getDate(), utc.getHours(), utc.getMinutes(), utc.getSeconds())
    );
    const row = ws.addRow({
      n: i + 1,
      date: when,
      time: when,
      code: r.code,
      category: r.categoryName || "",
      name: r.name || "Unnamed item",
      origin: r.origin || "",
      photo: "",
      qty: r.quantity,
      unit: r.unitPrice,
      total: r.total,
      cost: r.costPrice,
      profit: r.profit,
    });
    row.height = 56;
    row.alignment = { vertical: "middle" };
    row.getCell("date").numFmt = "dd mmm yyyy";
    row.getCell("time").numFmt = "hh:mm";
    for (const key of ["unit", "total", "cost", "profit"]) row.getCell(key).numFmt = "#,##0.00";
    row.getCell("name").alignment = { vertical: "middle", wrapText: true };

    if (r.imagePath) {
      const file = path.join(UPLOAD_DIR, path.basename(r.imagePath));
      const ext = EXCEL_IMAGE_TYPES[path.extname(file).slice(1).toLowerCase()];
      if (ext && fs.existsSync(file)) {
        let id = imageIds.get(file);
        if (id === undefined) {
          id = wb.addImage({ buffer: fs.readFileSync(file) as any, extension: ext });
          imageIds.set(file, id);
        }
        ws.addImage(id, {
          tl: { col: PHOTO_COL_INDEX + 0.1, row: row.number - 1 + 0.08 },
          ext: { width: 60, height: 60 },
        });
      }
    }
  });

  if (rows.length) {
    const totalRow = ws.addRow({
      name: "TOTAL",
      qty: totals.units,
      total: totals.revenue,
      profit: totals.profit,
    });
    totalRow.height = 22;
    totalRow.eachCell({ includeEmpty: true }, (cell) => {
      cell.font = { bold: true };
      cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFFBEECD" } };
      cell.border = { top: { style: "thin" } };
    });
    for (const key of ["total", "profit"]) totalRow.getCell(key).numFmt = "#,##0.00";
    ws.autoFilter = { from: "A1", to: { row: rows.length + 1, column: 13 } };
  }

  const buf = await wb.xlsx.writeBuffer();
  const stamp = new Date().toISOString().slice(0, 10);

  return new NextResponse(new Uint8Array(buf as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="sales-${stamp}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
