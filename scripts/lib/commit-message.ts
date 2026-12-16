export type CommitMessageOptions = {
  /** `package.json`'s version at the commit — the one a release subject has to name. */
  version?: string;
  /** The version before the commit; moving it makes the commit a release. */
  previousVersion?: string;
};

const SUBJECT_MAX = 72;

const RELEASE_MARK = "🎬";
const RELEASE = /^🎬 Cut v(\S+)$/u;
// Written by git, and gone once the branch is squashed.
const GIT_AUTHORED = /^(?:fixup|squash|amend)! |^Merge /;
const REVERT = /^Revert "/;
// What GitHub appends to a squash-merged subject.
const PR_SUFFIX = / \(#\d+\)$/;
const TYPE_PREFIX = /^[A-Za-z]+(?:\([^)]*\))?!?: /;
const EMOJI = /\p{Extended_Pictographic}/u;
const ATTRIBUTION = /^(?:co-authored-by:|claude-session:|generated[- ](?:by|with)\b)/i;
const SESSION_LINK = /claude\.ai\/code\/session_\w/i;
const SCISSORS = /^# -+ >8 -+$/;

/** A `commit-msg` file as git hands it to the hook, minus what git itself drops. */
export function stripGitComments(message: string): string {
  const lines = message.split("\n");
  const scissors = lines.findIndex((line) => SCISSORS.test(line));
  return (scissors === -1 ? lines : lines.slice(0, scissors))
    .filter((line) => !line.startsWith("#"))
    .join("\n");
}

export function checkCommitMessage(message: string, options: CommitMessageOptions = {}): string[] {
  const lines = message
    .replace(/\r\n?/g, "\n")
    .trim()
    .split("\n")
    .map((line) => line.trimEnd());
  const subject = (lines[0] ?? "").replace(PR_SUFFIX, "");
  const body = lines.slice(1);

  if (subject === "") return ["the subject is empty"];
  if (GIT_AUTHORED.test(subject)) return [];
  const moves =
    options.version !== undefined &&
    options.previousVersion !== undefined &&
    options.version !== options.previousVersion;
  if (subject.startsWith(RELEASE_MARK)) return checkRelease(subject, body, options, moves);
  if (moves) {
    return [
      `package.json moves to v${options.version} — the subject is "${RELEASE_MARK} Cut v${options.version}", with no body`,
    ];
  }

  const errors: string[] = [];
  const length = [...subject].length;
  if (length > SUBJECT_MAX && !REVERT.test(subject)) {
    errors.push(`the subject is ${length} characters — at most ${SUBJECT_MAX}`);
  }
  if (TYPE_PREFIX.test(subject)) {
    errors.push(`the subject has a type prefix — drop "${TYPE_PREFIX.exec(subject)![0]}"`);
  } else if (!/^[A-Z]/.test(subject)) {
    errors.push("the subject starts lowercase — capitalize its first word");
  }
  if (subject.endsWith(".")) errors.push("the subject ends with a period");
  if (EMOJI.test(subject)) errors.push(`the subject has an emoji — only a release commit has one`);

  if (body.length > 0 && body[0] !== "") {
    errors.push("line 2 is not blank — separate the subject from the body");
  }
  body.forEach((line, index) => {
    if (ATTRIBUTION.test(line))
      errors.push(`line ${index + 2} is an attribution trailer — remove it`);
    else if (SESSION_LINK.test(line))
      errors.push(`line ${index + 2} links a Claude session — remove it`);
  });
  return errors;
}

function checkRelease(
  subject: string,
  body: string[],
  options: CommitMessageOptions,
  moves: boolean,
): string[] {
  const errors: string[] = [];
  if (options.previousVersion !== undefined && !moves) {
    errors.push("a release commit moves package.json's version");
  }
  const version = RELEASE.exec(subject)?.[1];
  if (version === undefined) {
    errors.push(`a release subject is "${RELEASE_MARK} Cut v<version>"`);
  } else if (options.version !== undefined && version !== options.version) {
    errors.push(`the subject names v${version}, package.json is at v${options.version}`);
  }
  if (body.some((line) => line !== "")) errors.push("a release commit has no body");
  return errors;
}
