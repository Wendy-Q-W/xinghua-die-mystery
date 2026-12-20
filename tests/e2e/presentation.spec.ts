import {test,expect} from '@playwright/test';
import {verifyPresentation} from '../fixtures/presentation-ui';
import {dismissDialogue} from '../fixtures/dialogue-ui';

test('立绘缺图时对白与选项可正常继续',async({page})=>{
 await page.route('**/assets/characters/yang-yan.webp',route=>route.abort());
 await page.goto('/');
 await page.getByRole('button',{name:'进入游戏',exact:true}).click();
 const dialogue=page.locator('dialog[open]');
 await dialogue.getByRole('button',{name:'继续剧情',exact:true}).click();
 await expect(dialogue).toHaveAttribute('data-node-id','NODE_002');
 await expect(dialogue.locator('.dialogue-portrait')).toHaveCount(0);
 await expect(dialogue.locator('.dialogue-scene .dialogue-backdrop')).toBeVisible();
 await expect(dialogue.locator('.dialogue-copy')).toContainText('杨砚接过');
 await dialogue.getByRole('button',{name:'继续剧情',exact:true}).click();
 await expect(dialogue.getByRole('button',{name:'询问曲名',exact:true})).toBeVisible();
});

test('透明立绘与场景背景在同一个画面中叠放',async({page},info)=>{
 await page.goto('/');
 await page.getByRole('button',{name:'进入游戏',exact:true}).click();
 const dialogue=page.locator('dialog[open]');
 await dialogue.getByRole('button',{name:'继续剧情',exact:true}).click();
 const scene=dialogue.locator('.dialogue-scene');
 const backdrop=scene.locator('.dialogue-backdrop');
 const portrait=scene.locator('.dialogue-portrait');
 await expect(backdrop).toBeVisible();
 await expect(portrait).toBeVisible();
 await expect(portrait).toHaveCSS('z-index','2');
 await expect(scene).toHaveCSS('pointer-events','none');
 const [transparent,nearOpaque]=await portrait.evaluate(async (image:HTMLImageElement)=>{
  await image.decode();
  const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
  const ctx=canvas.getContext('2d')!;ctx.drawImage(image,0,0);
  const rgba=ctx.getImageData(0,0,canvas.width,canvas.height).data;
  let transparent=0,nearOpaque=0;
  for(let i=3;i<rgba.length;i+=4){const alpha=rgba[i]!;if(alpha===0)transparent++;if(alpha>=240)nearOpaque++;}
  return [transparent,nearOpaque];
 });
 expect(transparent).toBeGreaterThan(1000);
 expect(nearOpaque).toBeGreaterThan(1000);
 await verifyPresentation(page);
 await page.screenshot({path:info.outputPath('layered-portrait.png')});
 await dialogue.getByRole('button',{name:'继续剧情',exact:true}).click();
 await expect(dialogue.getByRole('button',{name:'询问曲名',exact:true})).toBeVisible();
});

test('本地插画和图标成功加载，默认减少动画不遮挡操作',async({page},info)=>{
  const failed:string[]=[]; page.on('response',r=>{if(r.status()>=400)failed.push(r.url());});
  await page.goto('/');const picture=page.locator('.archive-image');await expect(picture).toHaveJSProperty('complete',true);
  await expect(picture).toHaveJSProperty('naturalWidth',1376);await verifyPresentation(page);
  const symbol=await page.request.get('/assets/ui/icons.svg');expect(symbol.ok()).toBe(true);expect(await symbol.text()).toContain('id="evidence"');
  await expect(page.locator('.game-screen')).toHaveCSS('animation-name','none');
  await page.screenshot({path:info.outputPath('art-home.png'),fullPage:true});
  await page.getByRole('button',{name:'进入游戏'}).click();await dismissDialogue(page);await verifyPresentation(page);
  await expect(page.locator('.intro-atmosphere img')).toHaveAttribute('src',/songjiang-rain\.webp$/);
  await page.screenshot({path:info.outputPath('art-intro.png'),fullPage:true}); expect(failed).toEqual([]);
});

test('插画缺失会回退且仍可进入游戏，不创建拦截点击的遮罩',async({page})=>{
  await page.route('**/bg-01-contemporary-archive.webp',route=>route.fulfill({status:404,body:''}));
  await page.goto('/');await expect(page.locator('.asset-fallback')).toContainText('纯色背景');
  await page.getByRole('button',{name:'进入游戏'}).click();await expect(page.locator('dialog[open]')).toHaveAttribute('data-node-id','NODE_001');
});

test('配乐需主动开启，可在剧情弹层中静音且立即关闭音频设备',async({page})=>{
  await page.addInitScript(()=>{
    const devices:AudioContext[]=[];
    Object.defineProperty(window,'__testAudioDevices',{value:devices});
    const Original=window.AudioContext;
    window.AudioContext=new Proxy(Original,{construct(target,args){const context=Reflect.construct(target,args) as AudioContext;devices.push(context);return context;}});
  });
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/');const toggle=page.getByRole('button',{name:'声音：关闭',exact:true});await expect(toggle).toHaveAttribute('aria-pressed','false');
  expect(await page.evaluate(()=>(window as unknown as {__testAudioDevices:AudioContext[]}).__testAudioDevices.length)).toBe(0);
  await toggle.click();await expect(page.getByRole('button',{name:'声音：开启',exact:true})).toHaveAttribute('data-audio-state','playing');
  await expect.poll(()=>page.evaluate(()=>(window as unknown as {__testAudioDevices:AudioContext[]}).__testAudioDevices[0]?.state)).toBe('running');
  await page.getByRole('button',{name:'进入游戏'}).click();const dialog=page.locator('dialog[open]');await dialog.getByRole('button',{name:'声音：开启',exact:true}).click();
  await expect(dialog.getByRole('button',{name:'声音：关闭',exact:true})).toHaveAttribute('data-audio-state','off');
  await expect.poll(()=>page.evaluate(()=>(window as unknown as {__testAudioDevices:AudioContext[]}).__testAudioDevices[0]?.state)).toBe('closed');
  await dialog.getByRole('button',{name:'继续剧情',exact:true}).click();await expect(dialog).toHaveAttribute('data-node-id','NODE_002');expect(errors).toEqual([]);
});

test('音频不可用不影响主流程；常规过场动画不占用指针事件',async({page})=>{
  await page.emulateMedia({reducedMotion:'no-preference'});
  await page.addInitScript(()=>{Object.defineProperty(window,'AudioContext',{value:class{constructor(){throw new Error('audio unavailable');}}});});
  await page.goto('/');await expect(page.locator('.game-screen')).toHaveCSS('animation-name','page-reveal');
  await page.getByRole('button',{name:'声音：关闭',exact:true}).click();await expect(page.getByRole('button',{name:'声音：不可用',exact:true})).toBeVisible();
  await page.getByRole('button',{name:'进入游戏'}).click();await expect(page.locator('dialog[open]')).toHaveAttribute('data-node-id','NODE_001');
});
