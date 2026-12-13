import { KonteError } from "../../../errors.js";
import { defineGGenAsset } from "../../ggen-asset.js";
import { promptReferenceTags } from "../../validators/index.js";

type Relation =
  | "fully preserved"
  | { partially: string }
  | { transfers: string }
  | { weakly: string };

type Subject = { definition: string; relation: Relation };

const SUBJECT = /<Subject (\d+)>/g;
const PICTURE = /<Picture \d+>/;

const subjectLabel = (subject: Subject, index: number): string => {
  const labels = [...subject.definition.matchAll(SUBJECT)].map((m) => Number(m[1]));
  if (labels.length !== 1 || labels[0] !== index + 1) {
    throw new KonteError(
      "INVALID_ADAPTER_INPUT",
      `subjects[${index}].definition names ${labels.length === 0 ? "no <Subject N>" : labels.map((n) => `<Subject ${n}>`).join(", ")} — it defines <Subject ${index + 1}> alone`,
    );
  }
  if (!PICTURE.test(subject.definition)) {
    throw new KonteError(
      "INVALID_ADAPTER_INPUT",
      `subjects[${index}].definition names no <Picture N> it comes from`,
    );
  }
  return `<Subject ${index + 1}>`;
};

const relationText = (label: string, relation: Relation): string => {
  if (relation === "fully preserved") return `${label} is fully preserved.`;
  if ("partially" in relation) return `${label} is partially preserved; ${relation.partially}`;
  if ("transfers" in relation) return `${label} supplies ${relation.transfers}`;
  return `${label} serves as a weak reference for ${relation.weakly}`;
};

export const ggenMinimaxH3ImageEdit = defineGGenAsset({
  operation: "minimax_h3_image/image.edit",
  description:
    "MiniMax H3 Image — a still edited from image1 with up to eight more reference images, drawn at 4MP or more; a plate, a plate cut from its parent's, or a view of a location, never a sheet. A shot's keyframes are ggenMinimaxH3R2i's.",
  allowedIn: ["reference", "view", "plate", "timeline", "thumbnail", "patch"],
  guide: "konte/guides/minimax-h3-image.md",
  inputs: {
    image1: {
      field: "inputs.images",
      type: "image",
      list: true,
      required: true,
      description: "the picture edited — the plate, or the take's previous frame",
    },
    image2: { field: "inputs.images", type: "image", list: true },
    image3: { field: "inputs.images", type: "image", list: true },
    image4: { field: "inputs.images", type: "image", list: true },
    image5: { field: "inputs.images", type: "image", list: true },
    image6: { field: "inputs.images", type: "image", list: true },
    image7: { field: "inputs.images", type: "image", list: true },
    image8: { field: "inputs.images", type: "image", list: true },
    image9: { field: "inputs.images", type: "image", list: true },
    prompt: {
      field: "inputs.prompt",
      type: "prompt",
      required: true,
      structure: {
        join: " ",
        fields: {
          references: {
            required: true,
            description:
              "subjects: one { definition, relation } per <Subject N>, numbered from 1; target: the overview after `The target image`",
            render: (r: { subjects: readonly [Subject, ...Subject[]]; target: string }) => {
              const labels = r.subjects.map(subjectLabel);
              return [
                ...r.subjects.map((s) => s.definition),
                `The target image ${r.target}`,
                ...r.subjects.map((s, i) => relationText(labels[i]!, s.relation)),
              ].join(" ");
            },
          },
          details: {
            required: true,
            description: "what changes and what is new, nothing a fully preserved subject keeps",
            render: (text: string) => text,
          },
          style: { render: (text: string) => text },
        },
      },
    },
    width: { field: "inputs.width", type: "width", default: 2048, grid: { step: 32 } },
    height: { field: "inputs.height", type: "height", default: 2048, grid: { step: 32 } },
    seed: { field: "params.seed", type: "seed" },
  },
  minPixels: 4_000_000,
  promptExemptions: [/\bno other (?:lettering|text)\b/i],
  validators: promptReferenceTags({
    tags: {
      Picture: [
        "image1",
        "image2",
        "image3",
        "image4",
        "image5",
        "image6",
        "image7",
        "image8",
        "image9",
      ],
      Video: [],
      Audio: [],
    },
  }),
});
