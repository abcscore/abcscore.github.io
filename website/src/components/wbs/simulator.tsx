/**
 * The brass simulator: pick a carol, set the conditions, watch and listen.
 *
 * @module
 */
"use client";

import Link from "next/link";
import type { PointerEvent, ReactElement } from "react";
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { ThemeToggle } from "@/components/theme-toggle";
import type { PlayerStatus } from "@/components/transport-bar";
import { TransportBar } from "@/components/transport-bar";
import { AlbumPanel } from "@/components/wbs/album-panel";
import { Audience } from "@/components/wbs/audience";
import type { Setup } from "@/components/wbs/condition-controls";
import { ConditionControls } from "@/components/wbs/condition-controls";
import { GamePanel, noticeFor } from "@/components/wbs/game-panel";
import {
  figurePoint,
  flySnowball,
  flyTomato,
  screenPoint,
  throwBack,
} from "@/components/wbs/snowball-fight";
import { Stage } from "@/components/wbs/stage";
import { TunePicker } from "@/components/wbs/tune-picker";
import { parseAbcHeader } from "@/lib/abc-header";
import { FULL_VOLUME, applyVoiceChoices } from "@/lib/abc-voices";
import { INSTRUMENTS } from "@/lib/instruments";
import { ALBUM, ALBUM_REWARD, sightings } from "@/lib/wbs/album";
import type { Tune } from "@/lib/tune-library";
import { ensembleFor, NO_INSTRUMENT } from "@/lib/wbs/ensemble";
import type { Evening, Trouble } from "@/lib/wbs/evening";
import {
  advance,
  avert,
  conditionsOf,
  counter,
  finish,
  newEvening,
  nextRound,
  readyIn,
  TROUBLES,
} from "@/lib/wbs/evening";
import { perksFor } from "@/lib/wbs/shop";
import {
  bankEvening,
  buy,
  discover,
  readSavings,
  serverSavings,
  subscribeSavings,
} from "@/lib/wbs/savings";
import {
  applauseFor,
  blendConditions,
  BOO_BELOW,
  DEFAULT_CONDITIONS,
  DEFAULT_INTONATION,
  fillTime,
} from "@/lib/wbs/performance";
import type { Conditions } from "@/lib/wbs/performance";
import {
  readPreferences,
  remember,
  serverPreferences,
  subscribePreferences,
} from "@/lib/wbs/preferences";
import { SCENARIOS } from "@/lib/wbs/scenarios";
import type {
  Frame,
  SimulatorListener,
  SimulatorSettings,
  Standing,
} from "@/lib/wbs/simulator-playback";
import { SimulatorPlayback } from "@/lib/wbs/simulator-playback";
import type { HitZone, Pelted } from "@/lib/wbs/snowball";
import {
  aimWith,
  DOWN_SECONDS,
  FLINCH_SECONDS,
  FORM_SECONDS,
  HAT_SECONDS,
  hitZone,
  SHEET_SECONDS,
  strike,
  topple,
  UNHARMED,
} from "@/lib/wbs/snowball";

type SimulatorProps = {
  /** All tunes of the collection, in the order to list them. */
  tunes: Tune[];
};

const PERCENT = 100;
/** How long changed weather takes to set in fully. */
const EASE_MILLISECONDS = 4000;
/** How often the stage follows the conditions on their way. */
const EASE_STEP_MILLISECONDS = 200;
/** Smallest change of the position worth drawing. */
const PROGRESS_STEP = 0.002;

/** The best a group can do: as written, practised, sober, in fair weather. */
const BEST_SETUP: Setup = { tempo: PERCENT, conditions: DEFAULT_CONDITIONS };

/** The CSS variable that carries the gust of the moment to the stage. */
const LIVE_GUST = "--wbs-live-gust";
/** ...and the one for the ice that has grown on the players so far. */
const LIVE_FROST = "--wbs-live-frost";
/** ...and the one for the fresh snow that has piled up so far. */
const LIVE_SNOW = "--wbs-live-snow";
/** ...and the one for how soaked everything is by the rain. */
const LIVE_WET = "--wbs-live-wet";
/** How long the group bows to the applause before it plays on. */
const BOW_MILLISECONDS = 2600;
/** Free play with all sliders, or the game where trouble comes by itself. */
type Mode = "free" | "game";
/** From this liking on the applause counts as an ovation. */
const OVATION_FROM = 0.95;
/** So many coins in the hat make a full hat for the album. */
const FULL_HAT = 100;
/** What is known about the album entry found last. */
type Found = { title: string; count: number };
/** How the page is told about a new album entry. */
type Report = (change: (found: Found) => Found) => void;
/** How often the game looks at the clock, in seconds. */
const TICK_SECONDS = 0.25;
/** How a round ends: with a bow to the applause, or under boos. */
type Ending = "none" | "bow" | "boo";
/**
 * The tomatoes of an audience that has heard enough: how many, how far
 * apart in milliseconds, and where on a figure they land.
 */
const TOMATOES = { count: 8, gap: 190, x: 62, y: 46, drop: 34, rows: 3 };
/** Scatters where the tomatoes come from and whom they hit. */
const TOMATO_SCATTER = 5;

/** Value of the choice for all voices while they differ. */
const MIXED = "mixed";
/** The tune that is picked as long as none is remembered. */
const DEFAULT_TUNE_TITLE = "Stille Nacht";

