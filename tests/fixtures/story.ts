import type {GameStore} from '../../src/core/game-state';
import {createMirrorState,reduceMirror,MIRROR_HOTSPOTS} from '../../src/puzzles/mirror-puzzle';
export function intro(store:GameStore){for(let i=0;i<6;i++){const id=store.getState().story.nodeId;if(id==='PUZZLE_1')break;if(id==='ACT_001')store.dispatch({type:'STORY_CHOICE',choiceId:'ASK_SONG'});else store.dispatch('STORY_NEXT');}}
export function completedMirror(){let s=reduceMirror(createMirrorState(),{type:'SLIDER',value:50});s=reduceMirror(s,{type:'TICK',elapsedMs:300});for(const h of MIRROR_HOTSPOTS){const x=h.x+h.w/2,y=h.y+h.h/2;s=reduceMirror(s,{type:'LENS',x,y});s=reduceMirror(s,{type:'HIT',id:h.id,x,y});}return s;}
