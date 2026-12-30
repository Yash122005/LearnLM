export type FlashcardDifficulty = "easy" | "medium" | "hard";
export type FlashcardCount = 5 | 10 | 15;

/**
 * Metadata for a saved flashcard deck in `public.flashcard_sets`.
 */
export interface FlashcardSet {
  id: string;
  notebookId: string;
  title: string;
  createdAt: string;
  cardCount?: number;
}

/**
 * One flashcard belonging to a `FlashcardSet`.
 */
export interface Flashcard {
  id: string;
  front: string;
  back: string;
  difficulty: FlashcardDifficulty;
  cardOrder: number;
}

export interface GenerateFlashcardsPayload {
  notebookId: string;
  cardCount: FlashcardCount;
  difficulty: FlashcardDifficulty;
  topic?: string;
}

export interface FlashcardDeckSession {
  deck: FlashcardSet;
  cards: Flashcard[];
}
