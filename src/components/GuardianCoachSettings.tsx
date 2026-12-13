import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { guardianCoachCopy } from "../i18n/guardianCoach";
import { useLocale } from "../i18n/LocaleProvider";
import { useTheme } from "../theme/ThemeProvider";
import { usePlayerAiAccount } from "../coachAi/playerAccount";
import { coachPermissionStore } from "../coachAi/permissionStore";
import { permissionFor } from "../coachAi/permission";
import {
  guardianCoachAllowed,
  type GuardianCoachConsent,
} from "../coachAi/guardianConsent";
import {
  requireGuardianConsentClient,
  saveDeclaredGuardianConsent,
} from "../coachAi/guardianConsentClient";
import { CoachPermissionPopup } from "./CoachPermissionPopup";
import { Button, SettingRow } from "./ui";

/** Account permission is independent of training data and covers Coach chat only. */
export function GuardianCoachSettings({ onSignIn }: { onSignIn: () => void }) {
  const { locale } = useLocale();
  const { s } = useTheme();
  const text = guardianCoachCopy(locale);
  const account = usePlayerAiAccount();
  const owner = useRef(account);
  owner.current = account;
  const [status, setStatus] = useState<GuardianCoachConsent | null>(null);
  const [popup, setPopup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    setStatus(null);
    setBusy(false);
    setPopup(false);
    setNotice("");
    if (!account.userId) return;
    let live = true;
    void Promise.resolve()
      .then(() => requireGuardianConsentClient().status())
      .then((value) => {
        if (live) setStatus(value);
      })
      .catch(() => {
        if (live) setNotice(text.unavailable);
      });
    return () => {
      live = false;
    };
  }, [account.userId, account.revision, locale]);
  function current(id: string, revision: number) {
    return (
      mounted.current &&
      owner.current.userId === id &&
      owner.current.revision === revision
    );
  }
  async function review() {
    if (!account.userId || busy) return;
    const id = account.userId,
      revision = account.revision;
    setBusy(true);
    setNotice("");
    try {
      const value = await requireGuardianConsentClient().registerAge("13to17", id);
      if (current(id, revision) && value.ageBand === "13to17") {
        setStatus(value);
        setPopup(true);
      }
    } catch {
      if (current(id, revision)) setNotice(text.unavailable);
    } finally {
      if (current(id, revision)) setBusy(false);
    }
  }
  async function revoke() {
    if (!account.userId || busy) return;
    const id = account.userId,
      revision = account.revision;
    setBusy(true);
    setNotice("");
    await coachPermissionStore.save(permissionFor("13to17", "declined", id, false)!);
    try {
      const client = requireGuardianConsentClient();
      const value = await client.revokeCurrent(id);
      if (current(id, revision)) {
        setStatus(value);
        setNotice(text.revoked);
      }
    } catch {
      if (current(id, revision)) {
        setStatus(null);
        setNotice(text.revokeFailed);
      }
    } finally {
      if (current(id, revision)) setBusy(false);
    }
  }
  async function decide(choice: "allowed" | "declined", includeSavedTraining: boolean) {
    const id = account.userId,
      revision = account.revision;
    if (!id) throw Error(text.signIn);
    if (choice === "allowed") {
      const value = await saveDeclaredGuardianConsent({
        accountId: id,
        includeSavedTraining,
        current: () => current(id, revision),
      });
      if (current(id, revision)) setStatus(value);
    } else {
      const saved = await coachPermissionStore.save(
        permissionFor("13to17", "declined", id, false)!,
      );
      const value = await requireGuardianConsentClient().revokeCurrent(id);
      if (!current(id, revision) || !saved) throw Error(text.unavailable);
      setStatus(value);
    }
  }
  return (
    <View style={{ gap: 12 }}>
      <CoachPermissionPopup
        visible={popup}
        ageBand="13to17"
        accountId={account.userId ?? undefined}
        onlineReady
        onGuardianDecision={decide}
        onDone={(result) => {
          setPopup(false);
          if (result === "failed") setNotice(text.unavailable);
        }}
      />
      <SettingRow
        label={text.review}
        value={
          guardianCoachAllowed(status, account.userId ?? undefined, "13to17")
            ? text.approved
            : text.notApproved
        }
        onPress={() => {
          if (!account.userId) onSignIn();
          else void review();
        }}
      />
      {!account.userId ? (
        <Text style={s.small}>{text.signIn}</Text>
      ) : (
        <Button
          label={text.revoke}
          kind="secondary"
          disabled={busy}
          onPress={() => void revoke()}
        />
      )}
      {notice ? (
        <Text accessibilityLiveRegion="polite" style={s.small}>
          {notice}
        </Text>
      ) : null}
    </View>
  );
}
