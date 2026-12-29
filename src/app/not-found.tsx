import { Alone } from "@/components/ui";

export default function NotFound() {
  return (
    <Alone>
      <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.025em]">We can’t find that page</h1>
      <p className="text-muted">Check the address. If you scanned a sign, ask the shop whether it’s still in use.</p>
    </Alone>
  );
}
