"use client";

import { useRouter } from "next/navigation";
import StudioApp from "./studio";

export default function HostingerStudio() {
  const router = useRouter();

  async function logout() {
    await fetch("/api/owner-auth", { method: "DELETE" });
    router.replace("/login");
    router.refresh();
  }

  return <StudioApp onLogout={() => void logout()} />;
}
