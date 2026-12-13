import { Text } from "react-native";
import { getDrillDemo } from "../data/drill-demos";
import { getProfessionalDrillReference } from "../data/drill-professional-references";
import { canEmbedYoutubeDemo } from "../domain/drillVideo";
import { useLocale } from "../i18n/LocaleProvider";
import { practiceFlowCopy } from "../i18n/practiceFlow";
import { useApp } from "../state/AppState";
import { DrillDemo } from "./DrillDemo";
import { OnlineDrillDemo } from "./OnlineDrillDemo";
import { useTheme } from "./ui";

/** Preparation and Practice use real footage; credits remain in Settings. */
export function PracticeDrillVideo({ id }: { id: string }) {
  const { data } = useApp();
  const { locale } = useLocale();
  const { s } = useTheme();
  const demo = getDrillDemo(id);
  if (demo && demo.kind !== "youtube") return <DrillDemo id={id} expanded compact />;
  const reference = getProfessionalDrillReference(id);
  const online =
    reference && canEmbedYoutubeDemo(reference, data.profile.ageBand)
      ? reference
      : demo?.kind === "youtube" && canEmbedYoutubeDemo(demo, data.profile.ageBand)
        ? demo
        : undefined;
  if (online) return <OnlineDrillDemo demo={online} preferred compact />;
  return <Text style={s.small}>{practiceFlowCopy(locale).videoUnavailable}</Text>;
}
