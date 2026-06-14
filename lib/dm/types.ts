// lib/dm/types.ts
// Shapes for Decision Making content as stored in Supabase (project "real").

export type DMFormat = "yes_no" | "mcq";

export type DMMcqOption = { letter: string; text: string };

export type DMPayload = {
  /** yes_no questions: the statements the candidate judges */
  conclusions?: string[];
  /** mcq questions: the selectable options */
  options?: DMMcqOption[];
  /** optional explicit prompt shown under the passage */
  prompt?: string;
};

export type DMQuestion = {
  id: string;
  type: string; // e.g. "Syllogism", "Logical puzzle", "Venn diagram"
  format: DMFormat;
  passage: string;
  payload: DMPayload;
  /** yes_no -> ("Yes"|"No")[] ; mcq -> letter string e.g. "A" */
  correct: ("Yes" | "No")[] | string;
  explanation: string;
};

export type DMMockSummary = {
  id: string;
  title: string;
  kind: "mini" | "full";
  timeLimitS: number;
  position: number;
  questionCount: number;
};

export type DMExam = {
  id: string;
  title: string;
  timeLimitS: number;
  questions: DMQuestion[];
};
