import Link from "next/link";
import { button, Title } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="flex flex-col gap-4 pt-[calc(env(safe-area-inset-top)+20px)] md:pt-0">
      <Title>We can’t find that</Title>
      <p className="text-muted">They may have been removed, or removed their own card.</p>
      <Link href="/customers" className={`${button.primary} self-start`}>
        See your customers
      </Link>
    </div>
  );
}
