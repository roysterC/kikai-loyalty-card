import { headers } from "next/headers";
import { Problem } from "@/components/ui";
import { apple } from "@/lib/wallet/apple";
import { google } from "@/lib/wallet/google";

/**
 * Apple's and Google's own buttons, which mustn't be redrawn or resized out of
 * proportion. A phone sees only the one it can use; anything else sees both.
 * Plain links, so nothing is made until someone presses.
 */
export async function Wallets({ pageKey, problem }: { pageKey: string; problem: boolean }) {
  const agent = (await headers()).get("user-agent") ?? "";
  const isApple = /iPhone|iPod/.test(agent);
  const isAndroid = /Android/.test(agent);
  const showApple = !isAndroid && !!apple();
  const showGoogle = !isApple && !!google();
  if (!showApple && !showGoogle) return null;
  return (
    <div className="flex flex-col items-center gap-4">
      {problem && <Problem>We couldn’t add it just now. Please try again in a few minutes. This page works at the till too.</Problem>}
      {/* eslint-disable @next/next/no-img-element -- an SVG has nothing to optimise */}
      {showApple && (
        <a href={`/c/${pageKey}/apple`} className="rounded-xl">
          <img src="/add-to-apple-wallet.svg" alt="Add to Apple Wallet" className="h-13 w-auto" />
        </a>
      )}
      {showGoogle && (
        <a href={`/c/${pageKey}/google`} className="rounded-full">
          <img src="/add-to-google-wallet.svg" alt="Add to Google Wallet" width={294} height={52} />
        </a>
      )}
      {/* eslint-enable @next/next/no-img-element */}
    </div>
  );
}
