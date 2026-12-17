export type FrameRef = { shotId: string; lane: "main" | "cutin" };
export type OrderedPair = { a: string; b: string };
export type EntityKind = "character" | "prop" | "location";

const frame = (f: FrameRef): string =>
  f.lane === "cutin" ? `the cutin over shot ${f.shotId}` : `shot ${f.shotId}`;
const quotedFrame = (f: FrameRef): string =>
  f.lane === "cutin" ? `the cutin over shot "${f.shotId}"` : `shot "${f.shotId}"`;
const quoted = (ids: readonly string[]): string => ids.map((id) => `"${id}"`).join(", ");
const coded = (ids: readonly string[]): string => ids.map((id) => `\`${id}\``).join(", ");
// An empty frame is a real frame — it holds nobody — so it is named.
const lineup = (ids: readonly string[]): string =>
  ids.length === 0 ? "a frame holding no one" : ids.join(", ");
const leftOf = (pairs: readonly OrderedPair[]): string =>
  pairs.map((p) => `${p.a} left of ${p.b}`).join(", ");

const UNUSED: Record<EntityKind, string> = {
  character: "in no frame and speaks and sings no line",
  prop: "in no frame's `props`",
  location: "the location of no setup",
};

const list = (labels: readonly string[]): string => {
  if (labels.length <= 2) return labels.join(" and ");
  return `${labels.slice(0, -1).join(", ")} and ${labels[labels.length - 1]}`;
};

const takeNames = (variants: readonly string[]): string =>
  variants.length > 0 ? ` (${variants.join(", ")})` : "";

