import type { Metadata } from "next";
import { apple } from "@/lib/wallet/apple";
import { google } from "@/lib/wallet/google";

export const metadata: Metadata = { title: "Your privacy" };

/** For customers with a stamp card. Plain words, and only what the app does: change it when the app changes. */
export default function Privacy() {
  const contact = process.env.CONTACT_EMAIL;
  // Built once, so redeploy after turning a wallet on.
  const wallets = [apple() && "Apple Wallet", google() && "Google Wallet"].filter(Boolean).join(" or ");
  return (
    <main className="mx-auto flex w-full max-w-[640px] flex-col gap-8 px-5 py-10 sm:py-14">
      <h1 className="text-[32px] leading-tight font-semibold tracking-[-0.025em]">Your stamp card and your privacy</h1>
      <Part title="Whose card it is">
        <p>The shop you got your card from decides how it’s used. Kikai Stamps runs the cards for them, and only uses your details to do that. We don’t sell them, and one shop never sees that you have a card at another.</p>
      </Part>
      <Part title="What we keep">
        <ul className="flex list-disc flex-col gap-1.5 pl-5">
          <li>Your first name and email address.</li>
          <li>When your card was stamped and when you got a reward.</li>
          <li>For one day, a scrambled record of the network you signed up from, to stop misuse.</li>
          <li>Whether you said yes to offers{google() && ", by email or in Google Wallet"}, and when.</li>
          <li>Which offers we sent you for the shop.</li>
        </ul>
        <p>The shop can see all of this. They use it to run the card, to see who hasn’t been in for a while, and to put mistakes right.</p>
      </Part>
      <Part title="Emails">
        <p>We email you your card when you get it. The shop can only email you offers if you tick the box. That includes a note when your card is nearly full, or when you haven’t been stamped for a while. You can untick it on your card at any time, or press the link in any of those emails.</p>
      </Part>
      {wallets && (
        <Part title="Your phone’s wallet">
          <p>If you add your card to {wallets}, that company holds what the card shows: your first name, your stamps and the card’s code. It never gets your email address from us.</p>
          {!!apple() && <p>With Apple, your iPhone also gives us a code that lets us tell it when your card changes. We delete it when you take the card out of your wallet.</p>}
          <p>
            You get an alert when your card is stamped or you get a reward.{" "}
            {google() ? "In Google Wallet, you also get one for the shop’s offers if you tick the box for that. Google then holds the latest offer too. You can untick it on your card at any time." : "You never get one for adverts."} You can turn alerts off in your
            wallet.
          </p>
          <p>If the shop has told us where it is, your card may show on your phone when you’re close by. Your phone works that out by itself. Nobody is told where you are.</p>
        </Part>
      )}
      <Part title="Cookies">
        <p>One, so scanning the shop’s sign again opens your card. Nothing here tracks you, and there are no adverts.</p>
      </Part>
      <Part title="How long, and how to remove it">
        <p>We keep your card until you or the shop removes it. To remove it, open your card and choose “Remove my card”. That deletes your details and stamps straight away. Backups are kept for a short time, then overwritten.</p>
      </Part>
      <Part title="Questions">
        <p>
          Ask the shop first.{" "}
          {contact && (
            <>
              Or email us at{" "}
              <a href={`mailto:${contact}`} className="underline underline-offset-2">
                {contact}
              </a>
              .{" "}
            </>
          )}
          You can ask for a copy of what’s held about you, or for it to be corrected. If you’re not happy with the answer, you can complain to the{" "}
          <a href="https://ico.org.uk/make-a-complaint/" className="underline underline-offset-2">
            Information Commissioner’s Office
          </a>
          .
        </p>
      </Part>
    </main>
  );
}

function Part({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-2.5">
      <h2 className="text-xl font-semibold tracking-[-0.015em]">{title}</h2>
      {children}
    </section>
  );
}
