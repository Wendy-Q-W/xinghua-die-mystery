import { assetUrl } from '../core/runtime-assets';
import type { AudioDirector } from '../audio/audio-director';
import { createSoundButton } from './presentation';
import { iconMarkup, type IconName } from './icons';
import { atmosphere } from './atmosphere';
import type { GameState, GameStore } from '../core/game-state';
import { storyNode, isDialogueNode, storyText } from '../data/story';
import { collationConfig } from '../data/collation';
import { dialogueArt } from '../data/dialogue-art';
import { RAIN_MELODY } from '../puzzles/rain-melody';

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string, text = ''): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}

function action(text: string, click: () => void, icon?: IconName, css = 'button'): HTMLButtonElement {
  const b = element('button',css);
  b.type = 'button';
  b.setAttribute('aria-label',text);
  if (icon) b.innerHTML = iconMarkup(icon);
  b.append(element('span','',text));
  b.addEventListener('click',click);
  return b;
}

function scenery(id: string): HTMLElement {
  const scene = element('figure','dialogue-scene');
  const art = dialogueArt[id];
  function image(css: string, file: string, alt = '') {
    const img = element('img',css);
    img.alt = alt;
    img.draggable = false;
    img.addEventListener('error',()=>{
      img.remove();
      if (alt) scene.querySelector('figcaption')?.remove();
    },{once:true});
    img.src = assetUrl('assets/'+file);
    return img;
  }
  if (art?.illustration) {
    const bg = image('dialogue-backdrop','backgrounds/'+art.illustration.file);
    bg.style.objectPosition = art.illustration.focus;
    scene.append(bg);
    if (id === 'END' || id === 'NODE_304_TRUE') scene.insertAdjacentHTML('beforeend',atmosphere(true,false));
    if (id === 'NODE_303_LOOP') scene.insertAdjacentHTML('beforeend',atmosphere(true,true));
  }
  if (art?.portrait) {
    scene.dataset['portraitSide'] = art.illustration?.portraitSide ?? 'right';
    scene.append(image('dialogue-portrait','characters/'+art.portrait.file,art.portrait.name));
    if (art.portrait.caption) scene.append(element('figcaption','',art.portrait.caption));
  }
  return scene;
}

function chapter(id: string): string {
  if (['NODE_001','NODE_002','ACT_001','NODE_003','NODE_101'].includes(id)) return '序幕 · 雨夜残页';
  if (['NODE_102','NODE_103'].includes(id)) return '卷一 · 校勘异文';
  if (['NODE_201','NODE_202','NODE_203','NODE_204'].includes(id)) return '卷二 · 合镜追忆';
  if (['NODE_301','NODE_302','PUZZLE_3B'].includes(id)) return '卷三 · 执笔改判';
  return '终章 · 杏花牒';
}

function historyPage(state: GameState): HTMLElement {
  const list = element('div','history-list');
  for (const id of state.story.visited) {
    if (!isDialogueNode(id) || id === 'ENDING_CREDITS') continue;
    const entry = element('section','history-entry');
    entry.append(element('h3','',storyNode(id).speaker),element('p','',storyText(id,state.story.introChoice)));
    if (id === 'ACT_001' && state.story.introChoice) {
      entry.append(element('small','',state.story.introChoice === 'ASK_MARK' ? '你查看了腕间淡痕' : '你询问了曲名'));
    }
    list.append(entry);
  }
  return list;
}

function evidencePage(state: GameState): HTMLElement {
  const ids = state.collation.evidenceIds;
  const page = element('div','evidence-ledger');
  page.append(element('p','ledger-total',`已核验  ${ids.length} / ${collationConfig.evidences.length}`));
  if (!ids.length) page.append(element('p','ledger-empty','尚无已核验证据。对读残页、核验推理后，第一件证据就会收入袋中。'));
  for (const id of ids) {
    const clue = collationConfig.evidences.find(e=>e.id === id);
    if (!clue) continue;
    const card = element('section','clue-sheet');
    card.dataset['evidenceCard'] = id;
    card.append(element('h3','',clue.title),element('p','',clue.description));
    page.append(card);
  }
  if (state.story.melodyStep === RAIN_MELODY.length) {
    page.append(element('p','ledger-extra','雨中拾音 · 已收录《屯云引》与杏花笺'));
  }
  return page;
}

type Reading = 'evidence' | 'history' | 'letter';
const titles = { evidence:'证据袋', history:'前情回顾', letter:'杏花笺' };
const dismiss = { evidence:'关闭证据', history:'返回剧情', letter:'合上花笺' };

