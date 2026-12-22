# Artwork generation prompts

No image-generation capability exists in the environment used to build this app, so these are prompts for the owner (or an illustrator) to run in a tool they have rights to use. Generate each asset separately, with NO text, buttons, numbers, logos or watermarks in the image. Export as WebP, keep file sizes as listed in ASSET_MANIFEST.md, and record the tool and licence terms there.

## Shared art direction (prepend to every prompt)

Premium Indian devotional illustration inspired by traditional Braj miniature paintings, refined contemporary digital painting, graceful and respectful Radha Krishna imagery, warm ivory and deep maroon colour harmony, muted antique gold, soft natural lighting, rich botanical detail, peaceful spiritual atmosphere, tasteful ornamentation, elegant composition. Avoid: cartoon style, neon or oversaturated colours, cheap poster look, distorted hands or faces, embedded text, watermarks, fake temple details.

## Prompts

1. **Home / section hero.** "Radha and Krishna seated together under a flowering tree, Krishna playing a flute, soft golden light, peacock feather in his crown, lotus and flower garlands. Composition: figures in the RIGHT 55% of the frame; the LEFT 45% is dark maroon-brown foliage that fades to solid #5A141B, with no detail, so text can sit there. 5:3 landscape, 1500x900."
2. **Passport cover.** "A closed antique passport-style book, deep maroon leather with gold border ornament and a gold peacock feather emblem in the centre, resting on ivory silk with a few lotus petals. No lettering. Soft shadow. 4:3, 1200x900."
3. **Region artwork (five images, same style).** "Illustrative watercolour-style scene of {Vrindavan: a ghat with a temple spire and kadamba trees | Govardhan: a rocky green hill with a sacred pond | Mathura: a river-front ghat with arched pavilions | Barsana: a hilltop temple among peacocks | Nandgaon: a village temple with cows at dusk}. Generic and illustrative, NOT a depiction of a specific real building. Warm ivory sky, muted gold light. 3:2, 900x600."
4. **Shravan story covers.** "Devotional storytelling scene for {Lifting of Govardhan | Mansi Ganga | Radha Kund and Shyam Kund | the spirit of parikrama}, miniature-painting style, centred subject, plain soft background at the edges for cropping to a square. 1:1, 900x900."
5. **Tile scenes (six).** "Small decorative vignette on transparent or ivory background: {winding path with trees | wooden tulsi mala with a tassel | carved temple arch | resting cow and calf | devotees seated in a circle | young plant with two leaves}. Flat, gentle, original. 1:1, 600x600."
6. **Seva hero.** "Krishna gently embracing a cow in a green grove, tender and respectful, soft light, maroon-and-gold tonal harmony. Figures on the right; left side calm foliage for text. 5:3, 1500x900."
7. **Passport stamps (per place).** "Round gold-and-maroon rubber-stamp style emblem with a simple outline of a temple spire and a lotus ring, aged ink texture. No lettering. 1:1, 400x400." Make one variant per place so each stamp is distinct.
8. **Decorative SVGs.** Gold divider with a small lotus, floral corner ornament, temple-silhouette strip: these can be drawn as SVG by a designer and added to `components/art/svg.ts`.

## Review before use
Check faces, hands and ornaments for distortion, confirm no embedded text, confirm the dark/negative space for hero text is clean, and keep a copy of the prompt and tool terms next to the file.
