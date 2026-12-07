import { Alerts } from "@/components/alerts";
import { Cost } from "@/components/cost";
import { DataFlow } from "@/components/data-flow";
import { Flow } from "@/components/flow";
import { CallToAction, Footer } from "@/components/footer";
import { Guarantees } from "@/components/guarantees";
import { Hero } from "@/components/hero";
import { Nav } from "@/components/nav";
import { Pilot } from "@/components/pilot";
import { Problem } from "@/components/problem";
import { Quickstart } from "@/components/quickstart";
import { alertHeadline, getBenchmark, headline } from "@/lib/benchmark";

export default async function Home() {
  const b = await getBenchmark();
  // Shown once the latest release's benchmark measures alerts (schema 2).
  const alerts = alertHeadline(b);
  const firm = alerts.findIndex((a) => !a.rough && a.key === "tau-detectable-tau-actions");
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <Problem />
        {alerts.length > 0 && <Alerts shown={alerts} start={Math.max(firm, 0)} />}
        <Quickstart />
        <Flow />
        <Guarantees />
        <DataFlow />
        <Cost scenario={b.scenario} shown={headline(b)} usdPerMillion={b.usd_per_million_input_tokens} />
        <Pilot />
        <CallToAction />
      </main>
      <Footer />
    </>
  );
}
