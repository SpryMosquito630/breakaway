import { usePreventRemove } from "@react-navigation/native";
import { useEffect, useRef, useState } from "react";
import { Linking, Text, View } from "react-native";
import { Button, Link } from "./ui";
import { AppAlert } from "../utils/alerts";
import { useLocale } from "../i18n/LocaleProvider";
import { useTheme } from "../theme/ThemeProvider";
import { useApp } from "../state/AppState";
import { useReminders } from "../notifications/RemindersProvider";
import { replays } from "../replays/storage";
import { resetFeatureStores } from "../features/localStore";
import { trainingLifetime } from "../social/lifetimeStores";
import { deletePlayerAccount, readPendingDeletion } from "../social/accountDeletion";
import { socialNetwork } from "../social/network";
export function DeleteAccount({
  userId,
  onBusyChange,
}: {
  userId?: string;
  onBusyChange(value: boolean): void;
}) {
  const { locale } = useLocale();
  const { C, s } = useTheme();
  const { reset } = useApp();
  const reminders = useReminders();
  const [pending, setPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reauth, setReauth] = useState(false);
  const busyRef = useRef(false);
  const live = useRef(true);
  const es = locale === "es";
  usePreventRemove(busy, () => {});
  useEffect(() => {
    live.current = true;
    void readPendingDeletion()
      .then((value) => {
        if (live.current) setPending(!!value);
      })
      .catch(() => {
        if (live.current) setPending(true);
      });
    return () => {
      live.current = false;
    };
  }, []);
  async function remove() {
    if (!deletePlayerAccount || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    onBusyChange(true);
    setError("");
    setReauth(false);
    try {
      await deletePlayerAccount(async () => {
        trainingLifetime.pause();
        try {
          await replays.clear();
          await resetFeatureStores();
          await reminders.reset();
          await reset();
        } finally {
          trainingLifetime.resume();
        }
      });
      if (live.current) setPending(false);
    } catch (failure) {
      if (!live.current) return;
      const code = (failure as { code?: string })?.code;
      setPending(true);
      setReauth(code === "recent_login_required" || code === "auth_required");
      setError(
        code === "recent_login_required" || code === "auth_required"
          ? es
            ? "Cierra sesión, vuelve a iniciar sesión y regresa aquí para eliminar tu cuenta."
            : "Sign out, sign in again, then return here to delete your account."
          : code === "apple_identity_mismatch"
            ? es
              ? "Usa el mismo ID de Apple vinculado a esta cuenta."
              : "Use the same Apple account linked to this player account."
            : code === "account_changed"
              ? es
                ? "La cuenta cambió. Vuelve a esta página antes de continuar."
                : "The account changed. Return to this page before continuing."
              : es
                ? "La eliminación no pudo finalizar. Mantén esta pantalla abierta y vuelve a intentarlo. Tus datos locales solo se borran tras la confirmación del servidor; si ya se confirmó, se reintentará la limpieza local."
                : "Deletion could not finish. Keep this screen open and retry. Local data is cleared only after the server confirms deletion; if confirmed already, retry finishes local cleanup.",
      );
    } finally {
      busyRef.current = false;
      if (live.current) {
        setBusy(false);
        onBusyChange(false);
      }
    }
  }
  if (!userId && !pending) return null;
  return (
    <View style={{ gap: 12, marginTop: 24 }}>
      <Text accessibilityRole="header" style={s.h2}>
        {es ? "Eliminar cuenta" : "Delete account"}
      </Text>
      <Text style={s.small}>
        {es
          ? "Elimina permanentemente tu cuenta, perfil público, conexiones, consentimiento y datos alojados de IA. También se borran los entrenamientos, conversaciones y vídeos guardados por Breakaway en este dispositivo. Las exportaciones y los originales de tu fototeca permanecen."
          : "Permanently deletes your account, public profile, connections, consent and hosted AI data. Also clears training, conversations and videos saved by Breakaway on this device. Exports and originals in your photo library remain."}
      </Text>
      <Text style={s.small}>
        {es
          ? "Algunos registros antiguos de IA caducan en un plazo de 48 horas. Su eliminación definitiva, las copias de seguridad y la retención de los proveedores pueden tardar más, según la Política de privacidad."
          : "Some older AI records expire within 48 hours. Final removal, backups and provider retention may take longer, as explained in the Privacy Policy."}
      </Text>
      <Link
        label={es ? "Política de privacidad" : "Privacy Policy"}
        onPress={() => {
          if (busy) return;
          void Linking.openURL(
            "https://sprymosquito630.github.io/breakaway-support/privacy.html",
          ).catch(() =>
            setError(
              es
                ? "No se pudo abrir la Política de privacidad. Inténtalo de nuevo."
                : "Could not open the Privacy Policy. Try again.",
            ),
          );
        }}
      />
      <Button
        kind="secondary"
        disabled={busy || !deletePlayerAccount}
        label={
          busy
            ? es
              ? "Eliminando…"
              : "Deleting…"
            : pending
              ? es
                ? "Reintentar eliminación"
                : "Retry account deletion"
              : es
                ? "Eliminar mi cuenta"
                : "Delete my account"
        }
        onPress={() =>
          AppAlert.alert(
            es ? "¿Eliminar cuenta permanentemente?" : "Permanently delete account?",
            es
              ? "No se puede deshacer. Se eliminarán la cuenta en línea y los datos de Breakaway en este dispositivo. Es posible que debas iniciar sesión de nuevo, incluso con Apple."
              : "This cannot be undone. Your online account and Breakaway data on this device will be removed. You may need to sign in again, including with Apple.",
            [
              { text: es ? "Cancelar" : "Cancel", style: "cancel" },
              {
                text: es ? "Eliminar cuenta" : "Delete account",
                style: "destructive",
                onPress: () => {
                  void remove();
                },
              },
            ],
          )
        }
      />
      {reauth ? (
        <Button
          kind="secondary"
          label={es ? "Cerrar sesión para verificar" : "Sign out to verify again"}
          disabled={busy}
          onPress={() => {
            void socialNetwork.signOut();
          }}
        />
      ) : null}
      {!deletePlayerAccount ? (
        <Text style={s.small}>
          {es
            ? "El servicio de eliminación no está disponible en esta versión."
            : "Account deletion is unavailable in this build."}
        </Text>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={[s.small, { color: C.danger }]}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}
