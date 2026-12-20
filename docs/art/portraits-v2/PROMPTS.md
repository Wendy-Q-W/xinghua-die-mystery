# 杏花牒 · 人物立绘第二版

[人物图录](index.html) · [八张图的尺寸、哈希和出场节点](PORTRAIT_MANIFEST.json) · [旧版立绘存档](../portrait-sources/transparent-v1/) · [封面制作记录](../RAIN_EDITION.md)

使用内置 OpenAI ImageGen，八次独立调用均开启透明背景。五张常态图以旧版角色和雨夜封面为参考。杨砚另参照杨幽妍的新图统一笔触，两位角色的忧色都以各自的新版常态图为底稿。晨光结局另用清晨场景作光色参考。陈继儒形象属于游戏艺术创作。

原始透明 PNG 位于本目录。在 Edge 中按原尺寸转码为 RGBA WebP，质量参数 0.90。剧情继续通过 `src/data/dialogue-art.ts` 引用运行版。旧版参考图路径已改为其归档位置。以下列出按生成顺序传入的参考图，以及每次的完整提示词。

| 立绘 | 透明原图 | 游戏文件 |
| --- | --- | --- |
| 沈澈 | [shen-che.png](shen-che.png) | [shen-che.webp](../../../public/assets/characters/shen-che.webp) |
| 杨砚 | [yang-yan.png](yang-yan.png) | [yang-yan.webp](../../../public/assets/characters/yang-yan.webp) |
| 杨砚 · 忧思 | [yang-yan-sad.png](yang-yan-sad.png) | [yang-yan-sad.webp](../../../public/assets/characters/yang-yan-sad.webp) |
| 陈继儒 | [chen-jiru.png](chen-jiru.png) | [chen-jiru.webp](../../../public/assets/characters/chen-jiru.webp) |
| 杨幽妍 | [yang-youyan.png](yang-youyan.png) | [yang-youyan.webp](../../../public/assets/characters/yang-youyan.webp) |
| 杨幽妍 · 垂泪 | [yang-youyan-sad.png](yang-youyan-sad.png) | [yang-youyan-sad.webp](../../../public/assets/characters/yang-youyan-sad.webp) |
| 张圣清 | [zhang-shengqing.png](zhang-shengqing.png) | [zhang-shengqing.webp](../../../public/assets/characters/zhang-shengqing.webp) |
| 杨幽妍 · 释然 | [yang-youyan-dawn.png](yang-youyan-dawn.png) | [yang-youyan-dawn.webp](../../../public/assets/characters/yang-youyan-dawn.webp) |

## 游戏验证

在项目根目录执行 `node scripts/check-portraits.mjs release/index.html --out .tools/portrait-check`。需要指定 Edge 时先在 PowerShell 设置 `$env:PLAYWRIGHT_CHANNEL = 'msedge'`。脚本用实际游戏控件走完剧情，检查素材路径、透明像素、图像差异，并根据人物上半部与控件位置筛查遮挡。对话文字与角色姓名由游戏界面绘制。

## 杨幽妍

1. [docs/art/portrait-sources/transparent-v1/yang-youyan.webp](../../../docs/art/portrait-sources/transparent-v1/yang-youyan.webp)
2. [public/assets/backgrounds/songjiang-night.webp](../../../public/assets/backgrounds/songjiang-night.webp)

