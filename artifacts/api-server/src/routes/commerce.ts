import { randomUUID } from "node:crypto";
import { Router, type IRouter } from "express";
import {
  and,
  asc,
  eq,
  inArray,
  sql,
} from "drizzle-orm";
import {
  cartsTable,
  cartItemsTable,
  checkoutPaymentsTable,
  db,
  inventoryTable,
  orderItemsTable,
  ordersTable,
  paymentsTable,
  productWholesaleTiersTable,
  productsTable,
  sellerProfilesTable,
} from "@workspace/db";
import {
  AddCartItemBody,
  AddCartItemResponse,
  CheckoutBody,
  CheckoutResponse,
  GetCartResponse,
  ListOrdersQueryParams,
  ListOrdersResponse,
  RemoveCartItemParams,
  RemoveCartItemResponse,
  UpdateCartItemBody,
  UpdateCartItemParams,
  UpdateCartItemResponse,
} from "@workspace/api-zod";
import { requireAuth } from "../middlewares/auth";
import { createRateLimiter } from "../middlewares/security";
import {
  initializePaystackTransaction,
  isPaystackConfigured,
  markPaystackPaymentFailed,
} from "../lib/paystack";

const router: IRouter = Router();
const checkoutLimiter = createRateLimiter({
  windowMs: 60_000,
  max: 10,
  keyPrefix: "checkout",
});

class StockChangedError extends Error {}

async function ensureCart(userId: number) {
  await db
    .insert(cartsTable)
    .values({ userId })
    .onConflictDoNothing({ target: cartsTable.userId });
  const [cart] = await db
    .select()
    .from(cartsTable)
    .where(eq(cartsTable.userId, userId))
    .limit(1);
  if (!cart) throw new Error("Cart could not be initialized.");
  return cart;
}

async function getCartPayload(userId: number) {
  const cart = await ensureCart(userId);
  const rows = await db
    .select({
      id: cartItemsTable.id,
      productId: productsTable.id,
      name: productsTable.name,
      imageUrl: productsTable.imageUrl,
      unit: productsTable.unit,
      basePrice: productsTable.priceNgn,
      quantity: cartItemsTable.quantity,
      minOrder: productsTable.minOrder,
      stock: inventoryTable.quantity,
      reserved: inventoryTable.reserved,
      sellerName: sellerProfilesTable.businessName,
      sellerId: sellerProfilesTable.id,
    })
    .from(cartItemsTable)
    .innerJoin(productsTable, eq(cartItemsTable.productId, productsTable.id))
    .innerJoin(
      sellerProfilesTable,
      eq(productsTable.sellerId, sellerProfilesTable.id),
    )
    .leftJoin(inventoryTable, eq(productsTable.id, inventoryTable.productId))
    .where(eq(cartItemsTable.cartId, cart.id));

  const productIds = rows.map((row) => row.productId);
  const tiers = productIds.length
    ? await db
        .select({
          productId: productWholesaleTiersTable.productId,
          minQuantity: productWholesaleTiersTable.minQuantity,
          unitPriceNgn: productWholesaleTiersTable.unitPriceNgn,
        })
        .from(productWholesaleTiersTable)
        .where(inArray(productWholesaleTiersTable.productId, productIds))
        .orderBy(asc(productWholesaleTiersTable.minQuantity))
    : [];

  const items = rows.map((row) => {
    const productTiers = tiers.filter(
      (tier) => tier.productId === row.productId,
    );
    const applicable = productTiers.filter(
      (tier) => tier.minQuantity <= row.quantity,
    );
    const unitPrice =
      applicable.at(-1)?.unitPriceNgn ?? row.basePrice;
    return {
      id: row.id,
      productId: row.productId,
      name: row.name,
      imageUrl: row.imageUrl,
      unit: row.unit,
      unitPrice,
      quantity: row.quantity,
      stock: Math.max(0, (row.stock ?? 0) - (row.reserved ?? 0)),
      sellerName: row.sellerName,
      sellerId: row.sellerId,
      minOrder: row.minOrder,
    };
  });

  return {
    cart: GetCartResponse.parse({
      items: items.map(({ sellerId: _sellerId, ...item }) => item),
      sellerCount: new Set(items.map((item) => item.sellerId)).size,
      subtotal: items.reduce(
        (sum, item) => sum + item.unitPrice * item.quantity,
        0,
      ),
    }),
    items,
    cartId: cart.id,
  };
}

