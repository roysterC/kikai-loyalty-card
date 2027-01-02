import type { Metadata } from "next";
import { getMessaging, listMessages } from "@/lib/messages";
import { myProgramme, requireBusiness } from "@/lib/session";
import { apple } from "@/lib/wallet/apple";
import { google } from "@/lib/wallet/google";
import { TabTitle } from "../title";
import { MessagesView } from "./view";

export const metadata: Metadata = { title: "Messages" };
/** Sending carries on after the page has answered. */
export const maxDuration = 300;

export default async function Messages() {
  const [{ businessId }, { design }] = await Promise.all([requireBusiness(), myProgramme()]);
  const [{ waiting, sent }, { auto, place }] = await Promise.all([listMessages(businessId), getMessaging(businessId)]);
  return (
    <div className="flex max-w-[600px] flex-col gap-4 pt-[calc(env(safe-area-inset-top)+20px)] pb-44 md:pt-0 md:pb-16">
      <TabTitle design={design}>Messages</TabTitle>
      <MessagesView design={design} waiting={waiting} sent={sent} auto={auto} place={place} now={new Date()} wallets={{ apple: !!apple(), google: !!google() }} />
    </div>
  );
}
