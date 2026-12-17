import {
  streakStore,
  awardStore,
  achievementTrackStore,
  trainingLifetime,
} from "./lifetimeStores";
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
import { sharedPracticeEvents } from "../progression/engine";
import { practiceEventsToSync } from "./networkSync";
import { socialNetwork, socialConnection } from "./network";
import {
  playerProgressPublication,
  publishSharedPlayerProgress,
} from "./playerProgressPublication";
import { useSocialConnection } from "./useSocialConnection";
import type { PublicPlayer, SharedLeague, SharedAchievement } from "./networkTypes";
import { useAvatarPublication } from "../avatar/useAvatarPublication";
import { useOpponentFollows } from "./useOpponentFollows";
function useSharedPlayers() {
  const {
    data: liveData,
    savedData: data,
    catalog,
    loading: appLoading,
    recovery,
    lifetimeClock,
  } = useApp();
  const ageAllowed = (age: string | undefined) => age === "adult" || age === "13to17";
  const savedDays = streakStore.useStore();
  const savedAwards = awardStore.useStore();
  const savedTracks = achievementTrackStore.useStore();
  const publicationTail = useRef<Promise<unknown>>(Promise.resolve());
  const published = useRef({ owner: "", scope: -1, key: "" });
  const [publicationError, setPublicationError] = useState({ owner: "", error: false });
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
  const [sync, setSync] = useState({ owner: "", pending: 0, error: false });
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
  const opponentFollows = useOpponentFollows({
    owner: id,
    allowed:
      !!own?.listed &&
      connection.configured &&
      connection.eligible &&
      !connection.loading &&
      !connection.error,
    league: state.owner === id ? state.league : null,
  });
  const avatarPublicationError = useAvatarPublication({
    id,
    own,
    allowed:
      connection.configured &&
      connection.eligible &&
      !appLoading &&
      !recovery &&
      data.onboarded,
    onPublished: refresh,
    retry: syncRevision,
  });
  useEffect(() => {
    if (
      !id ||
      own?.id !== id ||
      !own.listed ||
      appLoading ||
      recovery ||
      !data.onboarded ||
      !connection.eligible ||
      !savedDays.ready ||
      !savedAwards.ready ||
      !savedTracks.ready ||
      [savedDays, savedAwards, savedTracks].some(
        (store) => store.resetting || store.error,
      ) ||
      !socialConnection
    )
      return;
    const activeConnection = socialConnection;
    const scope = activeConnection.getRevision();
    const featureStores = [awardStore, streakStore, achievementTrackStore];
    const featureEpochs = featureStores.map((store) => store.getGeneration());
    let live = true;
    const assertPublicationCurrent = () => {
      if (
        !live ||
        activeOwner.current !== id ||
        featureStores.some(
          (store, index) =>
            store.getGeneration() !== featureEpochs[index] ||
            store.getSnapshot().resetting ||
            store.getSnapshot().error,
        )
      )
        throw Error("Player progress changed before it could be shared.");
    };
    const task = publicationTail.current
      .catch(() => {})
      .then(async () => {
        if (!live || activeOwner.current !== id) return;
        activeConnection.assertAccess(scope);
        // Lifetime recording and all pending feature writes must commit first.
        await trainingLifetime.record(data, catalog, new Date());
        const [awards, streak, tracks] = await Promise.all([
          awardStore.readPersisted(),
          streakStore.readPersisted(),
          achievementTrackStore.readPersisted(),
        ]);
        if (
          !live ||
          activeOwner.current !== id ||
          !awards ||
          !streak ||
          !tracks ||
          featureStores.some(
            (store, index) =>
              store.getGeneration() !== featureEpochs[index] ||
              store.getSnapshot().resetting ||
              store.getSnapshot().error,
          )
        )
          return;
        activeConnection.assertAccess(scope);
        const summary = playerProgressPublication(
          data,
          catalog,
          { awards, streak, tracks },
          state.owner === id ? state.achievements : [],
        );
        const key = JSON.stringify(summary);
        if (
          published.current.owner === id &&
          published.current.scope === scope &&
          published.current.key === key
        )
          return;
        await publishSharedPlayerProgress(
          activeConnection,
          summary,
          scope,
          assertPublicationCurrent,
        );
        if (live && activeOwner.current === id) {
          published.current = { owner: id, scope, key };
          setPublicationError({ owner: id, error: false });
        }
      })
      .catch(() => {
        if (live && activeOwner.current === id)
          setPublicationError({ owner: id, error: true });
      });
    publicationTail.current = task;
    return () => {
      live = false;
    };
  }, [
    id,
    own?.id,
    own?.listed,
    appLoading,
    recovery,
    data,
    catalog,
    connection.eligible,
    savedDays.ready,
    savedDays.resetting,
    savedDays.error,
    savedDays.data,
    savedAwards.ready,
    savedAwards.resetting,
    savedAwards.error,
    savedAwards.data,
    savedTracks.ready,
    savedTracks.resetting,
    savedTracks.error,
    savedTracks.data,
    state.owner,
    state.achievements,
    syncRevision,
    lifetimeClock,
  ]);
  useEffect(() => {
    if (!id || !own?.listed || savedDays.resetting) return;
    if (synced.current.owner !== id) synced.current = { owner: id, ids: new Set() };
    const events = practiceEventsToSync(
      sharedPracticeEvents(data, catalog, new Date()),
      synced.current.ids,
      savedDays.data.events,
    );
    if (!events.length) return;
    const batch = synced.current;
    for (const event of events) batch.ids.add(event.id);
    setSync((previous) => ({
      owner: id,
      pending: (previous.owner === id ? previous.pending : 0) + 1,
      error: false,
    }));
    void socialNetwork
      .syncPractice(events)
      .then(() => {
        if (activeOwner.current === id) {
          setSync((previous) =>
            previous.owner !== id
              ? previous
              : { ...previous, pending: Math.max(0, previous.pending - 1) },
          );
          setRevision((value) => value + 1);
        }
      })
      .catch(() => {
        for (const event of events) batch.ids.delete(event.id);
        if (activeOwner.current === id)
          setSync((previous) =>
            previous.owner !== id
              ? previous
              : { ...previous, pending: Math.max(0, previous.pending - 1), error: true },
          );
      });
  }, [
    id,
    own?.listed,
    data.history,
    data.active,
    catalog,
    syncRevision,
    savedDays.ready,
    savedDays.resetting,
    savedDays.error,
    savedDays.data,
  ]);
  const syncError = sync.owner === id && sync.error;
  // Include work awaiting its first effect, so a stale unranked read never asks
  // the player to repeat a drill while its persisted result is being submitted.
  const syncing =
    !!id &&
    !!own?.listed &&
    ((sync.owner === id && sync.pending > 0) ||
      (!syncError &&
        sharedPracticeEvents(data, catalog, new Date()).some(
          (event) => synced.current.owner !== id || !synced.current.ids.has(event.id),
        )));
  return {
    connection,
    own:
      own && opponentFollows.ready && own.followingCount !== null
        ? { ...own, followingCount: own.followingCount + opponentFollows.items.length }
        : own,
    opponentFollows,
    league: state.owner === id ? state.league : null,
    achievements: state.owner === id ? state.achievements : [],
    loading:
      !!id && connection.configured && connection.eligible
        ? state.owner !== id || state.loading
        : false,
    error: state.owner === id ? state.error : false,
    syncError,
    progressPublicationError: publicationError.owner === id && publicationError.error,
    avatarPublicationError,
    syncing,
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
