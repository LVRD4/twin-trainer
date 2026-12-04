import TrainerStation from "@/components/trainer/TrainerStation";
import { loadScenarios } from "@/lib/scenarios/load";
import { currentProfile } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function TrainPage() {
  const [{ scenarios }, { user, profile }] = await Promise.all([loadScenarios(), currentProfile()]);
  return (
    <TrainerStation
      scenarios={scenarios}
      moduleName="Module 1: Arden AW-4 press"
      signedIn={!!user}
      displayName={profile?.display_name ?? null}
    />
  );
}