export async function orderPayloads(orderIds: number[]) {
  if (!orderIds.length) return [];
  const orders = await db
    .select({
      id: ordersTable.id,
      orderNumber: ordersTable.orderNumber,
      sellerName: sellerProfilesTable.businessName,
      status: ordersTable.status,
      paymentStatus: ordersTable.paymentStatus,
      paymentMode: ordersTable.paymentMode,
      total: ordersTable.totalNgn,
      deliveryAddress: ordersTable.deliveryAddress,
      createdAt: ordersTable.createdAt,
    })
    .from(ordersTable)
    .innerJoin(
      sellerProfilesTable,
      eq(ordersTable.sellerId, sellerProfilesTable.id),
    )
    .where(inArray(ordersTable.id, orderIds));
  if (!orders.length) return [];

  const items = await db
    .select({
      orderId: orderItemsTable.orderId,
      productId: orderItemsTable.productId,
      name: orderItemsTable.productName,
      unit: orderItemsTable.unit,
      unitPrice: orderItemsTable.unitPriceNgn,
      quantity: orderItemsTable.quantity,
      sellerName: sellerProfilesTable.businessName,
    })
    .from(orderItemsTable)
    .innerJoin(
      sellerProfilesTable,
      eq(orderItemsTable.sellerId, sellerProfilesTable.id),
    )
    .where(inArray(orderItemsTable.orderId, orderIds));

  const itemsByOrder = new Map<number, Omit<(typeof items)[number], "orderId">[]>();
  for (const { orderId, ...item } of items) {
    const list = itemsByOrder.get(orderId) ?? [];
    list.push(item);
    itemsByOrder.set(orderId, list);
  }
  const orderById = new Map(orders.map((order) => [order.id, order]));
  return orderIds
    .map((id) => {
      const order = orderById.get(id);
      if (!order) return null;
      return { ...order, items: itemsByOrder.get(id) ?? [] };
    })
    .filter((order): order is NonNullable<typeof order> => order !== null);
}

export async function orderPayload(orderId: number) {
  const [order] = await orderPayloads([orderId]);
  return order ?? null;
}

