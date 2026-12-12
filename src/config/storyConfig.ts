export interface SceneStory {
  readonly metaLabel: string;
  readonly counterValue: string;
  readonly line1: string;
  readonly line2Prefix: string;
  readonly line2Accent: string;
  readonly accentColor: string;
  readonly calloutLine1: string;
  readonly calloutLine2: string;
}

export interface StoryConfig {
  readonly heroTop: string;
  readonly heroTitle: string;
  readonly heroSubtitle: string;
  readonly counterLabel: string;
  readonly outroLine1: string;
  readonly outroLine2: string;
  readonly scenes: readonly [SceneStory, SceneStory, SceneStory];
}

export const DEFAULT_STORY: StoryConfig = {
  heroTop: 'YOUR LIFE AS',
  heroTitle: 'UNIT-09',
  heroSubtitle: 'THE SIGNAL KEEPER · SECTOR 04',
  counterLabel: 'SIGNALS',
  outroLine1: 'Which life would you',
  outroLine2: 'live next?',
  scenes: [
    {
      metaLabel: '1984 · NORTH REEF',
      counterValue: '0',
      line1: 'Every night you guard the beam.',
      line2Prefix: 'Tonight it answers ',
      line2Accent: 'back.',
      accentColor: '#e83038',
      calloutLine1: 'BRASS LANTERN:',
      calloutLine2: 'LAST POWER SOURCE',
    },
    {
      metaLabel: 'ALERT · FREQ 44.8',
      counterValue: '1',
      line1: 'The ocean floor is silent.',
      line2Prefix: 'Something underneath is ',
      line2Accent: 'calling.',
      accentColor: '#e83038',
      calloutLine1: 'RECEIVER MK-IV:',
      calloutLine2: 'UNKNOWN ORIGIN',
    },
    {
      metaLabel: 'TODAY · NO RESPONSE',
      counterValue: 'ALL',
      line1: 'It rose from the trench.',
      line2Prefix: 'Now it knows your ',
      line2Accent: 'name.',
      accentColor: '#b05cff',
      calloutLine1: 'SIGNAL SOURCE:',
      calloutLine2: 'DEPTH 4,200 M',
    },
  ],
};
