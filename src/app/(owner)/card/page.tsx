import type { Metadata } from "next";
import { cardFonts } from "@/components/card/fonts";
import { StampIcons } from "@/components/card/stamp-icons";
import { getProgramme } from "@/lib/programmes";
import { requireBusiness } from "@/lib/session";
import { Designer } from "./designer";

export const metadata: Metadata = { title: "Your card" };

export default async function CardPage() {
  const { businessId } = await requireBusiness();
  const { design, published, joinCode } = await getProgramme(businessId);
  return (
    <div className={`flex flex-col gap-6 ${cardFonts}`}>
      <StampIcons />
      <Designer saved={design} published={published} draftKey={`draft-${joinCode}`} />
    </div>
  );
}
