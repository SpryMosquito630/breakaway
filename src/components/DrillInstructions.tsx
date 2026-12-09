import { expansionDrillReferences } from "../data/catalog-expansion";
import { focusDrillReferences } from "../data/focus-drills";
import { useLocale } from "../i18n/LocaleProvider";
import {
  presentDrill,
  presentDrillInstruction,
  presentDrillMovement,
} from "../i18n/presentDrill";
import { Linking, Text, View } from "react-native";
import { Image } from "expo-image";
import { useState } from "react";
import { useIsFocused } from "@react-navigation/native";
import { type Drill } from "../domain/model";
import { getDrillDemo } from "../data/drill-demos";
import { getProfessionalDrillReference } from "../data/drill-professional-references";
import { drillPhotos } from "../data/drill-media";
import { drillMovements } from "../data/drill-movements";
import { drillInstructions } from "../data/drill-instruction";
import { DrillDemo, DrillDemoCredit } from "./DrillDemo";
import { OnlineDrillDemo } from "./OnlineDrillDemo";
import { DrillMovement } from "./DrillMovement";
import { AnimatedDrillGuide } from "./AnimatedDrillGuide";
import { Chip, Disclosure, Link, Steps, useTheme } from "./ui";

/** Pre-practice learning only. Never mount a player under a running timer. */
export function DrillInstructions({ drill, note }: { drill: Drill; note?: string }) {
  const { C, s } = useTheme();
  const { text, locale } = useLocale();
  const shown = presentDrill(drill, locale);
  const [creditError, setCreditError] = useState("");
  const photo = drillPhotos[drill.id];
  const expansionReference = expansionDrillReferences[drill.id];
  const reference = expansionReference ?? focusDrillReferences[drill.id];
  const focused = useIsFocused();
  const [showGuide, setShowGuide] = useState(false);
  const openCredit = (url: string) => {
    setCreditError("");
    void Linking.openURL(url).catch(() =>
      setCreditError(text("Could not open the link.")),
    );
  };
  const instruction = presentDrillInstruction(
    drill.id,
    drillInstructions[drill.id],
    locale,
  );
  const movement = presentDrillMovement(drill.id, drillMovements[drill.id], locale);
  const demo = getDrillDemo(drill.id);
  const professionalReference = getProfessionalDrillReference(drill.id);
  const filmed = demo !== undefined && demo.kind !== "youtube";
  return (
    <View style={{ gap: 12 }}>
      {professionalReference ? (
        <OnlineDrillDemo key={drill.id} demo={professionalReference} preferred />
      ) : filmed ? (
        <DrillDemo key={drill.id} id={drill.id} expanded />
      ) : drillMovements[drill.id] && (showGuide || !photo) ? (
        <AnimatedDrillGuide
          key={drill.id}
          drillId={drill.id}
          active={focused}
          compact
          autoPlay={showGuide}
        />
      ) : photo ? (
        <View style={{ gap: 6 }}>
          <Image
            source={photo.source}
            contentFit="cover"
            accessibilityLabel={photo.description}
            style={{ width: "100%", aspectRatio: 4 / 3, borderRadius: 12 }}
          />
        </View>
      ) : (
        <DrillMovement drill={drill} compact />
      )}
      {!professionalReference && !filmed && photo && drillMovements[drill.id] ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Chip
            label={text("Photo")}
            selected={!showGuide}
            onPress={() => setShowGuide(false)}
          />
          <Chip
            label={text("Movement guide")}
            selected={showGuide}
            onPress={() => setShowGuide(true)}
          />
        </View>
      ) : null}
      <Text style={s.body}>{instruction?.watch ?? shown.cue}</Text>
      {professionalReference && filmed ? (
        <Disclosure label={text("Offline movement example")}>
          <DrillDemo key={drill.id} id={drill.id} expanded />
        </Disclosure>
      ) : null}
      {professionalReference && !filmed && drillMovements[drill.id] ? (
        <Disclosure label={text("Offline movement guide")}>
          <AnimatedDrillGuide
            key={drill.id}
            drillId={drill.id}
            active={focused}
            compact
          />
        </Disclosure>
      ) : null}
      {reference ? (
        <Text style={s.small}>
          {professionalReference
            ? text("Offline written guide")
            : locale === "es"
              ? "Guía escrita · Sin vídeo de demostración"
              : "Written guide · No demo video"}
        </Text>
      ) : null}
      {!professionalReference && demo?.kind === "youtube" ? (
        <Disclosure label={text("Online video reference")}>
          <DrillDemo key={drill.id} id={drill.id} expanded />
        </Disclosure>
      ) : null}
      <Disclosure label={text("Instructions & notes")}>
        <Steps drill={shown} />
        {reference ? (
          <View style={{ gap: 8 }}>
            <Text style={s.small}>
              {locale === "es"
                ? professionalReference
                  ? "El vídeo muestra un ejemplo técnico. Sigue los pasos escritos para la preparación, las repeticiones y los descansos."
                  : expansionReference
                    ? "Adaptación original individual o en pareja basada en esta referencia. Los pasos, las repeticiones y los descansos son propuestas de la app. Sin vídeo de demostración."
                    : "Adaptación individual original basada en esta referencia. Los pasos, las repeticiones y los descansos son propuestas de la app. Sin vídeo de demostración."
                : professionalReference
                  ? "The video shows a technique example. Follow the written steps for setup, repetitions and rests."
                  : expansionReference
                    ? "Original individual or pair adaptation informed by this reference. Steps, counts and rest are app suggestions. No demonstration video available."
                    : "Original solo adaptation informed by this reference. Steps, counts and rest are app suggestions. No demonstration video available."}
            </Text>
            <Link
              label={`${locale === "es" ? "Fuente" : "Source"}: ${reference.publisher}`}
              onPress={() => openCredit(reference.url)}
            />
            {creditError ? (
              <Text accessibilityRole="alert" style={[s.small, { color: C.danger }]}>
                {creditError}
              </Text>
            ) : null}
          </View>
        ) : null}
        {instruction ? (
          <Text style={s.body}>
            <Text style={s.h3}>{text("Common mistake:")} </Text>
            {instruction.mistake}
          </Text>
        ) : null}
        <Text style={s.small}>{shown.tip}</Text>
        {note ? <Text style={s.small}>{note}</Text> : null}
        {!filmed && drillMovements[drill.id] ? (
          <Text style={s.small}>
            {text(
              "Animated guides illustrate the written ball and foot paths from above, rather than filmed technique. Follow the selected stage’s steps and spacing.",
            )}
          </Text>
        ) : null}
        {filmed ? (
          <DrillMovement drill={drill} />
        ) : drillMovements[drill.id] ? (
          <Text style={s.small}>{movement?.caption}</Text>
        ) : null}
        {demo ? <DrillDemoCredit id={drill.id} /> : null}
        {photo ? (
          <View style={{ gap: 8 }}>
            <Text style={s.small}>
              {photo.credit} ·{" "}
              {text("Training context photo, not a movement demonstration.")}
            </Text>
            <Link label={text("Photo source")} onPress={() => openCredit(photo.page)} />
            <Link
              label={text("Photo license")}
              onPress={() => openCredit(photo.license)}
            />
            {creditError ? (
              <Text accessibilityRole="alert" style={[s.small, { color: C.danger }]}>
                {creditError}
              </Text>
            ) : null}
          </View>
        ) : null}
      </Disclosure>
    </View>
  );
}
