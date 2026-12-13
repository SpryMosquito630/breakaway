import { useCallback, useLayoutEffect, useMemo, useRef, type ComponentRef } from "react";
import type { LayoutChangeEvent, ScrollView } from "react-native";
import type { SharedLeague } from "../social/networkTypes";
import {
  createLeagueSelfScrollController,
  leagueSelfScrollKey,
} from "../social/leagueSelfScroll";

/** Keep the ScrollView mounted for local profile overlays to preserve its position. */
export function useLeagueSelfScroll({
  league,
  selfId,
  focused,
}: {
  league: SharedLeague | null;
  selfId?: string;
  focused: boolean;
}) {
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const identity = leagueSelfScrollKey(league, selfId);
  const controller = useMemo(
    () => createLeagueSelfScrollController({ enabled: identity !== null, focused }),
    // Focus is updated below without discarding the mounted list's measurements.
    [identity],
  );
  const align = useCallback(() => {
    controller.align((y) => {
      if (!scrollRef.current) return false;
      scrollRef.current.scrollTo({ y, animated: false });
      return true;
    });
  }, [controller]);

  useLayoutEffect(() => {
    controller.setFocused(focused);
    align();
  }, [controller, focused, align]);

  const onViewportLayout = useCallback(
    (event: LayoutChangeEvent) => {
      controller.setViewportHeight(event.nativeEvent.layout.height);
      align();
    },
    [controller, align],
  );
  const onContentSizeChange = useCallback(
    (_width: number, height: number) => {
      controller.setContentHeight(height);
      align();
    },
    [controller, align],
  );
  const onSelfLayout = useCallback(
    (event: LayoutChangeEvent) => {
      controller.setSelfLayout(event.nativeEvent.layout);
      align();
    },
    [controller, align],
  );
  const onScrollBeginDrag = useCallback(() => controller.beginDrag(), [controller]);

  return {
    scrollRef,
    // Remount for a new owner/cohort so unchanged dimensions still emit layout.
    scrollKey: identity ?? "league-without-visible-self",
    onViewportLayout,
    onContentSizeChange,
    onSelfLayout,
    onScrollBeginDrag,
  };
}
