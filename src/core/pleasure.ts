/**
 * The emotional reward a video aims for. Every node names one, root and child alike.
 */
export type Pleasure =
  | "cute"
  | "funny"
  | "cool"
  | "beautiful"
  | "scary"
  | "satisfying"
  | "surprising"
  | "emotional"
  | "mysterious"
  | "awe";

export const PLEASURE_GLOSS: Record<Pleasure, string> = {
  cute: "warmth and affection for the subject",
  funny: "laughter",
  cool: "admiration for style and competence",
  beautiful: "pleasure taken in the image itself",
  scary: "fear, and the tension before it",
  satisfying: "the click of something coming together properly",
  surprising: "the jolt of the unexpected",
  emotional: "being moved — tenderness, or tears",
  mysterious: "the pull of what is withheld",
  awe: "smallness in the face of something vast",
};
