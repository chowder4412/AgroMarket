import { Router, type IRouter } from "express";
import {
  and,
  count,
  desc,
  eq,
  inArray,
  sql,
} from "drizzle-orm";
import {
  db,
  farmsTable,
  orderDisputesTable,
  paymentsTable,
  productsTable,
  sellerProfilesTable,
  usersTable,
  verificationCasesTable,
} from "@workspace/db";
import {
  GetAdminDashboardResponse,
  ListSellerVerificationsQueryParams,
  ListSellerVerificationsResponse,
  UpdateSellerVerificationBody,
  UpdateSellerVerificationParams,
  UpdateSellerVerificationResponse,
} from "@workspace/api-zod";
import { requireAuth, requireRole } from "../middlewares/auth";

const router: IRouter = Router();
const adminOnly = [requireAuth, requireRole("admin")];

router.get(
  "/admin/dashboard",
  ...adminOnly,
  async (_req, res): Promise<void> => {
    const [{ count: pendingVerifications }] = await db
      .select({ count: count(verificationCasesTable.id) })
      .from(verificationCasesTable)
      .where(eq(verificationCasesTable.status, "pending"));
    const [{ count: activeListings }] = await db
      .select({ count: count(productsTable.id) })
      .from(productsTable)
      .where(eq(productsTable.status, "active"));
    const [{ count: flaggedPayments }] = await db
      .select({ count: count(paymentsTable.id) })
      .from(paymentsTable)
      .where(eq(paymentsTable.status, "failed"));
    const [{ total: grossMerchandiseValueNgn }] = await db
      .select({
        total: sql<number>`COALESCE(SUM(${paymentsTable.amountNgn}), 0)`,
      })
      .from(paymentsTable)
      .where(eq(paymentsTable.status, "paid"));
    const [{ count: openDisputes }] = await db
      .select({ count: count(orderDisputesTable.id) })
      .from(orderDisputesTable)
      .where(inArray(orderDisputesTable.status, ["open", "reviewing"]));
    res.json(
      GetAdminDashboardResponse.parse({
        pendingVerifications,
        activeListings,
        flaggedPayments,
        openDisputes,
        grossMerchandiseValueNgn: Number(grossMerchandiseValueNgn),
      }),
    );
  },
);

router.get(
  "/admin/verifications",
  ...adminOnly,
  async (req, res): Promise<void> => {
    const parsed = ListSellerVerificationsQueryParams.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const limit = parsed.data.limit ?? 50;
    const offset = parsed.data.offset ?? 0;
    const cases = await db
      .select({
        id: verificationCasesTable.id,
        sellerId: usersTable.clerkId,
        sellerName: usersTable.displayName,
        businessName: sellerProfilesTable.businessName,
        location: sellerProfilesTable.location,
        status: verificationCasesTable.status,
        submittedAt: verificationCasesTable.submittedAt,
      })
      .from(verificationCasesTable)
      .innerJoin(
        sellerProfilesTable,
        eq(verificationCasesTable.sellerId, sellerProfilesTable.id),
      )
      .innerJoin(usersTable, eq(sellerProfilesTable.userId, usersTable.id))
      .orderBy(desc(verificationCasesTable.status), desc(verificationCasesTable.submittedAt))
      .limit(limit)
      .offset(offset);
    res.json(ListSellerVerificationsResponse.parse(cases));
  },
);

router.patch(
  "/admin/verifications/:id/status",
  ...adminOnly,
  async (req, res): Promise<void> => {
    const params = UpdateSellerVerificationParams.safeParse(req.params);
    const parsed = UpdateSellerVerificationBody.safeParse(req.body);
    if (!params.success) {
      res.status(400).json({ error: params.error.message });
      return;
    }
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const [caseRow] = await db
      .select()
      .from(verificationCasesTable)
      .where(eq(verificationCasesTable.id, params.data.id))
      .limit(1);
    if (!caseRow) {
      res.status(404).json({ error: "Verification case not found." });
      return;
    }
    await db.transaction(async (tx) => {
      await tx
        .update(verificationCasesTable)
        .set({ status: parsed.data.status })
        .where(eq(verificationCasesTable.id, caseRow.id));
      await tx
        .update(sellerProfilesTable)
        .set({
          verificationStatus: parsed.data.status,
          verified: parsed.data.status === "approved",
        })
        .where(eq(sellerProfilesTable.id, caseRow.sellerId));
      await tx
        .update(farmsTable)
        .set({ verified: parsed.data.status === "approved" })
        .where(eq(farmsTable.sellerId, caseRow.sellerId));
      await tx
        .update(productsTable)
        .set({
          status: parsed.data.status === "approved" ? "active" : "inactive",
        })
        .where(
          and(
            eq(productsTable.sellerId, caseRow.sellerId),
            eq(productsTable.status, "pending"),
          ),
        );
    });
    const [response] = await db
      .select({
        id: verificationCasesTable.id,
        sellerId: usersTable.clerkId,
        sellerName: usersTable.displayName,
        businessName: sellerProfilesTable.businessName,
        location: sellerProfilesTable.location,
        status: verificationCasesTable.status,
        submittedAt: verificationCasesTable.submittedAt,
      })
      .from(verificationCasesTable)
      .innerJoin(
        sellerProfilesTable,
        eq(verificationCasesTable.sellerId, sellerProfilesTable.id),
      )
      .innerJoin(usersTable, eq(sellerProfilesTable.userId, usersTable.id))
      .where(eq(verificationCasesTable.id, caseRow.id));
    res.json(UpdateSellerVerificationResponse.parse(response));
  },
);

export default router;
