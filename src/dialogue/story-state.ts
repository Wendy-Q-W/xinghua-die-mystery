import { STORY_NODES, storyNode } from '../data/story';
import type { CollationState } from '../puzzles/types';
import type { MirrorState } from '../puzzles/mirror-puzzle';
import { readMelodyStep } from '../puzzles/rain-melody';
export interface StoryState {
 readonly nodeId: string;
 readonly visited: readonly string[];
 readonly introChoice: null | 'ASK_SONG' | 'ASK_MARK';
 readonly melodyStep?: number;
 readonly inPrelude?: boolean;
}
export const createStoryState=():StoryState=>Object.freeze({nodeId:'NODE_001',visited:Object.freeze(['NODE_001']),introChoice:null,melodyStep:0});
export function atStory(s:StoryState,nodeId:string):StoryState { storyNode(nodeId);return Object.freeze({...s,nodeId,visited:Object.freeze([...new Set([...s.visited,nodeId])])}); }
export const canFinish=(c:CollationState,m:MirrorState)=>m.phase==='STATE_SOLVED' && ['EV_01_NARRATOR_SHIFT','EV_02_MEDICAL_NOTE','EV_03_CALENDAR_ANOMALY','EV_04_SHRINE_MIRROR'].every(id=>c.evidenceIds.includes(id)) && Object.values(c.puzzles).every(p=>p.status==='solved');
export function inferStory(c:CollationState,m:MirrorState):StoryState {
 const progressed=Object.values(c.puzzles).some(p=>p.selectedKeywordIds.length||p.status==='solved');
 if(!progressed)return createStoryState();
 let s=createStoryState();for(const id of ['NODE_002','ACT_001','NODE_003','NODE_101'])s=atStory(s,id);
 s=Object.freeze({...s,introChoice:'ASK_SONG'});
 if(canFinish(c,m))return atStory(s,'NODE_302');
 if(m.phase==='STATE_SOLVED')return atStory(s,'PUZZLE_3A');
 if(m.phase==='STATE_SCANNING')return atStory(s,'PUZZLE_2B');
 if(m.phase==='STATE_SNAPPING')return atStory(s,'PUZZLE_2A');
 if(Object.values(c.puzzles).slice(0,2).every(p=>p.status==='solved'))return atStory(s,'NODE_201');
 return atStory(s,'PUZZLE_1');
}
export function validateStory(value:unknown,c:CollationState,m:MirrorState):StoryState {
 if(!value||typeof value!=='object')throw new Error('剧情存档格式无效');
 const s=value as StoryState;const index=STORY_NODES.findIndex(n=>n.id===s.nodeId);
 if(index<0||!Array.isArray(s.visited)||new Set(s.visited).size!==s.visited.length||!s.visited.includes(s.nodeId)||s.visited.some(id=>!STORY_NODES.some(n=>n.id===id))||![null,'ASK_SONG','ASK_MARK'].includes(s.introChoice))throw new Error('剧情节点无效');
 if(index>=3 && (!s.introChoice || !['NODE_001','NODE_002','ACT_001'].every(id=>s.visited.includes(id))))throw new Error('序幕选择缺失');
 if(index>=6 && !Object.values(c.puzzles).slice(0,2).every(p=>p.status==='solved'))throw new Error('校勘门禁缺失');
 if(index>=12 && m.phase!=='STATE_SOLVED')throw new Error('合镜未完成');
 if(index>=16 && !canFinish(c,m))throw new Error('结局前置不满足');
 // A completed/advanced puzzle cannot be paired with an earlier narrative gate.
 if((m.phase==='STATE_SNAPPING'&&index<9)||(m.phase==='STATE_SCANNING'&&index<10)||(m.phase==='STATE_SOLVED'&&index<12)||(canFinish(c,m)&&index<16))throw new Error('剧情落后于已核验进度');
 return Object.freeze({...s,visited:Object.freeze([...s.visited]),melodyStep:readMelodyStep(s.melodyStep),
   inPrelude:s.nodeId==='PUZZLE_1' && s.inPrelude===true});
}
