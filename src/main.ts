import {acquireSaveWriter} from './core/save-writer-lock';
import {mountPresentation} from './ui/presentation';
import {mountGameDialogue} from './ui/game-dialogue';
import {createEndingScene} from './scenes/ending-scene';
import { createMirrorScene } from './scenes/mirror-scene';
import './styles/main.css';
import './styles/presentation.css';
import './styles/cover.css';
import './styles/intro.css';
import './styles/dialogue.css';
import './styles/collation.css';
import './styles/mirror.css';
import { collationConfig } from './data/collation';
import { SAVE_CONFLICT_MESSAGE, SAVE_KEY, createSaveRepository } from './core/save-system';
import { createCollationScene } from './scenes/collation-scene';
import { AssetLoader } from './core/asset-loader';
import { loadEmbeddedAssets } from './core/runtime-assets';
import { createGameStore } from './core/game-state';
import { SceneManager } from './core/scene-manager';
import { parseIntro } from './data/intro';
import { createCoverScene } from './scenes/cover-scene';
import { createIntroScene } from './scenes/intro-scene';
import { requireElement } from './ui/screen';

const root = requireElement<HTMLElement>(document, '#app');
const baseUrl = new URL(import.meta.env.BASE_URL, window.location.href);
const loader = new AssetLoader(baseUrl.href);
let manager: SceneManager | null = null;
let loading = false;
let disposeDialogue:(()=>void)|null=null;
let disposePresentation:(()=>void)|null=null;
let unsubscribeSave: (() => void) | null = null;
let releaseWriter: (() => void) | null = null;
let disposeSaveNotice: (() => void) | null = null;

async function boot(): Promise<void> {
  if (loading) return;
  loading = true;
  disposeDialogue?.();
  disposePresentation?.();
  manager?.stop();
  unsubscribeSave?.();
  releaseWriter?.(); releaseWriter=null;
  disposeSaveNotice?.(); disposeSaveNotice=null;
  root.innerHTML = '<main class="loading-screen"><p role="status">正在展开残页……</p></main>';
  try {
    const writer=await acquireSaveWriter(navigator.locks);
    releaseWriter=writer.release;
    const embedded = loadEmbeddedAssets();
    const intro = embedded ? parseIntro(embedded.intro) : await loader.loadJson('assets/content/intro.json', parseIntro);
    const repository = createSaveRepository(collationConfig, () => window.localStorage, {writable:writer.writable});
    const saved = repository.load();
    let saveMessage = saved.recoveryMessage ?? (saved.status === 'invalid' ? '存档损坏或版本不兼容，已安全回到初始进度。'
      : saved.status === 'unavailable' ? '浏览器未允许保存；本次进度仅保留在当前页面。'
        : saved.status === 'restored' ? '已恢复上次校勘进度。' : '选择与核验结果会自动保存在此浏览器。');
    if(!writer.writable)saveMessage=SAVE_CONFLICT_MESSAGE;
    const saveNotice=document.createElement('p');saveNotice.className='save-conflict-notice';saveNotice.setAttribute('role','alert');root.before(saveNotice);
    const updateSaveNotice=()=>{
      const conflict=repository.getWriteStatus()==='conflict';
      saveNotice.textContent=conflict?SAVE_CONFLICT_MESSAGE:!writer.supported?'此浏览器不支持多标签页存档锁，请只使用一个标签页游玩。':'';
      saveNotice.hidden=!saveNotice.textContent;
    };
    const onStorage=(event:StorageEvent)=>{if(event.key===SAVE_KEY||event.key===null){if(repository.checkForConflict())saveMessage=SAVE_CONFLICT_MESSAGE;updateSaveNotice();}};
    window.addEventListener('storage',onStorage);updateSaveNotice();
    disposeSaveNotice=()=>{window.removeEventListener('storage',onStorage);saveNotice.remove();};
    const store = createGameStore({ config: collationConfig, ...(saved.story?{initialStory:saved.story}:{}), ...(saved.mirror ? { initialMirror: saved.mirror } : {}), ...(saved.state ? { initialCollation: saved.state } : {}) });
    let previousCollation = store.getState().collation;
    let previousStory=store.getState().story;
    let previousMirror = store.getState().mirror;
    unsubscribeSave = store.subscribe(state => {
      if (state.collation === previousCollation && state.mirror === previousMirror && state.story===previousStory) return;
      previousCollation = state.collation; previousMirror = state.mirror;previousStory=state.story;
      saveMessage = repository.save(state.collation, state.mirror,state.story) ? '游戏进度已自动保存在此浏览器。'
        : repository.getWriteStatus()==='conflict'?SAVE_CONFLICT_MESSAGE:'浏览器未允许保存；本次进度仅保留在当前页面。';
      updateSaveNotice();
    });
    const presentation=mountPresentation(store);
    disposePresentation=presentation.dispose;
    manager = new SceneManager(store, {
      SCN_ENDING:createEndingScene(root,store),
      SCN_COVER: createCoverScene(root, store, () => saveMessage),
      SCN_INTRO: createIntroScene(root, store, intro, presentation.audio),
      STAGE_2: createMirrorScene(root, store),
      STAGE_1: createCollationScene(root, store, collationConfig, () => saveMessage),
    });
    manager.start();
    presentation.attach();
    disposeDialogue=mountGameDialogue(store,presentation.audio,()=>saveMessage);
  } catch (error) {
    releaseWriter?.();releaseWriter=null;disposeSaveNotice?.();disposeSaveNotice=null;
    console.debug('启动失败', error);
    disposeDialogue?.();
    disposePresentation?.();
    manager?.stop();
    manager = null;
    unsubscribeSave?.();
    unsubscribeSave = null;
    root.innerHTML = `<main class="loading-screen"><section class="load-error" aria-labelledby="error-title"><h1 id="error-title" tabindex="-1">残页暂未展开</h1><p role="alert">本地内容加载失败。请确认通过本地服务器打开游戏，然后重试。</p><button class="button button-primary" type="button" id="retry-load">重新加载</button></section></main>`;
    requireElement<HTMLButtonElement>(root, '#retry-load').addEventListener('click', () => { void boot(); }, { once: true });
    requireElement<HTMLElement>(root, '#error-title').focus();
  } finally {
    loading = false;
  }
}

void boot();
if (import.meta.hot) import.meta.hot.dispose(() => { disposeDialogue?.();disposePresentation?.();manager?.stop(); unsubscribeSave?.();releaseWriter?.();disposeSaveNotice?.(); });