const MILLISECONDS = 1000;
/** After these times a hit may look different - the stage is redrawn. */
const HIT_ENDS = [FLINCH_SECONDS, SHEET_SECONDS, HAT_SECONDS, DOWN_SECONDS];
/** A little later than an effect ends, so it is over for sure. */
const HIT_MARGIN = 50;
/** How long a player takes to think of throwing back once able to. */
const REVENGE_DELAY = 600;
/** Share of the snowball making after which the ball leaves the hand. */
const THROW_AT = 0.9;
/** Where the hand lets go of the ball, in the drawing of a figure. */
const THROWING_HAND = { x: 72, y: 34 };
/** What a hit sounds like besides the thump. */
const HIT_NOISES: Record<HitZone, "plop" | "squeak" | "none"> = {
  head: "squeak",
  body: "squeak",
  instrument: "plop",
  stand: "none",
  miss: "none",
};

const MODES: readonly { mode: Mode; label: string }[] = [
  { mode: "free", label: "Spielwiese" },
  { mode: "game", label: "Spiel: Ein Abend auf dem Markt" },
];

/** The frame before anything was played. */
/** How full of rain water the tuba of a player is, for the styles. */
const TUBA_FILL = "--wbs-fill";
/** How full the rain has made the tuba while nobody plays. */
const IDLE_FILL = "--wbs-idle-fill";
/** How long a whole note of rain lasts while nobody plays. */
const IDLE_WHOLE_MILLISECONDS = 2000;
/** Digits of the idle level: it rises in very small steps. */
const IDLE_FILL_DIGITS = 4;

const IDLE_FRAME: Frame = {
  progress: 0,
  gust: null,
  frost: null,
  snow: null,
  rain: null,
  voices: [],
};

const AUDIO_ERROR =
  "Die Wiedergabe konnte nicht gestartet werden. Bitte Internetverbindung prüfen - die Instrumentenklänge werden beim ersten Abspielen geladen.";

