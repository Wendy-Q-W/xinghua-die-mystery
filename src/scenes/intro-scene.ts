import { assetUrl } from '../core/runtime-assets';
import type { GameStore } from '../core/game-state';
import type { Scene } from '../core/scene-manager';
import type { AudioDirector } from '../audio/audio-director';
import type { IntroContent } from '../data/intro';
import { RAIN_MELODY, type RainNote } from '../puzzles/rain-melody';
import { brandMarkup, focusHeading, mountScreen, requireElement } from '../ui/screen';
import { iconMarkup } from '../ui/icons';

const places: Record<RainNote, {label:string; hint:string}> = {
  eaves: {label:'檐雨',hint:'先听屋檐下的雨。'},
  pagoda: {label:'塔影',hint:'看水中倒映的塔。'},
  letter: {label:'残笺',hint:'再看展窗里的笺纸。'},
};
const notes = ['pagoda','eaves','letter'] as const;

export function createIntroScene(root: HTMLElement, store: GameStore, content: IntroContent, audio: AudioDirector): Scene {
  return {
    mount() {
      const screen = mountScreen(root, `
        <main class="game-screen intro-screen" data-scene="SCN_INTRO">
          <header class="screen-header">${brandMarkup}<button class="button button-quiet" id="return-cover" type="button">返回首页</button></header>
          <section class="intro-layout" aria-labelledby="intro-title">
            <div class="prelude-title">
              <div><p class="eyebrow" id="intro-location"></p><h1 id="intro-title" tabindex="-1"></h1></div>
              <aside class="calendar-notice" aria-label="手机日历通知">日历异象<span id="calendar-text"></span></aside>
            </div>
            <div class="intro-atmosphere">
              <img class="archive-image" src="${assetUrl('assets/backgrounds/songjiang-rain.webp')}" width="1376" height="768" alt="雨中的松江水岸、塔影与文献展窗" />
              ${notes.map(n=>`<button class="note-target" data-note="${n}" aria-label="${places[n].label}" type="button"><i></i><span>${places[n].label}</span></button>`).join('')}
            </div>
            <article class="intro-paper">
              <div class="melody-header"><h2>雨中拾音</h2><span>支线</span></div>
              <p class="melody-lead">依诗句点景，补全杨砚哼的《屯云引》。同一处可点多次。</p>
              <blockquote>雨敲檐，水映塔，<br/>风翻残笺，塔影又入画。</blockquote>
              <div class="melody-track" aria-label="曲谱进度">${RAIN_MELODY.map(()=>'<span></span>').join('')}</div>
              <p class="melody-feedback" role="status"></p>
              <div class="prelude-actions">
                <button class="button button-quiet replay-melody" type="button" hidden>${iconMarkup('play')}<span>重听《屯云引》</span></button>
                <button class="button button-primary intro-start" id="open-collation" type="button">开始校勘 ${iconMarkup('arrow')}</button>
              </div>
            </article>
          </section>
        </main>`);
      const options = {signal:screen.signal};
      const get = (sel:string) => requireElement<HTMLElement>(root,sel);
      get('#intro-title').textContent = content.chapter;
      get('#intro-location').textContent = content.location;
      get('#calendar-text').textContent = content.notification;
      const feedback = get('.melody-feedback');
      const replay = requireElement<HTMLButtonElement>(root,'.replay-melody');
      const start = requireElement<HTMLButtonElement>(root,'#open-collation');
      const marks = root.querySelectorAll<HTMLElement>('.melody-track span');
      const targets = root.querySelectorAll<HTMLButtonElement>('.note-target');
      const timers = new Set<number>();
      const later = (fn:()=>void, ms:number) => {
        const timer = window.setTimeout(()=>{ timers.delete(timer); fn(); },ms);
        timers.add(timer);
      };
      const highlight = (note:RainNote) => {
        const el = get(`[data-note="${note}"]`);
        el.classList.add('ringing');
        later(()=>el.classList.remove('ringing'),390);
      };
      const update = () => {
        const {story,sceneId} = store.getState();
        if (sceneId !== 'SCN_INTRO') return;
        const step = story.melodyStep ?? 0;
        const complete = step === RAIN_MELODY.length;
        start.disabled = story.nodeId !== 'PUZZLE_1';
        for(const el of targets) el.disabled = complete || start.disabled;
        marks.forEach((el,i) => {
          el.className = i < step ? 'played' : i === step ? 'listening' : '';
          el.textContent = i < step ? places[RAIN_MELODY[i]!].label : ['壹','贰','叁','肆'][i]!;
        });
        replay.hidden = !complete;
        get('.intro-paper').classList.toggle('completed',complete);
        feedback.textContent = complete ? '拾得杏花笺，待终章雨停时拆阅。'
          : step ? ['','第一声落在檐下。','水面泛起一圈涟漪。','还差一声，曲子就完整了。'][step]!
          : '可开启声音听琴，也可直接开始校勘。';
      };
      targets.forEach(el=>el.addEventListener('click',()=>{
        const note = el.dataset['note'] as RainNote;
        audio.play(note);
        highlight(note);
        if(!store.dispatch({type:'PLAY_NOTE',note})) {
          const expected = RAIN_MELODY[store.getState().story.melodyStep ?? 0];
          if (expected) feedback.textContent = '这一音还未合拍。'+places[expected].hint;
        }
      },options));
      replay.addEventListener('click', async () => {
        replay.disabled = true;
        if (!audio.enabled) await audio.enable();
        if (screen.signal.aborted) return;
        audio.play('melody');
        RAIN_MELODY.forEach((note,i)=>later(()=>highlight(note),[0,560,1000,1880][i]!));
        later(()=>{ replay.disabled=false; },2400);
      },options);
      get('#return-cover').addEventListener('click',()=>store.dispatch('RETURN_TO_COVER'),options);
      start.addEventListener('click',()=>store.dispatch('OPEN_COLLATION'),options);
      update();
      const off = store.subscribe(update);
      focusHeading(root);
      return ()=>{ for(const timer of timers) window.clearTimeout(timer); off(); screen.dispose(); };
    },
  };
}
