import { presentLocalNotice } from "../i18n/localNotices";
import { useLocale } from "../i18n/LocaleProvider";
import { useRef, useState, type ComponentRef } from "react";
import { ScrollView, Text, TextInput, View } from "react-native";
import { usePreventRemove } from "@react-navigation/native";
import { Button, Chip, Disclosure, Page, useTheme } from "../components/ui";
import { useApp } from "../state/AppState";
import { AppAlert } from "../utils/alerts";
import {
  noteSessionLink,
  savePracticeNote,
  type PracticeNote,
} from "../domain/practiceJournal";

export function PracticeNotebook({ navigation, route }: { navigation: any; route: any }) {
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const { data, update, error: storeError } = useApp();
  const { C, s } = useTheme();
  const { text, locale } = useLocale();
  const [editing, setEditing] = useState<PracticeNote | null>(null);
  const [kind, setKind] = useState<"training" | "match">("training");
  const [focus, setFocus] = useState("");
  const [next, setNext] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [saved, setSaved] = useState(false);
  const sessionId = noteSessionLink(editing, route.params?.sessionId);
  const dirty =
    focus !== (editing?.focus ?? "") ||
    next !== (editing?.next ?? "") ||
    (!!editing && kind !== editing.kind);
  usePreventRemove(dirty, ({ data: action }) =>
    AppAlert.alert(
      text("Leave this note?"),
      text("Your unsaved changes will be discarded."),
      [
        { text: text("Keep editing"), style: "cancel" },
        {
          text: text("Discard changes"),
          style: "destructive",
          onPress: () => navigation.dispatch(action.action),
        },
      ],
    ),
  );
  function clear() {
    setEditing(null);
    setFocus("");
    setNext("");
    setKind("training");
  }
  function save() {
    setError("");
    let done = false;
    try {
      update((current) => {
        const result = savePracticeNote(current, {
          id:
            editing?.id ?? `note-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          date: editing?.date ?? new Date().toISOString(),
          kind,
          focus,
          next,
          ...(sessionId ? { sessionId } : {}),
        });
        done = true;
        return result;
      });
      if (done) {
        clear();
        setSaved(true);
      } else setError(text("Your notes are unavailable while data is recovering."));
    } catch (e) {
      setError(e instanceof Error ? e.message : text("Could not save this note."));
    }
  }
  const notes = (data.practiceNotes ?? []).filter((n) =>
    `${n.focus} ${n.next}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );
  const input = [
    s.input,
    { padding: 12, minHeight: 96, textAlignVertical: "top" as const },
  ];
  return (
    <Page scrollRef={scroll}>
      <Text style={s.body}>
        {text("Keep one useful observation and a next step. Notes stay on this device.")}
      </Text>
      {sessionId ? (
        <Text style={s.small}>{text("Linked to your selected practice session.")}</Text>
      ) : null}
      <View style={s.chips}>
        {(["training", "match"] as const).map((v) => (
          <Chip
            key={v}
            label={v === "training" ? text("Training") : text("Match")}
            selected={kind === v}
            onPress={() => setKind(v)}
          />
        ))}
      </View>
      <View style={{ gap: 8 }}>
        <Text style={s.h3}>{text("What did you notice?")}</Text>
        <TextInput
          accessibilityLabel={text("Practice observation")}
          value={focus}
          onChangeText={(v) => {
            setFocus(v);
            setSaved(false);
          }}
          multiline
          maxLength={500}
          placeholder={text("A touch, a decision, something that worked…")}
          placeholderTextColor={C.muted}
          style={input}
        />
      </View>
      <View style={{ gap: 8 }}>
        <Text style={s.h3}>{text("What will you try next?")}</Text>
        <TextInput
          accessibilityLabel={text("Next practice step")}
          value={next}
          onChangeText={(v) => {
            setNext(v);
            setSaved(false);
          }}
          multiline
          maxLength={500}
          placeholder={text("One specific thing to practice")}
          placeholderTextColor={C.muted}
          style={input}
        />
      </View>
      <Button
        label={editing ? text("Save changes") : text("Save note")}
        onPress={save}
        disabled={!dirty || (!focus.trim() && !next.trim())}
      />
      {editing ? (
        <Button
          kind="secondary"
          label={text("Cancel editing")}
          onPress={() => {
            if (dirty)
              AppAlert.alert(text("Discard changes?"), undefined, [
                { text: text("Keep editing"), style: "cancel" },
                { text: text("Discard"), style: "destructive", onPress: clear },
              ]);
            else clear();
          }}
        />
      ) : null}
      {error || storeError ? (
        <Text accessibilityRole="alert" style={[s.body, { color: C.danger }]}>
          {presentLocalNotice(error || storeError || "", locale)}
        </Text>
      ) : null}
      {saved && !storeError ? (
        <Text accessibilityLiveRegion="polite" style={s.small}>
          {text("Note added to your notebook.")}
        </Text>
      ) : null}
      <Text style={s.h2}>
        {text("Notebook")} · {data.practiceNotes?.length ?? 0}
      </Text>
      {(data.practiceNotes?.length ?? 0) > 0 ? (
        <TextInput
          accessibilityLabel={text("Search practice notes")}
          value={query}
          onChangeText={setQuery}
          placeholder={text("Search notes")}
          placeholderTextColor={C.muted}
          style={s.input}
        />
      ) : null}
      {!notes.length ? (
        <Text style={s.body}>
          {query
            ? text("No matching notes.")
            : text("Your saved observations will appear here.")}
        </Text>
      ) : null}
      {notes.map((note) => (
        <Disclosure
          key={note.id}
          label={`${new Date(note.date).toLocaleDateString(locale)} · ${note.kind === "training" ? text("Training") : text("Match")}`}
        >
          {note.focus ? <Text style={s.body}>{note.focus}</Text> : null}
          {note.next ? (
            <View style={{ gap: 4 }}>
              <Text style={s.h3}>{text("Next time")}</Text>
              <Text style={s.body}>{note.next}</Text>
            </View>
          ) : null}
          <Button
            kind="secondary"
            label={text("Edit note")}
            onPress={() => {
              const edit = () => {
                setEditing(note);
                setFocus(note.focus);
                setNext(note.next);
                setKind(note.kind);
                setSaved(false);
                scroll.current?.scrollTo({ y: 0, animated: false });
              };
              if (dirty)
                AppAlert.alert(text("Discard current changes?"), undefined, [
                  { text: text("Keep editing"), style: "cancel" },
                  { text: text("Discard"), style: "destructive", onPress: edit },
                ]);
              else edit();
            }}
          />
          <Button
            kind="danger"
            label={text("Delete note")}
            onPress={() =>
              AppAlert.alert(
                text("Delete this note?"),
                text("This entry will be removed from this device."),
                [
                  { text: text("Cancel"), style: "cancel" },
                  {
                    text: text("Delete"),
                    style: "destructive",
                    onPress: () => {
                      update((current) => ({
                        ...current,
                        practiceNotes: (current.practiceNotes ?? []).filter(
                          (n) => n.id !== note.id,
                        ),
                      }));
                      if (editing?.id === note.id) clear();
                    },
                  },
                ],
              )
            }
          />
        </Disclosure>
      ))}
    </Page>
  );
}
