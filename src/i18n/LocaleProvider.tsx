import { ActivityIndicator, View } from "react-native";
import { useTheme } from "../theme/ThemeProvider";
import {
  createContext,
  useContext,
  useMemo,
  useRef,
  useLayoutEffect,
  type ReactNode,
} from "react";
import { createLocalStore } from "../features/localStore";
import { initialLocale, localeStorageKey, restoreLocale } from "./locale";
import { message, type Locale, type MessageKey } from "./catalog";
import { presentation, type PresentationKey } from "./presentation";
export const localeStore = createLocalStore({
  key: localeStorageKey,
  initial: initialLocale,
  restore: restoreLocale,
});
function useLocaleState() {
  const { data, ready, error, retry } = localeStore.useStore();
  return useMemo(
    () => ({
      locale: data.locale,
      ready,
      error,
      retry,
      setLocale: (locale: Locale) =>
        locale === "en" || locale === "es"
          ? localeStore.update(() => ({ version: 1, locale }))
          : Promise.resolve(false),
      t: (key: MessageKey) => message(key, data.locale),
      text: (key: PresentationKey) => presentation(key, data.locale),
    }),
    [data.locale, ready, error, retry],
  );
}
const Context = createContext<ReturnType<typeof useLocaleState> | null>(null);
export function LocaleProvider({ children }: { children: ReactNode }) {
  const value = useLocaleState();
  const { C } = useTheme();
  const booted = useRef(false);
  useLayoutEffect(() => {
    if (value.ready) booted.current = true;
  }, [value.ready]);
  // Gate only the first committed hydration. A later failed-read retry keeps the app mounted.
  if (!booted.current && !value.ready)
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, justifyContent: "center" }}>
        <ActivityIndicator color={C.green} />
      </View>
    );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function useLocale() {
  const value = useContext(Context);
  if (!value) throw Error("Missing LocaleProvider");
  return value;
}
