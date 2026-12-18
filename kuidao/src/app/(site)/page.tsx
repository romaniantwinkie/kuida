import { AgencyHome } from "@/components/site/agency-home";
import { LIVE } from "@/server/db";
import { MIAMI, foundingSpotsLeft, openShiftsNear } from "@/server/public-stats";

export const revalidate = 60;

export default async function Home() {
  const [spots, nearMiami] = await Promise.all([foundingSpotsLeft(), openShiftsNear(MIAMI.lat, MIAMI.lng, 15)]);
  return <AgencyHome spots={spots} nearMiami={nearMiami} live={LIVE} city={MIAMI.city} tz={MIAMI.tz} />;
}
