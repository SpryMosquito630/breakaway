import { useState } from "react";
import { Linking, Text, View } from "react-native";
import { expansionDrillReferences } from "../data/catalog-expansion";
import { getDrillDemo } from "../data/drill-demos";
import { drillPhotos } from "../data/drill-media";
import { getProfessionalDrillReference } from "../data/drill-professional-references";
import { focusDrillReferences } from "../data/focus-drills";
import { drillName } from "../i18n/drillNames";
import { useLocale } from "../i18n/LocaleProvider";
import { useApp } from "../state/AppState";
import { Disclosure, Link, Page, useTheme } from "../components/ui";

type Source = {
  title: string;
  credit: string;
  url: string;
  license?: { name: string; url: string; changes: string };
};

/** Credits live outside the drill task; repeated footage has one source entry. */
export function DrillSources() {
  const { catalog } = useApp();
  const { text, locale } = useLocale();
  const { C, s } = useTheme();
  const [error, setError] = useState("");
  const sources = new Map<string, Source>();
  const add = (kind: string, source: Source) => {
    const key = `${kind}:${source.url}`;
    if (!sources.has(key)) sources.set(key, source);
  };
  for (const drill of catalog) {
    const demo = getDrillDemo(drill.id);
    if (demo)
      add("video", {
        title: demo.title,
        credit: demo.credit,
        url: demo.page,
        license: demo.kind === "youtube" ? undefined : demo.license,
      });
    const online = getProfessionalDrillReference(drill.id);
    if (online)
      add("video", { title: online.title, credit: online.credit, url: online.page });
    const photo = drillPhotos[drill.id];
    if (photo)
      add("photo", {
        title: drillName(drill, locale),
        credit: photo.credit,
        url: photo.page,
        license: { name: text("Photo license"), url: photo.license, changes: "" },
      });
    const reference =
      expansionDrillReferences[drill.id] ?? focusDrillReferences[drill.id];
    if (reference)
      add("reference", {
        title: reference.publisher,
        credit: reference.publisher,
        url: reference.url,
      });
  }
  const open = (url: string) => {
    setError("");
    void Linking.openURL(url).catch(() => setError(text("Could not open the link.")));
  };
  return (
    <Page>
      <Text style={s.small}>
        {text("No coaching endorsement.")}{" "}
        {locale === "es"
          ? "Los vídeos son ejemplos técnicos; las fotos muestran contexto de entrenamiento."
          : "Videos show technique examples; photos show training context."}
      </Text>
      {Array.from(sources, ([key, source]) => (
        <Disclosure key={key} label={source.title}>
          <View style={{ gap: 8 }}>
            <Text style={s.small}>{source.credit}</Text>
            {source.license?.changes ? (
              <Text style={s.small}>{source.license.changes}</Text>
            ) : null}
            <Link
              label={locale === "es" ? "Ver fuente" : "View source"}
              onPress={() => open(source.url)}
            />
            {source.license ? (
              <Link
                label={source.license.name}
                onPress={() => open(source.license!.url)}
              />
            ) : null}
          </View>
        </Disclosure>
      ))}
      <Link
        label={text("YouTube terms")}
        onPress={() => open("https://www.youtube.com/t/terms")}
      />
      <Link
        label={text("Google privacy policy")}
        onPress={() => open("https://policies.google.com/privacy")}
      />
      {error ? (
        <Text accessibilityRole="alert" style={[s.small, { color: C.danger }]}>
          {error}
        </Text>
      ) : null}
    </Page>
  );
}
