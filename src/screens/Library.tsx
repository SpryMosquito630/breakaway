import { presentDrill, presentDrillTarget } from "../i18n/presentDrill";
import { drillName } from "../i18n/drillNames";
import { goalLabel, gearLabel, spaceLabel } from "../i18n/domainLabels";
import { countLabel, template } from "../i18n/templates";
import type { Goal } from "../domain/model";
import { useLocale } from "../i18n/LocaleProvider";
import { trainingCopy } from "../i18n/trainingPresentation";
import { profileForToday, trainingPlanToday } from "../domain/training";
import { DrillInstructions } from "../components/DrillInstructions";
import { haptic } from "../utils/haptics";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { AppAlert as Alert } from "../utils/alerts";
import {
  Bookmark,
  BookmarkCheck,
  ChevronDown,
  MoreHorizontal,
  Play,
  SlidersHorizontal,
} from "lucide-react-native";
import { useApp } from "../state/AppState";
import {
  allowed,
  goals,
  makeSession,
  replaceActiveDrill,
  getDrillDuration,
  time,
} from "../domain/model";
import {
  Page,
  Title,
  Button,
  Chip,
  DrillRow,
  SearchField,
  IconButton,
  Link,
} from "../components/ui";
import { useTheme } from "../theme/ThemeProvider";
import { adaptDrill } from "../domain/planning";
import { hasAvailableDrillVideo } from "../data/drill-video-availability";
export function Library({ navigation }: { navigation: any }) {
  const { data, catalog: drills } = useApp();
  const { C, s } = useTheme();
  const { text, locale } = useLocale();
  const [scope, setScope] = useState<"My setup" | "Saved" | "All">("My setup");
  const [skill, setSkill] = useState("All skills");
  const [customOnly, setCustomOnly] = useState(false);
  const [videoOnly, setVideoOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [manageOpen, setManageOpen] = useState(false);
  const [search, setSearch] = useState("");
  const refinements =
    Number(skill !== "All skills") + Number(customOnly) + Number(videoOnly);
  const extraFilters = refinements + Number(scope !== "My setup");
  const resetFilters = () => {
    setScope("My setup");
    setSkill("All skills");
    setCustomOnly(false);
    setVideoOnly(false);
  };
  const list = drills.filter(
    (d) =>
      (scope === "All" ||
        (scope === "Saved" && data.favorites?.includes(d.id)) ||
        (scope === "My setup" && allowed(d, profileForToday(data)))) &&
      (skill === "All skills" || d.skill === skill) &&
      (!customOnly || d.id.startsWith("custom-")) &&
      (!videoOnly || hasAvailableDrillVideo(d.id, data.profile.ageBand)) &&
      (drillName(d, locale) + " " + d.name + " " + d.skill)
        .toLowerCase()
        .includes(search.toLowerCase().trim()),
  );
  return (
    <Page contentStyle={{ gap: 16, paddingTop: 8 }}>
      <SearchField value={search} onChangeText={setSearch} />
      <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
        <Text style={[s.small, { flex: 1, minWidth: 0 }]}>
          {`${text(scope)} · ${countLabel(list.length, "drills", locale)}`}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            extraFilters
              ? template("library.filters", { count: extraFilters }, locale)
              : text("Filters")
          }
          accessibilityState={{ expanded: filtersOpen }}
          onPress={() => {
            haptic("selection");
            setFiltersOpen(!filtersOpen);
            setManageOpen(false);
          }}
          style={({ pressed }) => ({
            minHeight: 48,
            paddingHorizontal: 8,
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            borderRadius: 12,
            backgroundColor: pressed ? C.soft : "transparent",
          })}
        >
          <SlidersHorizontal
            size={18}
            strokeWidth={1.5}
            color={extraFilters ? C.green : C.muted}
          />
          <Text style={[s.small, { color: extraFilters ? C.green : C.muted }]}>
            {text("Filters")}
            {extraFilters ? ` · ${extraFilters}` : ""}
          </Text>
          <ChevronDown
            size={18}
            strokeWidth={1.5}
            color={C.muted}
            style={{ transform: [{ rotate: filtersOpen ? "180deg" : "0deg" }] }}
          />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={text("Manage library")}
          accessibilityState={{ expanded: manageOpen }}
          onPress={() => {
            haptic("selection");
            setManageOpen(!manageOpen);
            setFiltersOpen(false);
          }}
          style={({ pressed }) => ({
            minWidth: 48,
            minHeight: 48,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 12,
            backgroundColor: pressed ? C.soft : "transparent",
          })}
        >
          <MoreHorizontal size={18} strokeWidth={1.5} color={C.muted} />
        </Pressable>
      </View>
      {filtersOpen ? (
        <View
          style={{
            gap: 12,
            paddingVertical: 16,
            borderTopWidth: 1,
            borderBottomWidth: 1,
            borderColor: C.line,
          }}
        >
          <View
            style={{
              flexDirection: "row",
              gap: 8,
            }}
          >
            {(["My setup", "Saved", "All"] as const).map((f) => (
              <Pressable
                key={
                  f === "My setup"
                    ? text("My setup")
                    : f === "Saved"
                      ? text("Saved")
                      : text("All")
                }
                accessibilityRole="button"
                accessibilityState={{ selected: f === scope }}
                aria-pressed={f === scope}
                onPress={() => {
                  if (scope !== f) {
                    haptic("selection");
                    setScope(f);
                  }
                }}
                style={({ pressed }) => ({
                  flex: 1,
                  minHeight: 48,
                  paddingHorizontal: 8,
                  paddingVertical: 12,
                  alignItems: "center",
                  justifyContent: "center",
                  borderRadius: 12,
                  backgroundColor: f === scope || pressed ? C.soft : "transparent",
                })}
              >
                <Text
                  style={[
                    s.h3,
                    { color: f === scope ? C.ink : C.muted, textAlign: "center" },
                  ]}
                >
                  {f === "My setup"
                    ? text("My setup")
                    : f === "Saved"
                      ? text("Saved")
                      : text("All")}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {["All skills", ...goals].map((f) => (
              <Chip
                key={f}
                label={
                  f === "All skills" ? text("All skills") : goalLabel(f as Goal, locale)
                }
                selected={skill === f}
                onPress={() => setSkill(f)}
              />
            ))}
          </View>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Chip
              label={text("Videos")}
              selected={videoOnly}
              onPress={() => setVideoOnly(!videoOnly)}
            />
            <Chip
              label={text("Only my drills")}
              selected={customOnly}
              onPress={() => setCustomOnly(!customOnly)}
            />
          </View>
          {extraFilters ? (
            <Link label={trainingCopy[locale].resetFilters} onPress={resetFilters} />
          ) : null}
        </View>
      ) : null}
      {manageOpen ? (
        <View
          style={{
            gap: 12,
            paddingVertical: 16,
            borderTopWidth: 1,
            borderBottomWidth: 1,
            borderColor: C.line,
          }}
        >
          <Button
            kind="secondary"
            label={text("Create drill")}
            onPress={() => navigation.navigate("CustomDrillEditor")}
          />
          <Button
            kind="secondary"
            label={text("Playlists")}
            onPress={() => navigation.navigate("Playlists")}
          />
        </View>
      ) : null}
      <View>
        {list.map((d) => (
          <DrillRow
            key={d.id}
            drill={d}
            showArtworkPlayBadge={false}
            onPress={() => navigation.navigate("Detail", { id: d.id })}
          />
        ))}
        {!list.length ? (
          <View style={{ paddingVertical: 40, gap: 12 }}>
            <Text style={s.h2}>
              {scope === "Saved" && !search && !refinements
                ? text("No saved drills yet")
                : text("No drills found")}
            </Text>
            <Text style={s.body}>
              {scope === "Saved" && !search && !refinements
                ? text("Save drills to find them here.")
                : text("Try another search or reset filters.")}
            </Text>
            <Button
              kind="secondary"
              label={text("Browse all drills")}
              onPress={() => {
                setScope("All");
                setSkill("All skills");
                setCustomOnly(false);
                setVideoOnly(false);
                setSearch("");
              }}
            />
          </View>
        ) : null}
      </View>
    </Page>
  );
}
export function Detail({ navigation, route }: { navigation: any; route: any }) {
  const { data, update, catalog: drills } = useApp();
  const { C, s } = useTheme();
  const { text, locale } = useLocale();
  const base = drills.find((x) => x.id === route.params.id);
  const [difficulty, setDifficulty] = useState(
    base ? (adaptDrill(base, data.history).difficulty ?? 1) : 1,
  );
  if (!base)
    return (
      <Page>
        <Title
          title={text("Drill no longer available")}
          body={text("Your saved practice history is still available in Progress.")}
        />
        <Button label={text("Back to drills")} onPress={() => navigation.popToTop()} />
      </Page>
    );
  const variant = base.variants?.find((v) => v.difficulty === difficulty);
  const d = variant ? { ...base, ...variant, difficulty } : base;
  const shownVariants = presentDrill(base, locale).variants;
  const fits = allowed(d, profileForToday(data));
  const begin = () => {
    if (data.active) {
      Alert.alert(
        text("Session in progress"),
        text("Resume or end your current session first."),
        [
          {
            text: text("Cancel"),
            style: "cancel",
            onPress: () => haptic("selection"),
          },
          {
            text: text("Resume"),
            onPress: () => {
              haptic("medium");
              navigation.navigate("Practice");
            },
          },
        ],
      );
      return;
    }
    update((st) => ({
      ...st,
      active: makeSession([d.id], 5, Date.now(), [d]),
    }));
    navigation.navigate("Practice");
  };
  const start = () =>
    fits
      ? begin()
      : Alert.alert(
          text("Check your setup"),
          template(
            "library.setup",
            {
              space: spaceLabel(d.space, locale).toLowerCase(),
              gear: d.gear.length
                ? ` + ${d.gear.map((gear) => gearLabel(gear, locale)).join(" + ")}`
                : "",
            },
            locale,
          ),
          [
            {
              text: text("Cancel"),
              style: "cancel",
              onPress: () => haptic("selection"),
            },
            {
              text: text("Start drill"),
              onPress: () => {
                haptic("medium");
                begin();
              },
            },
          ],
        );
  return (
    <Page
      footer={
        <Button
          label={template(
            "practice.start",
            { time: time(getDrillDuration(5, 1)) },
            locale,
          )}
          icon={Play}
          onPress={start}
        />
      }
    >
      <View style={{ gap: 12 }}>
        <View style={[s.row, { alignItems: "flex-start" }]}>
          <View style={{ flex: 1, gap: 8 }}>
            <Title title={drillName(d, locale)} />
            <Text style={s.small}>
              {d.gear.length
                ? `${text("Ball")} + ${d.gear.map((gear) => gearLabel(gear, locale)).join(" + ")}`
                : text("Ball only")}{" "}
              · {spaceLabel(d.space, locale)}
            </Text>
          </View>
          <IconButton
            icon={data.favorites?.includes(d.id) ? BookmarkCheck : Bookmark}
            color={data.favorites?.includes(d.id) ? C.green : C.muted}
            label={
              data.favorites?.includes(d.id)
                ? text("Remove from saved drills")
                : text("Save drill")
            }
            onPress={() =>
              update((st) => ({
                ...st,
                favorites: st.favorites?.includes(d.id)
                  ? st.favorites.filter((id) => id !== d.id)
                  : [...(st.favorites ?? []), d.id],
              }))
            }
          />
        </View>
        {base.variants?.length ? (
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
              {base.variants?.map((v) => (
                <Chip
                  key={v.difficulty}
                  label={
                    shownVariants?.find((item) => item.difficulty === v.difficulty)
                      ?.label ?? v.label
                  }
                  selected={difficulty === v.difficulty}
                  onPress={() => setDifficulty(v.difficulty)}
                />
              ))}
            </View>
          </View>
        ) : null}
      </View>
      <DrillInstructions
        key={d.id}
        drill={d}
        note={[
          presentDrillTarget(d, variant?.target, getDrillDuration(5, 1), locale),
          base.variants?.length
            ? text("Two completed Easy sessions move your plan up a level.")
            : "",
          text("Start with an easy warm-up."),
        ]
          .filter(Boolean)
          .join("\n\n")}
      />
      {!fits ? (
        <Text style={[s.small, { color: C.danger }]}>
          {text("Requires a different setup from your plan.")}
        </Text>
      ) : null}
      {d.id.startsWith("custom-") ? (
        <Link
          label={text("Edit drill")}
          onPress={() => navigation.navigate("CustomDrillEditor", { id: d.id })}
        />
      ) : null}
    </Page>
  );
}
export function Replace({ navigation, route }: { navigation: any; route: any }) {
  const { data, update, catalog: drills } = useApp();
  const { C, s } = useTheme();
  const { text, locale } = useLocale();
  const { index, mode } = route.params;
  const ids =
    mode === "active" ? data.active?.ids || [] : trainingPlanToday(data, drills);
  const current = drills.find((d) => d.id === ids[index]);
  const list = drills.filter(
    (d) => allowed(d, profileForToday(data)) && !ids.includes(d.id),
  );
  return (
    <Page>
      <Text style={s.body}>
        {template(
          "library.replace",
          { name: current ? drillName(current, locale) : text("this drill") },
          locale,
        )}
      </Text>
      <View>
        {list.map((d) => (
          <DrillRow
            key={d.id}
            drill={d}
            action={text("Choose")}
            feedback="light"
            onPress={() => {
              update((st) => {
                if (mode === "active" && st.active) {
                  return {
                    ...st,
                    active: replaceActiveDrill(
                      st.active,
                      index,
                      d.id,
                      adaptDrill(d, st.history),
                    ),
                  };
                }
                const next = [...ids];
                next[index] = d.id;
                return { ...st, plan: next, planCustomized: true };
              });
              navigation.goBack();
            }}
          />
        ))}
        {!list.length ? (
          <Text style={s.body}>
            {text(
              "All matching drills are in use. Change your setup in Settings for more options.",
            )}
          </Text>
        ) : null}
      </View>
      {mode === "active" ? (
        <Text style={s.small}>
          {text("Practiced time stays saved. The new block starts fresh.")}
        </Text>
      ) : null}
    </Page>
  );
}
