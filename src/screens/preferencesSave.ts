import type { Profile } from "../domain/model";
import type { Locale } from "../i18n/catalog";
import { positionLabel } from "../i18n/domainLabels";

export function positionChangeConfirmation(
  position: Profile["position"],
  active: boolean,
  locale: Locale,
) {
  const name = position ? positionLabel(position, locale) : undefined;
  if (locale === "es")
    return {
      title: "¿Cambiar de posición?",
      message: [
        name
          ? `Tu plan de entrenamiento se volverá a crear para tu nueva posición: ${name}.`
          : "Tu plan de entrenamiento se volverá a crear para tu nueva posición.",
        active
          ? "Tu sesión actual seguirá igual. El nuevo plan empieza en tu próxima sesión."
          : "¿Seguro que quieres continuar?",
      ].join(" "),
      cancel: "Cancelar",
      confirm: "Cambiar posición",
    };
  return {
    title: "Change position?",
    message: [
      name
        ? `Your training plan will be rebuilt for your new position: ${name}.`
        : "Your training plan will be rebuilt for your new position.",
      active
        ? "Your current session will stay the same. The new plan starts with your next session."
        : "Are you sure you want to continue?",
    ].join(" "),
    cancel: "Cancel",
    confirm: "Change position",
  };
}

type SaveRequest = {
  savedProfile: Pick<Profile, "position">;
  draftProfile: Pick<Profile, "position">;
  confirm: (actions: { onConfirm: () => void; onCancel: () => void }) => void;
  save: () => void;
};

/** Keep the saved profile and navigation untouched until the player confirms. */
export function createPreferencesSave() {
  let pending = false;
  let saved = false;
  return ({ savedProfile, draftProfile, confirm, save }: SaveRequest) => {
    if (pending || saved) return;
    if (savedProfile.position === draftProfile.position) {
      saved = true;
      save();
      return;
    }
    pending = true;
    let settled = false;
    confirm({
      onConfirm: () => {
        if (settled) return;
        settled = true;
        pending = false;
        saved = true;
        save();
      },
      onCancel: () => {
        if (settled) return;
        settled = true;
        pending = false;
      },
    });
  };
}
