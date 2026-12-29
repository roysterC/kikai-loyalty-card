import { Logo } from "@/components/logo";
import { requireBusiness } from "@/lib/session";
import { Nav } from "./nav";

export default async function OwnerLayout({ children }: LayoutProps<"/">) {
  await requireBusiness();
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-16 max-w-[1040px] items-center justify-between gap-6 px-4 sm:px-6">
          <Logo />
          <Nav />
        </div>
      </header>
      {/* The space at the bottom is for the phone's tab bar. */}
      <main className="mx-auto flex max-w-[1040px] flex-col gap-6 px-4 pt-7 pb-32 sm:px-6 md:pt-10 md:pb-16">{children}</main>
    </>
  );
}
