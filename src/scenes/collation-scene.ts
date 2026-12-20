import { assetUrl } from '../core/runtime-assets';
import type { GameStore } from '../core/game-state';
import type { Scene } from '../core/scene-manager';
import type { CollationConfig, CollationState, DocumentVersion, PuzzleDefinition, PuzzleState } from '../puzzles/types';
import { getAvailableEvidenceIds, getContext, getPuzzleGate } from '../puzzles/collation-engine';
import { brandMarkup, focusHeading, mountScreen, requireElement } from '../ui/screen';

function html(value: string): string {
  return value.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char] ?? char);
}

function documentMarkup(doc: DocumentVersion, state: PuzzleState): string {
  const text = doc.fragments.map(({ text, keywordId }) => {
    if (!keywordId) return html(text);
    const marked = state.selectedKeywordIds.includes(keywordId);
    return `<button type="button" id="control-${html(keywordId)}" class="text-fragment"
      data-keyword-id="${html(keywordId)}" aria-pressed="${marked}" ${state.status === 'solved' ? 'disabled' : ''}>${html(text)}</button>`;
  }).join('');
  return `<article class="document-paper" aria-labelledby="document-${html(doc.id)}">
    <header>
      <span class="edition-stamp" aria-hidden="true">${html(doc.id)}</span>
      <h3 id="document-${html(doc.id)}" aria-label="${html(doc.title)}">${html(doc.title.replace(/^[ABC] ·\s*/, ''))}</h3>
      <p class="document-label">${html(doc.label)}</p>
    </header>
    <div class="document-text">${text}</div>
  </article>`;
}

function readings(puzzle: PuzzleDefinition, current: PuzzleState) {
  return current.selectedKeywordIds.map(id => {
    for (const doc of puzzle.documents) {
      const fragment = doc.fragments.find(f => f.keywordId === id);
      if (fragment) return { id, source: doc.id, text: fragment.text };
    }
    throw new Error('残页片段缺失');
  });
}

// Guide attention using only what is on the player's desk. The engine judges the answer on submit.
function guidance(puzzle: PuzzleDefinition, current: PuzzleState, pair: ReturnType<typeof readings>) {
  const [first, second] = pair;
  const count = current.selectedEvidenceIds.length;
  const missing = !second ? 'text' : count !== puzzle.requiredEvidenceCount ? 'evidence' : !current.selectedOptionId ? 'option' : 'submit';
  const code = current.feedbackCode;
  if (code !== 'none') {
    const target = code === 'wrongEvidence' || code === 'missingEvidence' ? 'evidence'
      : code === 'wrongConclusion' ? 'option' : code === 'incomplete' ? missing : 'text';
    return { target, message: puzzle.feedback[code] };
  }
  if (!first) return { target: 'text', message: '点选文中带朱线的词句，从两份文献中各圈一处。' };
  if (!second) return { target: 'text', message: `已圈出 ${first.source} 本的「${first.text}」。再从另一本里找出对应的词句。` };
  if (first.source === second.source) return { target: 'text', message: `两处都出自 ${first.source} 本。点掉一处，换另一本来对读。` };
  if (first.text === second.text) return { target: 'text', message: '两本此处一字不差。试着圈出说法不同的地方。' };
  if (count > puzzle.requiredEvidenceCount) return { target: 'evidence', message: `线索过多。请只保留最能支持推断的 ${puzzle.requiredEvidenceCount} 项。` };
  if (missing === 'evidence') return { target: missing, message: `还需引用 ${puzzle.requiredEvidenceCount - count} 项线索。待核验的材料也可以引用。` };
  if (missing === 'option') return { target: missing, message: '异文与线索已备齐。哪一种解释最能说通？' };
  return { target: missing, message: '推理已写就。核对无误后，提交你的判断。' };
}

