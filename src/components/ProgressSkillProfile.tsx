import { useLocale } from "../i18n/LocaleProvider";
import {
  progressText,
  progressTemplate,
  presentAssessmentProtocol,
  skillNames,
  type ProgressCopyKey,
} from "../i18n/progressCopy";
import { formatNumber } from "../i18n/catalog";
import { progressPresentation } from "../i18n/progressPresentation";
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useEffect, useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import Svg, { Circle, Line, Polygon } from "react-native-svg";
import { useApp } from "../state/AppState";
import { useTheme } from "../theme/ThemeProvider";
import { type AssessmentSkill } from "../domain/assessments";
import { radarPoint, skillProfile } from "../domain/skillProfile";
import { haptic } from "../utils/haptics";
import { SkillHistorySheet } from "./SkillHistorySheet";
import { Button, Disclosure } from "./ui";
import { ChevronRight } from "lucide-react-native";

// Start with a solo, small-space coordination test. This order is independent
// of questionnaire answers and is never a diagnosis of a player's ability.
const baselineOrder: AssessmentSkill[] = [
  "physical",
  "defending",
  "passing",
  "shooting",
  "dribbling",
  "pace",
];

/** Saved, versioned tests only. Missing tests never contribute a radar value. */
export function ProgressSkillProfile({
  onAssess,
}: {
  onAssess: (skill: AssessmentSkill) => void;
}) {
  const { data } = useApp();
  const { locale } = useLocale();
  const text = (key: ProgressCopyKey) => progressText(key, locale);
  const copy = (key: Parameters<typeof progressPresentation>[0]) =>
    progressPresentation(key, locale);
  const { C, s } = useTheme();
  const { fontScale } = useWindowDimensions();
  const focused = useIsFocused();
  const [selected, setSelected] = useState<AssessmentSkill | null>(null);
  useEffect(() => {
    if (!focused) setSelected(null);
  }, [focused]);
  const profile = skillProfile(false, data.assessments);
  const points = (value: number) =>
    profile.skills
      .map((_, i) => {
        const p = radarPoint(i, value, 68);
        return `${p.x},${p.y}`;
      })
      .join(" ");
  // Larger text gets the same six targets in normal flow, without clipped axes.
  const empty = profile.coverage === 0;
  const stacked = fontScale > 1.3 || empty;
  const nextSkill = baselineOrder.find(
    (id) => profile.skills.find((skill) => skill.id === id)?.rating === null,
  );
  const nextProtocol = nextSkill ? presentAssessmentProtocol(nextSkill, locale) : null;
  const skillButtons = profile.skills.map((skill, i) => {
    const raw = skill.latest
      ? `${presentAssessmentProtocol(skill.id, locale).count}: ${formatNumber(skill.latest.value, locale)}`
      : null;
    return (
      <Pressable
        key={skill.id}
        accessibilityRole="button"
        accessibilityLabel={progressTemplate(
          "skill",
          {
            name: locale === "es" ? skillNames[skill.id] : skill.name,
            state:
              skill.rating === null
                ? text("not tested")
                : progressTemplate(
                    "score",
                    { score: skill.rating, raw: raw ?? "" },
                    locale,
                  ),
            action: skill.latest ? text("View history and retest") : text("Take test"),
          },
          locale,
        )}
        accessibilityState={{ expanded: selected === skill.id }}
        onPress={() => {
          haptic("selection");
          if (skill.latest) setSelected(skill.id);
          else onAssess(skill.id);
        }}
        style={({ pressed }) => [
          styles.skill,
          empty
            ? [styles.emptySkill, { borderColor: C.line }]
            : stacked
              ? styles.stackedSkill
              : [styles.axis, axisPositions[i]],
          { opacity: pressed ? 0.6 : 1 },
        ]}
      >
        <Text
          style={[
            s.h3,
            {
              color: C.ink,
              textAlign: empty ? "left" : "center",
              flex: empty ? 1 : undefined,
            },
          ]}
        >
          {locale === "es" ? skillNames[skill.id] : skill.name}
        </Text>
        {empty ? (
          <ChevronRight color={C.muted} size={18} strokeWidth={1.5} />
        ) : (
          <Text
            style={[styles.score, { color: skill.rating === null ? C.muted : C.green }]}
          >
            {skill.rating ?? "—"}
          </Text>
        )}
      </Pressable>
    );
  });
  return (
    <>
      <View style={styles.surface}>
        {empty && nextSkill && nextProtocol ? (
          <>
            <View style={{ gap: 8 }}>
              <Text accessibilityRole="header" style={s.h2}>
                {copy("Start with toe taps")}
              </Text>
              <Text style={s.body}>{copy("Save a result to compare next time.")}</Text>
            </View>
            <View style={{ gap: 4 }}>
              <Text style={s.h3}>{nextProtocol.title}</Text>
              <Text style={s.small}>{nextProtocol.setup}</Text>
            </View>
            <Button
              label={copy("View test setup")}
              kind="lime"
              onPress={() => onAssess(nextSkill)}
            />
            <Disclosure label={copy("All skill tests")}>
              <View>{skillButtons}</View>
            </Disclosure>
          </>
        ) : (
          <>
            <View style={[s.row, { flexWrap: "wrap" }]}>
              <Text accessibilityRole="header" style={[s.h2, { color: C.ink, flex: 1 }]}>
                {text("Skill profile")}
              </Text>
              {profile.overall !== null ? (
                <View
                  accessible
                  accessibilityLabel={progressTemplate(
                    "overall",
                    { score: profile.overall },
                    locale,
                  )}
                  style={styles.overall}
                >
                  <Text style={s.small}>{text("OVR")}</Text>
                  <Text style={[styles.score, { color: C.green }]}>
                    {profile.overall}
                  </Text>
                </View>
              ) : null}
            </View>
            <View style={styles.radar}>
              <Svg
                width="100%"
                height="100%"
                viewBox="0 0 300 300"
                {...(Platform.OS === "web"
                  ? { "aria-hidden": true }
                  : { accessible: false })}
              >
                {[25, 50, 75, 100].map((level) => (
                  <Polygon
                    key={level}
                    points={points(level)}
                    fill="none"
                    stroke={C.ink}
                    strokeOpacity={0.22}
                    strokeWidth={1}
                  />
                ))}
                {profile.skills.map((skill, i) => {
                  const end = radarPoint(i, 100, 68);
                  return (
                    <Line
                      key={skill.id}
                      x1={150}
                      y1={150}
                      x2={end.x}
                      y2={end.y}
                      stroke={C.ink}
                      strokeOpacity={0.22}
                    />
                  );
                })}
                {profile.coverage === 6 ? (
                  <Polygon
                    points={profile.skills
                      .map((skill, i) => {
                        const p = radarPoint(i, skill.rating!, 68);
                        return `${p.x},${p.y}`;
                      })
                      .join(" ")}
                    fill={C.green}
                    fillOpacity={0.18}
                    stroke={C.green}
                    strokeWidth={2}
                  />
                ) : null}
                {profile.skills.map((skill, i) => {
                  if (skill.rating === null) return null;
                  const p = radarPoint(i, skill.rating, 68);
                  return <Circle key={skill.id} cx={p.x} cy={p.y} r={4} fill={C.green} />;
                })}
              </Svg>
              {!stacked ? skillButtons : null}
            </View>
            {stacked ? <View style={styles.stacked}>{skillButtons}</View> : null}
            <Text style={[s.small, styles.hint]}>
              {progressTemplate("coverage", { count: profile.coverage }, locale)}
            </Text>
            {nextSkill && nextProtocol ? (
              <View style={{ gap: 8 }}>
                <Text accessibilityRole="header" style={s.h3}>
                  {copy("Next baseline test")}
                </Text>
                <Text style={s.body}>{nextProtocol.title}</Text>
                <Text style={s.small}>{nextProtocol.setup}</Text>
                <Button
                  label={copy("View test setup")}
                  kind="secondary"
                  onPress={() => onAssess(nextSkill)}
                />
              </View>
            ) : null}
          </>
        )}
      </View>
      <SkillHistorySheet
        skill={profile.skills.find((skill) => skill.id === selected)}
        onClose={() => setSelected(null)}
        onAssess={onAssess}
      />
    </>
  );
}

const axisPositions = [
  { top: 0, left: "34%", width: "32%" },
  { top: "21%", right: 0 },
  { bottom: "21%", right: 0 },
  { bottom: 0, left: "34%", width: "32%" },
  { bottom: "21%", left: 0 },
  { top: "21%", left: 0 },
] as const;
const styles = StyleSheet.create({
  surface: {
    gap: 16,
    width: "100%",
    maxWidth: 480,
    alignSelf: "center",
  },
  overall: { flexDirection: "row", alignItems: "center", gap: 8 },
  radar: {
    width: "100%",
    maxWidth: 320,
    aspectRatio: 1,
    position: "relative",
    alignSelf: "center",
    marginVertical: 4,
  },
  skill: {
    minHeight: 56,
    minWidth: 44,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  axis: { position: "absolute", width: "31%" },
  score: {
    fontFamily: "IBMPlexMono_500Medium",
    fontSize: 26,
    lineHeight: 34,
    fontVariant: ["tabular-nums"],
  },
  stacked: { flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 8 },
  stackedSkill: { flexGrow: 1, flexBasis: "40%" },
  emptySkill: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  hint: { textAlign: "center" },
});