```text
Create one production-ready TRANSPARENT visual novel sprite for the original Chinese mystery game 杏花牒. Image 1 is a rough old character reference for identity. Completely REPAINT in much more accomplished full-color art direction matching image 2, the game's actual hand-painted rainy Songjiang night cover. Imagine the same painter has stepped right up to this character in that lantern-lit canal town. Give this portrait the exact cover's depth of paint, luminous warm amber on the left cheek and edge of the hair and silks, cool reflected blue-green moonlight on the right, deep inky blacks and muted mineral pigments. Elegant, romantic, slightly melancholic Chinese period illustration with sophisticated naturalistic facial anatomy, exquisitely expressive dark eyes true to human proportions, subtly flushed skin, delicate free strands, brocade and linen that hold the light, fine traditional gongbi brushwork with broken painterly edges and watercolor variation. No comic outlines, anime, glossy 3D, photorealism, stiff mannequin, washed-out paper or ink splashes. Make the character vivid and legible against a future dark background. Keep color transitions and nuanced shadows WITHIN the silhouette.
Portrait 2:3. One single adult, big waist-up, from just above hair to just below belt. Small transparent top margin ~4%, show entire hair, hat, both shoulders and arms within sides, head plus hair about a third of the composition. Face in upper third, any important prop at chest level. Robe or outerwear runs solidly off the bottom edge in a clean crop. True RGBA transparency all around character, all face and clothing opaque. Absolutely NO background, view, water, fog, loose petals, effects, window, umbrella, frame, white sticker border, lettering, seals or watermark.

Yang Youyan 杨幽妍, the intelligent young adult Ming woman with a red umbrella on the cover, here seen from the FRONT empty-handed, without umbrella. 24-year-old Chinese poet. Three-quarter view facing screen RIGHT, looking slightly to screen right, quiet resolve in her subtly reddened eyes, lips closed, a soulful, poised, strong and beautiful face. Dark hair in a classical soft coiled bun held with her distinctive slender silver hairpin shaped like a bare apricot twig, a tiny pale pink apricot flower nestled next to it like the one on the cover, small drop earring. Reconcile image 1 costume with the cover: a soft warm ivory crossed-collar gown with luminous sleeves, a fitted light tea-brown sleeveless Ming vest with finely painted sparse apricot branch embroidery in bronze, blush and dull gold thread, narrow celadon trim, and a vivid cinnabar red silk tie at a jade-toned waist sash. Elegant, historically grounded, not aristocratic. She holds her hands modestly inside folded sleeves low in front of her waist.
```

## 沈澈

1. [docs/art/portrait-sources/transparent-v1/shen-che.webp](../../../docs/art/portrait-sources/transparent-v1/shen-che.webp)
2. [public/assets/backgrounds/songjiang-night.webp](../../../public/assets/backgrounds/songjiang-night.webp)

```text
Create one production-ready TRANSPARENT visual novel sprite for the original Chinese mystery game 杏花牒. Image 1 is a rough old character reference for identity. Completely REPAINT in much more accomplished full-color art direction matching image 2, the game's actual hand-painted rainy Songjiang night cover. Imagine the same painter has stepped right up to this character in that lantern-lit canal town. Give this portrait the exact cover's depth of paint, luminous warm amber on the left cheek and edge of the hair and silks, cool reflected blue-green moonlight on the right, deep inky blacks and muted mineral pigments. Elegant, romantic, slightly melancholic Chinese period illustration with sophisticated naturalistic facial anatomy, exquisitely expressive dark eyes true to human proportions, subtly flushed skin, delicate free strands, brocade and linen that hold the light, fine traditional gongbi brushwork with broken painterly edges and watercolor variation. No comic outlines, anime, glossy 3D, photorealism, stiff mannequin, washed-out paper or ink splashes. Make the character vivid and legible against a future dark background. Keep color transitions and nuanced shadows WITHIN the silhouette.
Portrait 2:3. One single adult, big waist-up, from just above hair to just below belt. Small transparent top margin ~4%, show entire hair, hat, both shoulders and arms within sides, head plus hair about a third of the composition. Face in upper third, any important prop at chest level. Robe or outerwear runs solidly off the bottom edge in a clean crop. True RGBA transparency all around character, all face and clothing opaque. Absolutely NO background, view, water, fog, loose petals, effects, window, umbrella, frame, white sticker border, lettering, seals or watermark.

Shen Che 沈澈, present-day Chinese literature graduate student and detective, 24-year-old man, slender, bookish with a well-defined chin, a few tousled black locks brushed over his forehead, precise thin silver wire-rim glasses, handsome, observant, calm and pensive. Eyes visible through clear lenses. Maintain his identity, costume and book from image 1. Slightly turn his body and gaze towards screen LEFT into the conversation, nearly frontal three-quarter view. A cool blue gray modern mandarin-collar shirt, dark petrol navy modern tailored jacket, matte woven textile with small details of stitching at lapels, subtle warm reflections from the lanterns. Holding an indigo clothbound Chinese stitched notebook vertically against his chest with both hands in a comfortable grip. Book has ivory page edges, a slim blank title slip with no writing, and a tiny cinnabar bookmark cord, beautifully lived in. Anatomically natural hands. He is fully modern, not dressed in historical costume. The same painterly treatment and colors as the cover.
```

## 陈继儒

1. [docs/art/portrait-sources/transparent-v1/chen-jiru.webp](../../../docs/art/portrait-sources/transparent-v1/chen-jiru.webp)
2. [public/assets/backgrounds/songjiang-night.webp](../../../public/assets/backgrounds/songjiang-night.webp)

