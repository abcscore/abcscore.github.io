/**
 * One open file: its ABC text on the left, on the right the sheet music
 * drawn from it with the tools that edit it, and the controls that play it.
 * How it works is in the hooks and parts of the folder tune.
 *
 * @module
 */
"use client";

import type { CSSProperties, ReactElement, Ref } from "react";
import {
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal, flushSync } from "react-dom";
import { ContextMenu } from "@/components/context-menu";
import { AbcText } from "@/components/editor/abc-text";
import { ChordInput } from "@/components/editor/chord-input";
import { HeadingInput } from "@/components/editor/heading-input";
import { LyricInput } from "@/components/editor/lyric-input";
import { Palette } from "@/components/editor/palette";
import { RtttlText } from "@/components/editor/rtttl-text";
import { PracticeMenu } from "@/components/practice-menu";
import { StageBar } from "@/components/stage-bar";
import { TransportStrip } from "@/components/transport-strip";
import { InstrumentsPane } from "@/components/tune/instruments-pane";
import { ToolbarPane } from "@/components/tune/toolbar-pane";
import { PaneSwitch } from "@/components/tune/pane-switch";
import { useChordSymbols } from "@/components/tune/use-chord-symbols";
import { useDrawing } from "@/components/tune/use-drawing";
import { useEditing } from "@/components/tune/use-editing";
import { useGestures } from "@/components/tune/use-gestures";
import { useLyrics } from "@/components/tune/use-lyrics";
import type { Setlist } from "@/components/tune/use-music-stand";
import { useMusicStand } from "@/components/tune/use-music-stand";
import { useNoteSpot } from "@/components/tune/use-note-spot";
import { usePlayer } from "@/components/tune/use-player";
import { useSelection } from "@/components/tune/use-selection";
import { useSheetText } from "@/components/tune/use-sheet-text";
import { useTextShare } from "@/components/tune/use-text-share";
import { ViewNote } from "@/components/tune/view-note";
import type { History } from "@/lib/edit-history";
import type { Command } from "@/lib/editor/score-commands";
import type { SoundingRange } from "@/lib/editor/text-marks";
import { useTranslation } from "@/lib/i18n/use-translation";
import { midiFile } from "@/lib/midi-file";
import { durationSeconds } from "@/lib/playback-time";
import {
  forgetResults,
  noResults,
  resultsOf,
  subscribeLog,
} from "@/lib/practice-log";
import {
  readPreferences,
  serverPreferences,
  subscribePreferences,
  updatePreferences,
} from "@/lib/preferences";
import { notesWithin, placesOf, soundingWithin } from "@/lib/rtttl/note-places";

/** What the menus of the program can ask of the shown tune. */
export type TuneViewHandle = {
  undo: () => void;
  redo: () => void;
  /** Carries out a command on the selected element. */
  run: (command: Command) => void;
  addVoice: () => void;
  /** Adds a second voice to the melody of the selected note. */
  addSecondVoice: () => void;
  /** Lets the user type the words below the selected note. */
  sing: () => void;
  /** Lets the user type the chord symbol above the selected note. */
  typeChord: () => void;
  /** Writes chords above the melody of the selected note. */
  suggestChords: () => void;
  /** Shows the sheet as large as the screen, to play from it. */
  stage: () => void;
  /** Writes a note as if its key was pressed on a piano: a MIDI number. */
  writePitch: (midi: number, chord: boolean) => void;
  /**
   * Moves the selected notes by half steps.
   *
   * @returns false if fewer than two elements are selected
   */
  transposeSelection: (semitones: number) => boolean;
  /** The tune as a MIDI file - null without notes. */
  midi: () => Uint8Array<ArrayBuffer> | null;
  /** The sound of the whole tune - null if there is nothing to hear. */
  record: () => Promise<AudioBuffer | null>;
  /** Rewrites the whole tune as one step that can be undone. */
  rewrite: (change: (abc: string) => string) => void;
  /** Puts the widths of text and sheet back to where they started. */
  resetLayout: () => void;
};

