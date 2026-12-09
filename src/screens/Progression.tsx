import { useMemo } from "react";
import { useLocale } from "../i18n/LocaleProvider";
import {
  progressionText,
  progressionTemplate,
  presentProgression,
  presentPersonalBest,
} from "../i18n/progressionCopy";
import { Text, View } from "react-native";
import { Award, Flag, GitBranch, Shield, Trophy } from "lucide-react-native";
import { useApp } from "../state/AppState";
import { useTheme } from "../theme/ThemeProvider";
import { Button, Choice, Page, SettingRow, Title } from "../components/ui";
import { drills } from "../data/drills";
import type { Drill } from "../domain/model";
import { dayKey, deriveProgression, latestPersonalBest } from "../progression/engine";
import { seasonPreferences } from "../progression/store";

function useProgression() {
  const app = useApp();
  const { locale } = useLocale();
  const catalog = (app as typeof app & { catalog?: Drill[] }).catalog ?? drills;
  const today = dayKey(new Date());
  const canonical = useMemo(
    () => deriveProgression(app.data, catalog),
    [app.data, catalog, today],
  );
  return { ...presentProgression(canonical, locale), data: app.data };
}
function Meter({
  value,
  target,
  label,
}: {
  value: number;
  target: number;
  label: string;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const line = (
    key: Parameters<typeof progressionTemplate>[0],
    values: Record<string, string | number>,
  ) => progressionTemplate(key, values, locale);
  return (
    <View
      accessible
      accessibilityLabel={line("meter", { label, value, target })}
      style={{ gap: 8 }}
    >
      <View style={s.row}>
        <Text style={[s.small, { flex: 1 }]}>{label}</Text>
        <Text style={s.h3}>
          {value} / {target}
        </Text>
      </View>
      <View
        style={{
          height: 6,
          backgroundColor: C.line,
          borderRadius: 3,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            height: 6,
            width: `${Math.min(100, (value / target) * 100)}%`,
            backgroundColor: C.green,
          }}
        />
      </View>
    </View>
  );
}
export function ProgressionSummary({ navigation }: { navigation: any }) {
  const p = useProgression();
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const best = presentPersonalBest(latestPersonalBest(p.data), locale);
  const copy = (key: Parameters<typeof progressionText>[0]) =>
    progressionText(key, locale);
  const line = (
    key: Parameters<typeof progressionTemplate>[0],
    values: Record<string, string | number>,
  ) => progressionTemplate(key, values, locale);
  return (
    <View style={{ gap: 16 }}>
      <View style={[s.card, { backgroundColor: C.pitchSoft, gap: 12 }]}>
        <View style={s.row}>
          <Text style={[s.h2, { flex: 1 }]}>
            {line("level", { level: p.level, rank: p.rank })}
          </Text>
          <Shield size={18} color={C.green} strokeWidth={1.5} aria-hidden={true} />
        </View>
        <Meter
          label={line("totalXP", { xp: p.xp })}
          value={p.xp - p.levelStart}
          target={p.levelEnd - p.levelStart}
        />
        <Text style={s.small}>
          {copy(
            "XP records completed practice and tests. Your ability scores come from assessments.",
          )}
        </Text>
      </View>
      {best ? (
        <View accessibilityLiveRegion="polite" style={{ gap: 4 }}>
          <Text style={s.h3}>{best.title}</Text>
          <Text style={s.small}>
            {best.detail} · {new Date(best.date).toLocaleDateString(locale)}
          </Text>
        </View>
      ) : null}
      <View style={[s.row, { flexWrap: "wrap" }]}>
        <Text style={[s.h3, { flexGrow: 1, flexBasis: 180 }]}>
          {line(p.weekDays === 1 ? "weekDay" : "weekDays", { days: p.weekDays })}
        </Text>
        <Text style={s.small}>
          {line(p.streak.current === 1 ? "streakOne" : "streak", {
            days: p.streak.current,
          })}
        </Text>
      </View>
      <View>
        <SettingRow
          label={copy("Challenges & badges")}
          value={line("challengeCount", {
            count: p.challenges.filter((c) => c.value >= c.target).length,
            total: p.challenges.length,
          })}
          icon={Trophy}
          onPress={() => navigation.navigate("Challenges")}
        />
        <SettingRow
          label={copy("Practice skill tree")}
          value={copy("Milestones earned through actual practice")}
          icon={GitBranch}
          onPress={() => navigation.navigate("SkillTree")}
        />
        <SettingRow
          label={copy("Season goals")}
          value={line(p.seasonDays === 1 ? "monthDay" : "monthDays", {
            days: p.seasonDays,
          })}
          icon={Flag}
          onPress={() => navigation.navigate("Seasons")}
        />
      </View>
    </View>
  );
}
export function Challenges() {
  const p = useProgression();
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const copy = (key: Parameters<typeof progressionText>[0]) =>
    progressionText(key, locale);
  const line = (
    key: Parameters<typeof progressionTemplate>[0],
    values: Record<string, string | number>,
  ) => progressionTemplate(key, values, locale);
  return (
    <Page>
      <Title
        title={copy("Challenges & badges")}
        body={copy(
          "Progress updates automatically from saved practice. There is nothing to claim twice.",
        )}
      />
      {p.challenges.map((c) => (
        <View
          key={c.id}
          style={{
            gap: 8,
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderColor: C.line,
          }}
        >
          <Text style={s.h3}>
            {c.value >= c.target ? "✓ " : ""}
            {c.title}
          </Text>
          <Text style={s.body}>{c.detail}</Text>
          <Meter
            label={c.value >= c.target ? copy("Complete") : copy("Progress")}
            value={Math.min(c.value, c.target)}
            target={c.target}
          />
        </View>
      ))}
      <Text style={s.small}>
        {copy(
          "Daily challenges reset at local midnight. Weekly challenges run Monday–Sunday. Challenges do not award bonus XP.",
        )}
      </Text>
      <Text style={s.h2}>{copy("Your badges")}</Text>
      {p.badges.map((b) => (
        <View
          key={b.id}
          style={{
            flexDirection: "row",
            gap: 12,
            paddingVertical: 12,
            borderBottomWidth: 1,
            borderColor: C.line,
          }}
        >
          <Award size={24} color={b.earned ? C.green : C.muted} />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={s.h3}>
              {b.title} · {b.earned ? copy("Earned") : copy("Locked")}
            </Text>
            <Text style={s.small}>{b.detail}</Text>
          </View>
        </View>
      ))}
      <Text style={s.h2}>{copy("How XP works")}</Text>
      <Text style={s.body}>
        {copy(
          "Each completed timed drill earns 10 XP plus 2 XP per full minute, up to 200 practice XP per day. A saved test earns 5 XP, once per test protocol per day. Skipped drills, partial blocks and sessions without drill records earn no XP.",
        )}
      </Text>
      <Text style={s.small}>
        {line("xpBreakdown", { xp: p.xp, practice: p.practiceXP, tests: p.testXP })}
      </Text>
    </Page>
  );
}
export function SkillTree() {
  const p = useProgression();
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const copy = (key: Parameters<typeof progressionText>[0]) =>
    progressionText(key, locale);
  const line = (
    key: Parameters<typeof progressionTemplate>[0],
    values: Record<string, string | number>,
  ) => progressionTemplate(key, values, locale);
  return (
    <Page>
      <Title
        title={copy("Practice skill tree")}
        body={copy(
          "Unlock practice milestones by returning and exploring. These milestones describe experience, not measured ability.",
        )}
      />
      {p.branches.map((branch) => (
        <View key={branch.skill} style={{ gap: 16, paddingVertical: 12 }}>
          <Text style={s.h2}>{branch.skill}</Text>
          <Text style={s.small}>
            {line("branch", {
              count: branch.count,
              days: branch.days,
              variety: branch.variety,
            })}
          </Text>
          {branch.nodes.map((node, index) => {
            const earned = node.value >= node.target;
            const open =
              index === 0 ||
              branch.nodes[index - 1].value >= branch.nodes[index - 1].target;
            return (
              <View key={node.title} style={{ flexDirection: "row", gap: 12 }}>
                <View style={{ width: 28, minHeight: 48, alignItems: "center" }}>
                  <Text style={[s.h3, { color: earned ? C.green : C.muted }]}>
                    {earned ? "✓" : open ? "○" : "·"}
                  </Text>
                  {index < 3 ? (
                    <View style={{ width: 1, flex: 1, backgroundColor: C.line }} />
                  ) : null}
                </View>
                <View style={{ flex: 1, gap: 4, paddingBottom: 16 }}>
                  <Text style={s.h3}>
                    {node.title} ·{" "}
                    {earned
                      ? copy("Unlocked")
                      : open
                        ? copy("In progress")
                        : copy("Locked")}
                  </Text>
                  <Text style={s.small}>{node.detail}</Text>
                  <Text style={s.small}>
                    {Math.min(node.value, node.target)}/{node.target}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      ))}
      <Text style={s.small}>
        {copy(
          "All training drills remain available. Unlocks acknowledge completed practice; they never restrict safe training choices.",
        )}
      </Text>
    </Page>
  );
}
export function Seasons() {
  const p = useProgression();
  const { s } = useTheme();
  const { locale } = useLocale();
  const copy = (key: Parameters<typeof progressionText>[0]) =>
    progressionText(key, locale);
  const line = (
    key: Parameters<typeof progressionTemplate>[0],
    values: Record<string, string | number>,
  ) => progressionTemplate(key, values, locale);
  const preferences = seasonPreferences.useStore();
  const target = preferences.data.goals[p.seasonKey] ?? 8;
  const seasonName = new Date(`${p.seasonKey}-01T12:00:00`).toLocaleDateString(locale, {
    month: "long",
    year: "numeric",
  });
  const previous = [...new Set(p.events.map((e) => e.day.slice(0, 7)))]
    .filter((key) => key !== p.seasonKey)
    .sort()
    .reverse();
  return (
    <Page>
      <Title
        title={seasonName}
        body={copy(
          "Each calendar month is a fresh season. Your lifetime XP and test results stay with you.",
        )}
      />
      <Text style={s.h2}>
        {p.seasonDays >= target
          ? copy("Season goal reached")
          : copy("Build your monthly rhythm")}
      </Text>
      <Meter
        label={copy("Practice days this season")}
        value={p.seasonDays}
        target={target}
      />
      <Text style={s.small}>
        {line("monthDrills", {
          count: p.season.length,
          minutes: Math.floor(p.season.reduce((n, e) => n + e.seconds, 0) / 60),
        })}
      </Text>
      <Text style={s.h2}>{copy("Choose your season goal")}</Text>
      <Text style={s.body}>
        {copy("Count practice days, with room for rest and recovery.")}
      </Text>
      {[4, 8, 12, 16].map((goal) => (
        <Choice
          key={goal}
          label={line("practiceDays", { days: goal })}
          selected={target === goal}
          onPress={() => {
            if (!preferences.ready || goal === target) return;
            void preferences.update((current) => ({
              ...current,
              goals: { ...current.goals, [p.seasonKey]: goal },
            }));
          }}
        />
      ))}
      {!preferences.ready ? (
        <Text style={s.small}>{copy("Loading your season goal…")}</Text>
      ) : null}
      {preferences.error ? (
        <>
          <Text style={s.body}>
            {locale === "es"
              ? "No se pudo guardar la meta en este dispositivo. Vuelve a intentarlo."
              : preferences.error}
          </Text>
          <Button
            label={copy("Retry saving goal")}
            kind="secondary"
            onPress={preferences.retry}
          />
        </>
      ) : null}
      {previous.length ? <Text style={s.h2}>{copy("Past seasons")}</Text> : null}
      {previous.map((key) => {
        const events = p.events.filter((e) => e.day.startsWith(key));
        const days = new Set(events.map((e) => e.day)).size;
        return (
          <View key={key} style={s.row}>
            <Text style={s.h3}>
              {new Date(`${key}-01T12:00:00`).toLocaleDateString(locale, {
                month: "short",
                year: "numeric",
              })}
            </Text>
            <Text style={s.small}>
              {line("past", { days, count: events.length })}
              {preferences.data.goals[key]
                ? line("pastGoal", { goal: preferences.data.goals[key] })
                : ""}
            </Text>
          </View>
        );
      })}
    </Page>
  );
}