```text
Create one production-ready TRANSPARENT visual novel sprite for the original Chinese mystery game 杏花牒. Image 1 is a rough old character reference for identity. Completely REPAINT in much more accomplished full-color art direction matching image 2, the game's actual hand-painted rainy Songjiang night cover. Imagine the same painter has stepped right up to this character in that lantern-lit canal town. Give this portrait the exact cover's depth of paint, luminous warm amber on the left cheek and edge of the hair and silks, cool reflected blue-green moonlight on the right, deep inky blacks and muted mineral pigments. Elegant, romantic, slightly melancholic Chinese period illustration with sophisticated naturalistic facial anatomy, exquisitely expressive dark eyes true to human proportions, subtly flushed skin, delicate free strands, brocade and linen that hold the light, fine traditional gongbi brushwork with broken painterly edges and watercolor variation. No comic outlines, anime, glossy 3D, photorealism, stiff mannequin, washed-out paper or ink splashes. Make the character vivid and legible against a future dark background. Keep color transitions and nuanced shadows WITHIN the silhouette.
Portrait 2:3. One single adult, big waist-up, from just above hair to just below belt. Small transparent top margin ~4%, show entire hair, hat, both shoulders and arms within sides, head plus hair about a third of the composition. Face in upper third, any important prop at chest level. Robe or outerwear runs solidly off the bottom edge in a clean crop. True RGBA transparency all around character, all face and clothing opaque. Absolutely NO background, view, water, fog, loose petals, effects, window, umbrella, frame, white sticker border, lettering, seals or watermark.

Chen Jiru 陈继儒, the elder Ming dynasty literatus. An original fictional interpretation based on image 1. Very distinctive intelligent older Chinese man in his early sixties, slender angled face with high cheekbones and warm lines at the corners of narrow, shrewd but kindly eyes, expressive swept salt and pepper brows, neatly flowing grey moustache and a fine tapered grey Chinese scholar's beard. Head and chest turned slightly towards screen LEFT. A composed knowing gaze, hint of regret. A simple black folded Dongpo scholar's cloth cap and flowing wide-sleeved, ink-brown and warm ochre scholar's robe with finely woven charcoal lapels, layered white inner collar, subtle tone-on-tone distant mountains ink design in fabric of the sleeves. With his right hand at chest height he delicately holds one straight slim calligraphy brush diagonally as in image 1, the fine visible bristles tipped in brilliant cinnabar red ink, the other hand tucked away within a fold of the wide sleeve below. Natural fingers. Dignified, no ornament except brush, no splatters.
```

## 张圣清

1. [docs/art/portrait-sources/transparent-v1/zhang-shengqing.webp](../../../docs/art/portrait-sources/transparent-v1/zhang-shengqing.webp)
2. [public/assets/backgrounds/songjiang-night.webp](../../../public/assets/backgrounds/songjiang-night.webp)

```text
Create one production-ready TRANSPARENT visual novel sprite for the original Chinese mystery game 杏花牒. Image 1 is a rough old character reference for identity. Completely REPAINT in much more accomplished full-color art direction matching image 2, the game's actual hand-painted rainy Songjiang night cover. Imagine the same painter has stepped right up to this character in that lantern-lit canal town. Give this portrait the exact cover's depth of paint, luminous warm amber on the left cheek and edge of the hair and silks, cool reflected blue-green moonlight on the right, deep inky blacks and muted mineral pigments. Elegant, romantic, slightly melancholic Chinese period illustration with sophisticated naturalistic facial anatomy, exquisitely expressive dark eyes true to human proportions, subtly flushed skin, delicate free strands, brocade and linen that hold the light, fine traditional gongbi brushwork with broken painterly edges and watercolor variation. No comic outlines, anime, glossy 3D, photorealism, stiff mannequin, washed-out paper or ink splashes. Make the character vivid and legible against a future dark background. Keep color transitions and nuanced shadows WITHIN the silhouette.
Portrait 2:3. One single adult, big waist-up, from just above hair to just below belt. Small transparent top margin ~4%, show entire hair, hat, both shoulders and arms within sides, head plus hair about a third of the composition. Face in upper third, any important prop at chest level. Robe or outerwear runs solidly off the bottom edge in a clean crop. True RGBA transparency all around character, all face and clothing opaque. Absolutely NO background, view, water, fog, loose petals, effects, window, umbrella, frame, white sticker border, lettering, seals or watermark.

Zhang Shengqing 张圣清. Young adult late Ming Chinese scholar and flute player in his early 20s. A handsome, softly angular, clean-shaven face with long gentle eyes, straight dark brows and a wistful almost-smile as though recognizing someone over time. Young and very sensitive, restrained, refined, slight 3/4 turn toward screen RIGHT with gaze that way. His plain neatly folded dark umber soft cloth scholar cap, tea-brown cross-collar long scholar's robe with narrow warm ivory inner layers, darker brown simple cloth belt as in image 1. Subtle tone-on-tone bamboo shadows woven into his outer robe; fine folds of gauzy silk and linen in the light. No jewels or gold trim. Cradling a single beautiful dark purple-brown bamboo xiao (vertical end-blown Chinese flute) diagonally with both hands in front of his torso. Top of flute above chest near shoulder; natural hands at rest, some round finger holes visible, quiet vertical rhythm, true to original. A tiny vermilion thread tied to the flute. No modern elements.
```

