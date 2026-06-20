import { redirect } from "next/navigation";
import { createClient } from "@/utils/supabase/server";
import ActivateClient from "./ActivateClient";

export default async function ActivatePage(props: PageProps<"/activate">) {
  const searchParams = await props.searchParams;
  const tag = searchParams?.tag as string | undefined;

  if (!tag) redirect("/dashboard/tags");

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    const returnUrl = `/activate?tag=${encodeURIComponent(tag)}`;
    redirect(`/auth/signup?next=${encodeURIComponent(returnUrl)}`);
  }

  return <ActivateClient tag={tag} />;
}