function boardMarkup(config: CollationConfig, state: CollationState, puzzle: PuzzleDefinition, current: PuzzleState) {
  const available = getAvailableEvidenceIds(puzzle, getContext(state));
  const pair = readings(puzzle, current);
  const { target, message } = guidance(puzzle, current, pair);
  const slots = [0, 1].map(index => {
    const word = pair[index];
    return word
      ? `<button type="button" class="reading" data-remove="${html(word.id)}" aria-label="取消圈点 ${html(word.source)} 本的${html(word.text)}">
        <span>${html(word.source)}</span>${html(word.text)}<i aria-hidden="true">×</i></button>`
      : `<button type="button" class="reading blank" data-jump="text">${index ? '圈点对照词句' : '圈点第一处词句'}</button>`;
  }).join('');
  const choices = available.map(id => {
    const evidence = config.evidences.find(e => e.id === id);
    if (!evidence) throw new Error('线索定义缺失');
    return `<label class="evidence-choice" ${state.evidenceIds.includes(id) ? `title="${html(evidence.description)}"` : ''}>
      <input type="checkbox" id="control-evidence-${html(id)}" data-evidence-id="${html(id)}" ${current.selectedEvidenceIds.includes(id) ? 'checked' : ''}/>
      <span>${html(evidence.title)}</span><small>${state.evidenceIds.includes(id) ? '已入袋' : '待核验'}</small>
    </label>`;
  }).join('');
  const conclusions = puzzle.options.map(option => `
    <label class="conclusion-choice">
      <input type="radio" name="conclusion" id="control-option-${html(option.id)}" data-option-id="${html(option.id)}"
        ${current.selectedOptionId === option.id ? 'checked' : ''}/><span>${html(option.text)}</span>
    </label>`).join('');
  const correction = current.feedbackCode !== 'none';
  const evidenceNote = config.evidences.find(e => puzzle.providedEvidenceIds.includes(e.id) && !state.evidenceIds.includes(e.id));
  const clue = puzzle.order === 1 ? '谁亲眼见过两人合镜？札记里的称呼值得细读'
    : evidenceNote?.description.replace(/^游戏改编：/, '').split('。')[0];
  const jump = target === 'text' ? '去圈点' : target === 'evidence' ? '去引用' : target === 'option' ? '看推断' : '去提交';
  return `<div class="inference-grid" data-step="${target}">
    <fieldset class="pair-options" id="readings">
      <legend><span>壹</span>圈点异文<small>${pair.length} / 2</small></legend>
      ${slots}
      <p class="field-note">再点一次圈内文字即可取消</p>
    </fieldset>
    <fieldset class="evidence-options">
      <legend><span>贰</span>引用线索<small>${current.selectedEvidenceIds.length} / ${puzzle.requiredEvidenceCount}</small></legend>
      ${choices}
      ${clue ? `<p class="field-note">${html(clue)}。</p>` : ''}
    </fieldset>
    <fieldset class="conclusion-options">
      <legend><span>叁</span>选择推断</legend>
      ${conclusions}
    </fieldset>
  </div>
  ${current.hintLevel ? `<aside class="puzzle-hints" aria-label="校勘提示" tabindex="-1">
    <b>眉公批注</b><div>${puzzle.hints.slice(0, current.hintLevel).map(hint => `<p>${html(hint)}</p>`).join('')}</div>
  </aside>` : ''}
  <div class="puzzle-actions">
    <div class="guidance ${correction ? 'correction' : ''}">
      <p id="puzzle-feedback" role="status" tabindex="-1">${html(message)}</p>
      <button type="button" class="jump-step" data-jump="${target}">${jump}</button>
    </div>
    <div class="desk-controls">
      <button class="desk-tool" id="control-reset" type="button" data-action="reset" aria-label="重置本题选择" title="重置本题选择">重置</button>
      <button class="desk-tool" id="control-hint" type="button" data-action="hint" aria-label="查看提示" ${current.hintLevel >= puzzle.hints.length ? 'disabled' : ''}>提示 <small>${current.hintLevel}/${puzzle.hints.length}</small></button>
      <button class="button button-primary" type="submit" id="control-submit">提交推理</button>
    </div>
  </div>`;
}

function verdictMarkup(config: CollationConfig, state: CollationState, puzzle: PuzzleDefinition, current: PuzzleState, mirrorPending: boolean) {
  const next = config.puzzles[puzzle.order];
  const unlock = !mirrorPending && next && getPuzzleGate(next, getContext(state)).unlocked;
  const pair = readings(puzzle, current).map(word => `${html(word.source)} 本「${html(word.text)}」`).join('　与　');
  const verdict = puzzle.options.find(o => o.id === current.selectedOptionId);
  const feedback = unlock && puzzle.order === 2 ? '校勘成立。病历与镜照均已归档，可回到第三卷核验身份。' : puzzle.feedback.success;
  return `<div class="verdict">
    <button type="button" id="control-submit" disabled aria-label="本题已核验">已核验</button>
    <div><p class="verdict-pair">${pair}</p><p>${html(verdict?.text ?? '')}</p>
      <p id="puzzle-feedback" role="status" tabindex="-1">${html(feedback)}</p>
    </div>
    ${unlock ? `<button class="button button-primary" id="control-next" type="button" data-puzzle-id="${html(next.puzzleId)}">继续校勘下一题</button>`
      : '<button class="button button-primary" id="open-mirror" type="button">进入合镜追忆</button>'}
  </div>`;
}