async function createPaystackCheckout(
  userId: number,
  deliveryAddress: string,
  email: string,
) {
  const cart = await ensureCart(userId);
  const groupNumber = `AM-${randomUUID().slice(0, 8).toUpperCase()}`;
  const reference = `AMPS-${randomUUID()}`;
  const checkout = await db.transaction(async (tx) => {
    await tx
      .select({ id: cartsTable.id })
      .from(cartsTable)
      .where(eq(cartsTable.id, cart.id))
      .for("update");
    const rows = await tx
      .select({
        cartItemId: cartItemsTable.id,
        productId: productsTable.id,
        sellerId: productsTable.sellerId,
        name: productsTable.name,
        unit: productsTable.unit,
        price: productsTable.priceNgn,
        minOrder: productsTable.minOrder,
        quantity: cartItemsTable.quantity,
        status: productsTable.status,
      })
      .from(cartItemsTable)
      .innerJoin(productsTable, eq(cartItemsTable.productId, productsTable.id))
      .innerJoin(inventoryTable, eq(productsTable.id, inventoryTable.productId))
      .where(eq(cartItemsTable.cartId, cart.id));
    if (!rows.length) throw new Error("Your cart is empty.");

    const productIds = rows.map((row) => row.productId);
    const tiers = await tx
      .select({
        productId: productWholesaleTiersTable.productId,
        minQuantity: productWholesaleTiersTable.minQuantity,
        unitPriceNgn: productWholesaleTiersTable.unitPriceNgn,
      })
      .from(productWholesaleTiersTable)
      .where(inArray(productWholesaleTiersTable.productId, productIds))
      .orderBy(asc(productWholesaleTiersTable.minQuantity));
    const groups = new Map<number, typeof rows>();
    for (const row of rows) {
      if (row.status !== "active" || row.quantity < row.minOrder) {
        throw new StockChangedError("A product is no longer available in that quantity.");
      }
      const [reserved] = await tx
        .update(inventoryTable)
        .set({ reserved: sql`${inventoryTable.reserved} + ${row.quantity}` })
        .where(
          and(
            eq(inventoryTable.productId, row.productId),
            sql`${inventoryTable.quantity} - ${inventoryTable.reserved} >= ${row.quantity}`,
          ),
        )
        .returning({ productId: inventoryTable.productId });
      if (!reserved) {
        throw new StockChangedError(
          "Stock changed while checking out. Review your cart and try again.",
        );
      }
      const group = groups.get(row.sellerId) ?? [];
      group.push(row);
      groups.set(row.sellerId, group);
    }

    let total = 0;
    const orderIds: number[] = [];
    let sellerIndex = 1;
    for (const [sellerId, sellerRows] of groups) {
      const lines = sellerRows.map((row) => {
        const applicable = tiers
          .filter(
            (tier) =>
              tier.productId === row.productId && tier.minQuantity <= row.quantity,
          )
          .at(-1);
        return { ...row, unitPrice: applicable?.unitPriceNgn ?? row.price };
      });
      const sellerTotal = lines.reduce(
        (sum, line) => sum + line.unitPrice * line.quantity,
        0,
      );
      total += sellerTotal;
      const [order] = await tx
        .insert(ordersTable)
        .values({
          orderNumber: `${groupNumber}-${String(sellerIndex).padStart(2, "0")}`,
          orderGroupNumber: groupNumber,
          sellerId,
          buyerId: userId,
          status: "pending_payment",
          paymentStatus: "pending",
          paymentMode: "provider_pending",
          totalNgn: sellerTotal,
          deliveryAddress,
        })
        .returning({ id: ordersTable.id });
      await tx.insert(orderItemsTable).values(
        lines.map((line) => ({
          orderId: order.id,
          productId: line.productId,
          sellerId,
          productName: line.name,
          unit: line.unit,
          unitPriceNgn: line.unitPrice,
          quantity: line.quantity,
        })),
      );
      await tx.insert(paymentsTable).values({
        orderId: order.id,
        provider: "paystack",
        status: "pending",
        amountNgn: sellerTotal,
        providerReference: `${reference}-${sellerIndex}`,
      });
      orderIds.push(order.id);
      sellerIndex += 1;
    }
    await tx.insert(checkoutPaymentsTable).values({
      orderGroupNumber: groupNumber,
      buyerId: userId,
      provider: "paystack",
      status: "pending",
      amountNgn: total,
      providerReference: reference,
      expiresAt: new Date(Date.now() + 15 * 60_000),
    });
    return { orderIds, total, cartItemIds: rows.map((row) => row.cartItemId) };
  });

  let authorizationUrl: string;
  let accessCode: string;
  try {
    ({ authorizationUrl, accessCode } = await initializePaystackTransaction({
      email,
      amountNgn: checkout.total,
      reference,
      orderGroupNumber: groupNumber,
    }));
  } catch {
    await markPaystackPaymentFailed(reference, `initialize-failed:${groupNumber}`);
    throw new Error("Paystack could not start this payment. Your cart is unchanged.");
  }

  await db
    .update(checkoutPaymentsTable)
    .set({ authorizationUrl, accessCode })
    .where(eq(checkoutPaymentsTable.providerReference, reference));

  await db
    .delete(cartItemsTable)
    .where(
      and(
        eq(cartItemsTable.cartId, cart.id),
        inArray(cartItemsTable.id, checkout.cartItemIds),
      ),
    );
  const orders = await orderPayloads(checkout.orderIds);
  return CheckoutResponse.parse({
    orderGroupNumber: groupNumber,
    grandTotal: checkout.total,
    status: "pending",
    authorizationUrl,
    accessCode,
    reference,
    orders,
  });
}

router.get("/cart", requireAuth, async (req, res): Promise<void> => {
  const { cart } = await getCartPayload(req.marketplaceUserId!);
  res.json(cart);
});

