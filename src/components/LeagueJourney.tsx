import { useEffect, useRef, useState, type ComponentRef } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme/ThemeProvider";
import { useLocale } from "../i18n/LocaleProvider";
import { leagueTierName, socialCopy } from "../i18n/social";
import { leagueTiers } from "../social/practiceLeague";
import type { LeagueLedger } from "../social/practiceLeague";
import { LeagueEmblem } from "./LeagueEmblem";
type League = {
  tier: (typeof leagueTiers)[number];
  topThree: number;
  ledger: LeagueLedger;
  joined?: boolean;
};
export function LeagueTierRail({
  league,
  onOpen,
}: {
  league: League;
  onOpen: (tier: string) => void;
}) {
  const { C, s } = useTheme();
  const { locale } = useLocale();
  const current = leagueTiers.indexOf(league.tier);
  const rail = useRef<ComponentRef<typeof ScrollView>>(null);
  const [width, setWidth] = useState(350);
  const slot = width / 4.5;
  const offset = Math.max(0, current * slot - width / 2 + slot / 2 + 20);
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
        paddingLeft: 20,
        paddingRight: (width - slot) / 2,
        paddingVertical: 4,
      }}
    >
      {leagueTiers.map((tier, index) => (
        <Pressable
          key={tier}
          accessibilityRole="button"
          accessibilityLabel={`${leagueTierName(tier, locale)}, ${socialCopy(index === current ? (league.joined ? "currentLeague" : "tierPreview") : index < current || league.ledger.weeks.some((week) => week.tier === index) ? "pastLeague" : "locked", locale)}`}
          onPress={() => onOpen(tier)}
          style={{
            width: slot,
            minHeight: 128,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <View style={{ alignItems: "center" }}>
            <LeagueEmblem
              tier={tier}
              size={index === current ? 128 : 96}
              locked={
                index > current &&
                !league.ledger.weeks.some((week) => week.tier === index)
              }
            />
          </View>
        </Pressable>
      ))}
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
  const current = leagueTiers.indexOf(league.tier),
    index = leagueTiers.indexOf(selected as typeof league.tier);
  const reached =
    index <= current || league.ledger.weeks.some((week) => week.tier === index);
  return (
    <Modal visible={!!selected} transparent animationType="none" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: "rgba(0,0,0,0.55)",
        }}
      >
        <Pressable
          accessible={false}
          onPress={onClose}
          style={{ position: "absolute", top: 0, bottom: 0, left: 0, right: 0 }}
        />
        <View
          accessibilityViewIsModal
          style={{
            maxHeight: "90%",
            width: "100%",
            maxWidth: 620,
            alignSelf: "center",
            backgroundColor: C.bg,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
            paddingBottom: Math.max(20, insets.bottom),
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
              gap: 24,
            }}
          >
            <View style={{ alignItems: "center", gap: 16 }}>
              <LeagueEmblem
                tier={leagueTiers[index] ?? league.tier}
                size={192}
                locked={!reached}
              />
              <Text style={s.h1}>{leagueTierName(selected ?? "", locale)}</Text>
              <Text style={[s.body, { textAlign: "center" }]}>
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
                <Text accessibilityRole="header" style={s.h2}>
                  {socialCopy("cabinet", locale)}
                </Text>
                <Text style={s.h3}>{league.topThree}</Text>
              </View>
              {league.topThree === 0 ? (
                <>
                  <Text style={s.h3}>{socialCopy("firstPodium", locale)}</Text>
                  <Text style={s.body}>{socialCopy("podiumBody", locale)}</Text>
                </>
              ) : null}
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
                <Text accessibilityRole="header" style={s.h2}>
                  {socialCopy("recentWeeks", locale)}
                </Text>
                {league.ledger.weeks
                  .slice(-5)
                  .reverse()
                  .map((week) => (
                    <View key={week.start} style={s.row}>
                      <Text style={s.body}>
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
        </View>
      </View>
    </Modal>
  );
}
