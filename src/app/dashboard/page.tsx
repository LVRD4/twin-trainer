import Dashboard from "@/components/dashboard/Dashboard";
import { loadScenarios } from "@/lib/scenarios/load";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const { scenarios } = await loadScenarios();
  return <Dashboard scenarios={scenarios.map((s) => ({ id: s.id, title: s.title }))} />;
}