type TuneViewProps = {
  /** The text of the file: ABC, or RTTTL for a ringtone. */
  text: string;
  /** The title of a ringtone without a name - null for an ABC file. */
  ringtoneTitle: string | null;
  /** Semitones the tune sounds above what the text says - zero or less
   * for a text written for a transposing instrument. */
  soundShift: number;
  /** A remark that the text is not what the file holds, e.g. because it
   * is shown for a transposing instrument - empty for none. */
  viewNote: string;
  /** What the button says that shows the text of the file again. */
  viewResetLabel: string;
  /** The user wants to see the text as the file holds it. */
  onViewReset: () => void;
  /** What the tempo of this tune and the practising are remembered under. */
  storageKey: string;
  /** Whether the tune has changes that are not saved yet. */
  dirty: boolean;
  /** What can be undone and redone - kept by the caller with the tune. */
  history: History;
  /** The user changed the tune: the new text of the file. */
  onChange: (text: string) => void;
  onHistory: (history: History) => void;
  onSave: () => void;
  /** Tells whether a note, a rest or a bar line is selected. */
  onSelection: (selected: boolean) => void;
  /** Whether the bar of note signs, with its palette, is folded up. */
  toolbarHidden: boolean;
  /** The user folded the bar of note signs up (true) or open. */
  onToolbarHidden: (hidden: boolean) => void;
  /** Where the buttons of the playback are shown - null for nowhere. */
  transportSlot: HTMLElement | null;
  /** Shows the tune on the music stand, as one of several - null to edit. */
  setlist?: Setlist | null;
  /** Lets the caller reach the commands of the editor. */
  ref?: Ref<TuneViewHandle>;
};

/** No part of the text sounds. */
const NOTHING: readonly SoundingRange[] = [];

/**
 * Draws a tune, plays it and lets the user edit it.
 *
 * @remarks
 * Holds the state of one tune only - give it a new `key` for another tune.
 * The tune and its history belong to the caller, so they outlive the view.
 * Voice choices and the tempo live in the browser's storage. The tune
 * itself belongs to the caller: every edit is reported, nothing is saved
 * here. A ringtone is shown and edited through the ABC text made of it;
 * all changes on the sheet go back into its own text.
 */