/** The whole simulator page. */
export function Simulator({ tunes }: SimulatorProps): ReactElement {
  /** The tune, the instruments and the sliders are remembered. */
  const saved = useSyncExternalStore(
    subscribePreferences,
    readPreferences,
    serverPreferences,
  );
  const { instruments } = saved;
  // Without a remembered tune the group starts with "Stille Nacht".
  const usualTune =
    tunes.find((tune) => tune.title === DEFAULT_TUNE_TITLE) ?? tunes[0];
  const tuneId = tunes.some((tune) => tune.id === saved.tuneId)
    ? saved.tuneId
    : (usualTune?.id ?? "");
  /** The sliders of the playground - the game sets its own. */
  const freeSetup = useMemo<Setup>(
    () => ({ tempo: saved.tempo, conditions: saved.conditions }),
    [saved.tempo, saved.conditions],
  );
  const [gameSetup, setGameSetup] = useState<Setup>(BEST_SETUP);
  const [seed, setSeed] = useState(1);
  const [status, setStatus] = useState<PlayerStatus>("stopped");
  const [progress, setProgress] = useState(0);
  const [naturalDuration, setNaturalDuration] = useState(0);
  const [error, setError] = useState("");
  /** A running performance goes on after its instruments were changed. */
  const resumeRef = useRef(false);
  /** Where in the tune the group goes on after such a change, from 0 to 1. */
  const resumeAtRef = useRef(0);
  const playbackRef = useRef<SimulatorPlayback | null>(null);
  const playerElements = useRef<(HTMLElement | null)[]>([]);
  const stageRef = useRef<HTMLDivElement | null>(null);
  /** The frame shown last, for redrawing between two frames. */
  const frameRef = useRef<Frame>(IDLE_FRAME);
  /** What the user's snowballs have done to each player. */
  const peltedRef = useRef<Pelted[]>([]);
  const hitTimers = useRef(new Set<ReturnType<typeof setTimeout>>());
  /** The setup as last chosen, for the performance that follows by itself. */
  const setupRef = useRef<Setup>(BEST_SETUP);
  /** How long the group has stood in the weather, across tunes. */
  const standingRef = useRef<Standing>({ laps: 0, before: 0 });
  /** The group bows to the applause between two rounds. */
  const [ending, setEnding] = useState<Ending>("none");
  const bowTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [full, setFull] = useState(false);
  const theatreRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<Mode>("free");
  const setup = mode === "game" ? gameSetup : freeSetup;
  /**
   * The setup on its way to a newly set one, or null once it has set in:
   * rain gets heavier bit by bit, and stops as slowly.
   */
  const [easing, setEasing] = useState<Setup | null>(null);
  const easingRef = useRef<Setup | null>(null);
  const easeTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  /** Whether a sound for conditions on their way is being prepared. */
  const followRef = useRef({ busy: false, again: false });
  /** What the stage shows and the group plays under right now. */
  const shown = (easing ?? setup).conditions;

  /** The setup the group plays under right now: conditions set in slowly. */
  function currentSetup(): Setup {
    return easingRef.current ?? setupRef.current;
  }
  useEffect(() => {
    // What was remembered is what the next performance starts with.
    if (mode === "free") {
      setupRef.current = freeSetup;
    }
  }, [mode, freeSetup]);
  const modeRef = useRef<Mode>("free");
  /** The evening of the game, as shown and as the clock last left it. */
  const [evening, setEvening] = useState<Evening>(newEvening);
  const eveningRef = useRef<Evening>(evening);
  /** The seed of the current performance, for whoever restarts it. */
  const seedRef = useRef(1);
  /** The album entry found last, and how many were found, for its note. */
  const [found, setFound] = useState<Found>({ title: "", count: 0 });
  const savings = useSyncExternalStore(
    subscribeSavings,
    readSavings,
    serverSavings,
  );

  const tune = tunes.find((candidate) => candidate.id === tuneId);
  const abc = tune?.abc ?? "";
  const voices = useMemo(() => parseAbcHeader(abc).voices, [abc]);
  const drumVoices = useMemo(
    () => voices.flatMap((voice, index) => (voice.percussion ? [index] : [])),
    [voices],
  );
  const players = useMemo(
    () => ensembleFor(voices.length, instruments, drumVoices),
    [voices, instruments, drumVoices],
  );
  const scoredAbc = useMemo(
    () =>
      applyVoiceChoices(
        abc,
        voices.map((voice, index) => ({
          id: voice.id,
          key: voice.id,
          label: players[index].voice,
          hidden: false,
          muted: false,
          volume: FULL_VOLUME,
          program: players[index].program,
          percussion: voice.percussion,
        })),
      ),
    [abc, voices, players],
  );
  /** Whether every voice has the instrument it would have by itself. */
  const usualLineUp = useMemo(() => {
    const usual = ensembleFor(voices.length, [], drumVoices);
    return players.every(
      (player, index) =>
        !player.absent && player.program === usual[index].program,
    );
  }, [voices, players, drumVoices]);
  const tubaVoice = players.findIndex(
    (player) => player.figure === "tuba" && !player.absent,
  );
  const active = status === "playing" || status === "loading";
  const activeRef = useRef(false);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);
  /** The voices nobody plays, as a text an effect can depend on. */
  const silentVoices = players
    .flatMap((player, index) => (player.absent ? [index] : []))
    .join(",");
  // The drummer keeps the drums and does not count for "all the same".
  const winds = players.filter((player) => !player.drums);
  const programs = new Set(
    winds.map((player) => (player.absent ? NO_INSTRUMENT : player.program)),
  );
  const everyoneAbsent = players.every((player) => player.absent);
  let common = MIXED;
  if (everyoneAbsent) {
    common = String(NO_INSTRUMENT);
  } else if (programs.size === 1 && !programs.has(NO_INSTRUMENT)) {
    common = String(winds[0].program);
  }

  useEffect(() => {
    let shown = 0;
    const silent = silentVoices ? silentVoices.split(",").map(Number) : [];
    const listener: SimulatorListener = {
      onFrame: (frame) => {
        frameRef.current = frame;
        enterInAlbum(modeRef.current, sightings(frame), setFound);
        showFrame(
          stageRef.current,
          playerElements.current,
          frame,
          peltedRef.current,
          rightNow(),
        );
        if (Math.abs(frame.progress - shown) >= PROGRESS_STEP) {
          shown = frame.progress;
          setProgress(frame.progress);
        }
      },
      // The group never tires: a bow to the applause, then it starts again,
      // with new mishaps.
      onFinished: () => {
        setProgress(0);
        if (modeRef.current === "free") {
          // On the playground the group just starts again, with new mishaps.
          const nextSeed = Date.now();
          seedRef.current = nextSeed;
          setSeed(nextSeed);
          startPlayback(
            playback,
            settingsOf(currentSetup(), nextSeed),
            setStatus,
            setError,
          );
        } else {
          // In the game the audience has its say first.
          const liking = applauseFor(setupRef.current.conditions);
          const booed = liking < BOO_BELOW;
          playback.applaud(liking);
          setEnding(booed ? "boo" : "bow");
          if (booed) {
            enterInAlbum(modeRef.current, ["tomatoes"], setFound);
          } else if (liking >= OVATION_FROM) {
            enterInAlbum(modeRef.current, ["ovation"], setFound);
          }
          if (booed) {
            throwTomatoes(
              stageRef.current,
              playerElements.current,
              silent,
            ).forEach((landing) =>
              landing.then(
                (index) => {
                  peltedRef.current[index] = {
                    ...(peltedRef.current[index] ?? UNHARMED),
                    flinch: rightNow() + FLINCH_SECONDS * MILLISECONDS,
                  };
                  playback.pelt(index, "none", 0);
                  showFrame(
                    stageRef.current,
                    playerElements.current,
                    frameRef.current,
                    peltedRef.current,
                    rightNow(),
                  );
                },
                () => undefined,
              ),
            );
          }
          bowTimer.current = setTimeout(() => {
            bowTimer.current = null;
            setEnding("none");
            const nextSeed = Date.now();
            seedRef.current = nextSeed;
            setSeed(nextSeed);
            let following = tuneId;
            if (modeRef.current === "game") {
              // In the game the next tune follows, and everything gets harder.
              const next = nextRound(eveningRef.current);
              eveningRef.current = next;
              setEvening(next);
              setupRef.current = setupOf(next);
              setGameSetup(setupRef.current);
              following = tuneAfter(tunes, tuneId);
            }
            if (following === tuneId) {
              startPlayback(
                playback,
                settingsOf(setupRef.current, nextSeed),
                setStatus,
                setError,
              );
            } else {
              resumeRef.current = true;
              remember({ tuneId: following });
            }
          }, BOW_MILLISECONDS);
        }
      },
    };
    const playback = new SimulatorPlayback(
      scoredAbc,
      tubaVoice,
      listener,
      silent,
      standingRef.current,
    );
    playbackRef.current = playback;
    setNaturalDuration(playback.naturalDuration);
    if (resumeAtRef.current > 0) {
      playback.seek(resumeAtRef.current);
      resumeAtRef.current = 0;
    }
    if (resumeRef.current) {
      resumeRef.current = false;
      startPlayback(
        playback,
        settingsOf(currentSetup(), Date.now()),
        setStatus,
        setError,
      );
    }
    return () => {
      if (bowTimer.current) {
        clearTimeout(bowTimer.current);
        bowTimer.current = null;
      }
      playback.dispose();
      playbackRef.current = null;
    };
  }, [scoredAbc, tubaVoice, silentVoices, tunes, tuneId]);

  useEffect(() => {
    // The clock of the game runs while the group plays.
    let timer: ReturnType<typeof setInterval> | null = null;
    if (mode === "game" && status === "playing" && ending === "none") {
      timer = setInterval(() => {
        const before = eveningRef.current;
        const next = advance(
          before,
          TICK_SECONDS,
          Math.random,
          perksFor(readSavings().levels),
        );
        eveningRef.current = next;
        setEvening(next);
        if (next.over) {
          playbackRef.current?.stop();
          setStatus("stopped");
          setProgress(0);
          bank(next, setFound);
        } else if (next.active !== before.active && playbackRef.current) {
          // Trouble has struck: from now on it sounds like it.
          setupRef.current = setupOf(next);
          setGameSetup(setupRef.current);
          startPlayback(
            playbackRef.current,
            settingsOf(setupRef.current, seedRef.current),
            setStatus,
            setError,
          );
        }
      }, TICK_SECONDS * MILLISECONDS);
    }
    return () => {
      if (timer) {
        clearInterval(timer);
      }
    };
  }, [mode, status, ending]);

  /** Whether the user has clicked or typed yet: only then may it sound. */
  const [awake, setAwake] = useState(false);
  useEffect(() => {
    const wake = (): void => setAwake(true);
    window.addEventListener("pointerdown", wake, { once: true });
    window.addEventListener("keydown", wake, { once: true });
    return () => {
      window.removeEventListener("pointerdown", wake);
      window.removeEventListener("keydown", wake);
    };
  }, []);

  useEffect(() => {
    // Wind and rain are heard while nobody plays, too.
    if (awake && !active) {
      playbackRef.current?.weather(shown);
    }
  }, [awake, active, shown, scoredAbc, tubaVoice, silentVoices]);

  /** How long the rain takes to fill the tuba right now, in whole notes. */
  const idleFilling = useRef(0);
  useEffect(() => {
    idleFilling.current = fillTime(shown);
  }, [shown]);

  useEffect(() => {
    // Nobody blows the tuba out while it rests: it fills up and runs over.
    const elements = playerElements.current;
    let level = frameRef.current.voices[tubaVoice]?.fill ?? 0;
    const timer = active
      ? null
      : setInterval(() => {
          const filling = idleFilling.current;
          const element = elements[tubaVoice];
          if (filling > 0) {
            level = Math.min(
              1,
              level +
                EASE_STEP_MILLISECONDS / (filling * IDLE_WHOLE_MILLISECONDS),
            );
          }
          if (element) {
            element.style.setProperty(
              IDLE_FILL,
              level.toFixed(IDLE_FILL_DIGITS),
            );
            element.dataset.overflow = String(level >= 1 && filling > 0);
          }
        }, EASE_STEP_MILLISECONDS);
    return () => {
      if (timer !== null) {
        clearInterval(timer);
      }
      elements.forEach((element) => {
        element?.style.removeProperty(IDLE_FILL);
        delete element?.dataset.overflow;
      });
    };
  }, [active, tubaVoice, scoredAbc]);

  useEffect(() => {
    // Leaving the full screen with the escape key ends it here as well.
    function left(): void {
      if (!document.fullscreenElement) {
        setFull(false);
      }
    }
    document.addEventListener("fullscreenchange", left);
    return () => document.removeEventListener("fullscreenchange", left);
  }, []);

  useEffect(() => {
    const timers = hitTimers.current;
    return () => {
      if (easeTimer.current) {
        clearInterval(easeTimer.current);
      }
      timers.forEach((timer) => clearTimeout(timer));
    };
  }, []);

  /** Shows the last frame again, with what the snowballs did meanwhile. */
  function redraw(): void {
    showFrame(
      stageRef.current,
      playerElements.current,
      frameRef.current,
      peltedRef.current,
      rightNow(),
    );
  }

  function later(action: () => void, milliseconds: number): void {
    const timer = setTimeout(() => {
      hitTimers.current.delete(timer);
      action();
    }, milliseconds);
    hitTimers.current.add(timer);
  }

  /** The user throws a snowball at the figure of a player. */
  function throwAt(index: number, event: PointerEvent<HTMLElement>): void {
    const stage = stageRef.current;
    const figure = event.currentTarget.querySelector("svg");
    if (stage && figure) {
      const target = { clientX: event.clientX, clientY: event.clientY };
      const spot = figurePoint(figure, target);
      const zone = hitZone(spot.x, spot.y);
      flySnowball(stage, target).then(
        () => land(index, zone),
        () => undefined,
      );
    }
  }

  /** The snowball has arrived. */
  function land(index: number, zone: HitZone): void {
    const before = peltedRef.current[index] ?? UNHARMED;
    const { player, mute, revenge } = strike(before, zone, rightNow());
    if (zone === "stand" && player !== before) {
      enterInAlbum(modeRef.current, ["stand"], setFound);
    }
    if (player !== before) {
      peltedRef.current[index] = player;
      playbackRef.current?.pelt(index, HIT_NOISES[zone], mute);
      redraw();
      HIT_ENDS.forEach((seconds) =>
        later(redraw, seconds * MILLISECONDS + HIT_MARGIN),
      );
    }
    if (revenge) {
      later(() => takeRevenge(index), mute * MILLISECONDS + REVENGE_DELAY);
    }
  }

  /** A player puts the instrument down, makes a snowball and throws it. */
  function takeRevenge(index: number): void {
    const forming = FORM_SECONDS * MILLISECONDS;
    peltedRef.current[index] = {
      ...(peltedRef.current[index] ?? UNHARMED),
      forming: rightNow() + forming,
    };
    playbackRef.current?.hush(index, FORM_SECONDS);
    redraw();
    later(redraw, forming + HIT_MARGIN);
    // After some mulled wine the ball misses, or just slips out of the hand.
    const aim = aimWith(setupRef.current.conditions.alcohol);
    later(
      () =>
        enterInAlbum(
          modeRef.current,
          [aim === "hit" ? "revenge" : aim],
          setFound,
        ),
      forming,
    );
    later(() => {
      const stage = stageRef.current;
      const figure = playerElements.current[index]?.querySelector("svg");
      if (stage && figure) {
        throwBack(
          stage,
          screenPoint(figure, THROWING_HAND.x, THROWING_HAND.y),
          aim,
        );
      }
    }, forming * THROW_AT);
    if (aim === "fumble") {
      // ...and the swing takes the player down with it.
      later(() => {
        peltedRef.current[index] = topple(
          peltedRef.current[index] ?? UNHARMED,
          rightNow(),
        );
        playbackRef.current?.pelt(index, "none", DOWN_SECONDS);
        redraw();
        later(redraw, DOWN_SECONDS * MILLISECONDS + HIT_MARGIN);
      }, forming + HIT_MARGIN);
    }
  }

  function start(settings: SimulatorSettings): void {
    if (playbackRef.current) {
      startPlayback(playbackRef.current, settings, setStatus, setError);
    }
  }

  function play(): void {
    // Every performance from the top has mishaps of its own.
    const nextSeed = status === "stopped" ? freshSeed() : seed;
    seedRef.current = nextSeed;
    setSeed(nextSeed);
    start(settingsOf(easing ?? setup, nextSeed));
  }

  /** Conditions that were on their way are there at once. */
  function endEasing(): void {
    if (easeTimer.current) {
      clearInterval(easeTimer.current);
      easeTimer.current = null;
    }
    easingRef.current = null;
    setEasing(null);
  }

  /**
   * Lets a running performance follow the conditions on their way - one
   * sound after the other, each for where the conditions are by then.
   */
  function followEasing(): void {
    const following = followRef.current;
    const playback = playbackRef.current;
    if (following.busy) {
      following.again = true;
    } else if (playback && activeRef.current && bowTimer.current === null) {
      following.busy = true;
      playback
        .play(settingsOf(currentSetup(), seedRef.current))
        .then(
          (started) => {
            if (started) {
              setStatus("playing");
            }
          },
          () => {
            setStatus("stopped");
            setError(AUDIO_ERROR);
          },
        )
        .finally(() => {
          following.busy = false;
          if (following.again) {
            following.again = false;
            followEasing();
          }
        });
    }
  }

  /**
   * A new setup sets in on stage and in the sound: the weather over a few
   * seconds, what the players do themselves - tempo, pressure, practice,
   * wine and intonation - at once.
   */
  function easeTo(from: Setup, to: Setup): void {
    const startedAt = rightNow();
    const blended = (share: number): Setup => ({
      tempo: to.tempo,
      conditions: blendConditions(from.conditions, to.conditions, share),
    });
    endEasing();
    if (!sameWeather(from.conditions, to.conditions)) {
      easingRef.current = blended(0);
      setEasing(easingRef.current);
      easeTimer.current = setInterval(() => {
        const passed = rightNow() - startedAt;
        if (passed >= EASE_MILLISECONDS) {
          endEasing();
        } else {
          easingRef.current = blended(passed / EASE_MILLISECONDS);
          setEasing(easingRef.current);
        }
        followEasing();
      }, EASE_STEP_MILLISECONDS);
    }
    followEasing();
  }

  /** Whatever interrupts the group ends its bow. */
  function endBow(): void {
    if (bowTimer.current) {
      clearTimeout(bowTimer.current);
      bowTimer.current = null;
    }
    setEnding("none");
  }

  /** The stage fills the screen - really, where the browser allows it. */
  function toggleFull(): void {
    const next = !full;
    setFull(next);
    if (next) {
      theatreRef.current?.requestFullscreen?.()?.catch(() => undefined);
    } else if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => undefined);
    }
  }

  function pause(): void {
    endBow();
    playbackRef.current?.pause();
    setStatus("paused");
  }

  function stop(): void {
    endBow();
    playbackRef.current?.stop();
    setStatus("stopped");
    setProgress(0);
    // In the game that is packing up: what is in the hat is banked.
    if (mode === "game" && eveningRef.current.clock > 0) {
      const done = finish(eveningRef.current);
      if (!eveningRef.current.over) {
        bank(done, setFound);
      }
      eveningRef.current = done;
      setEvening(done);
    }
  }

  /** Starts over in a mode: nothing sounds, a new evening, its setup. */
  function beginEvening(next: Mode): void {
    endBow();
    endEasing();
    playbackRef.current?.stop();
    setStatus("stopped");
    setProgress(0);
    const fresh = newEvening();
    eveningRef.current = fresh;
    setEvening(fresh);
    modeRef.current = next;
    setMode(next);
    const { tempo, conditions } = readPreferences();
    setupRef.current = next === "game" ? setupOf(fresh) : { tempo, conditions };
    setGameSetup(setupRef.current);
  }

  /** The evening has changed by the user's doing: show it, and play it. */
  function follow(before: Evening, next: Evening): void {
    eveningRef.current = next;
    setEvening(next);
    if (next.active.length !== before.active.length) {
      setupRef.current = setupOf(next);
      setGameSetup(setupRef.current);
      if (active) {
        start(settingsOf(setupRef.current, seedRef.current));
      }
    }
  }

  /** A snowball at the mulled wine vendor sends him away. */
  function throwAtVendor(event: PointerEvent<HTMLElement>): void {
    const stage = stageRef.current;
    if (stage) {
      const target = { clientX: event.clientX, clientY: event.clientY };
      flySnowball(stage, target).then(
        () => {
          const before = eveningRef.current;
          const next = avert(before, "wine");
          if (next !== before) {
            follow(before, next);
            playbackRef.current?.pelt(-1, "squeak", 0);
            enterInAlbum(modeRef.current, ["vendor"], setFound);
          }
        },
        () => undefined,
      );
    }
  }

  /** The user uses the remedy for a kind of trouble. */
  function counterTrouble(trouble: Trouble): void {
    const before = eveningRef.current;
    follow(before, counter(before, trouble, perksFor(savings.levels)));
  }

  function changeSetup(next: Setup): void {
    const before = currentSetup();
    remember({ tempo: next.tempo, conditions: next.conditions });
    setupRef.current = next;
    // The weather is not there at once - the sound follows it step by step.
    easeTo(before, next);
  }

  /** Back to the best setup - at once, without anything fading away. */
  function resetSetup(): void {
    remember({ tempo: BEST_SETUP.tempo, conditions: BEST_SETUP.conditions });
    setupRef.current = BEST_SETUP;
    endEasing();
    followEasing();
  }

  /** New instruments need a new recording - it goes on where the old was. */
  function changeInstruments(next: (number | null)[]): void {
    endBow();
    resumeRef.current = active;
    resumeAtRef.current = frameRef.current.progress;
    remember({ instruments: next });
  }

  /** Another tune follows at once - snow and ice stay where they are. */
  function changeTune(id: string): void {
    if (id !== tuneId) {
      endBow();
      resumeRef.current = active;
      if (!active) {
        setStatus("stopped");
      }
      setProgress(0);
      remember({ tuneId: id });
    }
  }

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col gap-4 px-4 pb-6 sm:px-6">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-4">
        <h1 className="wbs-festive flex-1 text-3xl font-bold">
          Der Weihnachtsbläser-Simulator
        </h1>
        <Link href="/" className="text-accent text-sm hover:underline">
          zum Noteneditor
        </Link>
        <Link
          href="/datenschutz/"
          className="text-accent text-sm hover:underline"
        >
          Datenschutz
        </Link>
        <ThemeToggle />
      </header>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Modus">
        {MODES.map((candidate) => (
          <button
            key={candidate.mode}
            type="button"
            aria-pressed={mode === candidate.mode}
            onClick={() => {
              if (mode !== candidate.mode) {
                beginEvening(candidate.mode);
              }
            }}
            className="border-line hover:border-accent aria-pressed:bg-accent aria-pressed:border-accent rounded-full border px-4 py-1.5 text-sm aria-pressed:text-white"
          >
            {candidate.label}
          </button>
        ))}
      </div>

      <div className="flex flex-col gap-2">
        <div
          ref={theatreRef}
          data-full={full}
          className={
            full
              ? "wbs-theatre fixed inset-0 z-50 flex flex-col justify-center gap-1 bg-[#0a1322]"
              : "wbs-theatre flex flex-col gap-1"
          }
        >
          <Stage
            players={players}
            conditions={shown}
            rootRef={stageRef}
            bowing={ending === "bow"}
            notice={mode === "game" ? noticeFor(evening) : ""}
            gear={
              mode === "game"
                ? TROUBLES.filter((trouble) => readyIn(evening, trouble) > 0)
                : []
            }
            vendor={
              mode === "game" &&
              !evening.over &&
              (evening.looming?.trouble === "wine" ||
                evening.active.includes("wine"))
            }
            onVendor={throwAtVendor}
            full={full}
            onFull={toggleFull}
            onThrow={throwAt}
            onInstrument={(index, program) =>
              changeInstruments(
                players.map((player, other) =>
                  other === index ? program : (instruments[other] ?? null),
                ),
              )
            }
            registerPlayer={(index, element) => {
              playerElements.current[index] = element;
            }}
          />
          {mode === "game" ? (
            <Audience
              liking={applauseFor(shown)}
              playing={status === "playing" && ending === "none"}
              clapping={ending === "bow"}
              jeering={ending === "boo"}
              crowd={mode === "game" ? evening.crowd : undefined}
              coins={mode === "game" ? Math.floor(evening.coins) : undefined}
            />
          ) : null}
        </div>
        {found.count > 0 && mode === "game" ? (
          <p
            key={found.count}
            role="status"
            className="wbs-found wbs-festive text-accent-strong text-center text-xl font-bold"
          >
            Neu im Album: {found.title} (+{ALBUM_REWARD} Münzen)
          </p>
        ) : null}
      </div>

      {mode === "game" ? (
        <GamePanel
          evening={evening}
          savings={savings}
          playing={active}
          onCounter={counterTrouble}
          onNewEvening={() => beginEvening("game")}
          onBuy={(upgrade, price) => buy(upgrade.id, price)}
        />
      ) : null}

      <section
        aria-label="Wiedergabe"
        className="border-line bg-paper flex flex-col gap-3 rounded-xl border p-4 shadow-sm"
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
          <span className="text-ink-soft">Stück</span>
          <TunePicker
            tunes={tunes}
            selectedId={tuneId}
            title={tune?.title ?? ""}
            disabled={mode === "game"}
            onSelect={changeTune}
          />
        </div>
        <TransportBar
          status={status}
          progress={progress}
          duration={(naturalDuration * PERCENT) / (easing ?? setup).tempo}
          disabled={naturalDuration === 0 || (mode === "game" && evening.over)}
          onPlay={play}
          onPause={pause}
          onStop={stop}
          onSeek={(fraction) => {
            // In the game nobody skips the hard part.
            if (mode === "free") {
              playbackRef.current?.seek(fraction);
              setProgress(fraction);
            }
          }}
        />
        {error ? (
          <p role="alert" className="text-accent-strong text-sm">
            {error}
          </p>
        ) : null}
      </section>

      {mode === "free" ? (
        <section
          aria-label="Einstellungen"
          className="border-line bg-paper flex flex-col gap-4 rounded-xl border p-4 shadow-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-lg">Einstellungen</h2>
            <div className="flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-2 text-sm">
                <span className="text-ink-soft">Alle Stimmen</span>
                <select
                  value={common}
                  onChange={(event) => {
                    const program = Number(event.target.value);
                    // "No instrument" sends everybody home, the drummer too.
                    changeInstruments(
                      players.map((player, index) =>
                        player.drums && program !== NO_INSTRUMENT
                          ? (instruments[index] ?? null)
                          : program,
                      ),
                    );
                  }}
                  className="border-line bg-paper rounded-md border px-2 py-1.5"
                >
                  {common === MIXED ? (
                    <option value={MIXED} disabled>
                      Verschieden
                    </option>
                  ) : null}
                  <option value={NO_INSTRUMENT}>Kein Instrument</option>
                  {INSTRUMENTS.map((instrument) => (
                    <option key={instrument.program} value={instrument.program}>
                      {instrument.label}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                onClick={() => changeInstruments([])}
                disabled={usualLineUp}
                className="border-accent bg-accent text-white hover:border-accent-strong hover:bg-accent-strong disabled:border-line disabled:text-ink rounded-md border px-3 py-1.5 text-sm font-medium shadow-sm disabled:bg-transparent disabled:font-normal disabled:opacity-40 disabled:shadow-none"
              >
                Instrumente zurücksetzen
              </button>
              <button
                type="button"
                onClick={resetSetup}
                disabled={sameSetup(setup, BEST_SETUP)}
                className="border-accent bg-accent text-white hover:border-accent-strong hover:bg-accent-strong disabled:border-line disabled:text-ink rounded-md border px-3 py-1.5 text-sm font-medium shadow-sm disabled:bg-transparent disabled:font-normal disabled:opacity-40 disabled:shadow-none"
              >
                Auf optimal zurücksetzen
              </button>
            </div>
          </div>
          <ConditionControls
            setup={setup}
            players={players}
            onChange={changeSetup}
          />
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-ink-soft">Szenario</span>
            {SCENARIOS.map((scenario) => (
              <button
                key={scenario.label}
                type="button"
                aria-pressed={sameSetup(setup, scenario)}
                onClick={() =>
                  changeSetup({
                    tempo: scenario.tempo,
                    conditions: scenario.conditions,
                  })
                }
                className="border-line hover:border-accent hover:text-accent aria-pressed:border-accent aria-pressed:text-accent rounded-full border px-3 py-1"
              >
                {scenario.label}
              </button>
            ))}
          </div>
        </section>
      ) : null}
      {mode === "game" ? <AlbumPanel seen={savings.seen} /> : null}
    </div>
  );
}

/** A seed no performance has had before: each one has mishaps of its own. */
function freshSeed(): number {
  return Date.now();
}

/** The moment on the clock the snowball effects are timed with. */
function rightNow(): number {
  return performance.now();
}

/** Starts or continues a performance and reports how that went. */
function startPlayback(
  playback: SimulatorPlayback,
  settings: SimulatorSettings,
  setStatus: (status: PlayerStatus) => void,
  setError: (error: string) => void,
): void {
  if (playback.playable) {
    setStatus("loading");
    setError("");
    playback.play(settings).then(
      (started) => {
        if (started) {
          setStatus("playing");
        }
      },
      () => {
        setStatus("stopped");
        setError(AUDIO_ERROR);
      },
    );
  }
}

/**
 * The audience throws its tomatoes at the players who are there.
 *
 * @returns for each tomato a promise of the index of the player it hits
 */
function throwTomatoes(
  stage: HTMLElement | null,
  elements: (HTMLElement | null)[],
  silent: readonly number[],
): Promise<number>[] {
  const targets = elements.flatMap((element, index) => {
    const figure = element?.querySelector("svg");
    return figure && !silent.includes(index) ? [{ figure, index }] : [];
  });
  return stage && targets.length > 0
    ? Array.from({ length: TOMATOES.count }, (_, tomato) => {
        const { figure, index } =
          targets[(tomato * TOMATO_SCATTER) % targets.length];
        const spot = screenPoint(
          figure,
          TOMATOES.x,
          TOMATOES.y + (tomato % TOMATOES.rows) * TOMATOES.drop,
        );
        const from =
          (((tomato * TOMATO_SCATTER) % TOMATOES.count) + 1 / 2) /
          TOMATOES.count;
        return flyTomato(stage, spot, from, tomato * TOMATOES.gap).then(
          () => index,
        );
      })
    : [];
}

/**
 * Enters mishaps into the album and reports the ones that are new - in
 * the game only, the playground has no album.
 *
 * @param mode - what is played right now
 * @param ids - the ids of the album entries that were just seen
 * @param report - is told the entry found last, and one more find
 */
function enterInAlbum(
  mode: Mode,
  ids: readonly string[],
  report: Report,
): void {
  for (const id of ids) {
    const entry = ALBUM.find((candidate) => candidate.id === id);
    if (mode === "game" && entry && discover(id, ALBUM_REWARD)) {
      report((found) => ({ title: entry.title, count: found.count + 1 }));
    }
  }
}

/** Puts what is in the hat of an evening into the savings. */
function bank(evening: Evening, report: Report): void {
  const coins = Math.floor(evening.coins);
  bankEvening(coins);
  if (coins >= FULL_HAT) {
    enterInAlbum("game", ["fullhat"], report);
  }
}

/** What an evening of the game sets the sliders to. */
function setupOf(evening: Evening): Setup {
  return { tempo: PERCENT, conditions: conditionsOf(evening) };
}

/** The tune that follows another in the collection - round and round. */
function tuneAfter(tunes: readonly Tune[], id: string): string {
  const index = tunes.findIndex((candidate) => candidate.id === id);
  return tunes[(index + 1) % tunes.length]?.id ?? id;
}

/**
 * Whether the sliders stand exactly as a scenario, or another setup, has
 * them - a voice whose intonation was never touched counts as clean.
 */
function sameSetup(setup: Setup, other: Setup): boolean {
  const mine = setup.conditions;
  const theirs = other.conditions;
  const voices = Math.max(mine.intonation.length, theirs.intonation.length);
  const tuning = (conditions: Conditions): number[] =>
    Array.from(
      { length: voices },
      (_, voice) => conditions.intonation[voice] ?? DEFAULT_INTONATION,
    );
  return (
    setup.tempo === other.tempo &&
    JSON.stringify({ ...mine, intonation: tuning(mine) }) ===
      JSON.stringify({ ...theirs, intonation: tuning(theirs) })
  );
}

/** Whether the weather of two sets of conditions is the same. */
function sameWeather(mine: Conditions, theirs: Conditions): boolean {
  return (
    mine.temperature === theirs.temperature &&
    mine.precipitation === theirs.precipitation &&
    mine.wind === theirs.wind
  );
}

function settingsOf(setup: Setup, seed: number): SimulatorSettings {
  return {
    tempoFactor: setup.tempo / PERCENT,
    conditions: setup.conditions,
    seed,
  };
}

/** Lets the figures on stage blow, or rest, as the frame says. */
function showFrame(
  stage: HTMLElement | null,
  elements: (HTMLElement | null)[],
  frame: Frame,
  pelted: readonly (Pelted | undefined)[],
  now: number,
): void {
  // Without a gust of its own the stage falls back to the steady wind.
  if (frame.gust === null) {
    stage?.style.removeProperty(LIVE_GUST);
  } else {
    stage?.style.setProperty(LIVE_GUST, String(frame.gust));
  }
  if (frame.frost === null) {
    stage?.style.removeProperty(LIVE_FROST);
  } else {
    stage?.style.setProperty(LIVE_FROST, frame.frost.toFixed(2));
  }
  if (frame.snow === null) {
    stage?.style.removeProperty(LIVE_SNOW);
  } else {
    stage?.style.setProperty(LIVE_SNOW, frame.snow.toFixed(2));
  }
  if (frame.rain === null) {
    stage?.style.removeProperty(LIVE_WET);
  } else {
    stage?.style.setProperty(LIVE_WET, frame.rain.toFixed(2));
  }
  // The snow that buries a player comes off the roof of the stall behind.
  const buried = frame.voices.map((voice) => voice.buried);
  const half = Math.ceil(buried.length / 2);
  if (stage) {
    stage.dataset.slideLeft = String(buried.slice(0, half).includes(true));
    stage.dataset.slideRight = String(buried.slice(half).includes(true));
  }
  elements.forEach((element, index) => {
    const voice = frame.voices[index];
    if (element) {
      element.dataset.playing = String(voice?.sounding ?? false);
      element.dataset.flaw = voice?.flaw ?? "none";
      element.dataset.spout = String(voice?.spouting ?? false);
      element.dataset.drenched = String(voice?.drenched ?? false);
      element.style.setProperty(TUBA_FILL, (voice?.fill ?? 0).toFixed(2));
      const hit = pelted[index] ?? UNHARMED;
      element.dataset.sheetless = String(
        (voice?.sheetless ?? false) || hit.sheetless > now,
      );
      element.dataset.hatless = String(
        (voice?.hatless ?? false) || hit.hatless > now,
      );
      element.dataset.down = String(
        hit.down > now || (voice?.tumbled ?? false),
      );
      element.dataset.sip = String(voice?.sipping ?? false);
      element.dataset.pelted = String(hit.flinch > now);
      element.dataset.toppled = String(hit.sheetless > now);
      element.dataset.revenge = String(hit.forming > now);
      element.dataset.frozen = String(voice?.frozen ?? false);
      element.dataset.clogged = String(voice?.clogged ?? false);
      element.dataset.plop = String(voice?.plopping ?? false);
      element.dataset.snowball = String(voice?.snowballed ?? false);
      element.dataset.buried = String(voice?.buried ?? false);
    }
  });
}
