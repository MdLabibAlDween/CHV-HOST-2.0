import { redirect } from "next/navigation";

/** Old /client-area link now opens the native customer portal. */
export default function ClientArea() {
  redirect("/account");
}
