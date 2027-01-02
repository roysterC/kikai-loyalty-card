import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { cardFonts } from "@/components/card/fonts";
import { StampIcons } from "@/components/card/stamp-icons";
import { currentOwner } from "@/lib/session";
import { Steps } from "./steps";

export const metadata: Metadata = { title: "Your card" };

export default async function Setup() {
  const owner = await currentOwner();
  if (!owner) redirect("/sign-in");
  if (owner.businessId) redirect("/home");
  return (
    <div className={`sm:py-8 ${cardFonts}`}>
      <StampIcons />
      <Steps />
    </div>
  );
}
