import { PricingPage } from "@/components/site/pricing-page";
import { foundingSpotsLeft } from "@/server/public-stats";

export const metadata = { title: "Pricing" };
export const revalidate = 60;

export default async function Page() {
  return <PricingPage spotsLeft={await foundingSpotsLeft()} />;
}
