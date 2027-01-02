import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getCustomer } from "@/lib/customers";
import { myProgramme, requireBusiness } from "@/lib/session";
import { isUuid } from "@/lib/text";
import { CustomerView } from "./view";

export const metadata: Metadata = { title: "Customer" };

export default async function CustomerPage({ params, searchParams }: PageProps<"/customers/[id]">) {
  const [{ businessId }, { design, usualGapDays }, { id }, { problem }] = await Promise.all([requireBusiness(), myProgramme(), params, searchParams]);
  const customer = isUuid(id) ? await getCustomer(businessId, id, usualGapDays) : null;
  if (!customer) notFound();
  return <CustomerView customer={customer} design={design} now={new Date()} cantUndo={problem === "undo"} />;
}
