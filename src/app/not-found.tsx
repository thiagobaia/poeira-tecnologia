import { NotFoundClient } from "@/components/not-found-client";
import { getSiteBrandLogos } from "@/lib/site-config";

export default async function NotFound() {
  const logos = await getSiteBrandLogos();

  return <NotFoundClient logoUrl={logos.logoTextoPreto} />;
}