## 杨砚

1. [docs/art/portrait-sources/transparent-v1/yang-yan.webp](../../../docs/art/portrait-sources/transparent-v1/yang-yan.webp)
2. [public/assets/backgrounds/songjiang-night.webp](../../../public/assets/backgrounds/songjiang-night.webp)
3. [docs/art/portraits-v2/yang-youyan.png](../../../docs/art/portraits-v2/yang-youyan.png)

```text
Create one production-ready TRANSPARENT visual novel sprite for the original Chinese mystery game 杏花牒. Image 1 is a rough old character reference for identity. Completely REPAINT in much more accomplished full-color art direction matching image 2, the game's actual hand-painted rainy Songjiang night cover. Imagine the same painter has stepped right up to this character in that lantern-lit canal town. Give this portrait the exact cover's depth of paint, luminous warm amber on the left cheek and edge of the hair and silks, cool reflected blue-green moonlight on the right, deep inky blacks and muted mineral pigments. Elegant, romantic, slightly melancholic Chinese period illustration with sophisticated naturalistic facial anatomy, exquisitely expressive dark eyes true to human proportions, subtly flushed skin, delicate free strands, brocade and linen that hold the light, fine traditional gongbi brushwork with broken painterly edges and watercolor variation. No comic outlines, anime, glossy 3D, photorealism, stiff mannequin, washed-out paper or ink splashes. Make the character vivid and legible against a future dark background. Keep color transitions and nuanced shadows WITHIN the silhouette.
Portrait 2:3. One single adult, big waist-up, from just above hair to just below belt. Small transparent top margin ~4%, show entire hair, hat, both shoulders and arms within sides, head plus hair about a third of the composition. Face in upper third, any important prop at chest level. Robe or outerwear runs solidly off the bottom edge in a clean crop. True RGBA transparency all around character, all face and clothing opaque. Absolutely NO background, view, water, fog, loose petals, effects, window, umbrella, frame, white sticker border, lettering, seals or watermark.
Image 3 is a finished portrait from the same game. Match her painterly brushwork, face scale, warm/cool rim lighting and tilt of the shoulders, while making THIS character the modern-day woman in Image 1, with her own hairstyle, face, work clothes and props.

Yang Yan 杨砚. Present-day woman, a 26-year-old Chinese museum book conservator; a strikingly intelligent, softly oval face, reserved, calm, kind but slightly mysterious gaze with lips closed. A little three-quarter turn and gaze toward screen LEFT. Dark hair in a NEAT LOW bun with simple horizontal warm brown wooden pin and a couple of wisps framing her cheek. Modern understated Chinese-inspired cotton crossed blouse in warm moon white with a smoke-taupe linen work jacket, casually rolled-up sleeves, subtle blue-green shadows on the jacket. Keep her modern and professional, no historical dress or jewelry. Wearing close-fitting white cotton conservation gloves on BOTH hands. She gently supports a slim antique thread-bound book with aged ivory paper and a soft teal cover at chest level as the other white-gloved hand tends to its pages. Graceful natural fingers. Both hands and the book fully inside the frame. A hint of barely visible small pale marks on the exposed inner wrist, like a fading imprint of a row of tiny beads, NOT a bracelet. A single vermilion silk ribbon bookmark, no letters.
```

## 杨幽妍 · 垂泪

