import { NextRequest, NextResponse } from "next/server";
import { querySales, readFilters, summarise } from "@/lib/salesQuery";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const filters = readFilters(new URL(req.url).searchParams);
  const rows = querySales(filters);
  return NextResponse.json({ rows, totals: summarise(rows) });
}
