import { redirect } from "next/navigation";
import { getActiveSession } from "@/platform/auth/session";

export default async function HomePage() {
  redirect((await getActiveSession()) ? "/preferences" : "/unlock");
}

