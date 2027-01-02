import type { Metadata } from "next";
import { getProgramme } from "@/lib/programmes";
import { requireBusiness } from "@/lib/session";
import { saveCard } from "./actions";
import { Designer } from "./designer";

export const metadata: Metadata = { title: "Change your card" };

export default async function ChangeCard() {
  const { businessId } = await requireBusiness();
  const { design, published, joinCode } = await getProgramme(businessId);
  return <Designer saved={design} published={published} draftKey={`draft-${joinCode}`} save={saveCard} />;
}
