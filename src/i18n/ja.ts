import type { EntityKind, FrameRef, Messages, OrderedPair } from "./en.js";

const frame = (f: FrameRef): string =>
  f.lane === "cutin" ? `ショット ${f.shotId} のカットイン` : `ショット ${f.shotId}`;
const quotedFrame = (f: FrameRef): string =>
  f.lane === "cutin" ? `ショット "${f.shotId}" のカットイン` : `ショット "${f.shotId}"`;
const quoted = (ids: readonly string[]): string => ids.map((id) => `"${id}"`).join("、");
const coded = (ids: readonly string[]): string => ids.map((id) => `\`${id}\``).join("、");
const lineup = (ids: readonly string[]): string =>
  ids.length === 0 ? "誰もいないフレーム" : ids.join("、");
const leftOf = (pairs: readonly OrderedPair[]): string =>
  pairs.map((p) => `${p.a} を ${p.b} の左`).join("、");
const takeOf = (f: FrameRef, shotAddress: string): string =>
  `${shotAddress} の${f.lane === "cutin" ? "カットインの" : ""}テイク`;

const noun = (name: string): string => (name === "shot" ? "ショット" : name);

const KIND: Record<EntityKind, string> = {
  character: "キャラクター",
  prop: "小道具",
  location: "ロケーション",
};

const UNUSED: Record<EntityKind, (name: string) => string> = {
  character: (name) => `キャラクター "${name}" はどのフレームにも登場せず、セリフも歌もありません`,
  prop: (name) => `小道具 "${name}" はどのフレームにも置かれていません`,
  location: (name) => `ロケーション "${name}" を使うセットアップがありません`,
};

const list = (labels: readonly string[]): string => labels.join("、");

const takeNames = (variants: readonly string[]): string =>
  variants.length > 0 ? `（${variants.join("、")}）` : "";

