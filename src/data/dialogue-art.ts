interface DialoguePortrait {
  readonly file: string;
  readonly name: string;
  readonly caption?: string;
}

interface DialogueIllustration {
  readonly file: string;
  readonly focus: string;
  readonly portraitSide?: 'left' | 'right';
}

interface DialogueArt {
  readonly portrait?: DialoguePortrait;
  readonly illustration?: DialogueIllustration;
}

const shenChe = { file: 'shen-che.webp', name: '沈澈' };
const yangYan = { file: 'yang-yan.webp', name: '杨砚' };
const yangYouyan = { file: 'yang-youyan.webp', name: '杨幽妍' };
const chenJiru = { file: 'chen-jiru.webp', name: '陈继儒' };
const archive = { file: 'bg-01-contemporary-archive.webp', focus: '68% 48%' };
const collation = { file: 'archive-display.webp', focus: '72% 50%' };
const library = { file: 'mirror-library.webp', focus: '63% 54%' };
const shrine = { file: 'mirror-shrine.webp', focus: '62% 44%', portraitSide: 'left' } as const;

export const dialogueArt: Readonly<Partial<Record<string, DialogueArt>>> = {
  NODE_001: { illustration: { file: 'bg-01-contemporary-archive.webp', focus: '43% 44%' } },
  NODE_002: { portrait: yangYan, illustration: archive },
  ACT_001: { portrait: shenChe, illustration: archive },
  NODE_003: { portrait: yangYan, illustration: archive },
  NODE_101: { portrait: chenJiru, illustration: collation },
  NODE_102: { portrait: shenChe, illustration: collation },
  NODE_103: { portrait: { file: 'yang-yan-sad.webp', name: '杨砚' }, illustration: collation },
  NODE_201: {
    portrait: yangYan,
    illustration: { file: 'bronze-mirror-still-life.webp', focus: '35% 57%' },
  },
  NODE_202: { portrait: chenJiru, illustration: library },
  NODE_203: { portrait: shenChe, illustration: library },
  NODE_204: { portrait: yangYouyan, illustration: shrine },
  NODE_301: { portrait: { file: 'yang-youyan-sad.webp', name: '杨幽妍' }, illustration: shrine },
  NODE_302: { portrait: { file: 'zhang-shengqing.webp', name: '张圣清', caption: '张圣清 · 旧影' }, illustration: shrine },
  PUZZLE_3B: { illustration: { file: 'bronze-mirror-still-life.webp', focus: '42% 60%' } },
  NODE_303_LOOP: { illustration: { file: 'rainy-courtyard.webp', focus: '48% 30%' } },
  NODE_304_TRUE: {
    portrait: { file: 'yang-youyan-dawn.webp', name: '杨幽妍' },
    illustration: { file: 'songjiang-dawn.webp', focus: '64% 45%', portraitSide: 'left' },
  },
  ENDING_CREDITS: { illustration: { file: 'songjiang-dawn.webp', focus: '69% 48%' } },
  END: { illustration: { file: 'songjiang-dawn.webp', focus: '71% 48%' } },
};
