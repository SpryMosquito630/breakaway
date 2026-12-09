import { streakStore } from "./lifetimeStores";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useApp } from "../state/AppState";
import { practiceEvents } from "../progression/engine";
import { socialNetwork } from "./network";
import { useSocialConnection } from "./useSocialConnection";
import type { PublicPlayer, SharedLeague, SharedAchievement } from "./networkTypes";
function useSharedPlayers() {
  const { data: liveData, savedData: data, catalog } = useApp();
  const ageAllowed = (age: string | undefined) => age === "adult" || age === "13to17";
  const savedDays = streakStore.useStore();
  const connection = useSocialConnection(
    ageAllowed(liveData.profile.ageBand) && ageAllowed(data.profile.ageBand)
      ? liveData.profile.ageBand
      : undefined,
  );
  const [revision, setRevision] = useState(0);
  const [syncRevision, setSyncRevision] = useState(0);
  const [state, setState] = useState<{
    owner: string | null;
    own: PublicPlayer | null;
    league: SharedLeague | null;
    achievements: SharedAchievement[];
    loading: boolean;
    error: boolean;
  }>({
    owner: null,
    own: null,
    league: null,
    achievements: [],
    loading: false,
    error: false,
  });
  const [syncError, setSyncError] = useState(false);
  const synced = useRef({ owner: "", ids: new Set<string>() });
  const id = connection.user?.verified ? connection.user.id : null;
  const activeOwner = useRef(id);
  activeOwner.current = id;
  const refresh = useCallback(() => {
    setRevision((value) => value + 1);
    setSyncRevision((value) => value + 1);
  }, []);
  useEffect(() => {
    if (!id || !connection.configured || !connection.eligible) {
      setState({
        owner: null,
        own: null,
        league: null,
        achievements: [],
        loading: false,
        error: false,
      });
      return;
    }
    let live = true;
    setState((previous) => ({
      owner: id,
      own: previous.owner === id ? previous.own : null,
      league: previous.owner === id ? previous.league : null,
      achievements: previous.owner === id ? previous.achievements : [],
      loading: true,
      error: false,
    }));
    void Promise.all([
      socialNetwork.getPlayer(id),
      socialNetwork.getWeeklyLeague(),
      socialNetwork.listAchievements(),
    ])
      .then(([own, league, achievements]) => {
        if (live)
          setState({
            owner: id,
            own,
            league,
            achievements,
            loading: false,
            error: false,
          });
      })
      .catch(() => {
        if (live)
          setState((previous) =>
            previous.owner !== id
              ? previous
              : { ...previous, loading: false, error: true },
          );
      });
    return () => {
      live = false;
    };
  }, [id, connection.configured, connection.eligible, revision]);
  const own = state.owner === id ? state.own : null;
  useEffect(() => {
    if (!id || !own?.listed || !savedDays.ready || savedDays.resetting || savedDays.error)
      return;
    if (synced.current.owner !== id) synced.current = { owner: id, ids: new Set() };
    const events = practiceEvents(data.history, catalog, new Date())
      .filter(
        (event) => !!savedDays.data.events[event.id] && !synced.current.ids.has(event.id),
      )
      .map((event) => ({ ...event, day: savedDays.data.events[event.id] ?? event.day }));
    if (!events.length) return;
    const batch = synced.current;
    for (const event of events) batch.ids.add(event.id);
    setSyncError(false);
    void socialNetwork
      .syncPractice(events)
      .then(() => {
        if (activeOwner.current === id) setRevision((value) => value + 1);
      })
      .catch(() => {
        for (const event of events) batch.ids.delete(event.id);
        if (activeOwner.current === id) setSyncError(true);
      });
  }, [
    id,
    own?.listed,
    data.history,
    catalog,
    syncRevision,
    savedDays.ready,
    savedDays.resetting,
    savedDays.error,
    savedDays.data,
  ]);
  return {
    connection,
    own,
    league: state.owner === id ? state.league : null,
    achievements: state.owner === id ? state.achievements : [],
    loading:
      !!id && connection.configured && connection.eligible
        ? state.owner !== id || state.loading
        : false,
    error: state.owner === id ? state.error : false,
    syncError,
    refresh,
    network: socialNetwork,
  };
}
const Context = createContext<ReturnType<typeof useSharedPlayers> | null>(null);
export function SocialProvider({ children }: { children: ReactNode }) {
  const value = useSharedPlayers();
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useSocial() {
  const value = useContext(Context);
  if (!value) throw Error("Missing SocialProvider");
  return value;
}
