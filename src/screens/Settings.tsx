import { usePlayerAiAccount } from "../coachAi/playerAccount";
import { socialCopy } from "../i18n/social";
import { trainingLifetime } from "../social/lifetimeStores";
import { profilePhotoStore, useProfilePhoto } from "../profilePhoto/store";
import { profilePhotoCopy } from "../i18n/profilePhoto";
import { presentReminderMessage } from "../i18n/reminders";
import { presentLocalNotice } from "../i18n/localNotices";
import { goalLabel, positionLabel, weekdayLabel } from "../i18n/domainLabels";
import { programName } from "../i18n/presentProgram";
import { template } from "../i18n/templates";
import { useLocale } from "../i18n/LocaleProvider";
import { DEVELOPER_FEATURES } from "../config/features";
import { trainHero } from "../data/train-hero";
import { replays } from "../replays/storage";
import { resetFeatureStores } from "../features/localStore";
import { haptic } from "../utils/haptics";
import { AppAlert } from "../utils/alerts";
import { GuardianCoachSettings } from "../components/GuardianCoachSettings";
import { CoachPermissionPopup } from "../components/CoachPermissionPopup";
import { coachPermissionStore, useCoachPermission } from "../coachAi/permissionStore";
import { permissionMatches } from "../coachAi/permission";
import { coachPermissionCopy } from "../i18n/coachPermission";
import { createPreferencesSave, positionChangeConfirmation } from "./preferencesSave";
import { programProgress } from "../domain/trainingProgram";
import { profileForToday } from "../domain/training";
import { sanitizeOnboardingAnswers } from "../domain/onboardingFlow";
import { useLocalDay } from "../hooks/useLocalDay";
import { useState } from "react";
import {
  Alert,
  Linking,
  Platform,
  Pressable,
  Switch,
  Text,
  TextInput,
  View,
} from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import { useReminders } from "../notifications/RemindersProvider";
import {
  SlidersHorizontal,
  Trash2,
  RotateCcw,
  ListChecks,
  Compass,
  FolderArchive,
  Download,
  ChartNoAxesColumn,
  UserRound,
  BookOpen,
  History,
  FileChartColumn,
} from "lucide-react-native";
import { useApp } from "../state/AppState";
import {
  updateTrainingProfile,
  correctSavedAgeRange,
  pause,
  type AgeBand,
} from "../domain/model";
import { Preferences } from "../components/Preferences";
import {
  Button,
  Choice,
  Disclaimer,
  Disclosure,
  Link,
  Page,
  SettingRow,
  Title,
} from "../components/ui";
const playerPhotoCredits = require("../../assets/player-styles/manifest.json") as {
  file: string;
  author: string;
  attribution: string;
  changes: string;
  license: string;
  sourceUrl: string;
  licenseUrl: string;
}[];

