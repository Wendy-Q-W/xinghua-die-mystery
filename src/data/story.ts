export interface DialogueNode { readonly id: string; readonly speaker: string; readonly text: string; readonly next: string | null; readonly choices?: readonly { id: string; label: string; next: string }[] }
export const STORY_NODES: readonly DialogueNode[] = [
 {id:'NODE_001',speaker:'旁白',text:'2026 年，松江古籍馆。窗外下着春雨，你的手机却亮起一行小字——“壬戌，腊月二十七”。半面铜镜里，有人正隔着烛火看你。',next:'NODE_002'},
 {id:'NODE_002',speaker:'杨砚',text:'杨砚接过你手中的《杨幽妍别传》残稿与半镜。她抬手拂去水珠，腕间露出一圈串珠状淡痕。她哼的那支曲子，你昨夜才在梦里听过。',next:'ACT_001'},
 {id:'ACT_001',speaker:'沈澈',text:'你想叫住她。话到嘴边，连自己也吃了一惊。你怎么知道，下一句她会唱什么？',next:null,choices:[{id:'ASK_SONG',label:'询问曲名',next:'NODE_003'},{id:'ASK_MARK',label:'查看腕间淡痕',next:'NODE_003'}]},
 {id:'NODE_003',speaker:'杨砚',text:'“叫《屯云引》。你以前听过？”她在案上轻叩四声，推来三份泛黄的纸页，“沈澈，帮我看看。他们把谁从这段往事里抹掉了？”',next:'NODE_101'},
 {id:'NODE_101',speaker:'眉公朱批',text:'“同一桩事，怎么到了别人笔下，连亲眼见过的人都换了？”页角朱批未干。你取出笔，先比对人称，再核查卒日。',next:'PUZZLE_1'},
 {id:'PUZZLE_1',speaker:'校勘',text:'完成前两题，收录札记与病历。',next:null},
 {id:'NODE_102',speaker:'沈澈',text:'“今岁腊月二十七”……稿纸上一点湿墨晕开。病历上的十二月二十七日，恰好落在那一行字下。',next:'NODE_103'},
 {id:'NODE_103',speaker:'眉公朱批',text:'“此书若传，恐挑哀端。执念未消，今夕即壬戌。”杨砚忽然咳了起来。等你再低头，那行朱批竟已透到纸背。',next:'NODE_201'},
 {id:'NODE_201',speaker:'杨砚',text:'她递出另一半古镜：“两半合拢之后，再看看这里。”',next:'PUZZLE_2A'},
 {id:'PUZZLE_2A',speaker:'合镜',text:'拖动半镜或使用滑块。',next:null},
 {id:'NODE_202',speaker:'眉公朱批',text:'“以镜照物，可辨今昔。”镜缘的一行小字渐渐发亮。你得用镜光找出台历、牌位和窗景里藏着的三处异样。',next:'PUZZLE_2B'},
 {id:'PUZZLE_2B',speaker:'镜照',text:'找齐三处异常。',next:null},
 {id:'NODE_203',speaker:'沈澈',text:'台历是壬戌年，窗外是老梅。牌位前，烛光照得见杨砚，照得见桌椅。唯独我站的地方，连影子也没有。',next:'NODE_204'},
 {id:'NODE_204',speaker:'杨幽妍',text:'“沈澈。”铜镜中传来一个声音。“这是茆龛。你是张圣清留在这里的执念。数百年了，你还在替他过这最后一夜。”',next:'NODE_301'},
 {id:'NODE_301',speaker:'杨幽妍',text:'“别急着信我。拿起那张病历，对照沉檀匣里的镜照记录。看看究竟是谁，在一遍遍重写这场告别。”',next:'PUZZLE_3A'},
 {id:'PUZZLE_3A',speaker:'执笔验证',text:'完成第三题的证据链重解释。',next:null},
 {id:'NODE_302',speaker:'沈澈',text:'我总以为她在等我唤她回来。原来她等的，是我把那支笔放下。残稿末页浮出一行字，朱笔已经握在我的手里。',next:'PUZZLE_3B'},
 {id:'PUZZLE_3B',speaker:'执笔改判',text:'“岂死于情哉？死于数也——欲乞返魂香，起幽妍于地下。”你将如何改判？',next:null,choices:[{id:'CHOOSE_LOOP',label:'乞返魂香，再续来生缘',next:'NODE_303_LOOP'},{id:'CHOOSE_TRUE',label:'划去返魂香，愿各自安乐',next:'NODE_304_TRUE'}]},
 {id:'NODE_303_LOOP',speaker:'返魂香 · 执念再起',text:'香灰落在残页上。雨声又响了起来。杨砚推门进来，捧着半面铜镜。你的手机亮起——“壬戌，腊月二十七”。',next:'PUZZLE_3B'},
 {id:'NODE_304_TRUE',speaker:'空王愿 · 破数出龛',text:'“情止于镜，数破于心。愿各自安乐，不复相殉。”\n最后一笔落下，半镜化沙入匣。杨幽妍笑了。风过窗棂，枯了几百年的杏树开了花。',next:'ENDING_CREDITS'},
 {id:'ENDING_CREDITS',speaker:'史料、虚构与制作说明',text:'故事取材自晚明松江文人陈继儒《杨幽妍别传》。现代人物、幻境、三版节选及对白均为游戏创作，不作历史原文或真实传抄动机的论证。\n\n作者：Wendy-Q-W\n\n制作与 AI 辅助\nCodex 协助编写代码、改编文案、绘制图标及测试。配乐与音效由 Web Audio 程序合成。\n\n阅览室与人物原设取自制作人提供的 Gemini 美术记录。雨景、展柜等使用制作人上传的插画。五位角色的八张立绘由 OpenAI ImageGen 参照原设与雨夜封面重绘。双时空镜景、铜镜、封面题字及雨夜与晨光场景也由 OpenAI ImageGen 生成，均为游戏意象。',next:'END'},
 {id:'END',speaker:'空王愿 · 破数出龛',text:'本次故事已完成。你可以查看证据，或重新开始。',next:null},
];
export function storyNode(id:string):DialogueNode { const node=STORY_NODES.find(n=>n.id===id);if(!node)throw new Error('未知剧情节点');return node; }
export const isDialogueNode=(id:string)=>!['PUZZLE_1','PUZZLE_2A','PUZZLE_2B','PUZZLE_3A'].includes(id);

/** Use the same version of a remembered line when reading it back in the journal. */
export function storyText(id: string, choice: 'ASK_MARK' | 'ASK_SONG' | null): string {
  if (choice === 'ASK_MARK') {
    if (id === 'NODE_003') return '“这道痕？我也以为是手串勒的。”她向上拢起袖口，“可我从来没戴过手串。每次哼起《屯云引》，它就会发烫。”她把三份残页推到你面前。';
    if (id === 'NODE_201') return '杨砚将手腕贴近镜缘。那圈淡痕，竟与镜背的连珠纹严丝合缝。“沈澈，试着把它们合起来。”她摊开掌心，露出另一半镜子。';
    if (id === 'END') return '晨光照进阅览室。杨砚伸手接住一瓣杏花。她的手腕光洁如初。';
  }
  if (choice === 'ASK_SONG') {
    if (id === 'NODE_201') return '杨砚叩了叩镜背。第一声落下，你便接着敲出了余下三声。她把另一半镜子交给你。“沈澈，现在把它们合起来。”';
    if (id === 'END') return '晨光照进阅览室。杨砚哼完了《屯云引》的最后一句。这一次，曲子没有从头再来。';
  }
  return storyNode(id).text;
}
