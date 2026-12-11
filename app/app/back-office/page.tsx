import { redirect } from "next/navigation";

export const metadata = { title: "Back office" };

export default function BackOfficePage() {
  redirect("/app/back-office/overview");
}
