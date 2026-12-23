import type { TopicId } from '../data/topics';

const STORAGE_KEY = 'dancing-java:progress:v1';

export interface LearningProgress {
  completed: TopicId[];
  bookmarks: TopicId[];
  lastTopic: TopicId;
  wrongQuestions: string[];
  solvedQuestions: string[];
}

const DEFAULT_PROGRESS: LearningProgress = {
  completed: [],
  bookmarks: [],
  lastTopic: 'hashmap',
  wrongQuestions: [],
  solvedQuestions: [],
};

export function loadProgress(): LearningProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROGRESS;
    const parsed = JSON.parse(raw) as Partial<LearningProgress>;
    return {
      completed: Array.isArray(parsed.completed) ? parsed.completed : [],
      bookmarks: Array.isArray(parsed.bookmarks) ? parsed.bookmarks : [],
      lastTopic: typeof parsed.lastTopic === 'string' ? (parsed.lastTopic as TopicId) : 'hashmap',
      wrongQuestions: Array.isArray(parsed.wrongQuestions) ? parsed.wrongQuestions : [],
      solvedQuestions: Array.isArray(parsed.solvedQuestions) ? parsed.solvedQuestions : [],
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export function saveProgress(next: LearningProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or private-mode failures cleanly.
  }
}