export const ja: Messages = {
  findingMessages: {
    missingRole: (p) => `${p.lens} に ${p.role} の${noun(p.noun)}がありません`,
    noPayoff: (p) => `${p.lens} に "${p.payoff}" の${noun(p.noun)}がありません`,
    lensRoleMismatch: (p) =>
      `${p.noun}.${p.id} の役割は "${p.role}" ですが、レンズは "${p.lens}" です`,
    roleOutOfOrder: (p) => `${p.early} が ${p.late} より前に出てきます`,
    tooFewConsecutive: (p) =>
      `"${p.role}" は ${p.min} 個以上続ける必要がありますが、最長でも ${p.run} 個です`,
    emptySynopsis: (p) => `${p.noun}.${p.id} の ${p.textLabel} が空です`,
    unearnedPayoff: (p) =>
      `${p.noun}.${p.id} は "${p.payoff}" の見せ場ですが、その前に土台を作ったり盛り上げたりする${noun(p.noun)}がありません`,
    roleOverweight: (p) =>
      `"${p.role}" が尺の ${p.share}% を占めていて、上限の ${p.budget}% を超えています`,
    roleUnderweight: (p) =>
      `"${p.role}" は尺の ${p.share}% しかなく、下限の ${p.min}% に届いていません`,

    entityUnreferenced: (p) => `${KIND[p.kind]} "${p.id}" のアセットが Reference にありません`,
    entityUnused: (p) => UNUSED[p.kind](p.name),
    voiceMissing: (p) => `キャラクター "${p.name}" にセリフがありますが、声が設定されていません`,
    voiceUnreferenced: (p) =>
      `キャラクター "${p.id}" の声 "${p.voice}" のアセットが Reference にありません`,
    voiceUnused: (p) => `キャラクター "${p.name}" に声が設定されていますが、セリフがありません`,
    narratorMissing: () =>
      "Direction にナレーションの行がありますが、ナレーターが設定されていません",
    narratorUnreferenced: (p) => `ナレーターの声 "${p.voice}" のアセットが Reference にありません`,
    narratorUnused: () =>
      "ナレーターが設定されていますが、ナレーションの行を持つショットがありません",

    viewUnrealized: (p) =>
      `"${p.location}" はビュー "${p.view}" を宣言していますが、その画像がありません`,
    axisUnrealized: (p) =>
      `セットアップ "${p.pair[0]}" と "${p.pair[1]}" を結ぶ軸で、${quoted(p.missing)} にプレートがありません`,
    plateUnowed: (p) =>
      `セットアップ "${p.setup}" にはプレートがありますが、生成されるショットは${p.generated === 1 ? " 1 つだけです" : "ありません"}。\`${p.placeRef}\` から作ってください`,
    setupAtomized: (p) =>
      `ロケーション "${p.location}" では ${p.shots} 個のショットが ${p.setups} 個のセットアップに分かれていて、フレームを共有しているショットは ${p.onShared} 個です。${p.needed} 個は必要です`,
    unusedSetup: (p) =>
      `セットアップ "${p.setup}" は、どのショットにも使われておらず、ほかのセットアップの外側にもなっていません`,
    setupUnrealized: (p) =>
      `セットアップ "${p.setup}" は生成される ${p.generated} 個のショットが共有していますが、プレートがありません`,
    plateUnanchored: (p) =>
      `セットアップ "${p.setup}" のプレートが、ロケーションの参照画像から作られていません。\`${p.placeRef}\` を使ってください`,
    plateUnviewed: (p) =>
      `セットアップ "${p.setup}" のプレートは "${p.view}" 向きですが、"${p.location}" の別のビューの画像を元にしています。\`${p.placeRef}\` から作ってください`,
    keyframeUnviewed: (p) =>
      `ショット ${quoted(p.shots)} のセットアップ "${p.setup}" は "${p.view}" 向きですが、キーフレームが "${p.location}" の別のビューの画像を元にしています。\`${p.placeRef}\` から作ってください`,
    plateUnlaid: (p) =>
      `セットアップ "${p.setup}" のプレートが、カメラのレイアウトなしで生成されます。\`${p.picture}\` からレイアウトを作ってください`,
    keyframeUnlaid: (p) =>
      `ショット ${quoted(p.shots)} のセットアップ "${p.setup}" にはプレートがなく、キーフレームがカメラのレイアウトなしで生成されます。\`${p.picture}\` からレイアウトを作ってください`,
    plateUnnested: (p) =>
      `セットアップ "${p.setup}" は "${p.within}" の内側にありますが、プレートが \`plates.${p.within}.image\` の切り抜きでも、その内側の範囲でもありません`,
    plateUnconsumed: (p) =>
      `ショット ${quoted(p.shots)} のセットアップは "${p.setup}" ですが、そのプレートから作られたキーフレームがありません。\`plates.${p.setup}\` を使ってください`,
    locationUnconsumed: (p) =>
      `ショット ${quoted(p.shots)} のセットアップ "${p.setup}" にはプレートがなく、ロケーションから作られたキーフレームもありません。\`${p.placeRef}\` を使ってください` +
      (p.soleLocation === null
        ? ""
        : `。または、ショットに必要なものが写るように \`reference.${p.soleLocation}\` を再生成し、それをキーフレームとして使ってください`),
    viewUnanchored: (p) =>
      `ビューの画像 \`reference.view.${p.location}.${p.view}\` が \`reference.${p.location}\` から作られていません`,

    lineupInconsistent: (p) =>
      `${frame(p.frame)} より後、"${p.location}" での並び順が 1 列に収まりません：${p.cycle.join(" → ")} → ${p.cycle[0]}`,
    joinLineupMismatch: (p) =>
      `${frame(p.frame)} は ${frame(p.previous)} から 1 つのテイクで続きますが、${p.previous.shotId} の終わりは ${lineup(p.leaves)}、${p.frame.shotId} の始まりは ${lineup(p.opens)} です`,
    lineupVacuous: (p) => `${frame(p.frame)} は、終わりの並びが始まりの並びと同じです`,
    lineupFlipped: (p) =>
      `${frame(p.frame)} は "${p.location}" で ${leftOf(p.pairs)}に置いていて、${p.shots.map((id) => `ショット ${id}`).join("、")} と左右が逆です`,
    lineupGap: (p) =>
      `${frame(p.frame)} は ${p.first} から ${p.last} までを写しますが、"${p.location}" ではその間に ${p.skipped.join("、")} がいます`,
    locationBacktrack: (p) =>
      `${frame(p.frame)} で ${p.id} が "${p.location}" に戻っていますが、${p.id} はショット ${p.leftAfter} の後にそこを離れています`,

    joinUnpinned: (p) =>
      `${frame(p.previous)} と ${frame(p.frame)} は 1 つのテイクですが、${takeOf(p.frame, p.shotAddress)} は` +
      (p.pinnedTo === null
        ? "終端に何も固定していません"
        : `終端を別のフレーム（${p.pinnedTo}）に固定しています`) +
      `。\`${p.seam}\` に固定してください`,
    openingKey: (p) =>
      `${takeOf(p.frame, p.shotAddress)} が、${frame(p.frame)} の key \`${p.key}\`` +
      `${p.inputs.length > 0 ? `（${coded(p.inputs)}）` : ""}から始まっています`,
    joinUnshownLanding: (p) =>
      `${frame(p.previous)} と ${frame(p.frame)} は 1 つのテイクです。${p.take} は開始から ${p.landsAt} で継ぎ目 \`${p.seam}\` に達しますが、${frame(p.previous)} が再生するのはそのうち ${p.plays} ` +
      (p.endsEarlyBy === null ? "です" : `で、ショットより ${p.endsEarlyBy} 早く終わります`) +
      `。\`mediaStart={${p.mediaStart}}\` を指定して、${p.window} の範囲を再生してください`,
    joinUnshownOpening: (p) =>
      `${frame(p.previous)} と ${frame(p.frame)} は 1 つのテイクです。${p.take} は最初のフレームが継ぎ目 \`${p.seam}\` ですが、${frame(p.frame)} は` +
      (p.startsIn === null
        ? ` ${p.opensAt} になるまで再生を始めません`
        : `開始から ${p.startsIn} の位置で再生を始めています（\`mediaStart\`）`),

    subjectUnnamed: (p) =>
      `${frame(p.frame)} には "${p.id}" が写りますが、そのキーフレームを作るプロンプトのどれにも "${p.depiction}" が入っていません`,
    propUnnamed: (p) =>
      `${frame(p.frame)} には "${p.name}" が写りますが、そのキーフレームを作るプロンプトのどれにも "${p.depiction}" が入っていません`,
    seamUnlinked: (p) =>
      `${frame(p.frame)} の最初のキーフレームが${p.linked ? "別のフレームを元にしています" : "どのフレームも受け取っていません"}。\`${p.fromPanel}\` を渡してください`,
    plateUnnamed: (p) =>
      `プレート "${p.setup}" を生成するプロンプトに "${p.depiction}" が入っていません。このセットアップは、これがフレームに写ると宣言しています`,
    viewUnnamed: (p) =>
      `\`${p.image}\` を生成するプロンプトに "${p.depiction}" が入っていません。"${p.location}" のビュー "${p.view}" が、これが写ると宣言しています`,
    landmarkUnnamed: (p) =>
      `${frame(p.frame)} には "${p.id}" が写りますが、それを描くキーフレームに "${p.depiction}" を含むプロンプトがありません`,
    landmarkFlipped: (p) =>
      `セットアップ "${p.setup}" は "${p.location}" で ${leftOf(p.pairs)}に写していて、${p.setups.map((id) => `セットアップ "${id}"`).join("、")} と左右が逆です`,
    plateRecropped: (p) =>
      `${frame(p.frame)} が ${coded(p.panels)} でプレート "${p.setup}" を切り抜いています。専用のセットアップにすれば、\`${p.placeRef ?? "reference.<location>"}\` の切り抜きから作れます`,
    slotOrderMismatch: (p) =>
      p.panels
        .map(
          (m) =>
            `${m.panel} は参照画像を ${m.slots.join("、")} の順で渡していますが、${frame(p.frame)} はフレームを左から ${m.expected.join("、")} の順と宣言しています`,
        )
        .join("；"),
    characterUnconsumed: (p) =>
      `${frame(p.frame)} には "${p.id}" が写りますが、そのキーフレームが "${p.id}" の参照画像から作られていません`,
    panelUnposed: (p) =>
      `${frame(p.frame)} には ${quoted(p.ids)} が写りますが、${p.panels.join("、")} が人形を置いたレイアウトなしで生成されます`,
    passerUnconsumed: (p) =>
      `${quotedFrame(p.frame)} を "${p.id}" が通り過ぎますが、Video のテイクの入力をたどっても reference:${p.id} に届きません`,
    passerUnnamed: (p) =>
      `${quotedFrame(p.frame)} を "${p.id}" が通り過ぎますが、Video のテイクのポジティブプロンプトに "${p.depiction}" が入っていません`,

    fontsUndeclared: (p) =>
      `policy.lang は "${p.lang}"（文字体系は ${p.script}）ですが、policy.fonts にフォントファミリーがありません`,
    songUnreferenced: (p) =>
      `policy.song は "${p.id}" ですが、reference.tsx に reference:${p.id} がありません`,
    lyricUnplaced: (p) =>
      `歌詞の ${p.line} 行目（"${p.text}"）が、${p.address} ${p.variantId} のどこでもはっきり歌われていません`,
    songOverrun: (p) =>
      `タイムラインは ${p.end} まであり、${p.address} ${p.variantId} の終わり（${p.duration}）を越えています`,
    multiSentenceAction: (p) => `ショット ${p.id} のアクションが ${p.sentences} 文になっています`,
    shotBeats: (p) => `ショット ${p.id} は ${p.beats} 拍です`,
    asideDuration: (p) => `アサイド ${p.id} は ${p.duration} 秒です`,
    shotOffGrid: (p) => `ショット ${p.id} は ${p.duration} 秒で、${p.grid} 秒刻みから外れています`,
  },
  preview: {
    review: {
      common: {
        addNote: "メモを追加",
        hideStaleNotes: "古いメモを隠す",
        submitReview: "レビューを送信",
        toggleHideStale: "古いメモの表示 / 非表示を切り替え",
        toggleShortcuts: "このショートカット一覧を切り替え",
        reviewSubmitted: "レビューを送信しました",
        clickToUnaccept: "クリックで承認を取り消し",
        zoomOut: "縮小",
        zoomIn: "拡大",
        fitToWidth: "幅に合わせる",
        openIndex: "目次を開く",
        closeIndex: "目次を閉じる",
        hasNotes: "メモあり",
        accept: "承認",
        accepted: "承認済み",
        acceptAll: "すべて承認",
        allAccepted: "すべて承認済み",
        cancel: "キャンセル",
        close: "閉じる",
        save: "保存",
        reset: "リセット",
        reload: "再読み込み",
        loading: "読み込み中…",
        comment: "コメント",
        language: "言語",
        needsReview: "要レビュー",
        needsReviewFilter: "要レビュー",
        requestFailed: (status) => `リクエストに失敗しました：${status}`,
        unknownError: "不明なエラー",
      },
      app: {
        definitionReloaded: "✓ 定義を再読み込みしました",
        sessionEnded: "プレビューのセッションは終了しました。このウィンドウは閉じてかまいません",
        newTakes: "新しいテイクがあります",
      },
      layout: {
        titles: {
          video: "Video",
          animatic: "Animatic",
          reference: "Reference",
          direction: "Direction",
          preview: "プレビュー",
        },
      },
      relativeTime: {
        now: "今",
        minutes: (n) => `${n}分`,
        hours: (n) => `${n}時間`,
        days: (n) => `${n}日`,
        months: (n) => `${n}か月`,
      },
      focus: {
        soundtrack: "サウンドトラック",
        overlay: "オーバーレイ",
        thumbnail: "サムネイル",
      },
      headerActions: {
        nextToReview: "次の未承認",
        nextTitle: (noun) => `まだ承認していない次の ${noun} へ移動（N）`,
        acceptAllTitle: (what) =>
          `${what} を承認対象にします。送信するまで保存されません。修正が必要なものは承認を外してください`,
        nothingToAccept: (what) => `${what}：承認するものがありません`,
        markedToAccept: (what) => `${what}：承認対象（クリックで取り消し）`,
        acceptTitle: (what) => `${what} を承認対象にする（A）`,
        resetDiscards: "すべての承認のチェック、テイクの切り替え、メモの下書き",
        resetTitle: (discards) => `${discards} を破棄し、レビューを開いた時点の状態に戻す`,
        resetConfirmTitle: "このレビューをリセットしますか？",
        resetConfirmNote: (discards) =>
          `${discards} を破棄し、レビューを開いた時点の状態に戻します。`,
      },
      comments: {
        roles: {
          key: "key：ショットを決定づける瞬間",
          opening: "opening：動きの始点",
          landing: "landing：動きの終点",
          mid: "mid：動きの途中",
        },
        rosterKinds: {
          character: "キャラクター",
          "character-voice": "声",
          "narrator-voice": "ナレーター",
          prop: "小道具",
          location: "ロケーション",
        },
        cutin: "カットイン",
        panel: "パネル",
        position: "位置",
        blocking: "ブロッキング",
        camera: "カメラ",
        waived: "免除",
        frame: "フレーム",
        editNote: "メモを編集",
        discardNote: "メモを破棄",
        deleteNote: "メモを削除",
        notePlaceholder: "メモを追加…",
        pinPlaceholder: "このピンの位置に見えるものを書いてください…",
        quotePlaceholder: "引用した箇所へのコメント…",
      },
      shell: {
        savedWithSkips: "レビューは保存されましたが、一部の判断が反映されませんでした：",
        fixSkipped:
          "示された問題を修正してから、該当の対象をもう一度レビューしてください。このウィンドウは閉じてかまいません。",
        saved: "レビューを保存しました。このウィンドウは閉じてかまいません。",
        dismissError: "閉じる",
        submitTitle: (keys) => `レビューを送信（${keys}）`,
        submitting: "送信中…",
        submitButton: (optional) => [optional("レビューを"), "送信"],
        submitConfirm: "レビューを送信",
        undecided: (n) => `${n} 件の対象が承認もコメントもされていません。`,
        regenerated: (n) => `承認済みの対象 ${n} 件が、このレビューの後に再生成されます。`,
        regeneratedWith: (label) => `併せて ${label}`,
        overallComment: "全体コメント",
        overallCommentPlaceholder: "個々の対象に限らない、今回のレビュー全体について。",
        goBack: "戻る",
      },
      shortcuts: {
        title: "キーボードショートカット",
        buttonTitle: "キーボードショートカット（?）",
        note: "これらのキーはレビュー中どこでも使えます（テキスト入力中を除く）。",
      },
      submit: {
        skipped: (saved, count) =>
          `${saved ? "レビューは保存されました" : "レビューは保存されていません"}。${count} 件の対象を確定できませんでした：`,
      },
    },
    reel: {
      labels: {
        shot: (shotId) => `ショット ${shotId}`,
        shotWithDetail: (shotId, detail) => `ショット ${shotId}：${detail}`,
        soundtrack: "サウンドトラック",
        overlay: "オーバーレイ",
        thumbnail: "サムネイル",
      },
      badges: {
        pending: "保留中",
        notReady: "未生成",
        changed: "変更あり",
        aside: "アサイド",
        coverage: "カバレッジ",
        coverageTitle: "最初のパネルから始まり、モデルが途中でカットを切り替える 1 本のテイク",
      },
      standIn: {
        label: {
          generating: "Animatic：生成中",
          stale: "Animatic：古い",
          missing: "Animatic：未作成",
        },
        title: {
          generating:
            "Animatic で代用中：このショットの映像はまだ生成中のため、ここで承認できるものはありません",
          stale:
            "Animatic で代用中：このショットの映像は変更前の入力から作られており、作り直しを待っているため、ここで承認できるものはありません",
          missing:
            "Animatic で代用中：このショットの映像はまだ作られていないため、ここで承認できるものはありません",
        },
      },
      shortcuts: {
        playPause: "再生 / 一時停止",
        seek: "前後にシーク（長押しで滑らかにスクラブ）",
        previousNextShot: "前 / 次のショット",
        stepFrame: "1 フレームずつ移動",
        accept: "選択中のショット（またはサウンドトラック）を承認",
        addNote: "再生位置にメモを追加",
        nextUnreviewed: "次の未レビューのショットへ移動",
        fullscreen: "プレイヤーを全画面表示（Esc で解除）",
        zoom: "タイムラインを拡大 / 縮小",
        resetZoom: "タイムラインのズームをリセット",
      },
      submit: {
        reelNotCurrent:
          "選択したテイクがまだリールに読み込まれていません。読み込みを待つか、失敗した場合はテイクを選び直してください。",
        nothingToSubmit:
          "まだ送信するものがありません。何かを承認するか、メモを残すか、上に全体コメントを書いてください。",
      },
      verdict: {
        everything: "すべてのショットと音声",
        soundtrack: "サウンドトラック",
        overlay: "オーバーレイ",
        thumbnail: "サムネイル",
        shot: (shotId) => `ショット ${shotId}`,
      },
      player: {
        compositionTitle: "コンポジションのプレビュー",
        loadingComposition: "コンポジションを読み込み中…",
        thumbnailAlt: "動画のサムネイル",
        backToStart: "先頭に戻る",
        previousFrame: "前のフレーム",
        previousFrameKey: "前のフレーム（,）",
        nextFrame: "次のフレーム",
        nextFrameKey: "次のフレーム（.）",
        play: "再生",
        playKey: "再生（Space）",
        pause: "一時停止",
        pauseKey: "一時停止（Space）",
        loopCycle: "ループを切り替え：オフ → 動画全体 → 現在のショット",
        loop: {
          off: "ループ：オフ",
          all: "ループ：動画全体",
          shot: "ループ：現在のショット",
        },
        loopShort: {
          all: "全体",
          shot: "ショット",
        },
        playbackSpeed: "再生速度",
        notes: "メモ",
        notesTitle: "このショットのメモをフレーム上に表示",
        fullscreen: "全画面表示",
        fullscreenTitle:
          "ウィンドウいっぱいに表示します。フレームが大きくなり、メモとショットは横に残ります（F）",
        leaveFullscreen: "全画面表示を解除",
        leaveFullscreenTitle: "全画面表示を解除（F または Esc）",
      },
      cards: {
        thumbnailFrame: (shotId, time) => `ショット ${shotId} の ${time}`,
        thumbnailReview: "サムネイルをレビュー：メモ、テイク、承認",
        thumbnailStop: "クリックでサムネイルのレビューを終了",
        thumbnailAccept: "動画のサムネイルを承認",
        thumbnailSwitched: (addresses) =>
          `静止画は ${addresses.join("、")} の別のテイクを表示しています。承認すると選択中のテイクが採用され、静止画はそこから作り直されます。`,
        soundtrackReview: "サウンドトラックをレビュー：メモと承認",
        soundtrackStop: "クリックでサウンドトラックのレビューを終了",
        soundtrackAccept: "動画のサウンドトラックを承認",
        overlayReview: "すべてのショットの承認後に変更されたオーバーレイをレビュー",
        overlayStop: "クリックでオーバーレイのレビューを終了",
        overlayAccept: "動画全体にかかるオーバーレイを承認",
      },
      shotList: {
        title: "ショット",
        acceptedOf: (accepted, total) => `${total} 件中 ${accepted} 件を承認済み`,
        progressLabel: "承認済みのショット",
        empty: "レビューが必要なショットはありません。",
        jump: "このショットへ移動",
        accept: "このショットを承認",
        asideNotBoarded: "アサイドは Animatic では描きません。映像ができる Video で承認します",
        undeveloped: "未着手のショットには承認するものがありません。先に作り込んでください",
        trackNotGenerated:
          "このショットが再生するトラックがまだ生成されていません。先に生成してください",
      },
      timeline: {
        promptAndInputs: (assetName) => `${assetName}：プロンプトと入力`,
        openTakes: (assetName) => `${assetName}：テイクを開く`,
        notGenerated: (assetName) => `${assetName}：未生成`,
        tracks: {
          shot: "ショット",
          video: "動画",
          image: "画像",
          audio: "音声",
        },
        zoomOutKey: "縮小（-）",
        zoomInKey: "拡大（+）",
        fitKey: "幅に合わせる（=）",
      },
      frame: {
        enlarge: "拡大",
        takeList: "テイク一覧",
        promptAndInputs: "プロンプトと入力",
      },
      song: {
        linesPlaced: (placed, total) => `${total} 行中 ${placed} 行を配置済み`,
        unplaced: (count) => ` · 未配置 ${count} 行`,
        changed: (count) => ` · 変更 ${count} 行`,
        open: "曲を開く",
        reading: (at, tempo, beatsPerBar, barOneAt, setByHand) =>
          `${at ? `${at.bar} 小節目 · ${at.beat} 拍目` : "1 小節目より前"} · ${tempo} · ${beatsPerBar} 拍/小節${
            barOneAt === null ? "" : ` · 1 小節目は ${barOneAt}${setByHand ? "（手動で設定）" : ""}`
          }`,
        hint: "各行の ⠿ をドラッグして歌われる位置に置き、両端を最初と最後の単語に合わせてください。行をクリックすると再生します。",
        reset: "リセット",
        resetTitle: "このレビューでこのテイクの行に加えた変更をすべて元に戻す",
        tracks: {
          bar: "小節",
          vocal: "ボーカル",
          lyrics: "歌詞",
        },
        noVocal: "ボーカルを分離できませんでした",
        gripTitle: "行が歌われる位置までドラッグ",
        undoChange: "この変更を元に戻す",
        leaveToKonte: "この行の位置を konte の自動判定に戻す",
        notPlaced: "未配置",
        notPlacedDrag: "未配置。歌詞トラック上の歌われる位置にドラッグしてください",
      },
    },
    assets: {
      status: {
        none: "保留中",
        accepted: "承認済み",
        stale: "古い",
        changed: "変更あり",
      },
      variant: {
        badge: {
          accepted: "承認済み",
          stale: "古い",
          dismissed: "却下済み",
          patched: "パッチ済み",
          new: "新規",
          before: "パッチ前",
        },
        tileDismissed: "不採用",
        takes: "テイク",
        takeCount: (n) => `${n} テイク`,
        takeTotal: (n) => `${n} テイク`,
        newCount: (n) => `新規 ${n}`,
        undecidedTitle: "まだ承認も却下もしていません",
        acceptedTitle: "承認済み",
        galleryTitle: (label, n) => `${label} · ${n} テイク`,
        backToGallery: "ギャラリーに戻る",
        scrollTabsLeft: "タブを左にスクロール",
        scrollTabsRight: "タブを右にスクロール",
        open: (variantId) => `${variantId} を開く`,
        copyId: (variantId) => `${variantId} をコピー`,
        copied: "コピー済み",
        before: "パッチ前",
        showBefore: (variantId) => `${variantId}（パッチ前）を表示`,
        showingBefore: (variantId) => `${variantId}（パッチ前）を表示中`,
        infoTitle: "このテイクの元になったプロンプトと入力",
        info: "アセット情報",
        use: "使用",
        useThis: "これを使用",
        using: "使用中",
        useId: (variantId) => `${variantId} を使用`,
        alreadyUsing: (variantId) => `${variantId} を使用中`,
      },
      info: {
        promptKind: {
          prompt: "プロンプト",
          negative: "ネガティブ",
          spoken: "セリフ",
        },
        copy: "コピー",
        copied: "コピー済み",
        copyTitle: "クリップボードにコピー",
        showLess: "折りたたむ",
        showAll: (chars) => `すべて表示（${chars} 文字）`,
        enlarge: (address) => `${address} を拡大`,
        deterministic: "決定的",
        deterministicTitle: "同じ入力からは同じ結果になります。リロールはできません",
        inputs: "入力",
        noInputs: "このアセットには入力がありません。",
        backToInfo: "アセット情報に戻る",
        patchHeading: <T>(file: T): (string | T)[] => ["パッチ ", file],
        sourceHeading: <T>(variantId: T): (string | T)[] => ["元のテイク ", variantId],
        stepsGone: "このテイクを生成したチェーンのステップは、もう記録に残っていません。",
        sourceUnrecorded: "元のテイクには定義が記録されていません。",
      },
      target: {
        feedback: "フィードバック",
        emptyPinnable:
          "このショットにはまだメモがありません。下から追加するか、フレームをクリックしてピン留めしてください。",
        emptySpanning: (subject) =>
          `${subject ?? "サウンドトラック"} にはまだメモがありません。該当する時点で下から追加してください。`,
        pinPlaceholder: (timecode) => `このピンの位置で見えるものを書いてください（${timecode}）…`,
        notePlaceholder: (timecode) => `${timecode} にメモを追加…`,
      },
      keepOrRegenerate: {
        title: "維持するか再生成するか",
        note: (origins, total) =>
          `${
            origins.length <= 3 ? list(origins) : `${origins.length} 件の対象`
          } を承認すると、承認済みの対象 ${total} 件の元になったテイクが置き換わります。「維持」は対象をそのままにします。「再生成」はこのレビューの後に新しいテイクから作り直し、現在のテイクはギャラリーに残ります。`,
        keptNote: (regenerated) =>
          `新しい ${list(regenerated)} が承認されたら、もう一度確認します。`,
        regeneratedNote: (follows, across) =>
          [
            ...(follows.length > 0 ? [`これを元に作られた ${list(follows)} も再生成します。`] : []),
            ...(across.length > 0 ? [`新しい ${list(across)} が承認された後に作られます。`] : []),
          ].join(""),
        rowChoice: (label) => `${label}：維持するか再生成するか`,
        keep: "維持",
        regenerate: "再生成",
        keepAll: "すべて維持",
        regenerateAll: "すべて再生成",
        everythingKept: "すべて維持します。",
        toRegenerate: (n, total) => `${total} 件中 ${n} 件を再生成します。`,
        acceptOne: (origin) => `${origin} を承認`,
        unitInStage: (label, stage) => `${label}（${stage}）`,
      },
      regenerateBadge: {
        label: "再生成",
        followsTitle: (label, variants) =>
          `再生成される ${label} から作られているため、これも一緒に再生成されます${takeNames(variants)}。これも維持するには ${label} を維持してください。クリックで ${label} へ移動`,
        originTitle: (origin, variants) =>
          `${origin} が変更されたため、このレビューの後に再生成されます${takeNames(variants)}。クリックで維持に変更`,
      },
      reference: {
        shortcuts: {
          previousNext: "前 / 次のアセット",
          accept: "選択中のアセットを承認 / 承認を取り消し",
          nextUnreviewed: "次の未レビューのアセットへ移動",
        },
        nextTitle: "まだ承認していない次のアセットへ移動（N）",
        acceptAllWhat: "レビュー対象のすべてのアセット",
        submitHint:
          "まだ送信するものがありません。アセットを承認するか、メモを残すか、上に全体コメントを書いてください。",
        submitHintNoAccept:
          "ここには承認の対象になるアセットがありません。メモを残すか、上に全体コメントを書いてください。",
        index: "Reference の目次",
        review: "レビュー",
        progress: (accepted, total) => `${accepted}/${total} 承認済み`,
        acceptGroupTitle: (name) => `${name} のアセットをすべて承認`,
        noMedia: "メディアなし",
        toReview: (n) => `未レビュー ${n} 件`,
        lines: "セリフ",
        moreLines: (n) => `ほか ${n} 件`,
        emptyHintImage:
          "このアセットにはまだメモがありません。下から追加するか、フレームをクリックしてピン留めしてください。",
        emptyHint: "このアセットにはまだメモがありません。下から追加してください。",
        acceptTake: "このテイクを承認",
        unplacedLyrics: (n) =>
          `歌詞の ${n} 行が未配置です。曲を開いて、歌詞トラックにドラッグしてください`,
        section: {
          cast: "キャスト",
          props: "小道具",
          places: "ロケーション",
          sound: "音",
          materials: "素材",
        },
        groupKind: {
          character: "キャラクター",
          narrator: "ナレーター",
          prop: "小道具",
          location: "ロケーション",
          song: "曲",
          material: "素材",
        },
        member: {
          look: "ルック",
          voice: "声",
          master: "マスター",
          view: (view) => `ビュー：${view}`,
        },
        rowLabel: (group, member) => `${group}：${member}`,
      },
    },
    direction: {
      intlLocale: "ja",
      notes: "メモ",
      subject: "Direction",
      wholePiece: "作品全体",
      narrator: "ナレーター",
      aimingFor: "狙い",
      sections: {
        brief: "ブリーフ",
        policy: "ポリシー",
        lyrics: "歌詞",
        characters: "キャラクター",
        props: "小道具",
        locations: "ロケーションとセットアップ",
        shots: "流れとショット",
        waivers: "作者があえて破ったルール",
        source: "原作",
      },
      shortcuts: {
        stepShot: "次 / 前のショット",
        stepStop: "次 / 前のレビュー箇所",
        toggleAccept: "Direction を承認 / 承認を取り消し",
        closePanel: "サイドパネルを閉じる",
      },
      page: {
        nextTitle: "承認後に変更された箇所か、引き継ぎメモのある箇所のうち、次のものへ移動（N）",
        submittedTitle: "Direction のレビューを送信しました",
        submitHint:
          "まだ送信するものがありません。Direction を承認するか、メモを残すか、上に全体コメントを書いてください。",
        resetDiscards: "承認のチェックとすべてのメモの下書き",
        waiversLede:
          "いずれもチェッカーが指摘し、作者が理由を添えて押し切ったものです。これらが生成を止めることはありません。下の主張に納得できない場合は、メモで伝えてください。",
        lyricsCut: "承認した歌詞は削除されました。この作品には、もう歌詞がありません。",
        waiversCut:
          "承認した免除は取り下げられました。作者がチェッカーの指摘を押し切っている箇所は、もうありません。",
        trimmed: "ここで承認したものの一部が、その後削除されました。",
      },
      marks: {
        changed: "変更あり",
        new: "新規",
      },
      map: {
        title: "ペース",
        total: (count, time) => `${count} ショット · ${time}`,
        functions: {
          ground: "導入",
          build: "盛り上げ",
          turn: "転換",
          payoff: "見せ場",
          settle: "結び",
        },
        arc: "構成",
        acts: "幕",
        shots: "ショット",
        beats: (count) => `${count} 拍`,
      },
      brief: {
        field: "項目",
        value: "値",
        fields: {
          logline: "ログライン",
          hook: "フック",
          audience: "対象視聴者",
          tone: "トーン",
          look: "ルック",
          outOfScope: "対象外",
          tolerances: "許容範囲",
          references: "参考作品",
          source: "原作",
        },
        empty: {
          outOfScope: "除外なし",
          tolerances: "許容なし",
        },
        take: "取り入れる",
        avoid: "避ける",
        keep: "残す",
        keepGloss: "画面で必ず伝わるようにする",
        drop: "省く",
        dropGloss: "作品には入れない",
      },
      lyrics: {
        singers: "歌い手",
        lines: "行",
        sungBy: (singers) => `歌い手：${singers}`,
      },
      policy: {
        field: "項目",
        value: "値",
        fields: {
          format: "フォーマット",
          lang: "言語",
          fonts: "フォント",
          song: "曲",
        },
        noFonts: "なし",
        noFontsGloss: "文字は、レンダリングするマシンのフォントで表示されます",
        fontsGloss: "この順で、文字ごとに使えるフォントを選びます",
        songGloss: "作品はこの曲に合わせて編集し、すべてのショットの長さは曲の拍で数えます",
      },
      waivers: {
        flagged: "指摘された内容",
        argument: "作者の主張",
      },
      peek: {
        kinds: {
          flow: "流れ",
          character: "キャラクター",
          narrator: "ナレーター",
          prop: "小道具",
          location: "ロケーション",
          setup: "セットアップ",
        },
        closePanel: "パネルを閉じる",
        closeTitle: "閉じる（Esc）",
        shots: "ショット数",
        runs: "長さ",
        acts: "幕",
        voice: "声",
        landmarks: "ランドマーク",
        views: "ビュー",
        nothingDeclared: "なし",
        setups: "セットアップ",
        size: "サイズ",
        place: "ロケーション",
        holds: "写るもの",
        within: "外側のセットアップ",
        withinRoot: "なし（最も広い）",
        view: "ビュー",
        inShots: (count) => `${count} ショットに登場`,
      },
      rail: {
        label: "Direction の目次",
        flow: "流れ",
        wholePieceMeta: (count, time) => `${count} ショット${time === null ? "" : ` · ${time}`}`,
        cast: "キャスト",
        castCut: "承認したキャストは削除されました。",
        props: "小道具",
        propsCut: "承認した小道具は削除されました。",
        places: "ロケーション",
        placesCut: "承認したロケーションとセットアップは削除されました。",
        entryTrimmed: "承認した項目が、その後削除されました。",
        strays: "ロケーションが未宣言のセットアップ",
        more: "その他",
        review: "レビュー",
        toggleShots: (shown, id) => `${id} のショットを${shown ? "隠す" : "表示"}`,
        toggleSetups: (shown, name) => `${name} のセットアップを${shown ? "隠す" : "表示"}`,
        hintPeek: "ページの横に開きます",
        hintJump: "その位置へ移動します",
        cut: "削除",
      },
      script: {
        joins: {
          continuous: "連続",
          "jump-back": "時間が戻る",
          "jump-forward": "時間が進む",
        },
        stagingOf: (shotId) => `ショット ${shotId} の演出`,
        telop: "テロップ",
        cutin: "カットイン",
        cutinWith: (join) => `カットイン · ${join}`,
        does: "役割",
        where: "場所",
        coverage: "カバレッジ · モデルはこのフレームの後でカットを切り替えます",
        join: "つなぎ",
        continuousJoin: "前のショットから続く",
        lineup: "並び（左→右）",
        passing: (names) => ["通り過ぎる：", names],
        props: "小道具",
        cutinProps: (names) => ["小道具：", names],
        shiftsTo: "変化後",
        bars: (count) => `${count} 小節`,
      },
    },
  },
  pin: {
    title: "konte review",
    prompt: "このリンクと一緒に受け取った PIN を入力してください",
    open: "レビューを開く",
    wrongPin: (left) => `PIN が違います。あと ${left} 回試せます`,
    notThisForm: "このフォームからの送信ではありません",
    lockedTitle: "PIN の間違いが多すぎます",
    lockedBody: (command) => [
      "このレビューはネットワークからのアクセスを閉じました。",
      command,
      " を再起動してください。",
    ],
  },
  settings: {
    title: "konte settings",
    language: "言語",
    tabs: {
      config: "Config",
      credentials: "Credentials",
    },
    session: {
      closedTitle: "設定を閉じました",
      closedBody: "このタブは閉じてかまいません。",
      unreachableTitle: "設定から応答がありません",
      unreachableBody: "このページを再読み込みして、もう一度試してください。",
      expiredTitle: "設定のリンクは期限切れです",
      expiredBody: (command) => [
        "このリンクは使用済みか、別の実行のものです。",
        command,
        " をもう一度実行して、新しいリンクを開いてください。",
      ],
    },
    saving: "保存中…",
    saveAndClose: "保存して閉じる",
    savedTo: (file) => `${file} に保存しました`,
    name: "名前",
    value: "値",
    remove: "削除",
    config: {
      save: "Config を保存",
      wholeNumber: (label) => `${label}は整数で入力してください`,
      atLeast: (label, min) => `${label}は ${min} 以上で入力してください`,
      headerNeedsName: "ヘッダーには名前が必要です",
      headerSetTwice: (name) =>
        `"${name}" が 2 回設定されています（ヘッダー名では大文字と小文字を区別しません）`,
      layer: {
        names: {
          shared: "共有",
          local: "このマシン",
        },
        notes: {
          shared: "リポジトリを通じて、一緒に作業する全員と共有される設定です。",
          local:
            "このマシンだけの設定です。リポジトリでは共有されません。ここで編集した欄は共有の値を上書きします。空にすると未設定になります。",
        },
        badge: "このマシン",
        badgeUnset: "このマシン: 未設定",
        reset: "共有に戻す",
        saved: {
          shared: "共有の設定を保存しました",
          local: "このマシンの設定を保存しました",
        },
        otherUnsaved: (layer) =>
          `保存しました。「${layer}」に未保存の変更が残っています。切り替えて保存してください。`,
        overridden: "このマシンでは上書きされています。",
      },
      ggen: {
        note: "ggen の各モデルをどこで動かすかを決めます。何も設定しなければ、すべてこのマシンで動きます。",
        routes: "実行先",
        fallback: "指定のないモデルの実行先 (*)",
        auto: "自動",
        autoRule:
          "ggen.url があれば ggen serve、なければ ggen.runpod があれば Runpod、どちらもなければこのマシンです。",
        targets: {
          local: "このマシン",
          url: "ggen serve",
          runpod: "Runpod",
        },
        perModel: "モデルごとの指定",
        perModelNote: "ここに挙げたモデルは、行で選んだ実行先で動きます。",
        model: "モデル",
        target: "実行先",
        chooseTarget: "実行先を選ぶ",
        addModel: "モデルを追加",
        routeNeedsModel: "モデルごとの指定の行には、モデルが必要です",
        routeNeedsTarget: (model) => `${model} の実行先を選んでください`,
        routeSetTwice: (model) => `${model} が 2 回指定されています`,
        needsUrl: "ggen serve を選んでいます。URL を入力してください",
        needsRunpod: "Runpod を選んでいます。GPU を追加してください",
        keyState: {
          set: "設定済み",
          fromEnvironment: "環境変数で設定済み",
          unset: "未設定",
        },
        keyNote: "Credentials で設定します。",
        serve: {
          title: "ggen serve",
          note: "ネットワーク越しに使う ggen サーバーです。",
          url: "URL",
        },
        runpod: {
          title: "Runpod",
          note: "konte があなたの Runpod アカウントで Pod を起動します。動いている時間の分だけ、そのアカウントに課金されます。",
          gpus: "GPU",
          gpusNote: "配置できるものが見つかるまで、上から順に試します。",
          addGpu: "GPU を追加",
          moveUp: "上へ",
          moveDown: "下へ",
          name: "Pod 名",
          namePlaceholder: "このワークスペース固有の名前",
          nameNote: "同じ名前のセッションは、すべて Pod ggen-<名前> を使い回します。",
          nameInvalid: "Pod 名は a-z、0-9、- を 1〜32 文字で入力してください",
          containerDisk: "コンテナディスク（GB）",
          containerDiskNote: "モデルの重みを置く領域です。",
          unusedTimeout: "未使用で停止するまで（秒）",
          unusedTimeoutNote: "どのセッションも使わなくなってから、Pod を残しておく時間です。",
          needsGpu: "Runpod には GPU が必要です",
        },
        local: {
          title: "このマシン",
          backend: "バックエンド",
          backendAuto: (picked) => (picked ? `auto（${picked}）` : "auto"),
          device: "デバイス",
          deviceUnlisted:
            "ggen がまだインストールされていないため、デバイスの一覧を出せません。ggen devices が示す番号を入力してください。",
          modelDir: "モデルの置き場所",
        },
        components: {
          title: "重みの差し替え（ggen.components）",
          note: "読み取り専用です。設定ファイルの ggen.components で編集します。",
          lora: "LoRA",
        },
      },
      comfy: {
        note: "サーバー URL を設定すると、comfy のアダプターを comfyui に振り分けられるようになります。Comfy API（Comfy Cloud と自前のデプロイ）は、Credentials の COMFY_API_KEY を設定すると有効になります。どのアダプターをどこへ送るかは、設定の comfy.adapters で決まります。",
        serverUrl: "サーバー URL",
        headers: "リクエストヘッダー",
        headersNote: (placeholder) => [
          "このサーバーへのすべてのリクエストに付けます。手前に認証を置いた ComfyUI 向けです。値は ",
          placeholder,
          " の形で書き、変数は Credentials で設定してください。",
        ],
        headerValuePlaceholder: "値、または ${VAR}",
        addHeader: "ヘッダーを追加",
        autoInstallModels: "不足しているモデルを自動でインストールする",
        autoInstallNodes: "不足しているカスタムノードを自動でインストールする",
        autoReboot: "カスタムノードのインストール後に ComfyUI を再起動する",
        autoRebootNote: "新しくインストールしたカスタムノードは、再起動するまで読み込まれません。",
        unreachableTimeout: "接続待ちのタイムアウト",
        unreachableTimeoutLabel: "接続待ちのタイムアウト（分）",
        unreachableTimeoutNote:
          "ComfyUI に接続できないとき、ジョブが接続を試し続ける時間です。0 にすると無期限に待ちます。リモートのサーバーには向いていますが、ローカルのサーバーには向きません。",
      },
      local: {
        title: "ローカルツール",
        note: "空欄にすると、konte が .konte/tools/ で管理する ffmpeg / ffprobe を使います。",
        ffmpegPath: "ffmpeg のパス",
        ffprobePath: "ffprobe のパス",
      },
      preview: {
        title: "プレビューへのアクセス",
        note: "このマシン以外からのアクセスには、すべて 4 桁の PIN が必要です。PIN はプレビューの起動時に表示されます。",
        host: "バインドアドレス",
        hostNote:
          "0.0.0.0 にするとローカルネットワークからも接続できるようになり、スマートフォンでプレビューを開けます。このマシンのプライベートアドレスも、あわせて許可されます。",
        allowedHosts: "許可するホスト",
        allowedHostsNote:
          "上記に加えて許可するホスト名を、カンマ区切りで書きます。サーバーの手前に自分でプロキシを置く場合に使います。プロキシは元の Host ヘッダーをそのまま渡す必要があります。トンネルは自分のホスト名で接続してくるので、ここに書く必要はありません。* はドットで区切った 1 区間を表し、* だけを書くとすべてのホスト名を許可します。",
      },
    },
    credentials: {
      save: "Credentials を保存",
      intro:
        "保存した値はここには表示されず、設定済みかどうかだけが分かります。konte は実行のたびに、これらを環境変数として読み込みます。自分で export した環境変数があれば、常にそちらが優先されます。",
      state: {
        cleared: "削除予定",
        fromEnvironment: "環境変数で設定済み",
        set: "設定済み",
        unset: "未設定",
      },
      replaceValue: "値を置き換える",
      keepPlaceholder: "••••••••（空欄なら変更しません）",
      environmentWins: "同じ名前の環境変数が設定されていて、保存した値より優先されます。",
      removeStored: "保存した値を削除",
      backends: "バックエンドとモデルホスト",
      otherKeys: "その他のキー",
      otherKeysNote:
        "konte が標準では扱わない、このワークスペース独自のキーです。アダプターが使う ${VAR} などが該当します。",
      addKey: "キーを追加",
      addKeyNote: "自作のアダプターでは、モデル URL の ${VAR} に好きな変数名を使えます。",
      invalidKey: (key) =>
        `"${key}" は環境変数名として使えません。使えるのは英数字とアンダースコアだけで、数字からは始められません。`,
      known: {
        RUNPOD_API_KEY: {
          label: "Runpod の API キー",
          help: "konte が Runpod の GPU を借りて生成するときに使います。借りている時間の分だけ、Runpod のアカウントに課金されます。",
        },
        FAL_KEY: {
          label: "fal.ai の API キー",
          help: "fal.ai でのすべての生成の認証に使います。",
        },
        COMFY_API_KEY: {
          label: "Comfy API のキー",
          help: "konte が Comfy Cloud や、自分で用意した Comfy API のデプロイで生成するときに使います。",
        },
        HF_TOKEN: {
          label: "HuggingFace のアクセストークン",
          help: "非公開のモデルや、先にライセンスへの同意が必要な HuggingFace のモデルを使うときだけ必要です。",
        },
        GGEN_API_KEY: {
          label: "ggen サーバーのキー",
          help: "キー付きで起動された ggen サーバーで生成するときだけ必要です。このマシンで生成するなら不要です。",
        },
        COMFYUI_TOKEN: {
          label: "ComfyUI サーバーの認証情報",
          help: "ログインが必要な ComfyUI サーバー（借りた GPU サーバーや、プロキシの奥にあるものなど）を使うときだけ必要です。",
        },
        CIVITAI_TOKEN: {
          label: "Civitai の API トークン",
          help: "Civitai からモデルをダウンロードするときに使います。",
        },
      },
    },
  },
};