export function TuneView({
  text,
  ringtoneTitle,
  soundShift,
  viewNote,
  viewResetLabel,
  onViewReset,
  storageKey,
  dirty,
  history,
  onChange,
  onHistory,
  onSave,
  transportSlot,
  onSelection,
  toolbarHidden,
  onToolbarHidden,
  setlist = null,
  ref,
}: TuneViewProps): ReactElement {
  const t = useTranslation();
  const preferences = useSyncExternalStore(
    subscribePreferences,
    readPreferences,
    serverPreferences,
  );
  const sheetText = useSheetText(text, ringtoneTitle, soundShift);
  const { ringtone, abc, chosen, problems, problemsFresh } = sheetText;
  const selecting = useSelection(onSelection);
  const { cursor, selection, select } = selecting;
  const player = usePlayer(sheetText, selecting, soundShift, storageKey);
  const { sheet, settings, tempo, naturalTempo, error, playAlong } = player;
  const stand = useMusicStand(setlist, () => player.keepPlace(player.active));
  const { onStage, stageRef } = stand;
  const editing = useEditing(sheetText, selecting, player, {
    ringtoneTitle,
    soundShift,
    history,
    onChange,
    onHistory,
  });
  const { commit, commitText, execute, undo, redo } = editing;
  const lyrics = useLyrics(sheetText, selecting, editing);
  const { lyric, setLyric, sing, writeLyric } = lyrics;
  const chords = useChordSymbols(sheetText, selecting, editing);
  const { chord, setChord, openChord } = chords;
  const gestures = useGestures({
    sheetText,
    selecting,
    player,
    editing,
    lyrics,
    chords,
    stand,
    dirty,
    onSave,
  });
  const { menu, heading } = gestures;
  const paperRef = useRef<HTMLDivElement>(null);
  const sounding = useDrawing(
    paperRef,
    stageRef,
    sheetText,
    selecting,
    player,
    soundShift,
    stand.drawnZoom,
    {
      onKey: gestures.pressKey,
      onPick: gestures.pick,
      onEnd: () => {
        playAlong.finish();
        setlist?.onSong(1);
      },
      onSound: player.judgeNotes,
    },
  );
  const spot = useNoteSpot(
    lyric?.place ?? chord?.place ?? null,
    sheetText,
    selecting,
    paperRef,
  );
  const results = useSyncExternalStore(
    subscribeLog,
    () => resultsOf(storageKey),
    noResults,
  );
  /** What a phone shows, where text and sheet do not fit both. */
  const [textShown, setTextShown] = useState(false);
  const { share, resize, keepShare, resetShare } = useTextShare();
  /** Whether the palette lies open over the sheet. */
  const [paletteOpen, setPaletteOpen] = useState(false);
  const soundingNotes = useMemo(
    () => (ringtone ? soundingWithin(ringtone, sounding) : NOTHING),
    [ringtone, sounding],
  );
  const selectedNotes = useMemo(
    () =>
      ringtone && selection
        ? notesWithin(ringtone, [placesOf(selection)])
        : NOTHING,
    [ringtone, selection],
  );
  const totalBeats = sheet.kind === "ready" ? sheet.totalBeats : 0;
  const disabled = sheet.kind !== "ready";
  /** The voices as the instruments list them: those without a name numbered. */
  const shownVoices = sheetText.voices.map((voice, index) =>
    sheetText.header.voices[index].name
      ? voice
      : { ...voice, label: t("editor.voices.unnamed", { number: index + 1 }) },
  );
  const playbackSlot = onStage ? stand.stageSlot : transportSlot;

  /** Puts the sheet on the music stand. */
  function openStage(): void {
    select(null);
    setLyric(null);
    setChord(null);
    setTextShown(false);
    stand.openStage();
  }

  useImperativeHandle(ref, () => ({
    undo,
    redo,
    run: (command) => execute(command),
    addVoice: editing.addVoice,
    addSecondVoice: editing.addSecondVoice,
    // The fields lie on the sheet, so a phone has to show it.
    sing: () => {
      setTextShown(false);
      sing();
    },
    typeChord: () => {
      setTextShown(false);
      openChord();
    },
    suggestChords: editing.suggestChords,
    stage: openStage,
    // At once, as the next key of a chord may follow right behind.
    writePitch: (midi, chord) =>
      flushSync(() => editing.writePitch(midi, chord)),
    transposeSelection: editing.transposeSelection,
    midi: () =>
      midiFile(
        chosen.abc,
        { ...settings, tempo },
        soundShift,
        player.playbackRef.current?.order,
      ),
    record: async () =>
      (await player.playbackRef.current?.record({ ...settings, tempo })) ??
      null,
    rewrite: (change) => commit(change(abc), null),
    resetLayout: resetShare,
  }));

  return (
    <main className="flex min-h-full flex-col gap-3">
      <PaneSwitch
        textShown={textShown}
        problems={problems.length}
        onTextShown={setTextShown}
      />
      <div
        style={{ "--text-share": `${share}%` } as CSSProperties}
        className="flex flex-1 flex-col gap-4 xl:grid xl:grid-cols-[var(--text-share)_auto_minmax(0,1fr)] xl:items-start xl:gap-0"
      >
        <section
          aria-label={t("editor.view.fileContent")}
          className={`h-[70dvh] flex-col lg:flex lg:h-96 xl:sticky xl:top-0 xl:h-[calc(100dvh-7.5rem)] ${
            textShown ? "flex" : "hidden"
          }`}
        >
          {viewNote ? (
            <ViewNote
              text={viewNote}
              resetLabel={viewResetLabel}
              onReset={onViewReset}
            />
          ) : null}
          {ringtone ? (
            <RtttlText
              text={text}
              lineNumbers={preferences.lineNumbers}
              wrapped={preferences.wrapLines}
              following={preferences.followPlayback}
              sounding={soundingNotes}
              selected={selectedNotes}
              coloured={preferences.syntaxColors}
              problems={problems}
              problemsFresh={problemsFresh}
              onChange={editing.commitTyped}
              onFix={(fixed) => commitText(fixed, null)}
              onCaret={gestures.placeRingtoneCaret}
            />
          ) : (
            <AbcText
              abc={abc}
              lineNumbers={preferences.lineNumbers}
              wrapped={preferences.wrapLines}
              coloured={preferences.syntaxColors}
              following={preferences.followPlayback}
              sounding={sounding}
              problems={problems}
              problemsFresh={problemsFresh}
              onChange={editing.commitTyped}
              onFix={(text) => commit(text, null)}
              onCaret={gestures.placeCaret}
            />
          )}
        </section>

        <div
          role="separator"
          aria-orientation="vertical"
          aria-label={t("editor.view.textWidth")}
          title={t("editor.view.textWidthHint")}
          onPointerDown={(event) =>
            event.currentTarget.setPointerCapture(event.pointerId)
          }
          onPointerMove={resize}
          onPointerUp={() => keepShare()}
          onDoubleClick={resetShare}
          className="bg-line hover:bg-accent active:bg-accent sticky top-0 mx-1.5 hidden h-[calc(100dvh-7.5rem)] w-1 cursor-col-resize touch-none rounded-full transition-colors xl:block"
        />

        <div
          className={`flex min-w-0 flex-col gap-4 ${
            // Not taken off the page: abcjs could not measure what it draws.
            textShown
              ? "max-lg:invisible max-lg:h-0 max-lg:overflow-hidden"
              : ""
          }`}
        >
          <ToolbarPane
            hidden={toolbarHidden}
            onHidden={onToolbarHidden}
            selected={cursor !== null}
            canUndo={history.past.length > 0}
            canRedo={history.future.length > 0}
            onCommand={(command) => execute(command)}
            onUndo={undo}
            onRedo={redo}
            paletteOpen={paletteOpen}
            onTogglePalette={
              // Keys, meters and voices are nothing a ringtone has.
              ringtone ? null : () => setPaletteOpen(!paletteOpen)
            }
          />

          <div className="flex flex-col">
            {paletteOpen && !toolbarHidden && !ringtone ? (
              // Takes no room: the palette lies over the sheet and stays in
              // sight while the sheet scrolls. Above the instruments, below the
              // toolbar.
              <div className="sticky top-14 z-15 h-0">
                <div className="absolute top-2 left-2 max-h-[calc(100dvh-13rem)] w-56 overflow-y-auto rounded-xl shadow-lg">
                  <Palette
                    abc={abc}
                    selected={cursor !== null}
                    onCommand={(command) => execute(command)}
                    onField={editing.changeField}
                    onAddVoice={editing.addVoice}
                    onSuggestChords={editing.suggestChords}
                  />
                </div>
              </div>
            ) : null}

            <div className="flex min-w-0 flex-1 flex-col gap-4">
              {viewNote ? (
                <ViewNote
                  text={viewNote}
                  resetLabel={viewResetLabel}
                  onReset={onViewReset}
                />
              ) : null}
              <div
                onClick={gestures.editHeading}
                onContextMenu={gestures.openMenu}
                className={
                  onStage
                    ? "bg-paper fixed inset-0 z-40 flex flex-col"
                    : `border-line bg-paper relative overflow-hidden rounded-xl border shadow-sm ${
                        // Room for the field below the last line.
                        lyric ? "pb-8" : ""
                      }`
                }
              >
                <div
                  ref={stageRef}
                  data-stage={onStage || undefined}
                  className={
                    onStage ? "relative min-h-0 flex-1 overflow-y-auto" : ""
                  }
                >
                  <div className={onStage ? "relative min-h-full" : ""}>
                    <div ref={paperRef} className="score-sheet score-editing" />
                    {onStage ? (
                      // Lies over the notes: here they are read, not edited.
                      <div
                        onClick={stand.tapStage}
                        className="absolute inset-0"
                      />
                    ) : null}
                  </div>
                </div>
                {onStage ? (
                  <StageBar
                    onSlot={stand.setStageSlot}
                    onZoom={stand.stepZoom}
                    onTurn={stand.turnPage}
                    onClose={stand.closeStage}
                    place={setlist?.place ?? ""}
                  />
                ) : null}
                {menu ? (
                  <ContextMenu menu={menu} onClose={gestures.closeMenu} />
                ) : null}
                {heading ? (
                  <HeadingInput
                    heading={heading}
                    onDone={(value) => {
                      gestures.closeHeading();
                      if (value !== null) {
                        editing.changeField(heading.letter, value);
                      }
                    }}
                  />
                ) : null}
                {lyric ? (
                  <LyricInput
                    lyric={lyric}
                    spot={{ left: spot.left, top: spot.bottom }}
                    onChange={(value) => setLyric({ ...lyric, value })}
                    onDone={writeLyric}
                    onCancel={() => setLyric(null)}
                  />
                ) : null}
                {chord ? (
                  <ChordInput
                    chord={chord}
                    spot={{ left: spot.left, bottom: spot.top }}
                    onChange={(value) => setChord({ ...chord, value })}
                    onDone={chords.writeChord}
                    onCancel={() => setChord(null)}
                  />
                ) : null}
                {sheet.kind === "empty" ? (
                  <p className="text-ink-soft p-8 text-center">
                    {t(
                      ringtone
                        ? "shell.import.failed.rtttl"
                        : "editor.view.noNotes",
                    )}
                  </p>
                ) : null}
              </div>

              {ringtone ? null : (
                <InstrumentsPane
                  voices={shownVoices}
                  solo={player.solo}
                  onSolo={player.changeSolo}
                  onChange={player.changeVoice}
                  onChangeAllPrograms={player.changeAllPrograms}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {playbackSlot
        ? createPortal(
            <TransportStrip
              status={player.status}
              progress={player.progress}
              duration={durationSeconds(totalBeats, tempo)}
              tempo={tempo}
              naturalTempo={naturalTempo}
              disabled={disabled}
              error={error ? t(error) : ""}
              onPlay={() => player.play()}
              onPause={player.pause}
              onRewind={player.stop}
              onStep={(direction) =>
                player.playbackRef.current?.stepMeasure(direction)
              }
              onTempo={player.changeTempo}
              canUndo={history.past.length > 0}
              canRedo={history.future.length > 0}
              onUndo={undo}
              onRedo={redo}
            >
              <PracticeMenu
                passage={player.shownPassage}
                limits={player.limits}
                metronome={preferences.metronome}
                countIn={preferences.countIn}
                listening={playAlong.listening}
                played={playAlong.played}
                results={results}
                onForget={() => forgetResults(storageKey)}
                onListen={playAlong.toggle}
                disabled={disabled}
                onTakeSelection={
                  cursor !== null
                    ? () =>
                        player.changePassage({
                          ...player.selectedMeasures(),
                          on: true,
                        })
                    : null
                }
                onPassage={player.changePassage}
                onMetronome={(on) => updatePreferences({ metronome: on })}
                onCountIn={(on) => updatePreferences({ countIn: on })}
              />
            </TransportStrip>,
            playbackSlot,
          )
        : null}
    </main>
  );
}