function contentMarkup(config: CollationConfig, state: CollationState, mirrorPending: boolean): string {
  const puzzle = config.puzzles.find(p => p.puzzleId === state.activePuzzleId);
  const current = state.puzzles[state.activePuzzleId];
  if (!puzzle || !current) throw new Error('当前校勘题缺失');
  const context = getContext(state);
  const solved = current.status === 'solved';
  const tabs = config.puzzles.map(p => {
    const open = getPuzzleGate(p, context).unlocked && (!mirrorPending || p === puzzle);
    const complete = state.puzzles[p.puzzleId]?.status === 'solved';
    const label = `${p.title} · ${complete ? '已核验' : open ? '可校勘' : '待调查'}`;
    return `<button type="button" id="control-tab-${html(p.puzzleId)}" data-puzzle-id="${html(p.puzzleId)}"
      ${!open ? 'disabled' : ''} ${p === puzzle ? 'aria-current="step"' : ''}
      aria-label="${html(label)}" title="${html(label)}"><i aria-hidden="true">${complete ? '✓' : ''}</i>${html(p.title.split('：')[0] ?? p.title)}</button>`;
  }).join('');
  const third = config.puzzles[2];
  const locked = third && getPuzzleGate(third, context).missingEvidenceIds.length > 0;
  const evidence = state.evidenceIds.map(id => {
    const item = config.evidences.find(e => e.id === id);
    return `<span data-earned-evidence="${html(id)}">${html(item?.title ?? '')}</span>`;
  }).join('');
  return `<div class="collation-heading">
    <h1 tabindex="-1">残页校勘</h1>
    <h2 id="puzzle-title" tabindex="-1" aria-label="${html(puzzle.title)}">${html(puzzle.title.replace(/^.*?：/, ''))}</h2>
    <nav class="puzzle-tabs" aria-label="校勘题目">${tabs}</nav>
  </div>
  <p class="puzzle-prompt">${html(puzzle.prompt)}</p>
  <form id="collation-form" aria-label="提交校勘推理">
    <section class="document-grid" aria-label="三版文献" tabindex="-1">${puzzle.documents.map(doc => documentMarkup(doc, current)).join('')}</section>
    ${solved ? verdictMarkup(config, state, puzzle, current, mirrorPending) : boardMarkup(config, state, puzzle, current)}
  </form>
  <footer class="collation-footer">
    <div class="ledger"><h2>证据袋（${state.evidenceIds.length}）</h2>${evidence}</div>
    ${locked ? '<span aria-label="后续调查条件">第三卷需进一步调查，完成前两卷后合镜寻证。</span>'
      : '<button type="button" class="desk-tool" id="open-mirror">进入合镜追忆</button>'}
  </footer>
  <p class="adaptation-notice">${html(puzzle.adaptationNotice.replace('以下三版', '三版'))}</p>`;
}