router.post(
  "/cart/items",
  requireAuth,
  async (req, res): Promise<void> => {
    const parsed = AddCartItemBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [product] = await db
      .select({
        id: productsTable.id,
        minOrder: productsTable.minOrder,
        status: productsTable.status,
        stock: inventoryTable.quantity,
        reserved: inventoryTable.reserved,
      })
      .from(productsTable)
      .leftJoin(inventoryTable, eq(productsTable.id, inventoryTable.productId))
      .where(eq(productsTable.id, parsed.data.productId))
      .limit(1);
    if (!product || product.status !== "active") {
      res.status(404).json({ error: "Product is not available." });
      return;
    }
    const available = Math.max(
      0,
      (product.stock ?? 0) - (product.reserved ?? 0),
    );
    if (
      parsed.data.quantity < product.minOrder ||
      parsed.data.quantity > available
    ) {
      res.status(409).json({
        error: `Minimum order is ${product.minOrder}; available stock is ${available}.`,
      });
      return;
    }

    const cart = await ensureCart(req.marketplaceUserId!);
    const [existing] = await db
      .select()
      .from(cartItemsTable)
      .where(
        and(
          eq(cartItemsTable.cartId, cart.id),
          eq(cartItemsTable.productId, product.id),
        ),
      )
      .limit(1);
    const nextQuantity = (existing?.quantity ?? 0) + parsed.data.quantity;
    if (nextQuantity > available) {
      res.status(409).json({ error: "The requested quantity exceeds available stock." });
      return;
    }
    if (existing) {
      await db
        .update(cartItemsTable)
        .set({ quantity: nextQuantity })
        .where(eq(cartItemsTable.id, existing.id));
    } else {
      await db.insert(cartItemsTable).values({
        cartId: cart.id,
        productId: product.id,
        quantity: parsed.data.quantity,
      });
    }
    const { cart: updated } = await getCartPayload(req.marketplaceUserId!);
    res.status(201).json(AddCartItemResponse.parse(updated));
  },
);

router.patch(
  "/cart/items/:id",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = UpdateCartItemParams.safeParse(req.params);
    const parsed = UpdateCartItemBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const { items } = await getCartPayload(req.marketplaceUserId!);
    const item = items.find((entry) => entry.id === params.data.id);
    if (!item) {
      res.status(404).json({ error: "Cart item not found." });
      return;
    }
    if (parsed.data.quantity < item.minOrder || parsed.data.quantity > item.stock) {
      res.status(409).json({
        error: `Minimum order is ${item.minOrder}; available stock is ${item.stock}.`,
      });
      return;
    }
    await db
      .update(cartItemsTable)
      .set({ quantity: parsed.data.quantity })
      .where(eq(cartItemsTable.id, item.id));
    const { cart } = await getCartPayload(req.marketplaceUserId!);
    res.json(UpdateCartItemResponse.parse(cart));
  },
);

router.delete(
  "/cart/items/:id",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = RemoveCartItemParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    const cart = await ensureCart(req.marketplaceUserId!);
    await db
      .delete(cartItemsTable)
      .where(
        and(
          eq(cartItemsTable.id, params.data.id),
          eq(cartItemsTable.cartId, cart.id),
        ),
      );
    const { cart: updated } = await getCartPayload(req.marketplaceUserId!);
    res.json(RemoveCartItemResponse.parse(updated));
  },
);

router.post(
  "/checkout",
  requireAuth,
  checkoutLimiter,
  async (req, res): Promise<void> => {
    const parsed = CheckoutBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    if (!isPaystackConfigured()) {
      res.status(503).json({ error: "Paystack is not configured." });
      return;
    }
    const email = parsed.data.email.trim();
    try {
      res.status(201).json(
        await createPaystackCheckout(
          req.marketplaceUserId!,
          parsed.data.deliveryAddress,
          email,
        ),
      );
    } catch (error) {
      if (error instanceof StockChangedError) {
        res.status(409).json({ error: error.message });
        return;
      }
      if (error instanceof Error && error.message === "Your cart is empty.") {
        res.status(400).json({ error: error.message });
        return;
      }
      if (
        error instanceof Error &&
        error.message === "Paystack could not start this payment. Your cart is unchanged."
      ) {
        res.status(502).json({ error: error.message });
        return;
      }
      throw error;
    }
    return;
  },
);

router.get("/orders", requireAuth, async (req, res): Promise<void> => {
  const parsed = ListOrdersQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const limit = parsed.data.limit ?? 50;
  const offset = parsed.data.offset ?? 0;
  const orders = await db
    .select({ id: ordersTable.id })
    .from(ordersTable)
    .where(eq(ordersTable.buyerId, req.marketplaceUserId!))
    .orderBy(sql`${ordersTable.createdAt} DESC`)
    .limit(limit)
    .offset(offset);
  const payloads = await orderPayloads(orders.map((order) => order.id));
  res.json(ListOrdersResponse.parse(payloads));
});

export default router;
