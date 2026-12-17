import { useState } from "react";
import { RotateCcw } from "lucide-react-native";
import { PracticeCompletion } from "../components/PracticeCompletion";
import { Button } from "../components/ui";
import type { History } from "../domain/model";
import { useLocale } from "../i18n/LocaleProvider";

const sampleSession: History = {
  id: "dev-session-completion-preview",
  date: "2026-12-16T18:00:00.000Z",
  seconds: 540,
  done: 3,
  skipped: 0,
  total: 3,
  completed: true,
  drills: ["inside", "sole", "toe-taps"].map((id, slot) => ({
    id,
    slot,
    version: 1,
    difficulty: 1,
    status: "done",
    seconds: 180,
  })),
};

/** Memory-only sample: no practice, account, XP or league writes. */
export function DevSessionCompletionPreview({ navigation }: { navigation: any }) {
  const { locale } = useLocale();
  const [replay, setReplay] = useState(0);
  if (!__DEV__) return null;
  return (
    <PracticeCompletion
      key={replay}
      session={sampleSession}
      xp={36}
      saved
      saveError={false}
      preview
      animate
      onRetry={() => {}}
      onContinue={() => navigation.goBack()}
    >
      <Button
        label={locale === "es" ? "Repetir animación" : "Replay animation"}
        icon={RotateCcw}
        kind="secondary"
        onPress={() => setReplay((value) => value + 1)}
      />
    </PracticeCompletion>
  );
}
