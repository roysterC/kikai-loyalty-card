import { randomUUID } from "node:crypto";
import { beforeAll, expect, test } from "vitest";
import { getCustomer, listCustomers, removeCustomer, setOffers } from "@/lib/customers";
import { db, withBusiness } from "@/lib/db";
import { addMessage, cancelMessage, listMessages, ukToday } from "@/lib/messages";
import { getProgramme } from "@/lib/programmes";
import { listScanners, switchOff } from "@/lib/scanners";
import { addStamp, giveReward, look, scan, undo } from "@/lib/stamps";
import { customer, ledger, shop } from "./helpers";

let ours: Awaited<ReturnType<typeof shop>>, theirs: typeof ours, theirCustomer: Awaited<ReturnType<typeof customer>>;
beforeAll(async () => {
  [ours, theirs] = [await shop("Ours"), await shop("Theirs")];
  await customer(ours.businessId);
  theirCustomer = await customer(theirs.businessId);
  await db().query("insert into apple_devices (device_id, customer_id, business_id, push_token) values ('phone', $1, $2, 'ab')", [theirCustomer.id, theirs.businessId]);
  await scan(theirs.businessId, theirCustomer.code, randomUUID(), { scannerId: theirs.scannerId });
  await setOffers(theirs.businessId, theirCustomer.id, "Yes");
  await addMessage(theirs.businessId, { id: randomUUID(), body: "Hello", audience: "everyone", customerId: null, sendOn: ukToday() }, 42);
});

const tables = ["businesses", "programmes", "customers", "consents", "scanners", "ledger", "apple_devices", "wallet_updates", "messages", "deliveries"];

test("every table that belongs to a business is locked to it", async () => {
  const { rows } = await db().query<{ table_name: string; rls: boolean }>(
    `select c.table_name, k.relrowsecurity as rls from information_schema.columns c join pg_class k on k.oid = c.table_name::regclass
     where c.table_schema = 'public' and c.column_name = 'business_id'`,
  );
  expect(rows.map((r) => r.table_name).sort()).toEqual(tables.filter((t) => t !== "businesses").sort());
  expect(rows.every((r) => r.rls)).toBe(true);
});

test.each(tables)("a query with no conditions sees only our own %s", async (table) => {
  const id = table === "businesses" ? "id" : "business_id";
  const seen = await withBusiness(ours.businessId, (c) => c.query(`select distinct ${id} as id from ${table}`));
  expect(seen.rows.every((r) => r.id === ours.businessId)).toBe(true);
  // And the other shop does have some to hide.
  expect((await withBusiness(theirs.businessId, (c) => c.query(`select from ${table}`))).rowCount).toBeGreaterThan(0);
});

test.each(["owners", "sessions", "sign_in_links", "attempts"])("%s can't be read as a business at all", async (table) => {
  await expect(withBusiness(ours.businessId, (c) => c.query(`select from ${table}`))).rejects.toThrow("permission denied");
});

test("no business named means nothing is seen, and the setting doesn't outlive the transaction", async () => {
  await withBusiness(ours.businessId, (c) => c.query("select 1"));
  const client = await db().connect();
  try {
    await client.query("begin; set local role stamps_tenant");
    expect((await client.query("select from customers")).rowCount).toBe(0);
    await client.query("rollback");
    expect((await client.query("select current_user <> 'stamps_tenant' as back")).rows[0].back).toBe(true);
  } finally {
    client.release();
  }
});

test("we can't write to another shop, or put our rows in it", async () => {
  await withBusiness(ours.businessId, (c) => c.query("update businesses set name = 'Hacked'"));
  expect((await getProgramme(theirs.businessId)).name).toBe("Theirs");
  await expect(
    withBusiness(ours.businessId, (c) => c.query("insert into customers (business_id, name, email, card_code, page_key) values ($1, 'x', 'x@example.com', 'x', 'x')", [theirs.businessId])),
  ).rejects.toThrow("row-level security");
  await expect(
    withBusiness(ours.businessId, (c) => c.query("insert into ledger (business_id, customer_id, kind, amount) values ($1, $2, 'stamp', 1)", [ours.businessId, theirCustomer.id])),
  ).rejects.toThrow("foreign key");
});

test("the app's own functions treat another shop's customer as unknown", async () => {
  const before = await ledger(theirCustomer.id);
  const owner = { owner: true, note: null } as const;
  const { rows } = await db().query("select id from ledger where customer_id = $1", [theirCustomer.id]);
  expect(await look(ours.businessId, theirCustomer.code)).toBeNull();
  expect(await scan(ours.businessId, theirCustomer.code, randomUUID(), { scannerId: ours.scannerId })).toEqual({ result: "unknown" });
  expect(await addStamp(ours.businessId, theirCustomer.id, randomUUID(), null)).toEqual({ result: "unknown" });
  expect(await giveReward(ours.businessId, theirCustomer.id, randomUUID(), owner)).toEqual({ result: "unknown" });
  expect(await undo(ours.businessId, theirCustomer.id, rows[0].id, owner)).toEqual({ result: "unknown" });
  expect(await getCustomer(ours.businessId, theirCustomer.id, 42)).toBeNull();
  await removeCustomer(ours.businessId, theirCustomer.id);
  await setOffers(ours.businessId, theirCustomer.id, null);
  await switchOff(ours.businessId, theirs.scannerId);
  const later = { id: randomUUID(), body: "Later", audience: "everyone", customerId: null, sendOn: "2999-01-01" } as const;
  await addMessage(theirs.businessId, later, 42);
  await cancelMessage(ours.businessId, later.id);
  expect((await listMessages(theirs.businessId)).waiting).toHaveLength(1);
  await expect(addMessage(ours.businessId, { ...later, id: randomUUID(), audience: "one", customerId: theirCustomer.id }, 42)).rejects.toThrow("foreign key");
  expect(await ledger(theirCustomer.id)).toEqual(before);
  expect((await listCustomers(theirs.businessId, 28))[0].offers).toBe(true);
  expect(await listScanners(theirs.businessId)).toHaveLength(1);
});

test("the ledger can't be changed or emptied", async () => {
  await expect(withBusiness(theirs.businessId, (c) => c.query("update ledger set amount = 5"))).rejects.toThrow("permission denied");
  await expect(withBusiness(theirs.businessId, (c) => c.query("delete from ledger"))).rejects.toThrow("permission denied");
});