export function Settings({ navigation }: { navigation: any }) {
  const { data, update, reset } = useApp();
  const { text, locale } = useLocale();
  const now = useLocalDay();
  const { C, s, mode, setMode, error: themeError } = useTheme();
  const reminders = useReminders();
  const [resetError, setResetError] = useState("");
  const [linkError, setLinkError] = useState("");
  const permission = useCoachPermission();
  const playerAccount = usePlayerAiAccount();
  const [permissionPopup, setPermissionPopup] = useState(false);
  const permissionText = (key: Parameters<typeof coachPermissionCopy>[0]) =>
    coachPermissionCopy(key, locale);
  function openLink(url: string) {
    setLinkError("");
    void Linking.openURL(url).catch(() =>
      setLinkError(text("Could not open the page. Check your connection and try again.")),
    );
  }
  function resetData() {
    setResetError("");
    haptic("warning");
    trainingLifetime.pause();
    void replays
      .clear()
      .then(async () => {
        await resetFeatureStores();
        await reminders.reset();
        await reset();
      })
      .catch(() =>
        setResetError(text("Reset could not finish. Free device space and try again.")),
      )
      .finally(() => trainingLifetime.resume());
  }
  function confirmReset() {
    const message = text(
      "Your local preferences, sessions, assessments, notebooks, photos and saved replay videos will be permanently cleared. Your online account is not deleted.",
    );
    if (Platform.OS === "web") {
      if (window.confirm(`${text("Reset all data?")} ${message}`)) resetData();
    } else
      Alert.alert(text("Reset all data?"), message, [
        { text: text("Cancel"), style: "cancel" },
        { text: text("Reset all data"), style: "destructive", onPress: resetData },
      ]);
  }
  return (
    <Page>
      <CoachPermissionPopup
        visible={permissionPopup}
        ageBand={data.profile.ageBand}
        accountId={playerAccount.userId ?? undefined}
        onDone={() => setPermissionPopup(false)}
      />
      <View style={{ gap: 12 }}>
        <Text accessibilityRole="header" style={s.h3}>
          {locale === "es" ? "Jugador" : "Player"}
        </Text>
        <View style={s.group}>
          <SettingRow
            icon={UserRound}
            label={locale === "es" ? "Datos del jugador" : "Player details"}
            value={data.onboardingAnswers?.name?.trim() || text("Your game")}
            onPress={() => navigation.navigate("Preferences", { section: "player" })}
          />
          {data.profile.ageBand === "adult" || data.profile.ageBand === "13to17" ? (
            <SettingRow
              label={socialCopy("playerAccount", locale)}
              onPress={() => navigation.navigate("SocialAccount")}
            />
          ) : null}
          <SettingRow
            icon={SlidersHorizontal}
            label={text("Age range")}
            value={
              data.profile.ageBand === "under13"
                ? text("Under 13")
                : data.profile.ageBand === "13to17"
                  ? text("13–17")
                  : data.profile.ageBand === "adult"
                    ? text("18 or older")
                    : text("Not set")
            }
            onPress={() => navigation.navigate("Preferences", { section: "age" })}
          />
        </View>
      </View>
      <View style={{ gap: 12 }}>
        <Text accessibilityRole="header" style={s.h3}>
          {text("Training")}
        </Text>
        <View style={s.group}>
          <SettingRow
            icon={SlidersHorizontal}
            label={text("Training preferences")}
            value={`${goalLabel(data.profile.goal, locale)} · ${data.profile.position ? positionLabel(data.profile.position, locale) : text("Position not set")}`}
            onPress={() => navigation.navigate("Preferences", { section: "all" })}
          />
          <SettingRow
            icon={ListChecks}
            label={text("My plan")}
            value={
              data.trainingProgram && !data.trainingProgram.paused
                ? template(
                    "home.program",
                    {
                      name: programName(data.trainingProgram.id, locale),
                      week: (programProgress(data, now)?.week ?? 0) + 1,
                    },
                    locale,
                  )
                : goalLabel(profileForToday(data, now).goal, locale)
            }
            onPress={() => navigation.navigate("MyPlan")}
          />
          {data.profile.ageBand === "adult" ? (
            <SettingRow
              icon={SlidersHorizontal}
              label={permissionText("OpenAI Coach permission")}
              value={
                permission.error ||
                !permissionMatches(
                  permission.record,
                  data.profile.ageBand,
                  playerAccount.userId ?? undefined,
                )
                  ? permissionText("No permission saved")
                  : permission.record?.decision === "declined"
                    ? permissionText("Built-in guidance selected")
                    : data.profile.ageBand === "adult"
                      ? permissionText("Allowed for adults")
                      : permissionText("Parent declaration saved · teen access pending")
              }
              onPress={() => setPermissionPopup(true)}
            />
          ) : null}
          <SettingRow
            icon={RotateCcw}
            label={text("Replay onboarding")}
            onPress={() => {
              if (data.active?.running)
                update((st) => ({
                  ...st,
                  active: st.active ? pause(st.active) : null,
                }));
              navigation.navigate("ReplayOnboarding");
            }}
          />
          {DEVELOPER_FEATURES ? (
            <SettingRow
              icon={Compass}
              label={text("Developer tools")}
              onPress={() => navigation.navigate("Tools")}
            />
          ) : null}
          {__DEV__ ? (
            <SettingRow
              icon={Compass}
              label={
                locale === "es"
                  ? "Prueba de ejercicio de 5 segundos"
                  : "5-second drill preview"
              }
              onPress={() => navigation.navigate("DevDrillPreview")}
            />
          ) : null}
          {__DEV__ ? (
            <SettingRow
              icon={Compass}
              label={
                locale === "es" ? "Prueba de desbloqueo de rango" : "Rank unlock preview"
              }
              onPress={() => navigation.navigate("DevRankUnlockPreview")}
            />
          ) : null}
          {__DEV__ ? (
            <SettingRow
              icon={Compass}
              label={
                locale === "es"
                  ? "Prueba de puntuación técnica"
                  : "Technique score preview"
              }
              onPress={() => navigation.navigate("DevTechniqueScorePreview")}
            />
          ) : null}
          {__DEV__ ? (
            <SettingRow
              icon={Compass}
              label={
                locale === "es"
                  ? "Prueba de celebración de sesión"
                  : "Session celebration preview"
              }
              onPress={() => navigation.navigate("DevSessionCompletionPreview")}
            />
          ) : null}
        </View>
        {data.profile.ageBand === "13to17" ? (
          <GuardianCoachSettings onSignIn={() => navigation.navigate("SocialAccount")} />
        ) : null}
        {data.profile.ageBand !== "13to17" && (permission.record || permission.error) ? (
          <Link
            label={permissionText("Clear OpenAI Coach permission")}
            onPress={() => {
              void coachPermissionStore.clear();
            }}
          />
        ) : null}
        {permission.error ? (
          <Text accessibilityLiveRegion="polite" style={s.small}>
            {permissionText(
              "Permission could not be cleared from storage. Online Coach is blocked for this session; try again.",
            )}
          </Text>
        ) : null}
      </View>
      <View style={{ gap: 12 }}>
        <Text accessibilityRole="header" style={s.h3}>
          {locale === "es" ? "Historial" : "History"}
        </Text>
        <View style={s.group}>
          <SettingRow
            icon={FileChartColumn}
            label={text("Results & reports")}
            onPress={() => navigation.navigate("ProgressReport")}
          />
          <SettingRow
            icon={History}
            label={text("Practice history")}
            onPress={() => navigation.navigate("SessionHistory")}
          />
          <SettingRow
            icon={History}
            label={text("Practice milestones")}
            onPress={() => navigation.navigate("PracticeMilestones")}
          />
          <SettingRow
            icon={BookOpen}
            label={text("Practice notebook")}
            onPress={() => navigation.navigate("PracticeNotebook")}
          />
        </View>
      </View>
      <View style={{ gap: 24, paddingVertical: 4 }}>
        <View style={{ gap: 12 }}>
          <Text accessibilityRole="header" style={s.h3}>
            {text("Appearance")}
          </Text>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={text("Appearance")}
            style={{ flexDirection: "row", gap: 8 }}
          >
            {(["system", "light", "dark"] as const).map((value) => (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityState={{ checked: mode === value }}
                aria-checked={mode === value}
                onPress={() => {
                  if (mode === value) return;
                  haptic("selection");
                  setMode(value);
                }}
                style={({ pressed }) => ({
                  flex: 1,
                  minHeight: 48,
                  paddingHorizontal: 12,
                  paddingVertical: 12,
                  justifyContent: "center",
                  borderRadius: 12,
                  borderWidth: 1,
                  borderColor: mode === value ? C.green : C.lineStrong,
                  backgroundColor: mode === value ? C.green : C.white,
                  opacity: pressed ? 0.7 : 1,
                })}
              >
                <Text
                  style={[
                    s.h3,
                    { color: mode === value ? C.onPrimary : C.ink, textAlign: "center" },
                  ]}
                >
                  {value === "system"
                    ? text("System")
                    : value === "light"
                      ? text("Light")
                      : text("Dark")}
                </Text>
              </Pressable>
            ))}
          </View>
          {themeError ? (
            <Text accessibilityRole="alert" style={[s.small, { color: C.danger }]}>
              {presentLocalNotice(themeError, locale)}
            </Text>
          ) : null}
        </View>
        <View style={s.rule} />
        <LanguageSettings />
        <View style={s.rule} />
        <ReminderSettings />
      </View>
      <View style={{ gap: 12 }}>
        <Text accessibilityRole="header" style={s.h3}>
          {locale === "es" ? "Datos y ayuda" : "Data & support"}
        </Text>
        <View style={s.group}>
          <SettingRow
            icon={FolderArchive}
            label={text("Coach exchange")}
            onPress={() => navigation.navigate("CoachExchange")}
          />
          <SettingRow
            icon={FolderArchive}
            label={text("Training backup")}
            onPress={() => navigation.navigate("TrainingBackup")}
          />
          <SettingRow
            icon={Download}
            label={text("Offline library")}
            onPress={() => navigation.navigate("OfflineLibrary")}
          />
          <SettingRow
            icon={ChartNoAxesColumn}
            label={text("Local diagnostics")}
            onPress={() => navigation.navigate("LocalDiagnostics")}
          />
        </View>
        <View style={[s.group, { paddingHorizontal: 16 }]}>
          <Link
            label={text("Privacy policy")}
            onPress={() =>
              openLink("https://sprymosquito630.github.io/breakaway-support/privacy.html")
            }
          />
          <Link
            label={text("Support")}
            onPress={() =>
              openLink("https://sprymosquito630.github.io/breakaway-support/")
            }
          />
          {linkError ? (
            <Text accessibilityRole="alert" style={[s.small, { color: C.danger }]}>
              {linkError}
            </Text>
          ) : null}
        </View>
        <Disclosure label={text("Player photo credits")}>
          <Text style={s.small}>
            {text(
              "Playing-style inspiration. No affiliation or endorsement. Photos are cropped, resized and recompressed; individual source and change details follow.",
            )}
          </Text>
          {playerPhotoCredits.map((credit) => (
            <View key={credit.file} style={{ gap: 8, paddingVertical: 8 }}>
              <Text style={s.small}>{credit.attribution}</Text>
              <Text style={s.small}>{credit.changes}</Text>
              <Link
                label={template("photo.source", { author: credit.author }, locale)}
                onPress={() => openLink(credit.sourceUrl)}
              />
              <Link label={credit.license} onPress={() => openLink(credit.licenseUrl)} />
            </View>
          ))}
        </Disclosure>
        <Disclosure label={text("Privacy & practice notes")}>
          <Text style={s.small}>
            {text(
              "Your training preferences and progress stay on this device. Reset all data clears this device’s saved training.",
            )}
          </Text>
          <Disclaimer />
          <Link
            label={locale === "es" ? "Fuentes y licencias" : "Sources & licenses"}
            onPress={() => navigation.navigate("DrillSources")}
          />
          <Text style={s.small}>{trainHero.credit}</Text>
          <Link
            label={text("Train photo source")}
            onPress={() => openLink(trainHero.page)}
          />
          <Link
            label={text("CC BY-SA 4.0 photo license")}
            onPress={() => openLink(trainHero.license)}
          />
        </Disclosure>
        <View style={s.group}>
          <SettingRow
            icon={Trash2}
            label={text("Reset all data")}
            danger
            onPress={confirmReset}
          />
        </View>
        {resetError ? (
          <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
            {resetError}
          </Text>
        ) : null}
      </View>
    </Page>
  );
}
export function EditPreferences({ navigation, route }: { navigation: any; route: any }) {
  const photo = useProfilePhoto();
  const { data, update, catalog } = useApp();
  const { text, locale } = useLocale();
  const { s } = useTheme();
  const [profile, setProfile] = useState(data.profile);
  const [playerName, setPlayerName] = useState(data.onboardingAnswers?.name ?? "");
  const [ageChoice, setAgeChoice] = useState<AgeBand | undefined>(data.profile.ageBand);
  const [savePreferences] = useState(createPreferencesSave);
  const section = route.params?.section || "all";
  return (
    <Page
      footer={
        <Button
          disabled={
            section === "age"
              ? !ageChoice || ageChoice === data.profile.ageBand
              : !profile.days.length
          }
          label={section === "age" ? text("Save age range") : text("Save changes")}
          feedback={false}
          onPress={() => {
            if (section === "age") {
              if (!ageChoice) return;
              if (ageChoice !== data.profile.ageBand) void coachPermissionStore.clear();
              update((st) => correctSavedAgeRange(st, ageChoice));
              haptic("success");
              navigation.goBack();
              return;
            }
            savePreferences({
              savedProfile: data.profile,
              draftProfile: profile,
              confirm: ({ onConfirm, onCancel }) => {
                const copy = positionChangeConfirmation(
                  profile.position,
                  !!data.active,
                  locale,
                );
                AppAlert.alert(
                  copy.title,
                  copy.message,
                  [
                    { text: copy.cancel, style: "cancel", onPress: onCancel },
                    { text: copy.confirm, onPress: onConfirm },
                  ],
                  { cancelable: true, onDismiss: onCancel },
                );
              },
              save: () => {
                update((st) => {
                  const next =
                    section === "player" && st.profile.position === profile.position
                      ? st
                      : updateTrainingProfile(st, profile, catalog);
                  return section === "player"
                    ? {
                        ...next,
                        onboardingAnswers: {
                          ...next.onboardingAnswers,
                          name: sanitizeOnboardingAnswers({ name: playerName })?.name,
                        },
                      }
                    : next;
                });
                haptic("success");
                navigation.goBack();
              },
            });
          }}
        />
      }
    >
      {section !== "all" ? (
        <Title
          title={
            section === "age"
              ? text("Age range")
              : section === "schedule"
                ? text("Your schedule")
                : section === "player"
                  ? locale === "es"
                    ? "Datos del jugador"
                    : "Player details"
                  : section === "position"
                    ? text("Your position")
                    : text("Training focus")
          }
        />
      ) : null}
      {section === "player" ? (
        <View style={{ gap: 24 }}>
          <View style={{ gap: 8 }}>
            <Text style={s.h3}>{locale === "es" ? "Apodo" : "Nickname"}</Text>
            <TextInput
              accessibilityLabel={locale === "es" ? "Apodo" : "Nickname"}
              value={playerName}
              maxLength={40}
              autoCapitalize="words"
              onChangeText={setPlayerName}
              style={s.input}
            />
          </View>
          {photo.photo ? (
            <Button
              kind="secondary"
              label={profilePhotoCopy("remove", locale)}
              disabled={photo.busy}
              onPress={() => {
                void profilePhotoStore.remove().then(() => {
                  const error = profilePhotoStore.getSnapshot().error;
                  if (error)
                    AppAlert.alert(
                      profilePhotoCopy("title", locale),
                      profilePhotoCopy(error, locale),
                    );
                });
              }}
            />
          ) : null}
          <Text style={s.h3}>{text("Position")}</Text>
          <Preferences profile={profile} onChange={setProfile} section="position" />
        </View>
      ) : section === "age" ? (
        <View style={s.stack}>
          {(
            [
              ["under13", text("Under 13")],
              ["13to17", text("13–17")],
              ["adult", text("18 or older")],
            ] as const
          ).map(([value, label]) => (
            <Choice
              key={value}
              label={label}
              selected={ageChoice === value}
              onPress={() => setAgeChoice(value)}
            />
          ))}
        </View>
      ) : (
        <Preferences profile={profile} onChange={setProfile} section={section} />
      )}
      {data.active && section !== "age" ? (
        <Text style={s.small}>{text("Changes apply after your current session.")}</Text>
      ) : null}
    </Page>
  );
}

