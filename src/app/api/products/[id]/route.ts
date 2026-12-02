import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { categories, products, sales, layawayOrders } from "@/db/schema";
import { eq } from "drizzle-orm";

type Ctx = { params: Promise<{ id: string }> };

export async function GET(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const [row] = await db
    .select({
      id: products.id,
      code: products.code,
      categoryId: products.categoryId,
      categoryName: categories.name,
      name: products.name,
      origin: products.origin,
      imagePath: products.imagePath,
      costPrice: products.costPrice,
      sellingPrice: products.sellingPrice,
      quantity: products.quantity,
      lowStockThreshold: products.lowStockThreshold,
      status: products.status,
      notes: products.notes,
      createdAt: products.createdAt,
    })
    .from(products)
    .leftJoin(categories, eq(products.categoryId, categories.id))
    .where(eq(products.id, parseInt(id, 10)));

  if (!row) return NextResponse.json({ error: "Product not found" }, { status: 404 });
  return NextResponse.json(row);
}

export async function PATCH(req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const productId = parseInt(id, 10);
  const body = await req.json();

  const quantity = Math.max(0, parseInt(body.quantity, 10) || 0);

  const [existing] = await db.select().from(products).where(eq(products.id, productId));
  if (!existing) return NextResponse.json({ error: "Product not found" }, { status: 404 });

  // Keep status in step with stock, but never override an active layaway reservation.
  let status = existing.status;
  if (status !== "reserved") status = quantity <= 0 ? "sold_out" : "active";

  const [row] = await db
    .update(products)
    .set({
      name: body.name || null,
      origin: body.origin || null,
      costPrice: Number(body.costPrice) || 0,
      sellingPrice: Number(body.sellingPrice) || 0,
      quantity,
      lowStockThreshold: Math.max(0, parseInt(body.lowStockThreshold, 10) || 0),
      notes: body.notes || null,
      status,
    })
    .where(eq(products.id, productId))
    .returning();

  return NextResponse.json(row);
}

export async function DELETE(_req: NextRequest, { params }: Ctx) {
  const { id } = await params;
  const productId = parseInt(id, 10);

  const hasSales = await db.select().from(sales).where(eq(sales.productId, productId)).limit(1);
  const hasLayaway = await db
    .select()
    .from(layawayOrders)
    .where(eq(layawayOrders.productId, productId))
    .limit(1);

  if (hasSales.length > 0 || hasLayaway.length > 0) {
    return NextResponse.json(
      { error: "This item has sales or layaway history, so it can't be deleted." },
      { status: 400 }
    );
  }

  await db.delete(products).where(eq(products.id, productId));
  return NextResponse.json({ ok: true });
}