import Link from "next/link";
import { button, Title } from "@/components/ui";

export default function NotFound() {
  return (
    <>
      <Title>We can’t find that</Title>
      <p className="text-muted">They may have been removed, or removed their own card.</p>
      <Link href="/" className={`${button.primary} self-start`}>
        See your customers
      </Link>
    </>
  );
}
