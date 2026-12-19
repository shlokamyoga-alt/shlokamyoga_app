import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Owner sign in · Shlokam Yoga" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ return_to?: string }>;
}) {
  const params = await searchParams;
  const returnTo =
    params.return_to?.startsWith("/") && !params.return_to.startsWith("//")
      ? params.return_to
      : "/";
  return <LoginForm returnTo={returnTo} />;
}
