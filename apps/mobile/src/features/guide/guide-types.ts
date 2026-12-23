import type { Locale } from '@mera-braj/i18n';
import type { ArtworkKey } from '@/theme/artwork-keys';

/**
 * One step of a tour. A step either only explains (`info`) or asks the person to touch the highlighted control (`tap`).
 *
 * Safety rule: a `tap` step may only point at a control that OPENS something (a screen, a sheet, a tab). It must never be a control
 * that sends, saves, pays, deletes or changes an account. That is why `safe` has exactly one allowed value, and a test checks it.
 */
export interface GuideStep {
  /** Unique within the tour; also the key of this step's text in the tour's copy. */
  readonly id: string;
  /** Id of a `<TourTarget>` on the screen. Without one, the step is a centred card over the real screen. */
  readonly target?: string;
  /** Screen the step belongs on. If the person is elsewhere, the guide opens it first. */
  readonly route?: string;
  readonly kind: 'info' | 'tap';
  /** Required on `tap` steps: the touched control only navigates or opens something. */
  readonly safe?: 'navigation';
}

export interface GuideStepCopy {
  readonly title: string;
  readonly body: string;
}

/** All wording of one tour in one language. Every language must carry every step (a test enforces it). */
export interface GuideTourCopy {
  readonly title: string;
  /** One line shown in the Explore Brij list. */
  readonly summary: string;
  /** "What is this?" in a sentence or two. */
  readonly what: string;
  /** "Why is it useful?" in a sentence or two. */
  readonly why: string;
  readonly steps: Readonly<Record<string, GuideStepCopy>>;
}

export interface GuideTour {
  readonly id: string;
  /** Raise this when the feature changes in a way people should be shown again. Finished tours of an older version show as "Updated". */
  readonly version: number;
  /** App version that introduced the tour (display and ordering only). */
  readonly since: string;
  /** Screen the tour starts on. */
  readonly route: string;
  readonly art?: ArtworkKey;
  /** Order in Explore Brij. */
  readonly order: number;
  /** Tours of a module may be offered the first time its screen is opened. */
  readonly offerOnVisit?: boolean;
  readonly steps: readonly GuideStep[];
  readonly copy: Readonly<Record<Locale, GuideTourCopy>>;
}

export type TourStatus = 'new' | 'inProgress' | 'done' | 'skipped' | 'updated';

export interface TourProgress {
  readonly status: 'inProgress' | 'done' | 'skipped';
  /** Index of the step the person reached (0 is the "what and why" card). */
  readonly step: number;
  readonly version: number;
  readonly at: string;
}

/** Everything remembered about guidance. Stored as one small JSON value on the phone. */
export interface GuideState {
  readonly v: 1;
  readonly tours: Readonly<Record<string, TourProgress>>;
  /** How many times each module offer was waved away. */
  readonly offersDismissed: Readonly<Record<string, number>>;
  readonly lastPromptAt: string | null;
  /** The welcome screens were completed on this phone. */
  readonly welcomeAt: string | null;
  /** The person asked, on the welcome screens, to be shown around once they reach Home. */
  readonly pendingBasics: boolean;
}