export function createCollationScene(root: HTMLElement, store: GameStore, config: CollationConfig, saveMessage: () => string): Scene {
  return {
    mount() {
      const screen = mountScreen(root, `<main class="game-screen collation-screen" data-scene="STAGE_1">
        <header class="screen-header">${brandMarkup}<button class="button button-quiet" id="return-cover" type="button">返回首页</button></header>
        <div class="collation-shell">
          <figure class="chapter-art" aria-hidden="true"><img class="archive-image" src="${assetUrl('assets/backgrounds/archive-display.webp')}" width="1376" height="768" alt="" /></figure>
          <div id="collation-content"></div>
          <p class="save-status" id="save-status" role="status"></p>
        </div></main>`);
      const content = requireElement<HTMLElement>(root, '#collation-content');
      let previous: CollationState | null = null;
      const render = () => {
        const state = store.getState();
        if (state.sceneId !== 'STAGE_1' || previous === state.collation) return;
        const activeElement = document.activeElement;
        const focusId = activeElement instanceof HTMLElement && content.contains(activeElement) ? activeElement.id : '';
        const changedQuestion = previous !== null && previous.activePuzzleId !== state.collation.activePuzzleId;
        const current = state.collation.puzzles[state.collation.activePuzzleId];
        const before = previous?.puzzles[state.collation.activePuzzleId];
        const justSolved = before?.status === 'editing' && current?.status === 'solved';
        const mirrorPending = state.story.nodeId !== 'PUZZLE_1' && state.story.nodeId !== 'PUZZLE_3A';
        content.innerHTML = contentMarkup(config, state.collation, mirrorPending);
        const mark = current?.selectedKeywordIds.find(id => before && !before.selectedKeywordIds.includes(id));
        if (mark) document.getElementById(`control-${mark}`)?.classList.add('fresh-mark');
        requireElement(root, '#save-status').textContent = saveMessage();
        previous = state.collation;
        if (changedQuestion) {
          requireElement<HTMLElement>(content, '#puzzle-title').focus({ preventScroll: true });
          window.scrollTo(0, 0);
        } else if (justSolved || (!before && current?.status === 'solved')) {
          requireElement<HTMLElement>(content, '#puzzle-feedback').focus({ preventScroll: true });
          requireElement(content, '.verdict').scrollIntoView({ block: 'nearest' });
        } else if (focusId) document.getElementById(focusId)?.focus({ preventScroll: true });
        if (before && current && current.hintLevel > before.hintLevel) {
          requireElement(content, '.puzzle-hints').scrollIntoView({ block: 'center' });
        } else if (current?.feedbackCode !== 'none' && current?.status === 'editing') {
          const tip = requireElement<HTMLElement>(content, '.guidance');
          if (getComputedStyle(tip).position !== 'sticky') tip.scrollIntoView({ block: 'nearest' });
        }
      };
      render();
      const unsubscribe = store.subscribe(render);
      root.addEventListener('click', event => {
        const target = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button') : null;
        if (!target || target.disabled) return;
        const { keywordId, puzzleId, action, remove, jump } = target.dataset;
        const word = keywordId ?? remove;
        if (target.id === 'open-mirror') store.dispatch('OPEN_MIRROR');
        else if (target.id === 'return-cover') store.dispatch('RETURN_TO_COVER');
        else if (word) {
          store.dispatch({ type: 'PUZZLE', action: { type: 'TOGGLE_KEYWORD', keywordId: word } });
          if (remove) document.getElementById(`control-${remove}`)?.focus();
        } else if (puzzleId) store.dispatch({ type: 'SELECT_PUZZLE', puzzleId });
        else if (action === 'reset') store.dispatch({ type: 'PUZZLE', action: { type: 'RESET' } });
        else if (action === 'hint') store.dispatch({ type: 'PUZZLE', action: { type: 'HINT' } });
        else if (jump === 'submit') {
          const submit = requireElement<HTMLButtonElement>(content, '#control-submit');
          submit.focus({ preventScroll: true });
          submit.scrollIntoView({ block: 'center' });
        } else if (jump) {
          const selector = jump === 'text' ? '.document-grid' : jump === 'evidence' ? '.evidence-options' : '.conclusion-options';
          const group = requireElement<HTMLElement>(content, selector);
          const first = group.querySelector<HTMLElement>('button[aria-pressed="true"], input:checked') ?? group.querySelector<HTMLElement>('button, input');
          first?.focus({ preventScroll: true });
          if (jump === 'text' && first?.getAttribute('aria-pressed') === 'true') first.scrollIntoView({ block: 'center' });
          else group.scrollIntoView({ block: jump === 'text' ? 'start' : 'center' });
        }
      }, { signal: screen.signal });
      root.addEventListener('change', event => {
        const target = event.target;
        if (!(target instanceof HTMLInputElement)) return;
        if (target.dataset['evidenceId']) store.dispatch({ type: 'PUZZLE', action: { type: 'TOGGLE_EVIDENCE', evidenceId: target.dataset['evidenceId'] } });
        else if (target.dataset['optionId']) store.dispatch({ type: 'PUZZLE', action: { type: 'CHOOSE_OPTION', optionId: target.dataset['optionId'] } });
      }, { signal: screen.signal });
      root.addEventListener('submit', event => {
        event.preventDefault();
        store.dispatch({ type: 'PUZZLE', action: { type: 'SUBMIT' } });
      }, { signal: screen.signal });
      focusHeading(root);
      return () => { unsubscribe(); screen.dispose(); };
    },
  };
}
