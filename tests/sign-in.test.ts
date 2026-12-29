import { expect, test } from "vitest";
import { db } from "@/lib/db";
import { networkOf, withinLimit } from "@/lib/limits";
import { createLink, endSession, ownerOf, spendLink } from "@/lib/sign-in";
import { emailAddress } from "@/lib/text";

test("a link signs its owner in once", async () => {
  const link = await createLink("once@example.com");
  const session = await spendLink(link);
  expect(await ownerOf(session!)).toMatchObject({ email: "once@example.com", businessId: null });
  expect(await spendLink(link)).toBeNull();
  await endSession(session!);
  expect(await ownerOf(session!)).toBeNull();
});

test("the same address is the same owner", async () => {
  const [a, b] = [await spendLink(await createLink("same@example.com")), await spendLink(await createLink("same@example.com"))];
  expect((await ownerOf(a!))!.id).toBe((await ownerOf(b!))!.id);
});

test("two clicks at once start one session", async () => {
  const link = await createLink("twice@example.com");
  const results = await Promise.all([spendLink(link), spendLink(link), spendLink(link)]);
  expect(results.filter(Boolean)).toHaveLength(1);
});

test("old links, old sessions and guesses don't work", async () => {
  const link = await createLink("old@example.com");
  await db().query("update sign_in_links set expires_at = now() - interval '1 second' where email = 'old@example.com'");
  expect(await spendLink(link)).toBeNull();
  const session = (await spendLink(await createLink("old@example.com")))!;
  await db().query("update sessions set expires_at = now() - interval '1 second' where owner_id = $1", [(await ownerOf(session))!.id]);
  expect(await ownerOf(session)).toBeNull();
  expect(await spendLink("guess")).toBeNull();
  expect(await ownerOf("guess")).toBeNull();
});

test("tokens are stored only as hashes", async () => {
  const link = await createLink("hash@example.com");
  const { rows } = await db().query("select encode(token_hash, 'escape') as h, token_hash from sign_in_links where email = 'hash@example.com'");
  expect(JSON.stringify(rows)).not.toContain(link);
});

test("tries are limited, and IPv6 is counted by network", async () => {
  const tries = [];
  for (let i = 0; i < 4; i++) tries.push(await withinLimit("someone", 3));
  expect(tries).toEqual([true, true, true, false]);
  expect(await withinLimit("someone else", 3)).toBe(true);
  expect(networkOf("2001:db8::1")).toBe(networkOf("2001:db8:0:0:9::2"));
  expect(networkOf("::ffff:1.2.3.4")).toBe("1.2.3.4");
});

test("email addresses are tidied, and anything else refused", () => {
  expect(emailAddress(" Me@Example.COM ")).toBe("me@example.com");
  for (const bad of ["", "me", "me@example", "a@b.c, d@e.f", "a b@c.de", `${"a".repeat(250)}@b.co`, null]) expect(emailAddress(bad)).toBeNull();
});
