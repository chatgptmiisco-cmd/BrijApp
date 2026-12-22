# Design system

## Idea
A lamp-lit walk from dusk to dawn: maroon night, saffron glow, ivory paper, forest green for service. Each section has its own
atmosphere (night sky hero, maroon story track, ivory feature stage, ink-dark listening room, paper heritage, forest seva, ivory vision,
sunrise download) and one type system holds them together.

## Colour
The suggested palette was kept and tuned to the app's Vrindavan theme (primary `#8C1F30`, background `#FDF6EF`).

| Token | Value | Use |
| --- | --- | --- |
| ivory | `#FAF6ED` | page ground |
| paper | `#F2E8D6` | heritage section |
| maroon / maroon-deep | `#451F28` / `#2E1219` | night sections, hero |
| brand | `#8C1F30` | the app's own red: buttons, links, eyebrows on light |
| saffron | `#D88B39` | glow and accents on dark only (it fails contrast on ivory) |
| gold / gold-soft | `#C5A46D` / `#E6CF9F` | numerals, rules, highlighted words |
| forest / forest-deep | `#344D3D` / `#22352A` | My Seva, "Available" chip |
| ink / ink-soft | `#1C1815` / `#5B4D45` | text; the Shravan room |

Measured contrast: body text `ink-soft` on `ivory` 7.5:1; `brand` on `ivory` 8.3:1; ivory on maroon 13.2:1. Secondary light text is ivory at 55 to 90 % opacity: at least 5.0:1 on maroon, 4.7:1 on forest (never below 65 % there) and 5.7:1 on ink. Feature numerals on ivory use a darker gold (`#7f6026`) because the palette gold is only 2.2:1 on ivory. Text over the hero painting was judged by eye, not measured.

## Type
- Display: Cormorant Garamond (italic for Hindi translations and the hero tagline). Hindi falls back to Noto Serif Devanagari.
- Body: Manrope, with Noto Sans Devanagari for Hindi. Hindi gets a looser line height (1.8) and no letter-spacing or capitals.
- Inside the phones: Lora, the serif the app itself uses, so recreated screens match the real Home screenshot.
- Scale: `display-xl` hero, `display-lg` section titles, `display-md` feature titles, `eyebrow` small tracked labels. All fluid with `clamp`.

## Components (src/components)
| Component | Purpose |
| --- | --- |
| `Phone`, `Shot` | Phone frame; scales a 390 x 844 design (or a real screenshot) to any width |
| `screens/*` | Eight recreated app screens plus shared pieces (`ui.tsx`) |
| `Nav` | Transparent over the hero, solid ivory after 40 px; full-screen menu below 1024 px; language switch |
| `Hero` | Layered night sky, painting and skyline with parallax; three floating phones with pointer tilt |
| `Discover` | Pinned horizontal story track (desktop) or swipeable snapping row (phone, reduced motion) |
| `Features` | Sticky phone whose screen changes as each feature crosses the middle of the viewport; inline phones on small screens |
| `Shravan`, `Heritage`, `Seva`, `Vision`, `Download`, `Footer` | One section each |
| `Magnetic` | Buttons that lean toward the pointer |
| `Motion` | Lenis smooth scrolling, reveals, mask reveals, parallax (data attributes) |

## Motion
| Effect | Where | Technique |
| --- | --- | --- |
| Staggered headline reveal | Hero | CSS keyframes (runs before any script) |
| Multi-layer parallax | Hero, Shravan, Seva, Vision, Download | GSAP ScrollTrigger scrub, `data-parallax` |
| Floating, tilting phones, subtle 3D | Hero, Seva | CSS float, `perspective` + GSAP quickTo on pointer |
| Horizontal storytelling with drift | Discover | Pin + scrub, container animation |
| Scroll-driven screen change | Features | IntersectionObserver driving a cross-fade and slide |
| Image mask reveal | Vision | `clip-path` inset + inner scale |
| Category transitions | Heritage | `clip-path` swap on hover or tap |
| Decorative waveform | Shravan | CSS bar animation |
| Magnetic buttons | Nav, Hero | GSAP quickTo, fine pointers only |

**Reduced motion.** With `prefers-reduced-motion: reduce`: no smooth scrolling, no pinning (Discover becomes a normal swipe row), no parallax,
reveals or floating, and the hero text shows at once. **Touch devices.** No pointer tilt or magnetic effects; no pin on screens under 900 px.
Heavy work is limited to transforms and opacity.

## Accessibility
Skip link; one `h1`; landmarks (`header`, `nav`, `main`, `footer`); real buttons and links with visible focus rings; the heritage list is an ARIA
tablist; phones have text labels and hide their drawn contents from screen readers; `lang` is set per page and on the Hindi/English fragments;
disabled store buttons use `aria-disabled`.
