import { sqlite } from "@/db";

export type SaleRow = {
  id: number;
  saleDate: string;
  quantity: number;
  unitPrice: number;
  total: number;
  productId: number;
  code: string;
  name: string | null;
  origin: string | null;
  imagePath: string | null;
  costPrice: number;
  categoryName: string | null;
  profit: number;
};

export type SalesFilters = {
  from?: string | null; // YYYY-MM-DD (shop's local date)
  to?: string | null; // YYYY-MM-DD (shop's local date)
  categoryId?: string | null;
  q?: string | null;
};

export function readFilters(searchParams: URLSearchParams): SalesFilters {
  return {
    from: searchParams.get("from"),
    to: searchParams.get("to"),
    categoryId: searchParams.get("categoryId"),
    q: searchParams.get("q"),
  };
}

export function querySales(f: SalesFilters): SaleRow[] {
  const where: string[] = [];
  const args: (string | number)[] = [];

  if (f.from) {
    where.push("date(s.sale_date, 'localtime') >= ?");
    args.push(f.from);
  }
  if (f.to) {
    where.push("date(s.sale_date, 'localtime') <= ?");
    args.push(f.to);
  }
  if (f.categoryId) {
    where.push("p.category_id = ?");
    args.push(parseInt(f.categoryId, 10));
  }
  if (f.q && f.q.trim()) {
    const like = `%${f.q.trim()}%`;
    where.push("(p.name LIKE ? OR p.code LIKE ? OR c.name LIKE ?)");
    args.push(like, like, like);
  }

  const sql = `
    SELECT
      s.id            AS id,
      s.sale_date     AS saleDate,
      s.quantity_sold AS quantity,
      s.unit_price    AS unitPrice,
      s.total_amount  AS total,
      p.id            AS productId,
      p.code          AS code,
      p.name          AS name,
      p.origin        AS origin,
      p.image_path    AS imagePath,
      p.cost_price    AS costPrice,
      c.name          AS categoryName,
      (s.unit_price - p.cost_price) * s.quantity_sold AS profit
    FROM sales s
    JOIN products p ON p.id = s.product_id
    LEFT JOIN categories c ON c.id = p.category_id
    ${where.length ? "WHERE " + where.join(" AND ") : ""}
    ORDER BY s.sale_date DESC, s.id DESC
  `;

  return sqlite.prepare(sql).all(...args) as SaleRow[];
}

export function summarise(rows: SaleRow[]) {
  return rows.reduce(
    (acc, r) => {
      acc.revenue += r.total;
      acc.units += r.quantity;
      acc.profit += r.profit;
      acc.count += 1;
      return acc;
    },
    { revenue: 0, units: 0, profit: 0, count: 0 }
  );
}