export function mountGameDialogue(store: GameStore, audio: AudioDirector, saveMessage:()=>string=()=>''):()=>void {
  const dialog = element('dialog','story-dialog');
  dialog.dataset['storyDialog'] = '';
  dialog.setAttribute('aria-labelledby','dialogue-heading');
  document.body.append(dialog);
  const sound = createSoundButton(audio);
  const evidenceButton = action('查看证据',()=>read('evidence'),'evidence','button evidence-toggle');
  document.querySelector('#presentation-dock')?.append(evidenceButton);
  let reading: Reading | null = null;
  let signature = '';
  let turnPage: (()=>void) | null = null;

  function read(mode: Reading | null) {
    reading = mode;
    audio.play('paper');
    render();
  }
  function guideBar(id: string) {
    const bar = element('header','dialogue-tools');
    const label = element('div','scene-chapter');
    label.innerHTML = iconMarkup('blossom');
    label.append(document.createTextNode(chapter(id)));
    bar.append(label,sound.element, action('回顾',()=>read('history'),'journal'),
      action('查看证据',()=>read('evidence'),'evidence'),
      action('暂回首页',()=>store.dispatch('RETURN_TO_COVER'),'return','button dialogue-home'));
    return bar;
  }
  function readingPage(state: GameState, mode: Reading, title: HTMLElement) {
    const sheet = element('article','reading-sheet');
    const header = element('header','reading-header');
    header.append(title,action(dismiss[mode],()=>read(null),'close'));
    sheet.append(header);
    if (mode === 'history') sheet.append(historyPage(state));
    else if (mode === 'evidence') sheet.append(evidencePage(state));
    else {
      const text = state.story.introChoice === 'ASK_MARK'
        ? '那串珠子，我一颗颗拆了，托人种在桥边。等它们长成杏树，你若来赏花，便算我们见过了。'
        : '那支曲子原有个尾声。你总在倒数第二句停下，怕曲终人散。今日，我替你弹完了。';
      sheet.append(element('p','letter-copy',`圣清见字如晤：\n\n${text}\n\n来年三月，不必等我。只管出门看花。\n\n　　　　　　　　　幽妍`));
    }
    if (mode !== 'history' && state.story.melodyStep === RAIN_MELODY.length) {
      const replay = action('重听《屯云引》',async ()=>{
        if (!audio.enabled) await audio.enable();
        if (replay.isConnected) audio.play('melody');
      },'play','button play-song');
      sheet.append(replay);
    }
    return sheet;
  }
  function render() {
    const state = store.getState();
    const id = state.story.nodeId;
    const home = state.sceneId === 'SCN_COVER';
    const storyVisible = !home && isDialogueNode(id);
    evidenceButton.hidden = home;
    if (home) reading = null;
    const warning = saveMessage().includes('存档冲突') ? saveMessage() : '';
    const key = JSON.stringify([state.sceneId,id,reading,warning,state.collation.evidenceIds,state.story.melodyStep]);
    if (key === signature) return;
    signature = key;
    turnPage = null;
    if (!storyVisible && !reading) {
      if (dialog.open) {
        dialog.close();
        dialog.replaceChildren();
        if (home) document.querySelector<HTMLElement>('#app h1')?.focus({preventScroll:true});
      }
      return;
    }
    const story = storyNode(id);
    const title = element('h2','dialogue-heading',reading ? titles[reading] : story.speaker);
    title.id = 'dialogue-heading';
    title.tabIndex = -1;
    dialog.replaceChildren();
    dialog.dataset['nodeId'] = id;
    dialog.dataset['mode'] = reading ?? 'story';
    if (warning) {
      const alert = element('div','save-conflict-notice',warning);
      alert.setAttribute('role','alert');
      dialog.append(alert);
    }
    if (reading) {
      dialog.append(readingPage(state,reading,title));
    } else {
      const frame = element('div','novel-frame');
      const panel = element('article','dialogue-panel');
      const actions = element('div','dialogue-actions');
      const copy = element('p','dialogue-copy',storyText(id,state.story.introChoice));
      frame.append(scenery(id),guideBar(id));
      panel.append(title,copy);
      if (story.choices) {
        actions.classList.add('dialogue-choices');
        for (const choice of story.choices) actions.append(action(choice.label,()=>{
          if (store.getState().story.nodeId === id) store.dispatch({type:'STORY_CHOICE',choiceId:choice.id});
        },'blossom','button story-choice'));
      } else if (story.next) {
        const next = () => { if (store.getState().story.nodeId === id) store.dispatch('STORY_NEXT'); };
        turnPage = next;
        const label = id === 'NODE_303_LOOP' ? '重新执笔改判' : '继续剧情';
        actions.append(action(label,next,'arrow','button story-next'));
      } else if (id === 'END') {
        const endings = state.story.visited.includes('NODE_303_LOOP') ? 2 : 1;
        panel.append(element('p','end-record',`结局  ${endings} / 2　·　证据  ${state.collation.evidenceIds.length} / 4`));
        if (state.story.melodyStep === RAIN_MELODY.length) {
          actions.append(action('拆阅杏花笺',()=>read('letter'),'evidence','button button-primary'));
        }
        actions.append(action('重新执笔改判',()=>store.dispatch('REVISIT_VERDICT'),'journal'));
        actions.append(action('重新开始游戏',()=>store.dispatch('RESTART'),undefined,'button finish-restart'));
      }
      panel.append(actions);
      frame.append(panel);
      dialog.append(frame);
    }
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    title.focus({preventScroll:true});
    const log = dialog.querySelector('.history-list');
    if (log) log.scrollTop = log.scrollHeight;
  }
  dialog.addEventListener('click',e=>{
    if (!(e.target instanceof Element)) return;
    if (reading && e.target === dialog) { read(null); return; }
    if (!dialog.contains(e.target) || e.target.closest('button,header,.save-conflict-notice')) return;
    if (dialog.dataset['nodeId'] === 'ENDING_CREDITS' || dialog.dataset['nodeId'] === 'NODE_303_LOOP') return;
    if (!window.getSelection()?.toString()) turnPage?.();
  });
  dialog.addEventListener('keydown',e=>{
    if (!turnPage || e.target instanceof HTMLButtonElement || e.altKey || e.metaKey || e.ctrlKey) return;
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowRight') {
      e.preventDefault();
      if (!e.repeat) turnPage();
    }
  });
  dialog.addEventListener('cancel',e=>{e.preventDefault(); if (reading) read(null);});
  const unsubscribe = store.subscribe(render);
  render();
  return ()=>{unsubscribe(); sound.dispose(); evidenceButton.remove(); dialog.close(); dialog.remove();};
}
