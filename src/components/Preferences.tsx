import { useLocale } from "../i18n/LocaleProvider";
import { positionLabel, goalLabel, weekdayLabel } from "../i18n/domainLabels";
import { haptic } from "../utils/haptics";
import { Text, View, ScrollView, Pressable } from "react-native";
import { Profile, days, goals, positions } from "../domain/model";
import { Chip, Choice } from "./ui";
import { useTheme } from "../theme/ThemeProvider";
export function PreferenceFields({
  profile,
  onChange,
  section = "all",
  explicitEquipment = false,
}: {
  profile: Partial<Profile>;
  onChange: (p: Partial<Profile>) => void;
  explicitEquipment?: boolean;
  section?: "all" | "position" | "goal" | "experience" | "schedule" | "setup";
}) {
  const { C, s } = useTheme();
  const { text, locale } = useLocale();
  const set = <K extends keyof Profile>(key: K, value: Profile[K] | undefined) =>
    onChange({ ...profile, [key]: value });
  const toggle = (key: "days" | "gear", v: string) => {
    const current = profile[key] ?? [];
    const next = current.includes(v) ? current.filter((x) => x !== v) : [...current, v];
    set(key, key === "gear" && explicitEquipment && next.length === 0 ? undefined : next);
  };
  return (
    <View style={{ gap: 28 }}>
      {section === "all" || section === "position" ? (
        <View style={s.stack}>
          {section === "all" ? <Text style={s.h2}>{text("Position")}</Text> : null}
          {positions.map((position) => (
            <Choice
              key={position}
              label={positionLabel(position, locale)}
              selected={profile.position === position}
              detail={
                position === "Goalkeeper"
                  ? text("Ball work and distribution")
                  : position === "Defender"
                    ? text("Receiving and playing out")
                    : position === "Midfielder"
                      ? text("Passing and both-foot confidence")
                      : position === "Forward"
                        ? text("Dribbling and close control")
                        : text("Keep your training balanced")
              }
              onPress={() => set("position", position)}
            />
          ))}
          <Text style={s.small}>
            {text("Your focus comes first. Position helps choose supporting drills.")}
          </Text>
        </View>
      ) : null}
      {section === "all" || section === "goal" ? (
        <View style={s.stack}>
          {section === "all" ? <Text style={s.h2}>{text("Focus")}</Text> : null}
          {goals.map((g) => (
            <Choice
              key={g}
              label={goalLabel(g, locale)}
              detail={
                g === "Ball control"
                  ? text("Close touches and receiving")
                  : g === "Dribbling"
                    ? text("Turns and changes of direction")
                    : g === "Passing"
                      ? text("Weight, accuracy and receiving")
                      : text("Build confidence on both sides")
              }
              selected={profile.goal === g}
              onPress={() => set("goal", g)}
            />
          ))}
        </View>
      ) : null}
      {section === "all" || section === "experience" ? (
        <View style={s.stack}>
          {section === "all" ? <Text style={s.h2}>{text("Experience")}</Text> : null}
          {["New to training", "Some experience"].map((v) => (
            <Choice
              key={v}
              label={
                v === "New to training"
                  ? text("New to training")
                  : text("Some experience")
              }
              detail={
                v === "New to training"
                  ? text("Start with the foundations")
                  : text("Build on a familiar routine")
              }
              selected={profile.experience === v}
              onPress={() => set("experience", v)}
            />
          ))}
        </View>
      ) : null}
      {section === "all" || section === "schedule" ? (
        <View style={{ gap: 20 }}>
          <View style={s.stack}>
            <Text style={s.h3}>{text("Training days")}</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 2 }}
            >
              {days.map((d) => (
                <Pressable
                  key={d}
                  accessibilityRole="checkbox"
                  accessibilityLabel={weekdayLabel(d, locale)}
                  accessibilityState={{
                    checked: profile.days?.includes(d) ?? false,
                  }}
                  onPress={() => {
                    haptic(profile.days?.includes(d) ? "toggle-off" : "toggle-on");
                    toggle("days", d);
                  }}
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 10,
                    alignItems: "center",
                    justifyContent: "center",
                    backgroundColor:
                      (profile.days?.includes(d) ?? false) ? C.green : C.white,
                  }}
                >
                  <Text
                    style={[
                      s.h3,
                      {
                        color:
                          (profile.days?.includes(d) ?? false) ? C.onPrimary : C.muted,
                      },
                    ]}
                  >
                    {weekdayLabel(d, locale).slice(0, 1)}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
            {profile.days !== undefined && !profile.days.length ? (
              <Text style={[s.small, { color: C.danger }]}>
                {text("Choose at least one day.")}
              </Text>
            ) : null}
          </View>
          <View style={s.stack}>
            <Text style={s.h3}>{text("Session length")}</Text>
            <View style={s.row}>
              {[15, 20, 30].map((n) => (
                <View style={{ flex: 1 }} key={n}>
                  <Chip
                    label={`${n} min`}
                    selected={profile.minutes === n}
                    onPress={() => set("minutes", n)}
                  />
                </View>
              ))}
            </View>
          </View>
        </View>
      ) : null}
      {section === "all" || section === "setup" ? (
        <View style={{ gap: 24 }}>
          <View style={s.stack}>
            <Text style={s.h3}>{text("Space")}</Text>
            {["Small space", "Open space"].map((v) => (
              <Choice
                key={v}
                label={v === "Small space" ? text("Small space") : text("Open space")}
                detail={
                  v === "Small space"
                    ? text("Room for a few steps and a turn")
                    : text("Room to move between markers")
                }
                selected={profile.space === v}
                onPress={() => set("space", v)}
              />
            ))}
          </View>
          <View style={s.stack}>
            <Text style={s.h3}>{text("Equipment")}</Text>
            <Text style={s.small}>
              {text("A ball is included. Select your equipment.")}
            </Text>
            {explicitEquipment ? (
              <Choice
                label={text("Ball only")}
                multiple
                selected={profile.gear !== undefined && profile.gear.length === 0}
                onPress={() =>
                  set(
                    "gear",
                    profile.gear !== undefined && profile.gear.length === 0
                      ? undefined
                      : [],
                  )
                }
              />
            ) : null}
            {[
              ["markers", text("Markers")],
              ["wall", text("Safe wall")],
              ["partner", text("A partner")],
            ].map(([v, l]) => (
              <Choice
                key={v}
                label={l}
                multiple
                selected={profile.gear?.includes(v) ?? false}
                onPress={() => toggle("gear", v)}
              />
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

export function Preferences({
  profile,
  onChange,
  section = "all",
}: {
  profile: Profile;
  onChange: (p: Profile) => void;
  section?: "all" | "position" | "goal" | "experience" | "schedule" | "setup";
}) {
  return (
    <PreferenceFields
      profile={profile}
      section={section}
      onChange={(p) => {
        if (
          p.goal !== undefined &&
          p.experience !== undefined &&
          p.days !== undefined &&
          p.minutes !== undefined &&
          p.gear !== undefined &&
          p.space !== undefined
        )
          onChange({
            ...profile,
            ...(p.position !== undefined ? { position: p.position } : {}),
            goal: p.goal,
            experience: p.experience,
            days: p.days,
            minutes: p.minutes,
            gear: p.gear,
            space: p.space,
          });
      }}
    />
  );
}
