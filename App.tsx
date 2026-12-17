import { BlockedPlayers } from "./src/screens/BlockedPlayers";
import { SocialProvider } from "./src/social/SocialProvider";
import { SocialAccount } from "./src/screens/SocialAccount";
import { PublicPlayerProfile } from "./src/screens/PublicPlayerProfile";
import { LeagueOpponentProfile } from "./src/screens/LeagueOpponentProfile";
import {
  TrainingStreakDetail,
  TrainingStreakSummary,
} from "./src/components/TrainingStreak";
import {
  League,
  PlayerConnections,
  AchievementDetail,
  Achievements,
} from "./src/screens/Social";
import { socialCopy } from "./src/i18n/social";
import { trackCopy } from "./src/i18n/achievementTracks";
import { useLocale, LocaleProvider } from "./src/i18n/LocaleProvider";
import { useCoachInviteCapture } from "./src/coachAi/useCoachInviteCapture";
import { useReducedMotion } from "./src/hooks/useReducedMotion";
import { haptic } from "./src/utils/haptics";
import { lazy, Suspense, useEffect, useState } from "react";
import { DEVELOPER_FEATURES } from "./src/config/features";
import { setConnectedAgeBand } from "./src/connected/access";
import { Platform, ActivityIndicator, ScrollView, Text, View } from "react-native";
import {
  NavigationContainer,
  NavigationRouteContext,
  DefaultTheme,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { useFonts } from "expo-font";
import { BarlowCondensed_600SemiBold } from "@expo-google-fonts/barlow-condensed/600SemiBold";
import { BarlowCondensed_700Bold } from "@expo-google-fonts/barlow-condensed/700Bold";
import { BarlowCondensed_800ExtraBold } from "@expo-google-fonts/barlow-condensed/800ExtraBold";
import { Archivo_400Regular } from "@expo-google-fonts/archivo/400Regular";
import { Archivo_500Medium } from "@expo-google-fonts/archivo/500Medium";
import { Archivo_700Bold } from "@expo-google-fonts/archivo/700Bold";
import { Archivo_600SemiBold } from "@expo-google-fonts/archivo/600SemiBold";
import { IBMPlexMono_400Regular } from "@expo-google-fonts/ibm-plex-mono/400Regular";
import { IBMPlexMono_500Medium } from "@expo-google-fonts/ibm-plex-mono/500Medium";
import {
  ArrowLeft,
  CalendarDays,
  ScanLine,
  MessageCircle,
  ChartNoAxesCombined,
  Settings2,
  Trophy,
} from "lucide-react-native";
import { AppProvider, useApp } from "./src/state/AppState";
import { RecoveryActions } from "./src/components/RecoveryActions";
import { Onboarding, ReplayOnboarding } from "./src/screens/Onboarding";
import { Plan } from "./src/screens/Home";
import { TrainingHome } from "./src/screens/TrainingHome";
import { TrainingProgram } from "./src/screens/TrainingProgram";
import { trainingDestination } from "./src/navigation/training";
import { DrillSources } from "./src/screens/DrillSources";
import { drillName } from "./src/i18n/drillNames";
import { Detail, Replace } from "./src/screens/Library";
import { Practice, Recap } from "./src/screens/Practice";
import { DevDrillPreview } from "./src/screens/DevDrillPreview";
import { DevRankUnlockPreview } from "./src/screens/DevRankUnlockPreview";
import { DevTechniqueScorePreview } from "./src/screens/DevTechniqueScorePreview";
import { DevSessionCompletionPreview } from "./src/screens/DevSessionCompletionPreview";
import { Progress, PracticeMilestones, SessionHistory } from "./src/screens/Progress";
import { Settings, EditPreferences } from "./src/screens/Settings";
import { CoachExchange } from "./src/screens/CoachExchange";
import { TrainingBackup } from "./src/screens/TrainingBackup";
import { PracticeNotebook } from "./src/screens/PracticeNotebook";
import { ProgressReport } from "./src/screens/ProgressReport";
import { OfflineLibraryScreen } from "./src/screens/OfflineLibraryScreen";
import { LocalDiagnosticsScreen } from "./src/screens/LocalDiagnosticsScreen";
import { Link, IconButton, useTheme } from "./src/components/ui";
import { ThemeProvider } from "./src/theme/ThemeProvider";
import { systemFontFamily } from "./src/theme/typography";
import { RemindersProvider } from "./src/notifications/RemindersProvider";
import { TrainingPlanner, CustomDrillEditor, Playlists } from "./src/screens/Training";
import { Challenges, SkillTree, Seasons } from "./src/screens/Progression";
import { AnalysisLoadingSkeleton } from "./src/components/AnalysisLoadingSkeleton";
import { CoachLoadingSkeleton } from "./src/components/CoachLoadingSkeleton";
function developerScreen(
  load: () => Promise<{ default: React.ComponentType<any> }>,
  fallback: React.ReactNode = <ActivityIndicator accessibilityLabel="Loading screen" />,
) {
  const Screen = lazy(load);
  return (props: any) => (
    <Suspense fallback={fallback}>
      <Screen {...props} />
    </Suspense>
  );
}
const ShotAnalysis = developerScreen(
  () => import("./src/screens/ShotAnalysis").then((m) => ({ default: m.ShotAnalysis })),
  <AnalysisLoadingSkeleton />,
);
const Coach = developerScreen(
  () => import("./src/screens/Coach").then((m) => ({ default: m.Coach })),
  <CoachLoadingSkeleton />,
);
const Replay = developerScreen(() =>
  import("./src/screens/DeveloperScreens").then((m) => ({ default: m.Replay })),
);
const AthleteFitnessScreen = developerScreen(() =>
  import("./src/screens/DeveloperScreens").then((m) => ({
    default: m.AthleteFitnessScreen,
  })),
);
const AthleteRunsScreen = developerScreen(() =>
  import("./src/screens/DeveloperScreens").then((m) => ({
    default: m.AthleteRunsScreen,
  })),
);
const AthleteFuelScreen = developerScreen(() =>
  import("./src/screens/DeveloperScreens").then((m) => ({
    default: m.AthleteFuelScreen,
  })),
);
const AthleteRecoveryScreen = developerScreen(() =>
  import("./src/screens/DeveloperScreens").then((m) => ({
    default: m.AthleteRecoveryScreen,
  })),
);
const AthleteMatchesScreen = developerScreen(() =>
  import("./src/screens/DeveloperScreens").then((m) => ({
    default: m.AthleteMatchesScreen,
  })),
);
const CommunityScreen = developerScreen(() =>
  import("./src/screens/DeveloperScreens").then((m) => ({ default: m.CommunityScreen })),
);
const AccountRoute = developerScreen(() =>
  import("./src/screens/DeveloperScreens").then((m) => ({ default: m.AccountRoute })),
);
const ToolsHome = developerScreen(() =>
  import("./src/screens/DeveloperScreens").then((m) => ({ default: m.ToolsHome })),
);
const ToolCategory = developerScreen(() =>
  import("./src/screens/DeveloperScreens").then((m) => ({ default: m.ToolCategory })),
);
const CoachWorkspace = developerScreen(() =>
  import("./src/screens/DeveloperScreens").then((m) => ({ default: m.CoachWorkspace })),
);
const CoachSessionBuilder = developerScreen(() =>
  import("./src/screens/DeveloperScreens").then((m) => ({
    default: m.CoachSessionBuilder,
  })),
);
const CoachSessionDetail = developerScreen(() =>
  import("./src/screens/DeveloperScreens").then((m) => ({
    default: m.CoachSessionDetail,
  })),
);
const TeamWorkspace = developerScreen(() =>
  import("./src/screens/DeveloperScreens").then((m) => ({ default: m.TeamWorkspace })),
);
const CoachAI = developerScreen(() =>
  import("./src/screens/DeveloperScreens").then((m) => ({ default: m.CoachAI })),
);
const VideoFeedback = developerScreen(() =>
  import("./src/screens/DeveloperScreens").then((m) => ({ default: m.VideoFeedback })),
);
const PoseReview = developerScreen(() =>
  import("./src/screens/DeveloperScreens").then((m) => ({ default: m.PoseReview })),
);
const MembershipScreen = developerScreen(() =>
  import("./src/screens/DeveloperScreens").then((m) => ({ default: m.MembershipScreen })),
);
const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();
const icons = {
  Today: CalendarDays,
  Analyze: ScanLine,
  Coach: MessageCircle,
  Progress: ChartNoAxesCombined,
  League: Trophy,
};
function Main({ navigation, route }: { navigation: any; route: any }) {
  const { text, locale } = useLocale();
  const { C } = useTheme();
  const insets = useSafeAreaInsets();
  const legacyDrills = route.params?.screen === "Drills";
  const trainingRoute = legacyDrills
    ? { ...route, params: trainingDestination("Drills") }
    : route;
  useEffect(() => {
    if (legacyDrills) {
      navigation.setParams(trainingDestination("Drills"));
    }
  }, [navigation, legacyDrills]);
  return (
    <NavigationRouteContext.Provider value={trainingRoute}>
      <Tab.Navigator
        screenListeners={({ navigation }) => ({
          tabPress: () => {
            if (!navigation.isFocused()) haptic("selection");
          },
        })}
        screenOptions={({ route }) => ({
          headerShown: true,
          headerStyle: { backgroundColor: C.bg },
          headerShadowVisible: false,
          headerTitleAlign: "left",
          headerTitleStyle: {
            fontFamily: systemFontFamily,
            fontWeight: "700",
            fontSize: 30,
            letterSpacing: -0.4,
            color: C.ink,
          },
          headerRight: () => (
            <IconButton
              label={text("Settings")}
              icon={Settings2}
              onPress={() => navigation.navigate("Settings")}
            />
          ),
          tabBarActiveTintColor: C.green,
          tabBarInactiveTintColor: C.muted,
          tabBarStyle: {
            backgroundColor: C.bg,
            borderTopColor: C.line,
            height: 64 + insets.bottom,
            paddingTop: 6,
            paddingBottom: Math.max(insets.bottom, 8),
          },
          tabBarItemStyle: { minHeight: 48 },
          tabBarLabelStyle: {
            fontFamily: systemFontFamily,
            fontWeight: "500",
            fontSize: 12,
            lineHeight: 16,
          },
          tabBarIcon: ({ color, size }) => {
            const Icon = icons[route.name as keyof typeof icons];
            return <Icon color={color} size={size} strokeWidth={1.5} />;
          },
        })}
      >
        <Tab.Screen
          name="Today"
          component={TrainingHome}
          options={{
            title: text("Train"),
            tabBarLabel: text("Train"),
            headerRight: () => <TrainingStreakSummary navigation={navigation} compact />,
          }}
        />
        <Tab.Screen
          name="Analyze"
          component={ShotAnalysis}
          options={{ title: text("Shot analysis"), tabBarLabel: text("Analyze") }}
        />
        <Tab.Screen
          name="Coach"
          component={Coach}
          options={{
            title: text("Coach"),
            tabBarLabel: locale === "es" ? "Técnico" : text("Coach"),
          }}
        />
        <Tab.Screen
          name="League"
          component={League}
          options={{
            title: socialCopy("league", locale),
            tabBarLabel: socialCopy("league", locale),
          }}
        />
        <Tab.Screen
          name="Progress"
          component={Progress}
          options={{ title: text("Progress") }}
        />
      </Tab.Navigator>
    </NavigationRouteContext.Provider>
  );
}
function LegacyDrills({ navigation }: { navigation: any }) {
  useEffect(() => {
    navigation.popTo("Main", trainingDestination("Drills"));
  }, [navigation]);
  return null;
}
function Shell() {
  const { text, locale } = useLocale();
  const { C, s, isDark } = useTheme();
  const {
    data,
    catalog,
    loading,
    recovery,
    error,
    retry,
    exportRecoveryRaw,
    startFreshPreservingBackup,
  } = useApp();
  setConnectedAgeBand(data.profile.ageBand);
  const reduce = useReducedMotion();
  if (loading)
    return (
      <View style={[s.page, { justifyContent: "center", alignItems: "center", gap: 16 }]}>
        <Text
          style={{
            fontFamily: "BarlowCondensed_800ExtraBold",
            fontSize: 32,
            color: C.green,
          }}
        >
          Breakaway
        </Text>
        <ActivityIndicator
          color={C.green}
          accessibilityLabel={text("Loading your saved plan")}
        />
      </View>
    );
  if (recovery)
    return (
      <SafeAreaView style={s.page}>
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: "center",
            padding: 24,
            gap: 16,
          }}
        >
          <StatusBar style={isDark ? "light" : "dark"} />
          <Text style={s.h2}>{text("Your saved training needs attention")}</Text>
          <Text accessibilityRole="alert" style={s.body}>
            {error}
          </Text>
          <Text style={s.body}>
            Your original saved data is preserved. Training and setup are paused so a new
            plan cannot overwrite it.
          </Text>
          <Link label={text("Try reading again")} onPress={retry} />
          <RecoveryActions
            readRaw={exportRecoveryRaw}
            startFresh={startFreshPreservingBackup}
          />
        </ScrollView>
      </SafeAreaView>
    );
  return (
    <SafeAreaView
      edges={[]}
      style={[s.page, !data.onboarded && { backgroundColor: "#080F0B" }]}
    >
      <StatusBar style={!data.onboarded || isDark ? "light" : "dark"} />
      {error ? (
        <View accessibilityRole="alert" style={{ padding: 12, backgroundColor: C.soft }}>
          <Text style={s.body}>{error}</Text>
          <Link label={text("Try saving again")} onPress={retry} />
        </View>
      ) : null}
      {!data.onboarded ? (
        <Onboarding />
      ) : (
        <NavigationContainer
          theme={{
            ...DefaultTheme,
            dark: isDark,
            colors: {
              ...DefaultTheme.colors,
              background: C.bg,
              card: C.bg,
              text: C.ink,
              primary: C.green,
              border: C.line,
            },
          }}
        >
          <Stack.Navigator
            screenOptions={({ navigation, route }) => ({
              headerLeft:
                Platform.OS === "web" ||
                route.name === "PublicPlayerProfile" ||
                route.name === "LeagueOpponentProfile"
                  ? ({ canGoBack }) =>
                      canGoBack ? (
                        <IconButton
                          label={text("Back")}
                          icon={ArrowLeft}
                          feedback={
                            route.name === "PublicPlayerProfile" ||
                            route.name === "LeagueOpponentProfile"
                              ? "light"
                              : undefined
                          }
                          onPress={() => navigation.goBack()}
                        />
                      ) : null
                  : undefined,
              headerStyle: { backgroundColor: C.bg },
              headerTintColor: C.ink,
              headerTitleStyle: { fontFamily: systemFontFamily, fontWeight: "600" },
              headerShadowVisible: false,
              headerBackButtonDisplayMode: "minimal",
              contentStyle: { backgroundColor: C.bg },
              // Native screens own the status bar in our iOS binary. Expo Go's
              // host cannot enable those overrides, so it uses StatusBar above.
              statusBarStyle:
                Platform.OS === "ios" &&
                Constants.executionEnvironment === ExecutionEnvironment.StoreClient
                  ? undefined
                  : isDark
                    ? "light"
                    : "dark",
              animation: reduce ? "fade" : "default",
            })}
          >
            <Stack.Screen name="Main" component={Main} options={{ headerShown: false }} />
            <Stack.Screen
              name="Drills"
              component={LegacyDrills}
              options={{ headerShown: false }}
            />
            <Stack.Screen
              name="Detail"
              component={Detail}
              options={({ route }) => {
                const drill = catalog.find(
                  (item) => item.id === (route.params as { id?: string } | undefined)?.id,
                );
                return { title: drill ? drillName(drill, locale) : text("Practice") };
              }}
            />
            <Stack.Screen
              name="DrillSources"
              component={DrillSources}
              options={{
                title: locale === "es" ? "Fuentes y licencias" : "Sources & licenses",
              }}
            />
            <Stack.Screen
              name="Replace"
              component={Replace}
              options={{ title: text("Replace drill") }}
            />
            <Stack.Screen
              name="TrainingProgram"
              component={TrainingProgram}
              options={{ title: locale === "es" ? "Programa" : "Program" }}
            />
            <Stack.Screen
              name="Practice"
              component={Practice}
              options={{ title: text("Practice") }}
            />
            {__DEV__ ? (
              <Stack.Screen
                name="DevDrillPreview"
                component={DevDrillPreview}
                options={{ headerShown: false }}
              />
            ) : null}
            {__DEV__ ? (
              <Stack.Screen
                name="DevRankUnlockPreview"
                component={DevRankUnlockPreview}
                options={{
                  title:
                    locale === "es"
                      ? "Prueba de desbloqueo de rango"
                      : "Rank unlock preview",
                }}
              />
            ) : null}
            {__DEV__ ? (
              <Stack.Screen
                name="DevTechniqueScorePreview"
                component={DevTechniqueScorePreview}
                options={{
                  title:
                    locale === "es"
                      ? "Prueba de puntuación técnica"
                      : "Technique score preview",
                }}
              />
            ) : null}
            {__DEV__ ? (
              <Stack.Screen
                name="DevSessionCompletionPreview"
                component={DevSessionCompletionPreview}
                options={{
                  title:
                    locale === "es"
                      ? "Prueba de celebración de sesión"
                      : "Session celebration preview",
                }}
              />
            ) : null}
            <Stack.Screen
              name="Recap"
              component={Recap}
              options={{
                title: text("Session recap"),
                headerBackVisible: false,
                gestureEnabled: false,
              }}
            />
            <Stack.Screen
              name="Settings"
              component={Settings}
              options={{ title: text("Settings") }}
            />
            <Stack.Screen
              name="OfflineLibrary"
              options={{ title: text("Offline library") }}
            >
              {({ navigation }) => (
                <OfflineLibraryScreen
                  onOpenDrill={(id) => navigation.navigate("Detail", { id })}
                />
              )}
            </Stack.Screen>
            <Stack.Screen
              name="LocalDiagnostics"
              component={LocalDiagnosticsScreen}
              options={{ title: text("Local diagnostics") }}
            />
            <Stack.Screen
              name="PracticeNotebook"
              component={PracticeNotebook}
              options={{ title: text("Practice notebook") }}
            />
            <Stack.Screen
              name="ProgressReport"
              component={ProgressReport}
              options={{ title: text("Results & reports") }}
            />
            <Stack.Screen
              name="TrainingBackup"
              component={TrainingBackup}
              options={{ title: text("Training backup") }}
            />
            <Stack.Screen
              name="CoachExchange"
              component={CoachExchange}
              options={{ title: text("Coach exchange") }}
            />
            <Stack.Screen
              name="MyPlan"
              component={Plan}
              options={{ title: text("My plan") }}
            />
            {DEVELOPER_FEATURES ? (
              <Stack.Screen
                name="Tools"
                component={ToolsHome}
                options={{ title: "More tools" }}
              />
            ) : null}
            {DEVELOPER_FEATURES ? (
              <Stack.Screen
                name="ToolCategory"
                component={ToolCategory}
                options={({ route }: any) => ({
                  title:
                    {
                      training: "Training",
                      coaching: "Coaching",
                      notebook: "Notebook",
                      connected: "Connected",
                    }[
                      route.params?.category as
                        "training" | "coaching" | "notebook" | "connected"
                    ] ?? "Training",
                })}
              />
            ) : null}
            <Stack.Screen
              name="BlockedPlayers"
              component={BlockedPlayers}
              options={{ title: socialCopy("blockedPlayers", locale) }}
            />
            <Stack.Screen
              name="SocialAccount"
              component={SocialAccount}
              options={{ title: socialCopy("playerAccount", locale) }}
            />
            <Stack.Screen
              name="PublicPlayerProfile"
              component={PublicPlayerProfile}
              options={{ title: socialCopy("playerProfile", locale) }}
            />
            <Stack.Screen
              name="LeagueOpponentProfile"
              component={LeagueOpponentProfile}
              options={{ title: socialCopy("playerProfile", locale) }}
            />
            <Stack.Screen
              name="TrainingStreak"
              component={TrainingStreakDetail}
              options={{ title: socialCopy("trainingStreak", locale) }}
            />
            <Stack.Screen
              name="PlayerConnections"
              component={PlayerConnections}
              options={{
                title: locale === "es" ? "Amigos" : "Friends",
                headerTitleAlign: "center",
              }}
            />
            <Stack.Screen
              name="Achievements"
              component={Achievements}
              options={{ title: trackCopy("achievementsEyebrow", locale) }}
            />
            <Stack.Screen
              name="AchievementDetail"
              component={AchievementDetail}
              options={{
                headerShown: false,
                presentation: "fullScreenModal",
                animation: reduce ? "fade" : "slide_from_bottom",
              }}
            />
            <Stack.Screen
              name="PracticeMilestones"
              component={PracticeMilestones}
              options={{ title: text("Practice milestones") }}
            />
            <Stack.Screen
              name="SessionHistory"
              component={SessionHistory}
              options={{ title: text("Practice history") }}
            />
            <Stack.Screen
              name="ReplayOnboarding"
              component={ReplayOnboarding}
              options={{ headerShown: false }}
            />

            <Stack.Screen
              name="Preferences"
              component={EditPreferences}
              options={{ title: text("Training preferences") }}
            />
            {DEVELOPER_FEATURES ? (
              <Stack.Screen
                name="Replay"
                component={Replay}
                options={{ title: "Video replay" }}
              />
            ) : null}
            <Stack.Screen
              name="TrainingPlanner"
              component={TrainingPlanner}
              options={{ title: text("Training planner") }}
            />
            <Stack.Screen
              name="CustomDrillEditor"
              component={CustomDrillEditor}
              options={{ title: text("Custom drill") }}
            />
            <Stack.Screen
              name="Playlists"
              component={Playlists}
              options={{ title: text("Playlists") }}
            />
            <Stack.Screen
              name="Challenges"
              component={Challenges}
              options={{ title: text("Challenges") }}
            />
            <Stack.Screen
              name="SkillTree"
              component={SkillTree}
              options={{ title: text("Practice path") }}
            />
            <Stack.Screen
              name="Seasons"
              component={Seasons}
              options={{ title: text("Seasons") }}
            />
            {DEVELOPER_FEATURES ? (
              <Stack.Screen
                name="AthleteFitness"
                component={AthleteFitnessScreen}
                options={{ title: "Fitness & mobility" }}
              />
            ) : null}
            {DEVELOPER_FEATURES ? (
              <Stack.Screen
                name="AthleteRuns"
                component={AthleteRunsScreen}
                options={{ title: "Run tracker" }}
              />
            ) : null}
            {DEVELOPER_FEATURES ? (
              <Stack.Screen
                name="AthleteFuel"
                component={AthleteFuelScreen}
                options={{ title: "Food & fueling" }}
              />
            ) : null}
            {DEVELOPER_FEATURES ? (
              <Stack.Screen
                name="AthleteRecovery"
                component={AthleteRecoveryScreen}
                options={{ title: "Recovery & mindset" }}
              />
            ) : null}
            {DEVELOPER_FEATURES ? (
              <Stack.Screen
                name="AthleteMatches"
                component={AthleteMatchesScreen}
                options={{ title: "Match notebook" }}
              />
            ) : null}
            {DEVELOPER_FEATURES ? (
              <Stack.Screen
                name="Account"
                component={AccountRoute}
                options={{ title: "Account & sync" }}
              />
            ) : null}
            {DEVELOPER_FEATURES ? (
              <Stack.Screen name="Community" component={CommunityScreen} />
            ) : null}
            {DEVELOPER_FEATURES ? (
              <Stack.Screen
                name="CoachWorkspace"
                component={CoachWorkspace}
                options={{ title: "Coach workspace" }}
              />
            ) : null}
            {DEVELOPER_FEATURES ? (
              <Stack.Screen
                name="CoachSessionBuilder"
                component={CoachSessionBuilder}
                options={{ title: "Build a session" }}
              />
            ) : null}
            {DEVELOPER_FEATURES ? (
              <Stack.Screen
                name="CoachSessionDetail"
                component={CoachSessionDetail}
                options={{ title: "Coach session" }}
              />
            ) : null}
            {DEVELOPER_FEATURES ? (
              <Stack.Screen
                name="TeamWorkspace"
                component={TeamWorkspace}
                options={{ title: "Local teams & matches" }}
              />
            ) : null}
            {DEVELOPER_FEATURES ? (
              <Stack.Screen
                name="CoachAI"
                component={CoachAI}
                options={{ title: "Training guide" }}
              />
            ) : null}
            {DEVELOPER_FEATURES ? (
              <Stack.Screen
                name="VideoFeedback"
                component={VideoFeedback}
                options={{ title: "Video feedback" }}
              />
            ) : null}
            {DEVELOPER_FEATURES ? (
              <Stack.Screen
                name="PoseReview"
                component={PoseReview}
                options={{ title: "Joint view" }}
              />
            ) : null}
            {DEVELOPER_FEATURES ? (
              <Stack.Screen name="Membership" component={MembershipScreen} />
            ) : null}
          </Stack.Navigator>
        </NavigationContainer>
      )}
    </SafeAreaView>
  );
}
function AppContent() {
  const { C } = useTheme();
  const [loaded, error] = useFonts({
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
    BarlowCondensed_800ExtraBold,
    Archivo_400Regular,
    Archivo_500Medium,
    Archivo_600SemiBold,
    Archivo_700Bold,
    IBMPlexMono_400Regular,
    IBMPlexMono_500Medium,
  });
  if (!loaded && !error)
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: "center" }}>
        <ActivityIndicator color={C.green} />
      </View>
    );
  return (
    <SafeAreaProvider>
      <AppProvider>
        <SocialProvider>
          <RemindersProvider>
            <Shell />
          </RemindersProvider>
        </SocialProvider>
      </AppProvider>
    </SafeAreaProvider>
  );
}

export default function App() {
  useCoachInviteCapture();
  return (
    <ThemeProvider>
      <LocaleProvider>
        <AppContent />
      </LocaleProvider>
    </ThemeProvider>
  );
}
