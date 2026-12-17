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
  const frame = useRef<number | null>(null);
  const identity = leagueSelfScrollKey(league, selfId);
  const selfPresent = league?.items.some((row) => row.player.id === selfId) ?? false;
  const controller = useMemo(
    () => createLeagueSelfScrollController({ enabled: identity !== null, focused }),
    // Focus is updated below without discarding the mounted list's measurements.
    [identity],
  );
  const cancelAlignment = useCallback(() => {
    if (frame.current !== null) {
      cancelAnimationFrame(frame.current);
      frame.current = null;
    }
  }, []);
  const align = useCallback(() => {
    cancelAlignment();
    // Focus effects and native layout events can precede the tab's native frame.
    // Coalesce measurements and issue the command after that commit completes.
    frame.current = requestAnimationFrame(() => {
      frame.current = null;
      controller.align((y) => {
        if (!scrollRef.current) return false;
        scrollRef.current.scrollTo({ y, animated: false });
        return true;
      });
    });
  }, [controller, cancelAlignment]);

  const attachScrollRef = useCallback(
    (node: ComponentRef<typeof ScrollView> | null) => {
      scrollRef.current = node;
      if (node) align();
      else cancelAlignment();
    },
    [align, cancelAlignment],
  );

  useLayoutEffect(() => {
    if (!selfPresent) controller.setSelfLayout(null);
  }, [controller, selfPresent]);

  useLayoutEffect(() => {
    controller.setFocused(focused);
    if (focused) align();
    else cancelAlignment();
    return () => {
      cancelAlignment();
      controller.setFocused(false);
    };
  }, [controller, focused, align, cancelAlignment]);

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
  const onScrollBeginDrag = useCallback(() => {
    cancelAlignment();
    controller.beginDrag();
  }, [controller, cancelAlignment]);

  return {
    scrollRef: attachScrollRef,
    // Remount for a new owner/cohort so unchanged dimensions still emit layout.
    scrollKey: identity ?? "league-without-visible-self",
    onViewportLayout,
    onContentSizeChange,
    onSelfLayout,
    onScrollBeginDrag,
  };
}
