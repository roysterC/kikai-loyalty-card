import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Logo } from "@/components/logo";
import { Alone } from "@/components/ui";
import { currentOwner } from "@/lib/session";
import { SignInForm } from "./form";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignIn() {
  if (await currentOwner()) redirect("/home");
  return (
    <Alone className="gap-10!">
      <Logo />
      <SignInForm />
    </Alone>
  );
}
