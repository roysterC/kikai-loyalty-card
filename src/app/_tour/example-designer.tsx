"use client";

import { Designer } from "@/app/(owner)/card/change/designer";
import type { CardDesign } from "@/lib/card-design";

/** The editor, with nowhere to save. */
export const ExampleDesigner = ({ design }: { design: CardDesign }) => <Designer saved={design} published draftKey="example" save={async () => undefined} />;
