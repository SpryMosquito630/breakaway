import { useEffect, useLayoutEffect, useRef, useState, type ComponentRef } from "react";
import {
  Animated,
  Easing,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/ThemeProvider";
import { useLocale } from "../i18n/LocaleProvider";
import { leagueTierName, socialCopy } from "../i18n/social";
import { leagueTiers } from "../social/practiceLeague";
import type { LeagueLedger } from "../social/practiceLeague";
import { createSheetPresence } from "../domain/sheetPresence";
import { useReducedMotion } from "../hooks/useReducedMotion";
import { LeagueEmblem } from "./LeagueEmblem";
type League = {
  tier: (typeof leagueTiers)[number];
  topThree: number;
  ledger: LeagueLedger;
  joined?: boolean;
};
function reachedLeagueIndex(league: League) {
  return Math.max(
    leagueTiers.indexOf(league.tier),
    ...league.ledger.weeks
      .map((week) => week.tier)
      .filter(
        (index) => Number.isInteger(index) && index >= 0 && index < leagueTiers.length,
      ),
  );
}
export function LeagueTierRail({ league }: { league: League }) {
  const { locale } = useLocale();
  const current = leagueTiers.indexOf(league.tier);
  const reachedThrough = reachedLeagueIndex(league);
  const rail = useRef<ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(350);
  const slot = 96;
  const currentSlot = 160;
  // Early leagues open at the start of the journey. Later leagues use equal
  // edge space to center the current tier, including the last tier.
  const centerCurrent = current >= 3;
  const edgeSpace = centerCurrent ? Math.max(0, (width - currentSlot) / 2) : 0;
  const offset = centerCurrent ? current * slot : 0;
  useEffect(() => {
    rail.current?.scrollTo({ x: offset, animated: false });
  }, [current, width, offset]);
  return (
    <ScrollView
      ref={rail}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      onContentSizeChange={() =>
        rail.current?.scrollTo({
          x: offset,
          animated: false,
        })
      }
      horizontal
      showsHorizontalScrollIndicator={false}
      style={{ flexGrow: 0, flexShrink: 0 }}
      contentContainerStyle={{
        paddingHorizontal: edgeSpace,
        paddingTop: 4,
      }}
    >
      {leagueTiers.map((tier, index) => {
        const reached = index <= reachedThrough;
        return (
          <View
            key={tier}
            accessible
            accessibilityRole="image"
            focusable={false}
            accessibilityLabel={
              reached
                ? `${leagueTierName(tier, locale)}, ${socialCopy(index === current ? (league.joined ? "currentLeague" : "tierPreview") : "pastLeague", locale)}`
                : socialCopy("lockedLeague", locale)
            }
            style={{
              width: index === current ? currentSlot : slot,
              minHeight: 144,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View style={{ alignItems: "center" }}>
              <LeagueEmblem
                tier={tier}
                size={index === current ? 144 : 88}
                locked={!reached}
              />
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}
export function LeagueJourney({
  league,
  selected,
  onClose,
}: {
  league: League;
  selected: string | null;
  onClose: () => void;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const insets = useSafeAreaInsets();
  const [retainedSelected, setRetainedSelected] = useState(selected);
  const [sheetHeight, setSheetHeight] = useState(0);
  const reducedMotion = useReducedMotion();
  const visibility = useRef(new Animated.Value(0)).current;
  const presence = useRef(createSheetPresence()).current;
  const open = !!selected;
  const sheetSelected = selected ?? retainedSelected;
  useLayoutEffect(() => {
    if (selected) setRetainedSelected(selected);
  }, [selected]);
  useLayoutEffect(() => {
    const finish = presence.begin(open);
    if (open && !sheetHeight) return () => presence.cancel();
    const animation = Animated.timing(visibility, {
      toValue: open ? 1 : 0,
      duration: reducedMotion ? 160 : open ? 260 : 200,
      easing: Easing.bezier(0.32, 0.72, 0, 1),
      useNativeDriver: Platform.OS !== "web",
    });
    animation.start(({ finished }) => {
      if (finish(finished)) setRetainedSelected(null);
    });
    return () => {
      presence.cancel();
      animation.stop();
    };
  }, [open, sheetHeight, reducedMotion, presence, visibility]);
  if (!sheetSelected) return null;
  const current = leagueTiers.indexOf(league.tier),
    index = leagueTiers.indexOf(sheetSelected as typeof league.tier);
  const reached = index >= 0 && index <= reachedLeagueIndex(league);
  return (
    <Modal visible transparent animationType="none" onRequestClose={onClose}>
      <View
        pointerEvents={open ? "auto" : "none"}
        accessibilityElementsHidden={!open}
        importantForAccessibility={open ? "auto" : "no-hide-descendants"}
        style={{
          flex: 1,
          justifyContent: "flex-end",
        }}
      >
        <Animated.View
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(0,0,0,0.55)", opacity: visibility },
          ]}
        />
        <Pressable
          accessible={false}
          onPress={onClose}
          style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0 }}
        />
        <Animated.View
          accessibilityViewIsModal
          onAccessibilityEscape={onClose}
          onLayout={(event) => setSheetHeight(event.nativeEvent.layout.height)}
          style={{
            maxHeight: "90%",
            width: "100%",
            maxWidth: 620,
            alignSelf: "center",
            backgroundColor: C.bg,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            paddingBottom: Math.max(20, insets.bottom),
            opacity: visibility,
            transform: [
              {
                translateY: reducedMotion
                  ? 0
                  : visibility.interpolate({
                      inputRange: [0, 1],
                      outputRange: [sheetHeight, 0],
                    }),
              },
            ],
          }}
        >
          <View style={[s.row, { paddingLeft: 20, paddingRight: 8, paddingTop: 12 }]}>
            <Text accessibilityRole="header" style={[s.h2, { flex: 1 }]}>
              {socialCopy("journey", locale)}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={socialCopy("close", locale)}
              onPress={onClose}
              style={{
                minHeight: 48,
                minWidth: 48,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={24} color={C.ink} />
            </Pressable>
          </View>
          <ScrollView
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingTop: 20,
              paddingBottom: 24,
              gap: 20,
            }}
          >
            <View style={{ alignItems: "center", gap: 16 }}>
              <LeagueEmblem
                tier={leagueTiers[index] ?? league.tier}
                size={192}
                locked={!reached}
              />
              <Text style={s.h1}>
                {reached
                  ? leagueTierName(sheetSelected, locale)
                  : socialCopy("lockedLeague", locale)}
              </Text>
              <Text
                style={[
                  s.body,
                  { textAlign: "center", color: index === current ? C.green : C.muted },
                ]}
              >
                {socialCopy(
                  index === current
                    ? league.joined
                      ? "currentLeague"
                      : "tierPreview"
                    : reached
                      ? "pastLeague"
                      : "reachLeague",
                  locale,
                )}
              </Text>
            </View>
            <Text style={s.small}>{socialCopy("sharedLeagueJourney", locale)}</Text>
            <View style={{ gap: 12 }}>
              <View style={s.row}>
                <Text accessibilityRole="header" style={s.sectionLabel}>
                  {socialCopy("cabinet", locale)}
                </Text>
                <Text style={s.h3}>{league.topThree}</Text>
              </View>
              {league.ledger.weeks
                .filter((week) => week.rank <= 3 && week.xp > 0)
                .slice(-5)
                .reverse()
                .map((week) => (
                  <View key={week.start} style={s.row}>
                    <Text style={s.h3}>
                      {leagueTierName(leagueTiers[week.tier], locale)} · #{week.rank}
                    </Text>
                    <Text style={s.small}>
                      {week.xp} XP ·{" "}
                      {new Date(week.start).toLocaleDateString(locale, {
                        month: "short",
                        day: "numeric",
                        timeZone: "UTC",
                      })}
                    </Text>
                  </View>
                ))}
            </View>
            {league.ledger.weeks.length ? (
              <View style={{ gap: 12 }}>
                <Text accessibilityRole="header" style={s.sectionLabel}>
                  {socialCopy("recentWeeks", locale)}
                </Text>
                {league.ledger.weeks
                  .slice(-5)
                  .reverse()
                  .map((week) => (
                    <View key={week.start} style={s.row}>
                      <Text style={[s.body, { color: C.trainingDate }]}>
                        {new Date(week.start).toLocaleDateString(locale, {
                          month: "short",
                          day: "numeric",
                          timeZone: "UTC",
                        })}
                      </Text>
                      <Text style={s.h3}>
                        #{week.rank} · {week.xp} XP
                      </Text>
                    </View>
                  ))}
              </View>
            ) : null}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}
