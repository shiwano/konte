import type {
  ReferenceAssetInfo,
  ReferenceGroupInfo,
  ReferenceGroupKind,
  ReferenceGroupMemberInfo,
} from "../../../core/types/review-state.js";
import { t } from "../../shared/locale.js";

const m = t.preview.assets.reference;

export interface ReferenceRowInfo {
  // Unique on the page: a sample cast twice is a row in each of its groups.
  key: string;
  group: ReferenceGroupInfo;
  member: ReferenceGroupMemberInfo;
  asset: ReferenceAssetInfo;
}

interface ReferenceSubject {
  group: ReferenceGroupInfo;
  rows: ReferenceRowInfo[];
}

export interface ReferenceSection {
  title: string;
  subjects: ReferenceSubject[];
}

const SECTIONS: Array<{ title: string; kinds: ReferenceGroupKind[] }> = [
  { title: m.section.cast, kinds: ["character", "narrator"] },
  { title: m.section.props, kinds: ["prop"] },
  { title: m.section.places, kinds: ["location"] },
  { title: m.section.sound, kinds: ["song"] },
  { title: m.section.materials, kinds: ["material"] },
];

export const GROUP_KIND_LABEL: Record<ReferenceGroupKind, string> = m.groupKind;

// The page's sections in review order, each subject with a row per asset it holds on the page.
export function referenceSections(
  groups: readonly ReferenceGroupInfo[],
  assets: readonly ReferenceAssetInfo[],
): ReferenceSection[] {
  const byAddress = new Map(assets.map((a) => [a.address, a]));
  return SECTIONS.flatMap(({ title, kinds }) => {
    const subjects = groups
      .filter((g) => kinds.includes(g.kind))
      .map((group) => ({
        group,
        rows: group.members.flatMap((member) => {
          const asset = byAddress.get(member.address);
          return asset ? [{ key: `${group.id}|${member.address}`, group, member, asset }] : [];
        }),
      }))
      .filter((s) => s.rows.length > 0);
    return subjects.length > 0 ? [{ title, subjects }] : [];
  });
}

// What a row is inside its subject, or null where the subject's name already says it.
export function referenceMemberLabel(member: ReferenceGroupMemberInfo): string | null {
  switch (member.role) {
    case "look":
      return m.member.look;
    case "voice":
      return m.member.voice;
    case "master":
      return m.member.master;
    case "view":
      return m.member.view(member.view ?? "");
    default:
      return null;
  }
}

// An asset by its subject, as the submit dialog names it.
export function referenceRowLabel(row: ReferenceRowInfo): string {
  const label = referenceMemberLabel(row.member);
  if (row.group.kind === "material" || label === null) return row.asset.assetName;
  return row.group.members.length > 1 ? m.rowLabel(row.group.name, label) : row.group.name;
}