export const en = {
  findingMessages: {
    missingRole: (p: { lens: string; role: string; noun: string }) =>
      `${p.lens} has no ${p.role} ${p.noun}`,
    noPayoff: (p: { lens: string; payoff: string; noun: string }) =>
      `${p.lens} marks no "${p.payoff}" ${p.noun}`,
    lensRoleMismatch: (p: { noun: string; id: string; role: string; lens: string }) =>
      `${p.noun}.${p.id} uses role "${p.role}", but lens is "${p.lens}"`,
    roleOutOfOrder: (p: { early: string; late: string }) => `${p.early} appears before ${p.late}`,
    tooFewConsecutive: (p: { role: string; min: number; run: number }) =>
      `"${p.role}" needs a run of at least ${p.min} but the longest is ${p.run}`,
    emptySynopsis: (p: { noun: string; id: string; textLabel: string }) =>
      `${p.noun}.${p.id} has an empty ${p.textLabel}`,
    unearnedPayoff: (p: { noun: string; id: string; payoff: string }) =>
      `${p.noun}.${p.id} lands the "${p.payoff}" payoff with no ${p.noun} grounding or building toward it first`,
    roleOverweight: (p: { role: string; share: number; budget: number }) =>
      `"${p.role}" holds ${p.share}% of the runtime, over its ${p.budget}% budget`,
    roleUnderweight: (p: { role: string; share: number; min: number }) =>
      `"${p.role}" holds only ${p.share}% of the runtime, under its ${p.min}% minimum`,

    entityUnreferenced: (p: { kind: EntityKind; id: string }) =>
      `${p.kind} "${p.id}" has no reference asset`,
    entityUnused: (p: { kind: EntityKind; name: string }) =>
      `${p.kind} "${p.name}" is ${UNUSED[p.kind]}`,
    voiceMissing: (p: { name: string }) => `character "${p.name}" speaks but has no voice`,
    voiceUnreferenced: (p: { id: string; voice: string }) =>
      `character "${p.id}" casts voice "${p.voice}", which has no reference asset`,
    voiceUnused: (p: { name: string }) => `character "${p.name}" has a voice but no script line`,
    narratorMissing: () => "the direction declares narration lines but casts no narrator",
    narratorUnreferenced: (p: { voice: string }) =>
      `the narrator's voice "${p.voice}" has no reference asset`,
    narratorUnused: () => "a narrator is cast but no shot declares a narration line",

    viewUnrealized: (p: { location: string; view: string }) =>
      `"${p.location}" declares the view "${p.view}", which has no image`,
    axisUnrealized: (p: { missing: readonly string[]; pair: readonly [string, string] }) =>
      `${quoted(p.missing)} ${p.missing.length === 1 ? "has" : "have"} no plate on the axis of setups ` +
      `"${p.pair[0]}" and "${p.pair[1]}"`,
    plateUnowed: (p: { setup: string; generated: number; placeRef: string }) =>
      `setup "${p.setup}" has a plate and ${p.generated === 1 ? "one generated shot" : "no generated shot"} ` +
      `— build from \`${p.placeRef}\``,
    setupAtomized: (p: {
      location: string;
      shots: number;
      setups: number;
      onShared: number;
      needed: number;
    }) =>
      `location "${p.location}" holds ${p.shots} shots across ${p.setups} setups, ${p.onShared} of them ` +
      `on a shared frame — ${p.needed} needed`,
    unusedSetup: (p: { setup: string }) =>
      `setup "${p.setup}" is the setup of no shot, nor the \`within\` of one`,
    setupUnrealized: (p: { setup: string; generated: number }) =>
      `setup "${p.setup}" is shared by ${p.generated} generated shots but has no plate`,
    plateUnanchored: (p: { setup: string; placeRef: string }) =>
      `the plate for setup "${p.setup}" is built from no location reference — take ` +
      `\`${p.placeRef}\``,
    plateUnviewed: (p: { setup: string; view: string; location: string; placeRef: string }) =>
      `the plate for setup "${p.setup}" faces "${p.view}" but stands on another view of ` +
      `"${p.location}" — build from \`${p.placeRef}\``,
    keyframeUnviewed: (p: {
      shots: readonly string[];
      setup: string;
      view: string;
      location: string;
      placeRef: string;
    }) =>
      `shot ${quoted(p.shots)} sits on setup "${p.setup}", ` +
      `which faces "${p.view}", but its keyframe stands on another view of ` +
      `"${p.location}" — build from \`${p.placeRef}\``,
    plateUnlaid: (p: { setup: string; picture: string }) =>
      `the plate for setup "${p.setup}" is generated with no layout of its camera — lay out ` +
      `\`${p.picture}\``,
    keyframeUnlaid: (p: { shots: readonly string[]; setup: string; picture: string }) =>
      `shot ${quoted(p.shots)} sits on setup "${p.setup}", which has no plate, and its keyframe is ` +
      `generated with no layout of that camera — lay out \`${p.picture}\``,
    plateUnnested: (p: { setup: string; within: string }) =>
      `setup "${p.setup}" is within "${p.within}", but its plate is neither a cut from ` +
      `\`plates.${p.within}.image\` nor a window inside it`,
    plateUnconsumed: (p: { shots: readonly string[]; setup: string }) =>
      `shot ${quoted(p.shots)} sits on setup "${p.setup}" but no keyframe is built from its plate — ` +
      `take \`plates.${p.setup}\``,
    // `soleLocation`: one frame sees the place, so the reference can be that frame.
    locationUnconsumed: (p: {
      shots: readonly string[];
      setup: string;
      placeRef: string;
      soleLocation: string | null;
    }) =>
      `shot ${quoted(p.shots)} sits on setup "${p.setup}", which has no plate, but no keyframe is ` +
      `built from its location — take \`${p.placeRef}\`` +
      (p.soleLocation === null
        ? ""
        : `, or regenerate \`reference.${p.soleLocation}\` to hold what the shot needs and ` +
          `show it as the keyframe`),
    viewUnanchored: (p: { location: string; view: string }) =>
      `the view image \`reference.view.${p.location}.${p.view}\` is built from no ` +
      `\`reference.${p.location}\``,

    lineupInconsistent: (p: { frame: FrameRef; location: string; cycle: readonly string[] }) =>
      `after ${frame(p.frame)} the order in "${p.location}" cannot be laid out on a line: ` +
      `${p.cycle.join(" → ")} → ${p.cycle[0]}`,
    joinLineupMismatch: (p: {
      frame: FrameRef;
      previous: FrameRef;
      leaves: readonly string[];
      opens: readonly string[];
    }) =>
      `${frame(p.frame)} runs on from ${frame(p.previous)} in one take, but ${p.previous.shotId} leaves ` +
      `${lineup(p.leaves)} and ${p.frame.shotId} opens on ${lineup(p.opens)}`,
    lineupVacuous: (p: { frame: FrameRef }) =>
      `${frame(p.frame)} declares a \`lineupTo\` identical to its \`lineup\``,
    lineupFlipped: (p: {
      frame: FrameRef;
      pairs: readonly OrderedPair[];
      location: string;
      shots: readonly string[];
    }) =>
      `${frame(p.frame)} puts ${leftOf(p.pairs)} in ` +
      `"${p.location}", the other way round from ${p.shots.map((id) => `shot ${id}`).join(", ")}`,
    lineupGap: (p: {
      frame: FrameRef;
      first: string;
      last: string;
      location: string;
      skipped: readonly string[];
    }) =>
      `${frame(p.frame)} frames ${p.first} to ${p.last}, but ` +
      `"${p.location}" puts ${p.skipped.join(", ")} between them`,
    locationBacktrack: (p: { frame: FrameRef; id: string; location: string; leftAfter: string }) =>
      `${frame(p.frame)} puts ${p.id} back in "${p.location}", which they left after ` +
      `shot ${p.leftAfter}`,

    joinUnpinned: (p: {
      previous: FrameRef;
      frame: FrameRef;
      shotAddress: string;
      pinnedTo: string | null;
      seam: string;
    }) =>
      `${frame(p.previous)} and ${frame(p.frame)} are one take, and the ${p.frame.lane === "cutin" ? "cutin takes" : "takes"} of ` +
      `${p.shotAddress} ` +
      (p.pinnedTo === null
        ? `pins nothing at its end`
        : `pins its end to another frame (${p.pinnedTo})`) +
      ` — pin it to \`${p.seam}\``,
    openingKey: (p: {
      frame: FrameRef;
      shotAddress: string;
      key: string;
      inputs: readonly string[];
    }) =>
      `the ${p.frame.lane === "cutin" ? "cutin take" : "take"} of ${p.shotAddress} opens on ${frame(p.frame)}'s key \`${p.key}\`` +
      `${p.inputs.length > 0 ? ` (${coded(p.inputs)})` : ""}`,
    // Durations arrive formatted (`formatSeconds`). `endsEarlyBy`: how long before the shot's end the
    // take stops, null where it plays to the end.
    joinUnshownLanding: (p: {
      previous: FrameRef;
      frame: FrameRef;
      take: string;
      seam: string;
      landsAt: string;
      plays: string;
      endsEarlyBy: string | null;
      mediaStart: number;
      window: string;
    }) =>
      `${frame(p.previous)} and ${frame(p.frame)} are one take, and ${p.take} lands ` +
      `on the seam \`${p.seam}\` ${p.landsAt} in — but ${frame(p.previous)} plays ` +
      `${p.plays} of it` +
      (p.endsEarlyBy === null ? "" : `, ending ${p.endsEarlyBy} before the shot does`) +
      ` — play it with \`mediaStart={${p.mediaStart}}\` for the ` +
      `${p.window} window`,
    // `startsIn`: how far into the take the shot starts it (`mediaStart`), null where the take is
    // played from its head but late on the shot's clock (`opensAt`).
    joinUnshownOpening: (p: {
      previous: FrameRef;
      frame: FrameRef;
      take: string;
      seam: string;
      startsIn: string | null;
      opensAt: string;
    }) =>
      `${frame(p.previous)} and ${frame(p.frame)} are one take, and ${p.take} opens on ` +
      `the seam \`${p.seam}\` at its first frame — but ${frame(p.frame)} ` +
      (p.startsIn === null
        ? `does not start it until ${p.opensAt}`
        : `starts it ${p.startsIn} in (\`mediaStart\`)`),

    subjectUnnamed: (p: { frame: FrameRef; id: string; depiction: string }) =>
      `${frame(p.frame)} frames "${p.id}" but no prompt behind the keyframe holding them contains ` +
      `"${p.depiction}"`,
    propUnnamed: (p: { frame: FrameRef; name: string; depiction: string }) =>
      `${frame(p.frame)} shows "${p.name}" but no prompt behind its keyframes contains ` +
      `"${p.depiction}"`,
    // `linked`: the opening keyframe took some other frame, not none.
    seamUnlinked: (p: { frame: FrameRef; linked: boolean; fromPanel: string }) =>
      `${frame(p.frame)}'s opening keyframe ${p.linked ? "cuts from another frame" : "takes no frame"} — pass \`${p.fromPanel}\``,
    plateUnnamed: (p: { setup: string; depiction: string }) =>
      `the prompt plate "${p.setup}" is generated with does not say ` +
      `"${p.depiction}", which its \`holds\` declares the frame carries`,
    viewUnnamed: (p: { image: string; depiction: string; location: string; view: string }) =>
      `the prompt \`${p.image}\` is generated with does not say ` +
      `"${p.depiction}", which "${p.location}"'s ` +
      `\`views.${p.view}.holds\` declares`,
    landmarkUnnamed: (p: { frame: FrameRef; id: string; depiction: string }) =>
      `${frame(p.frame)} holds "${p.id}" but a keyframe drawing it has no prompt ` +
      `containing "${p.depiction}"`,
    landmarkFlipped: (p: {
      setup: string;
      pairs: readonly OrderedPair[];
      location: string;
      setups: readonly string[];
    }) =>
      `setup "${p.setup}" holds ${leftOf(p.pairs)} in ` +
      `"${p.location}", the other way round from ${p.setups.map((id) => `setup "${id}"`).join(", ")}`,
    plateRecropped: (p: {
      frame: FrameRef;
      setup: string;
      panels: readonly string[];
      placeRef: string | null;
    }) =>
      `${frame(p.frame)} crops plate "${p.setup}" in ` +
      `${coded(p.panels)} — its own setup stands on a crop of ` +
      `\`${p.placeRef ?? "reference.<location>"}\``,
    slotOrderMismatch: (p: {
      frame: FrameRef;
      panels: readonly { panel: string; slots: readonly string[]; expected: readonly string[] }[];
    }) =>
      p.panels
        .map(
          (m) =>
            `${m.panel} passes its reference images as ${m.slots.join(", ")}, but ` +
            `${frame(p.frame)} declares the frame as ${m.expected.join(", ")} left to right`,
        )
        .join("; "),
    characterUnconsumed: (p: { frame: FrameRef; id: string }) =>
      `${frame(p.frame)} frames "${p.id}" but the keyframe holding them is built from no reference ` +
      `to them`,
    panelUnposed: (p: { frame: FrameRef; panels: readonly string[]; ids: readonly string[] }) =>
      `${frame(p.frame)} frames ${quoted(p.ids)} but ${p.panels.join(", ")} is generated with no ` +
      `layout posing them`,
    passerUnconsumed: (p: { frame: FrameRef; id: string }) =>
      `${quotedFrame(p.frame)} passes "${p.id}" but a video take's input chain does not reach reference:${p.id}`,
    passerUnnamed: (p: { frame: FrameRef; id: string; depiction: string }) =>
      `${quotedFrame(p.frame)} passes "${p.id}" but a video take's positive prompts do not contain "${p.depiction}"`,

    fontsUndeclared: (p: { lang: string; script: string }) =>
      `policy.lang is "${p.lang}" (${p.script} script) but policy.fonts names no family`,
    songUnreferenced: (p: { id: string }) =>
      `policy.song is "${p.id}", but reference.tsx exposes no reference:${p.id}`,
    lyricUnplaced: (p: { line: string; text: string; address: string; variantId: string }) =>
      `lyric line ${p.line} ("${p.text}") is not clearly sung anywhere in ${p.address} ` +
      `${p.variantId}`,
    songOverrun: (p: { end: string; address: string; variantId: string; duration: string }) =>
      `the timeline runs ${p.end}, past the end of ${p.address} ${p.variantId} ` +
      `(${p.duration})`,
    multiSentenceAction: (p: { id: string; sentences: number }) =>
      `shot ${p.id}'s action reads as ${p.sentences} sentences`,
    shotBeats: (p: { id: string; beats: number }) => `shot ${p.id} runs ${p.beats} beats`,
    asideDuration: (p: { id: string; duration: number }) => `aside ${p.id} runs ${p.duration}s`,
    shotOffGrid: (p: { id: string; duration: number; grid: number }) =>
      `shot ${p.id} runs ${p.duration}s, off its ${p.grid}s grid`,
  },
  preview: {
    review: {
      common: {
        addNote: "Add note",
        hideStaleNotes: "Hide stale notes",
        submitReview: "Submit review",
        toggleHideStale: "Toggle hide-stale notes",
        toggleShortcuts: "Toggle this shortcuts panel",
        reviewSubmitted: "Review Submitted",
        clickToUnaccept: "Click to unaccept",
        zoomOut: "Zoom out",
        zoomIn: "Zoom in",
        fitToWidth: "Fit to width",
        openIndex: "Open the index",
        closeIndex: "Close the index",
        hasNotes: "Has notes",
        accept: "Accept",
        accepted: "Accepted",
        acceptAll: "Accept all",
        allAccepted: "All accepted",
        cancel: "Cancel",
        close: "Close",
        save: "Save",
        reset: "Reset",
        reload: "Reload",
        loading: "Loading...",
        comment: "Comment",
        language: "Language",
        needsReview: "needs review",
        needsReviewFilter: "Needs review",
        requestFailed: (status: number) => `Request failed: ${status}`,
        unknownError: "Unknown error",
      },
      app: {
        definitionReloaded: "✓ Definition reloaded",
        sessionEnded: "Preview session ended. you can close this window",
        newTakes: "New takes available",
      },
      layout: {
        titles: {
          video: "Video",
          animatic: "Animatic",
          reference: "Reference",
          direction: "Direction",
          preview: "Preview",
        },
      },
      relativeTime: {
        now: "now",
        minutes: (n: number) => `${n}m`,
        hours: (n: number) => `${n}h`,
        days: (n: number) => `${n}d`,
        months: (n: number) => `${n}mo`,
      },
      focus: {
        soundtrack: "Soundtrack",
        overlay: "Overlay",
        thumbnail: "Thumbnail",
      },
      headerActions: {
        nextToReview: "Next to review",
        nextTitle: (noun: string) => `Jump to the next ${noun} you haven't accepted yet (N)`,
        acceptAllTitle: (what: string) =>
          `Mark ${what} to accept. Nothing persists until Submit; unaccept any that need work`,
        nothingToAccept: (what: string) => `${what}: nothing to accept`,
        markedToAccept: (what: string) => `${what}: marked to accept (click to clear)`,
        acceptTitle: (what: string) => `Mark ${what} to accept (A)`,
        resetDiscards: "every accept mark, take switch, and draft note",
        resetTitle: (discards: string) => `Discard ${discards}: back to how this review opened`,
        resetConfirmTitle: "Reset this review?",
        resetConfirmNote: (discards: string) =>
          `Discards ${discards}: back to how this review opened.`,
      },
      comments: {
        roles: {
          key: "Key: the shot's defining moment",
          opening: "Opening: motion starts here",
          landing: "Landing: motion ends here",
          mid: "Mid: motion in progress",
        },
        rosterKinds: {
          character: "Character",
          "character-voice": "Voice",
          "narrator-voice": "Narrator",
          prop: "Prop",
          location: "Location",
        },
        cutin: "Cutin",
        panel: "Panel",
        position: "Position",
        blocking: "Blocking",
        camera: "Camera",
        waived: "Waived",
        frame: "Frame",
        editNote: "Edit note",
        discardNote: "Discard note",
        deleteNote: "Delete note",
        notePlaceholder: "Add a note...",
        pinPlaceholder: "Describe what you see at this pin…",
        quotePlaceholder: "Comment on the quoted words…",
      },
      shell: {
        savedWithSkips: "Your review has been saved, but not every decision landed:",
        fixSkipped:
          "Fix what it names, then review those targets again. You can close this window.",
        saved: "Your review has been saved. You can close this window.",
        dismissError: "Dismiss",
        submitTitle: (keys: string) => `Submit review (${keys})`,
        submitting: "Submitting...",
        submitButton: <T>(optional: (word: string) => T): (string | T)[] => [
          "Submit",
          optional(" Review"),
        ],
        submitConfirm: "Submit Review",
        undecided: (n: number) =>
          `${n} ${n === 1 ? "target was" : "targets were"} neither accepted nor commented on.`,
        regenerated: (n: number) =>
          `${n} accepted ${n === 1 ? "target" : "targets"} will be regenerated after this review.`,
        regeneratedWith: (label: string) => `with ${label}`,
        overallComment: "Overall comment",
        overallCommentPlaceholder: "What this pass is about, beyond any one target.",
        goBack: "Go back",
      },
      shortcuts: {
        title: "Keyboard shortcuts",
        buttonTitle: "Keyboard shortcuts (?)",
        note: "These keys work anywhere in the review (except while typing in a text field).",
      },
      submit: {
        skipped: (saved: boolean, count: number) =>
          `${saved ? "Review saved" : "Review not saved"}. ${count} target(s) could not be settled:`,
      },
    },
    reel: {
      labels: {
        shot: (shotId: string) => `Shot ${shotId}`,
        shotWithDetail: (shotId: string, detail: string) => `Shot ${shotId}: ${detail}`,
        soundtrack: "Soundtrack",
        overlay: "Overlay",
        thumbnail: "Thumbnail",
      },
      badges: {
        pending: "Pending",
        notReady: "Not ready",
        changed: "Changed",
        aside: "Aside",
        coverage: "Coverage",
        coverageTitle: "One take the model cuts inside, from the opening panel",
      },
      standIn: {
        label: {
          generating: "Animatic: generating",
          stale: "Animatic: out of date",
          missing: "Animatic: not made yet",
        },
        title: {
          generating:
            "Standing in with the board: this shot's picture is still being generated, so there is nothing here to sign off",
          stale:
            "Standing in with the board: this shot's picture was made from inputs that have since changed and waits to be remade, so there is nothing here to sign off",
          missing:
            "Standing in with the board: this shot's picture is not made yet, so there is nothing here to sign off",
        },
      },
      shortcuts: {
        playPause: "Play / pause",
        seek: "Seek back / forward (hold to scrub smoothly)",
        previousNextShot: "Previous / next shot",
        stepFrame: "Step one frame",
        accept: "Accept the focused shot (or the soundtrack)",
        addNote: "Add a note at the playhead",
        nextUnreviewed: "Jump to next unreviewed shot",
        fullscreen: "Fullscreen the player (Esc to leave)",
        zoom: "Zoom the timeline in / out",
        resetZoom: "Reset the timeline zoom",
      },
      submit: {
        reelNotCurrent:
          "The reel has not loaded the takes picked. Wait for it, or pick the take again if it failed.",
        nothingToSubmit:
          "Nothing to submit yet. Accept something, leave a note, or write an overall comment above.",
      },
      verdict: {
        everything: "every shot and all audio",
        soundtrack: "soundtrack",
        overlay: "overlay",
        thumbnail: "thumbnail",
        shot: (shotId: string) => `shot ${shotId}`,
      },
      player: {
        compositionTitle: "Composition Preview",
        loadingComposition: "Loading composition...",
        thumbnailAlt: "The video's thumbnail",
        backToStart: "Back to start",
        previousFrame: "Previous frame",
        previousFrameKey: "Previous frame (,)",
        nextFrame: "Next frame",
        nextFrameKey: "Next frame (.)",
        play: "Play",
        playKey: "Play (Space)",
        pause: "Pause",
        pauseKey: "Pause (Space)",
        loopCycle: "Cycle loop: off → whole video → current shot",
        loop: {
          off: "Loop: off",
          all: "Loop: whole video",
          shot: "Loop: current shot",
        },
        loopShort: {
          all: "all",
          shot: "shot",
        },
        playbackSpeed: "Playback speed",
        notes: "Notes",
        notesTitle: "Show this shot's notes on the frame",
        fullscreen: "Fullscreen",
        fullscreenTitle: "Fill the window. The frame grows, the notes and shots stay with it (F)",
        leaveFullscreen: "Leave fullscreen",
        leaveFullscreenTitle: "Leave fullscreen (F or Esc)",
      },
      cards: {
        thumbnailFrame: (shotId: string, time: string) => `shot ${shotId} at ${time}`,
        thumbnailReview: "Review the thumbnail: its notes, takes and accept",
        thumbnailStop: "Click to stop reviewing the thumbnail",
        thumbnailAccept: "Accept the video's thumbnail",
        thumbnailSwitched: (addresses: readonly string[]) =>
          `The still shows another take of ${addresses.join(", ")}. Accepting takes the one picked, and the still is made again from it.`,
        soundtrackReview: "Review the soundtrack: its notes and accept",
        soundtrackStop: "Click to stop reviewing the soundtrack",
        soundtrackAccept: "Accept the video's soundtrack(s)",
        overlayReview: "Review the overlay, changed after every shot was accepted",
        overlayStop: "Click to stop reviewing the overlay",
        overlayAccept: "Accept the overlay over the whole video",
      },
      shotList: {
        title: "Shots",
        acceptedOf: (accepted: number, total: number) => `${accepted} of ${total} accepted`,
        progressLabel: "Accepted shots",
        empty: "No shots need review.",
        jump: "Jump to this shot",
        accept: "Accept this shot",
        asideNotBoarded:
          "An aside is not boarded here. It is signed off on the video, where its picture is",
        undeveloped: "An undeveloped shot has nothing to accept. Develop it first",
        trackNotGenerated: "A track this shot plays is not generated yet. Generate it first",
      },
      timeline: {
        promptAndInputs: (assetName: string) => `${assetName}: prompt and inputs`,
        openTakes: (assetName: string) => `${assetName}: open takes`,
        notGenerated: (assetName: string) => `${assetName}: not generated yet`,
        tracks: {
          shot: "Shot",
          video: "Video",
          image: "Image",
          audio: "Audio",
        },
        zoomOutKey: "Zoom out (-)",
        zoomInKey: "Zoom in (+)",
        fitKey: "Fit to width (=)",
      },
      frame: {
        enlarge: "Enlarge",
        takeList: "Take list",
        promptAndInputs: "Prompt and inputs",
      },
      song: {
        linesPlaced: (placed: number, total: number) => `${placed} of ${total} lines placed`,
        unplaced: (count: number) => ` · ${count} unplaced`,
        changed: (count: number) => ` · ${count} changed`,
        open: "Open the song",
        reading: (
          at: { bar: number; beat: number } | null,
          tempo: string,
          beatsPerBar: number,
          barOneAt: string | null,
          setByHand: boolean,
        ) =>
          `${at ? `bar ${at.bar} · beat ${at.beat}` : "before the first bar"} · ${tempo} · ${beatsPerBar}/bar${
            barOneAt === null ? "" : ` · bar 1 at ${barOneAt}${setByHand ? " (set by hand)" : ""}`
          }`,
        hint: "Drag each line by its ⠿ grip to where it is sung, and its edges to its first and last word. Click a line to hear it.",
        reset: "Reset",
        resetTitle: "Undo every change made to this take's lines in this review",
        tracks: {
          bar: "Bar",
          vocal: "Vocal",
          lyrics: "Lyrics",
        },
        noVocal: "no vocal track could be separated",
        gripTitle: "Drag to where the line is sung",
        undoChange: "Undo this change",
        leaveToKonte: "Leave this line to konte's reading again",
        notPlaced: "Not placed",
        notPlacedDrag: "Not placed. Drag onto the Lyrics track where it is sung",
      },
    },
    assets: {
      status: {
        none: "Pending",
        accepted: "Accepted",
        stale: "Stale",
        changed: "Changed",
      },
      variant: {
        badge: {
          accepted: "accepted",
          stale: "stale",
          dismissed: "dismissed",
          patched: "patched",
          new: "new",
          before: "before",
        },
        tileDismissed: "not used",
        takes: "Takes",
        takeCount: (n: number) => `${n} take${n === 1 ? "" : "s"}`,
        takeTotal: (n: number) => `${n} takes`,
        newCount: (n: number) => `${n} new`,
        undecidedTitle: "Not yet accepted or dismissed",
        acceptedTitle: "accepted",
        galleryTitle: (label: string, n: number) => `${label} · ${n} takes`,
        backToGallery: "Back to gallery",
        scrollTabsLeft: "Scroll tabs left",
        scrollTabsRight: "Scroll tabs right",
        open: (variantId: string) => `Open ${variantId}`,
        copyId: (variantId: string) => `Copy ${variantId}`,
        copied: "copied",
        before: "before",
        showBefore: (variantId: string) => `Show ${variantId} (before the patch)`,
        showingBefore: (variantId: string) => `Showing ${variantId} (before the patch)`,
        infoTitle: "What this take was generated from: prompt and inputs",
        info: "Asset info",
        use: "Use",
        useThis: "Use this",
        using: "Using",
        useId: (variantId: string) => `Use ${variantId}`,
        alreadyUsing: (variantId: string) => `Already using ${variantId}`,
      },
      info: {
        promptKind: {
          prompt: "prompt",
          negative: "negative",
          spoken: "spoken",
        },
        copy: "copy",
        copied: "copied",
        copyTitle: "Copy to clipboard",
        showLess: "show less",
        showAll: (chars: number) => `show all (${chars} chars)`,
        enlarge: (address: string) => `Enlarge ${address}`,
        deterministic: "deterministic",
        deterministicTitle: "One outcome for one input: no reroll",
        inputs: "Inputs",
        noInputs: "This asset declares no inputs.",
        backToInfo: "Back to asset info",
        patchHeading: <T>(file: T): (string | T)[] => ["Patch ", file],
        sourceHeading: <T>(variantId: T): (string | T)[] => ["Source ", variantId],
        stepsGone: "The chain steps that produced this take are no longer in state.",
        sourceUnrecorded: "The source take has no recorded declaration.",
      },
      target: {
        feedback: "Feedback",
        emptyPinnable: "No notes on this shot yet. Add one below, or click the frame to pin one.",
        emptySpanning: (subject: string | undefined) =>
          `No notes on the ${subject?.toLowerCase() ?? "soundtrack"} yet. Add one below at the moment you mean.`,
        pinPlaceholder: (timecode: string) => `Describe what you see at this pin (${timecode})…`,
        notePlaceholder: (timecode: string) => `Add a note at ${timecode}…`,
      },
      keepOrRegenerate: {
        title: "Keep or regenerate",
        note: (origins: readonly string[], total: number) =>
          `Accepting ${origins.length <= 3 ? list(origins) : `${origins.length} targets`} replaces ${
            origins.length === 1 ? "a take" : "takes"
          } that ${total} accepted ${
            total === 1 ? "target was" : "targets were"
          } made from. Keep leaves a target as it is. Regenerate makes it again from the new take after this review; its current take stays in the gallery.`,
        keptNote: (regenerated: readonly string[]) =>
          `Asked again once the new ${list(regenerated)} is accepted.`,
        regeneratedNote: (follows: readonly string[], across: readonly string[]) =>
          [
            ...(follows.length > 0 ? [`Also regenerates ${list(follows)}, made from it.`] : []),
            ...(across.length > 0 ? [`Made once the new ${list(across)} is accepted.`] : []),
          ].join(" "),
        rowChoice: (label: string) => `${label}: keep or regenerate`,
        keep: "Keep",
        regenerate: "Regenerate",
        keepAll: "Keep all",
        regenerateAll: "Regenerate all",
        everythingKept: "Everything kept.",
        toRegenerate: (n: number, total: number) => `${n} of ${total} to regenerate.`,
        acceptOne: (origin: string) => `Accept ${origin}`,
        unitInStage: (label: string, stage: string) => `${label} (${stage})`,
      },
      regenerateBadge: {
        label: "Regenerate",
        followsTitle: (label: string, variants: readonly string[]) =>
          `Made from ${label}, which regenerates, so this regenerates with it${takeNames(variants)}. Keep ${label} to keep this too. Click to go to ${label}`,
        originTitle: (origin: string, variants: readonly string[]) =>
          `Regenerated after this review, since ${origin} changed${takeNames(variants)}. Click to keep it instead`,
      },
      reference: {
        shortcuts: {
          previousNext: "Previous / next asset",
          accept: "Accept / unaccept the focused asset",
          nextUnreviewed: "Jump to next unreviewed asset",
        },
        nextTitle: "Jump to the next asset you haven't accepted yet (N)",
        acceptAllWhat: "every reviewable asset",
        submitHint:
          "Nothing to submit yet. Accept an asset, leave a note, or write an overall comment above.",
        submitHintNoAccept:
          "No asset here takes an accept. Leave a note, or write an overall comment above.",
        index: "Reference index",
        review: "Review",
        progress: (accepted: number, total: number) => `${accepted}/${total} accepted`,
        acceptGroupTitle: (name: string) => `Accept every asset of ${name}`,
        noMedia: "No media",
        toReview: (n: number) => `${n} to review`,
        lines: "Lines",
        moreLines: (n: number) => `and ${n} more`,
        emptyHintImage: "No notes on this asset yet. Add one below, or click the frame to pin one.",
        emptyHint: "No notes on this asset yet. Add one below.",
        acceptTake: "Accept this take",
        unplacedLyrics: (n: number) =>
          `${n} lyric line(s) are not placed. Open the song and drag them onto the track`,
        section: {
          cast: "Cast",
          props: "Props",
          places: "Locations",
          sound: "Sound",
          materials: "Materials",
        },
        groupKind: {
          character: "Character",
          narrator: "Narrator",
          prop: "Prop",
          location: "Location",
          song: "Song",
          material: "Material",
        },
        member: {
          look: "Look",
          voice: "Voice",
          master: "Master",
          view: (view: string) => `${view.replace(/^./, (c) => c.toUpperCase())} view`,
        },
        rowLabel: (group: string, member: string) => `${group}: ${member}`,
      },
    },
    direction: {
      intlLocale: "en",
      notes: "Notes",
      subject: "The direction",
      wholePiece: "Whole piece",
      narrator: "Narrator",
      aimingFor: "Aiming for",
      sections: {
        brief: "Brief",
        policy: "Policy",
        lyrics: "Lyrics",
        characters: "Characters",
        props: "Props",
        locations: "Locations & Setups",
        shots: "Flow & Shots",
        waivers: "Rules the author chose to break",
        source: "Source",
      },
      shortcuts: {
        stepShot: "Next / previous shot",
        stepStop: "Next / previous part to review",
        toggleAccept: "Accept / unaccept the direction",
        closePanel: "Close the side panel",
      },
      page: {
        nextTitle: "Jump to the next part changed since your accept or carrying a handoff note (N)",
        submittedTitle: "Direction Review Submitted",
        submitHint:
          "Nothing to submit yet. Accept the direction, leave a note, or write an overall comment above.",
        resetDiscards: "the accept mark and every draft note",
        waiversLede:
          "The checker raised each of these and the author overruled it. Generation is not blocked by them. If you disagree with an argument below, say so.",
        lyricsCut: "The lyrics you accepted have been removed. This piece declares no song words.",
        waiversCut:
          "The waivers you accepted have been withdrawn. The author no longer overrules the checker.",
        trimmed: "Something you accepted here has been removed since.",
      },
      marks: {
        changed: "changed",
        new: "new",
      },
      map: {
        title: "Pacing",
        total: (count: number, time: string) => `${count} shot${count === 1 ? "" : "s"} · ${time}`,
        functions: {
          ground: "opening",
          build: "rising",
          turn: "turning point",
          payoff: "payoff",
          settle: "closing",
        },
        arc: "Arc",
        acts: "Acts",
        shots: "Shots",
        beats: (count: number) => `${count} beats`,
      },
      brief: {
        field: "Field",
        value: "Value",
        fields: {
          logline: "Logline",
          hook: "Hook",
          audience: "Audience",
          tone: "Tone",
          look: "Look",
          outOfScope: "Out of scope",
          tolerances: "Tolerances",
          references: "References",
          source: "Adapted from",
        },
        empty: {
          outOfScope: "Nothing excluded",
          tolerances: "Nothing tolerated",
        },
        take: "Take",
        avoid: "Avoid",
        keep: "Keep",
        keepGloss: "must come through on screen",
        drop: "Drop",
        dropGloss: "left out of the piece",
      },
      lyrics: {
        singers: "Sung by",
        lines: "Lines",
        sungBy: (singers: string) => `sung by ${singers}`,
      },
      policy: {
        field: "Field",
        value: "Value",
        fields: {
          format: "Format",
          lang: "Language",
          fonts: "Fonts",
          song: "Song",
        },
        noFonts: "None",
        noFontsGloss: "text falls to the rendering machine's own faces",
        fontsGloss: "fallback order, resolved per character",
        songGloss: "the piece is cut to it; every shot is counted in its beats",
      },
      waivers: {
        flagged: "What was flagged",
        argument: "The author’s argument",
      },
      peek: {
        kinds: {
          flow: "Flow",
          character: "Character",
          narrator: "Voice",
          prop: "Prop",
          location: "Location",
          setup: "Setup",
        },
        closePanel: "Close the panel",
        closeTitle: "Close (Esc)",
        shots: "Shots",
        runs: "Runs",
        acts: "Acts",
        voice: "Voice",
        landmarks: "Landmarks",
        views: "Views",
        nothingDeclared: "nothing declared",
        setups: "Setups",
        size: "Size",
        place: "Location",
        holds: "Holds",
        within: "Within",
        withinRoot: "root",
        view: "View",
        inShots: (count: number) => `In ${count} ${count === 1 ? "shot" : "shots"}`,
      },
      rail: {
        label: "Direction index",
        flow: "Flow",
        wholePieceMeta: (count: number, time: string | null) =>
          `${count} shots${time === null ? "" : ` · ${time}`}`,
        cast: "Cast",
        castCut: "The cast you accepted has been removed.",
        props: "Props",
        propsCut: "The props you accepted have been removed.",
        places: "Locations",
        placesCut: "The locations and setups you accepted have been removed.",
        entryTrimmed: "An entry you accepted has been removed since.",
        strays: "Set in no declared location",
        more: "More",
        review: "Review",
        toggleShots: (shown: boolean, id: string) =>
          `${shown ? "Hide" : "Show"} the shots in ${id}`,
        toggleSetups: (shown: boolean, name: string) =>
          `${shown ? "Hide" : "Show"} the setups in ${name}`,
        hintPeek: "Opens beside the page",
        hintJump: "Jumps to it",
        cut: "cut",
      },
      script: {
        joins: {
          continuous: "continuous",
          "jump-back": "time jumps back",
          "jump-forward": "time jumps forward",
        },
        stagingOf: (shotId: string) => `Staging of shot ${shotId}`,
        telop: "Telop",
        cutin: "Cutin",
        cutinWith: (join: string) => `Cutin · ${join}`,
        does: "Does",
        where: "Where",
        coverage: "coverage · the model cuts after this frame",
        join: "Join",
        continuousJoin: "continuous from the shot before",
        lineup: "Lineup (L→R)",
        passing: <T>(names: T): (string | T)[] => ["passing: ", names],
        props: "Props",
        cutinProps: <T>(names: T): (string | T)[] => ["props: ", names],
        shiftsTo: "Shifts to",
        bars: (count: number) => `${count} bar${count === 1 ? "" : "s"}`,
      },
    },
  },
  pin: {
    title: "konte review",
    prompt: "Enter the PIN you were given with this link",
    open: "Open review",
    wrongPin: (left: number) => `Wrong PIN: ${left} attempt${left === 1 ? "" : "s"} left`,
    notThisForm: "That is not this form",
    lockedTitle: "Too many wrong PINs",
    lockedBody: <T>(command: T): (string | T)[] => [
      "This review is closed to the network. Restart ",
      command,
      ".",
    ],
  },
  settings: {
    title: "konte settings",
    language: "Language",
    tabs: {
      config: "Config",
      credentials: "Credentials",
    },
    session: {
      closedTitle: "Settings closed",
      closedBody: "You can close this tab.",
      unreachableTitle: "Settings did not answer",
      unreachableBody: "Reload this page to try again.",
      expiredTitle: "Settings link expired",
      expiredBody: <T>(command: T): (string | T)[] => [
        "This link has already been used, or belongs to another run. Run ",
        command,
        " again to open a new one.",
      ],
    },
    saving: "Saving…",
    saveAndClose: "Save and close",
    savedTo: (file: string) => `Saved to ${file}`,
    name: "Name",
    value: "Value",
    remove: "Remove",
    config: {
      save: "Save config",
      wholeNumber: (label: string) => `${label} must be a whole number`,
      atLeast: (label: string, min: number) => `${label} must be ${min} or more`,
      headerNeedsName: "A header needs a name",
      headerSetTwice: (name: string) =>
        `"${name}" is set twice (header names are case-insensitive)`,
      layer: {
        names: {
          shared: "Shared",
          local: "This machine",
        },
        notes: {
          shared: "Shared through the repo with everyone who works on it.",
          local:
            "Only this machine, never shared through the repo. A field you edit here overrides the shared value; cleared, it unsets it.",
        },
        badge: "This machine",
        badgeUnset: "This machine: unset",
        reset: "Reset to shared",
        saved: {
          shared: "Saved the shared settings",
          local: "Saved this machine's settings",
        },
        otherUnsaved: (layer: string) =>
          `Saved. ${layer} still has unsaved changes; switch to it to save them.`,
        overridden: "Overridden on this machine.",
      },
      ggen: {
        note: "Where each ggen model runs. With nothing set, every model runs on this machine.",
        routes: "Where models run",
        fallback: "Where a model with no row of its own runs (*)",
        auto: "Auto",
        autoRule:
          "ggen serve if ggen.url is set, else Runpod if ggen.runpod is set, else this machine.",
        targets: {
          local: "This machine",
          url: "ggen serve",
          runpod: "Runpod",
        },
        perModel: "Per model",
        perModelNote: "A model listed here runs where its row says.",
        model: "Model",
        target: "Runs on",
        chooseTarget: "Choose where",
        addModel: "Add model",
        routeNeedsModel: "A per-model row needs a model",
        routeNeedsTarget: (model: string) => `Choose where ${model} runs`,
        routeSetTwice: (model: string) => `${model} is listed twice`,
        needsUrl: "ggen serve is chosen; fill in its URL",
        needsRunpod: "Runpod is chosen; add a GPU",
        keyState: {
          set: "set",
          fromEnvironment: "set in environment",
          unset: "not set",
        },
        keyNote: "Set under Credentials.",
        serve: {
          title: "ggen serve",
          note: "A ggen server someone runs, reached over the network.",
          url: "URL",
        },
        runpod: {
          title: "Runpod",
          note: "konte starts a Pod on your Runpod account. Every hour it runs bills that account.",
          gpus: "GPUs",
          gpusNote: "Tried in order until one can be placed.",
          addGpu: "Add GPU",
          moveUp: "Move up",
          moveDown: "Move down",
          name: "Pod name",
          namePlaceholder: "this workspace's own",
          nameNote: "Every session of the same name reuses the Pod ggen-<name>.",
          nameInvalid: "A Pod name is 1 to 32 of a-z, 0-9 and -",
          containerDisk: "Container disk (GB)",
          containerDiskNote: "Holds the weights.",
          unusedTimeout: "Unused timeout (seconds)",
          unusedTimeoutNote: "How long the Pod stays once no session uses it.",
          needsGpu: "Runpod needs a GPU",
        },
        local: {
          title: "This machine",
          backend: "Backend",
          backendAuto: (picked: string | null) => (picked ? `auto (${picked})` : "auto"),
          device: "Device",
          deviceUnlisted:
            "No ggen binary is installed yet, so the devices cannot be listed. Enter the index ggen devices shows.",
          modelDir: "Model directory",
        },
        components: {
          title: "Weight overrides (ggen.components)",
          note: "Read-only. Edit ggen.components in the config file.",
          lora: "LoRA",
        },
      },
      comfy: {
        note: "A server URL is what lets a comfy adapter route to comfyui. Comfy API (Comfy Cloud and your own deployments) is turned on by COMFY_API_KEY under Credentials; which adapter goes where is comfy.adapters in the config.",
        serverUrl: "Server URL",
        headers: "Request headers",
        headersNote: <T>(placeholder: T): (string | T)[] => [
          "Sent on every request to this server, for a ComfyUI behind an auth front. Write the value as ",
          placeholder,
          " and set the variable under Credentials.",
        ],
        headerValuePlaceholder: "value or ${VAR}",
        addHeader: "Add header",
        autoInstallModels: "Install missing models automatically",
        autoInstallNodes: "Install missing custom node packs automatically",
        autoReboot: "Reboot ComfyUI after installing a node pack",
        autoRebootNote: "A newly installed pack only loads on restart.",
        unreachableTimeout: "Unreachable timeout",
        unreachableTimeoutLabel: "Unreachable timeout (minutes)",
        unreachableTimeoutNote:
          "How long a job keeps polling a ComfyUI it cannot reach. 0 waits forever: right for a remote server, wrong for a local one.",
      },
      local: {
        title: "Local tools",
        note: "Leave blank to use the ffmpeg/ffprobe konte manages under .konte/tools/.",
        ffmpegPath: "ffmpeg path",
        ffprobePath: "ffprobe path",
      },
      preview: {
        title: "Preview access",
        note: "Every route that is not loopback asks for a 4-digit PIN, printed when the preview starts.",
        host: "Bind address",
        hostNote:
          "0.0.0.0 also listens on your local network, which is how a phone reaches the preview. The private addresses it listens on are admitted with it.",
        allowedHosts: "Allowed hosts",
        allowedHostsNote:
          "Host names admitted on top of those, comma-separated, for a proxy you front the server with yourself. Such a proxy must pass the original Host through. A tunnel needs nothing here: it names its own host. * stands for one label, and a bare * admits any name.",
      },
    },
    credentials: {
      save: "Save credentials",
      intro:
        "A stored value is never shown here, only whether it is set. konte loads these into the environment on every run, so a variable you export yourself always wins over the file.",
      state: {
        cleared: "will be removed",
        fromEnvironment: "set in environment",
        set: "set",
        unset: "not set",
      },
      replaceValue: "Replace value",
      keepPlaceholder: "•••••••• (leave blank to keep)",
      environmentWins:
        "An environment variable of this name is set and takes precedence over the stored value.",
      removeStored: "Remove stored value",
      backends: "Backends and model hosts",
      otherKeys: "Other keys",
      otherKeysNote: "Keys this workspace holds that konte does not ship: an adapter's own ${VAR}.",
      addKey: "Add a key",
      addKeyNote: "A custom adapter can name any variable in a model URL's ${VAR}.",
      invalidKey: (key: string) =>
        `"${key}" is not an environment variable name: letters, digits and underscores, not starting with a digit.`,
      known: {
        RUNPOD_API_KEY: {
          label: "Runpod API key",
          help: "Lets konte rent a GPU on Runpod to generate on. Every hour it runs bills your Runpod account.",
        },
        FAL_KEY: {
          label: "fal.ai API key",
          help: "Authenticates every fal.ai generation.",
        },
        COMFY_API_KEY: {
          label: "Comfy API key",
          help: "Lets konte generate on Comfy Cloud, or on Comfy API deployments of your own.",
        },
        HF_TOKEN: {
          label: "HuggingFace access token",
          help: "Needed only for HuggingFace models that are private or ask you to accept their license first.",
        },
        GGEN_API_KEY: {
          label: "ggen server key",
          help: "Needed only to generate on a ggen server someone started with a key. Generating on this machine needs none.",
        },
        COMFYUI_TOKEN: {
          label: "ComfyUI server credential",
          help: "Needed only when the ComfyUI server sits behind a login, such as a rented GPU server or a proxy.",
        },
        CIVITAI_TOKEN: {
          label: "Civitai API token",
          help: "Needed to download models from Civitai.",
        },
      },
    },
  },
};

export type Messages = typeof en;
