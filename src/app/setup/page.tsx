import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { Alone } from "@/components/ui";
import { currentOwner } from "@/lib/session";
import { SetupForm } from "./form";

export const metadata: Metadata = { title: "Your business" };

export default async function Setup() {
  const owner = await currentOwner();
  if (!owner) redirect("/sign-in");
  if (owner.businessId) redirect("/");
  return (
    <Alone className="gap-10!">
      <Logo />
      <SetupForm />
    </Alone>
  );
}
