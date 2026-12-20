import type {GameStore} from '../core/game-state';
import type {Scene} from '../core/scene-manager';
import {mountScreen,brandMarkup,focusHeading} from '../ui/screen';
export function createEndingScene(root:HTMLElement,store:GameStore):Scene{
 return {mount(){const screen=mountScreen(root,`<main class="game-screen ending-screen" data-scene="SCN_ENDING"><header>${brandMarkup}</header><article class="ending-paper"><p>执笔改判</p><h1 tabindex="-1">一纸未竟，由你落笔</h1><p>情止于镜，数破于心。愿各自安乐，不复相殉。</p><p>证据与核验结果已经保留。依剧情提示作出选择，或在结局后重新开始。</p><button type="button" class="button button-quiet" id="ending-home">返回首页</button></article></main>`);root.querySelector('#ending-home')?.addEventListener('click',()=>store.dispatch('RETURN_TO_COVER'),{signal:screen.signal});focusHeading(root);return screen.dispose;}};
}