function LanguageSettings() {
  const { C, s } = useTheme();
  const { locale, text, ready, error, retry, setLocale } = useLocale();
  const [busy, setBusy] = useState(false);
  async function change(action: () => Promise<boolean>) {
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={{ gap: 12 }}>
      <Text accessibilityRole="header" style={s.h3}>
        {text("Language")}
      </Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={text("Language")}
        style={{ gap: 8 }}
      >
        {(
          [
            ["en", "English"],
            ["es", "Español (vista previa)"],
          ] as const
        ).map(([value, label]) => {
          const selected = locale === value;
          const disabled = !ready || busy || !!error;
          return (
            <Pressable
              key={value}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityState={{ checked: selected, disabled }}
              aria-checked={selected}
              disabled={disabled}
              onPress={() => {
                if (selected) return;
                haptic("selection");
                void change(() => setLocale(value));
              }}
              style={({ pressed }) => ({
                minHeight: 48,
                paddingHorizontal: 16,
                paddingVertical: 12,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: selected ? C.green : C.lineStrong,
                backgroundColor: selected ? C.green : C.white,
                opacity: disabled ? 0.5 : pressed ? 0.7 : 1,
              })}
            >
              <Text style={[s.h3, { color: selected ? C.onPrimary : C.ink }]}>
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {locale === "es" ? (
        <Text style={s.small}>{text("Spanish is in preview.")}</Text>
      ) : null}
      {error ? (
        <View style={{ gap: 8 }}>
          <Text accessibilityRole="alert" style={[s.small, { color: C.danger }]}>
            {text("Language could not be loaded or saved. Try again.")}
          </Text>
          <Button
            label={text("Retry language setting")}
            kind="secondary"
            disabled={!ready || busy}
            onPress={() => void change(retry)}
          />
        </View>
      ) : null}
    </View>
  );
}

function ReminderSettings() {
  const { text, locale } = useLocale();
  const { C, s } = useTheme();
  const { data } = useApp();
  const { preferences, busy, ready, supported, message, setEnabled, setTime } =
    useReminders();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState("");
  const clock = `${String(preferences.hour).padStart(2, "0")}:${String(preferences.minute).padStart(2, "0")}`;
  return (
    <View style={{ gap: 12 }}>
      <View style={s.row}>
        <Text accessibilityRole="header" style={[s.h3, { flex: 1 }]}>
          {text("Training reminders")}
        </Text>
        <Switch
          accessibilityLabel={text("Training reminders")}
          disabled={!ready || busy || !supported}
          value={preferences.enabled}
          onValueChange={(value) => {
            if (!ready || busy || !supported) return;
            haptic(value ? "toggle-on" : "toggle-off");
            void setEnabled(value);
          }}
          trackColor={{ false: C.lineStrong, true: C.green }}
          thumbColor={C.ink}
        />
      </View>
      {preferences.enabled ? (
        <Text style={s.small}>
          {text("On this device")} ·{" "}
          {data.profile.days.map((day) => weekdayLabel(day, locale)).join(", ")} ·{" "}
          {text("local time")}
        </Text>
      ) : null}
      {supported && preferences.enabled ? (
        <>
          <Text style={s.small}>{text("Reminder time (24-hour HH:MM)")}</Text>
          <TextInput
            style={s.input}
            value={draft ?? clock}
            accessibilityLabel={text("Reminder time, 24-hour HH:MM")}
            placeholder="18:00"
            placeholderTextColor={C.muted}
            keyboardType="numbers-and-punctuation"
            autoCorrect={false}
            maxLength={5}
            editable={ready && !busy}
            onChangeText={(value) => {
              setDraft(value);
              setError("");
            }}
          />
          {error ? (
            <Text accessibilityRole="alert" style={[s.small, { color: C.danger }]}>
              {error}
            </Text>
          ) : null}
          <Button
            label={busy ? text("Updating reminders…") : text("Save reminder time")}
            feedback={false}
            kind="secondary"
            disabled={!ready || busy}
            onPress={() => {
              const match = /^(\d{1,2}):(\d{2})$/.exec(draft ?? clock);
              if (!match || Number(match[1]) > 23 || Number(match[2]) > 59) {
                haptic("error");
                setError(text("Use a time from 00:00 to 23:59."));
                return;
              }
              haptic("light");
              void setTime(Number(match[1]), Number(match[2]));
              setDraft(null);
            }}
          />
        </>
      ) : null}
      {message ? (
        <Text accessibilityLiveRegion="polite" style={s.small}>
          {presentReminderMessage(message, locale)}
        </Text>
      ) : null}
      {message.includes("blocked") ? (
        <Button
          label={text("Open device Settings")}
          kind="secondary"
          onPress={() => {
            void Linking.openSettings().catch(() =>
              Alert.alert(
                text("Open device Settings"),
                text("Allow notifications for Breakaway in your device Settings."),
              ),
            );
          }}
        />
      ) : null}
    </View>
  );
}
