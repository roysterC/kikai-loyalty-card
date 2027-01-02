import { redirect } from "next/navigation";
import { currentOwner } from "@/lib/session";

export default async function Root() {
  redirect((await currentOwner()) ? "/home" : "/sign-in");
}