1. [docs/art/portraits-v2/yang-youyan.png](../../../docs/art/portraits-v2/yang-youyan.png)
2. [docs/art/portrait-sources/transparent-v1/yang-youyan-sad.webp](../../../docs/art/portrait-sources/transparent-v1/yang-youyan-sad.webp)

```text
Use case: precise character portrait edit for a visual novel. Image 1 is the FINISHED original character illustration. Produce a matching emotional alternate sprite of exactly this character. Local edit inside her face ONLY. Preserve her identity, jaw, facial proportions, camera angle, pose and framing, position and scale, silhouette, every hair strand and accessory, all fabric, props, light, colors, delicate painterly texture and finish of image 1. Everything below her chin and outside her face remains completely unchanged, as if tracing the original. Image 2 is only a guide to the change in emotion in the old game. Do not adopt its art style, mood lighting, outfit, pose or perspective. Return a single sprite just like image 1, 2:3 vertical, with true transparent alpha background and no graphics or text.

Yang Youyan 杨幽妍 has just remembered a heartbreaking injustice. Make the sadness clearly readable in the eyes, especially at small size: pinch and lift inner ends of eyebrows, lower her gaze towards lower right, redden her lower eyelids a little, welling tears and one tiny luminous tear on her nearer cheek. Lips just barely parted with corners trembling down. Heartbreaking, inward, quiet sorrow held in with dignity. No sobbing or grimace. Keep her head and shoulders still.
```

## 杨砚 · 忧思

1. [docs/art/portraits-v2/yang-yan.png](../../../docs/art/portraits-v2/yang-yan.png)
2. [docs/art/portrait-sources/transparent-v1/yang-yan-sad.webp](../../../docs/art/portrait-sources/transparent-v1/yang-yan-sad.webp)

```text
Use case: precise character portrait edit for a visual novel. Image 1 is the FINISHED original character illustration. Produce a matching emotional alternate sprite of exactly this character. Local edit inside her face ONLY. Preserve her identity, jaw, facial proportions, camera angle, pose and framing, position and scale, silhouette, every hair strand and accessory, all fabric, props, light, colors, delicate painterly texture and finish of image 1. Everything below her chin and outside her face remains completely unchanged, as if tracing the original. Image 2 is only a guide to the change in emotion in the old game. Do not adopt its art style, mood lighting, outfit, pose or perspective. Return a single sprite just like image 1, 2:3 vertical, with true transparent alpha background and no graphics or text.

Yang Yan 杨砚 grows noticeably sad and worried as a memory of a lost woman comes to her. Tilt inner brows up and draw them closer, drop her gaze toward the book at lower left, eyes glossy with emotion, mouth corners gently downturned, lips slightly parted in hesitation. Subtle grief, still dignified and intelligent, no crying or grimace. Keep head and shoulders steady, hands, gloves and book EXACTLY as in image 1.
```

## 杨幽妍 · 释然

1. [docs/art/portraits-v2/yang-youyan.png](../../../docs/art/portraits-v2/yang-youyan.png)
2. [public/assets/backgrounds/songjiang-dawn.webp](../../../public/assets/backgrounds/songjiang-dawn.webp)

```text
Use case: emotional expression variant of a finished 2:3 game sprite. Edit ONLY the first image. Image 2 is a lighting reference ONLY. Preserve exactly the same character, age, framing, costume, elegant hand-painted texture, original angle and composition as image 1. Output ONLY the isolated character in the original size with TRUE RGBA TRANSPARENT background and opaque foreground. No lettering, landscape, umbrella, loose flowers, added elements, framing or watermark.

In the final scene of our game the exact line is “杨幽妍笑了” — after hundreds of years Yang Youyan finally smiles and lets go of her sorrow. Give her a distinct, tender and luminous smile of relief and gratitude. Tension completely leaves eyebrows, eyes soften, still open, glinting and gently crinkling, cheeks lifted and flushed, lip corners very visibly curved upward into a beautiful spontaneous but graceful smile (no exaggerated grin or open mouth). This smile must be readable when the sprite is small. Gaze to the right as before. Keep her entire silhouette, chin, proportions, positions, hairstyle, embroidered costume, sash, apricot twig silver hairpins and jewelry exactly the same. Gently shift only the light falling on her to a luminous peach and warm gold early spring sunrise to harmonize with image 2, retaining deep ink blacks and painterly detail. No tears. No other alterations.
```
