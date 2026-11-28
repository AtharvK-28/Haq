# Mazdoori Hisaab — Design System

The screen is a **mirror of the conversation**, not the interface. Design for someone who may not read, standing in sunlight, with dusty hands, on a cheap phone.

---

## 1. Principles

1. **One action:** the mic. Everything else is secondary and smaller.
2. **Show what you heard.** Every utterance and reply appears as a caption.
3. **Numbers are the hero.** Rupee amounts are the largest text after the mic.
4. **Colour carries state, plus an icon and a word.** Never colour alone. Brick is the app's identity (buttons, header card), never a money state: paid is green, owed is red.
5. **Calm and trustworthy.** It handles people's money. No playful gimmicks, no confetti.
6. **Bilingual by default.** Devanagari primary, Roman below it.

## 2. Colour tokens

Earthy, site-inspired palette: cement, brick, safety-yellow accents.

```css
:root {
  --bg:            #F6F3EE;  /* warm off-white (sun-readable) */
  --surface:       #FFFFFF;
  --surface-2:     #EFEAE2;  /* cement light */
  --border:        #D9D2C7;
  --text:          #1F1B16;  /* near-black, warm */
  --text-muted:    #5E564C;

  --primary:       #B5481F;  /* brick */
  --primary-hover: #983A16;
  --on-primary:    #FFFFFF;

  --accent:        #F2B705;  /* safety yellow: listening ring, highlights */
  --success:       #1E7B4F;  /* saved / haan */
  --warning:       #8F5C0C;  /* needs confirmation (5.7:1 on white, passes AA as text) */
  --danger:        #B42318;  /* error / mic blocked */
  --info:          #2F5D8A;

  --money-owed:    #B42318;  /* baaki */
  --money-paid:    #1E7B4F;  /* mile */
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme="light"]) {
    --bg:#15120F; --surface:#1E1A16; --surface-2:#2A251F; --border:#3A332B;
    --text:#F3EEE7; --text-muted:#B5AA9C;
    --primary:#E0693A; --primary-hover:#F07D4E; --on-primary:#1A0E08;
    --accent:#FFD23F; --success:#3FBF83; --warning:#E3A53B; --danger:#F0605A; --info:#7FB0E0;
    --money-owed:#F0605A; --money-paid:#3FBF83;
  }
}
:root[data-theme="dark"] { /* same values as the dark block above */ }
```
Contrast: all text pairs meet WCAG AA (4.5:1). Large numbers meet AAA.

## 3. Typography

- **Font:** `Mukta` (Google Fonts), which covers Devanagari and Latin with consistent metrics. Weights 400, 600, 700, 800. Fallback: `"Noto Sans Devanagari", system-ui, sans-serif`.
- Numbers use `font-variant-numeric: tabular-nums`.

| Token | Size / line height | Weight | Use |
|---|---|---|---|
| `display` | 48/56 | 800 | Total balance |
| `h1` | 32/40 | 700 | Screen titles |
| `h2` | 24/32 | 700 | Card titles, contractor names |
| `body-lg` | 20/30 | 400 | Captions (Devanagari) |
| `body` | 16/24 | 400 | General |
| `caption` | 14/20 | 400 | Roman subtitle, timestamps |
| `label` | 14/20 | 600, uppercase tracking 0.04em | Field labels |

Minimum body size is 16px. Captions are 20px because they're the core feedback.

## 4. Spacing, radius, elevation

- Spacing scale (px): 4, 8, 12, 16, 24, 32, 48, 64. Page gutter 16 (mobile) / 32 (desktop). Max content width 560px (call screen), 880px (diary).
- Radius: `sm` 8, `md` 12, `lg` 20, `full` 9999.
- Shadow: `card` = `0 1px 2px rgba(31,27,22,.06), 0 4px 12px rgba(31,27,22,.06)`. No heavy shadows.

## 5. Motion

- Durations: 120ms (press), 200ms (state change), 1200ms (listening pulse loop).
- Easing: `cubic-bezier(.2,.8,.2,1)`.
- Respect `prefers-reduced-motion`: replace the pulse with a static ring and the waveform with a level bar.

## 6. Components

### MicButton (hero)
- Size 128px (mobile) / 144px (desktop), circle, centred, bottom third of the screen (thumb zone).
- Icon: microphone 48px. Label under it (body-lg): "दबाकर बोलिए" / *Dabakar boliye*.
- States:

| State | Visual | Label |
|---|---|---|
| idle | `--primary` fill | दबाकर बोलिए · Hold to speak |
| listening | `--primary` fill plus 8px `--accent` ring, pulsing | सुन रहा हूँ… · Listening |
| processing | spinner inside, fill `--surface-2` | समझ रहा हूँ… · Understanding |
| speaking | speaker icon, `--info` ring | बोल रहा हूँ · Speaking |
| disabled/blocked | `--surface-2`, `--danger` outline, mic-off icon | माइक बंद है · Mic blocked |

- Interaction: press-and-hold **or** tap to toggle; keyboard Space/Enter; `aria-pressed`, `aria-live` label updates.

### Waveform
- 24 bars from `AnalyserNode` levels, 4px wide, 4px gap, `--accent`, height 8–40px. Hidden when not listening.

### CaptionList (conversation)
- A scrolling list, newest at the bottom, max 6 visible.
- **Worker bubble:** right-aligned, `--surface-2`, transcript text in body-lg, "आपने कहा" label.
- **App bubble:** left-aligned, `--surface` with a 4px left border in `--primary`; Devanagari in body-lg, Roman in caption `--text-muted` below.
- Interim transcript shown in italic, 60% opacity.
- `aria-live="polite"`.

### DraftCard (pending confirmation)
- Appears above the mic while CONFIRMING. Border 2px `--warning`, a "पुष्टि बाकी · Confirm" pill.
- Rows: date · contractor · site · tay ₹ · mile ₹ · **baaki ₹** (h2, `--money-owed`).
- Two large secondary buttons (for accessibility and demo only): ✓ हाँ / ✗ नहीं. Voice remains primary.
- On save: border turns `--success`, check icon, collapses after 1.2s.

### BalanceCard
- Contractor name (h2) and site (caption).
- Balance in `display` style, `--money-owed` if > 0, `--success` with "सब चुकता · All paid" if 0.
- "{n} दिन का" sub-label. ▶ "सुनिए" button speaks the balance.

### EntryRow
- Grid: date | contractor + site | tay | mile | baaki | status | ▶ audio.
- On mobile, collapses to a card with amounts in a row.
- Payment rows use the `--money-paid` amount with "भुगतान · Payment" tag.

### StatusPill
- Height 24, radius full, caption weight 600, icon plus word. Variants: success (सेव), warning (पुष्टि बाकी), danger (त्रुटि), info (ड्राफ्ट).

### Banner
- Full-width, top of page. Danger: "माइक नहीं मिला। Chrome में खोलें और माइक की अनुमति दें।" with a "Demo input" toggle. Info: "LLM key not set: using built-in parser".

### DemoInput (fallback)
- Collapsed by default under the mic: "⌨ Demo input (judges)". A single text field plus Send, passed through the same parser and dialog. Clearly secondary (caption-size link).

### PhoneBar
- Top bar: 📞 caller ID field (prefilled +91 98000 00001), language toggle (हिंदी | मराठी | English), Diary link, Reset demo (ghost button).

## 7. Screen layouts

**Call screen (mobile-first, 360–420px)**
```
┌ PhoneBar ─────────────────────────┐
│ Banner (if needed)                 │
│ CaptionList (flex-1, scroll)       │
│ DraftCard (when confirming)        │
│        ( MicButton 128 )           │
│       दबाकर बोलिए · Hold to speak  │
│        Waveform                    │
│   ⌨ Demo input                     │
└────────────────────────────────────┘
```
**Diary screen:** total balance (display) → BalanceCards grid (1 col mobile, 2 col desktop) → EntryRow list → "रिकॉर्ड बनाइए · Make record" button.

**Record screen (print):** white background, black text, no navigation. Header: "मज़दूरी हिसाब — मज़दूरी रिकॉर्ड", worker name and phone, contractor, generated date-time. Table of entries. Total owed. Footer: "यह रिकॉर्ड मज़दूर द्वारा स्वयं दर्ज और आवाज़ से पुष्टि किया गया है।" / "Self-recorded by the worker and voice-confirmed." `@media print` hides buttons.

## 8. Voice and copy tone

- Respectful and warm: "Raju bhai", "aap", short sentences (≤12 words spoken).
- Always end a confirmation with the question "सही है?".
- Never blame the user: "Awaaz saaf nahi aayi", not "You spoke unclearly".
- Money first: "450 बाकी" before details when space is tight.
- Roman captions use simple Hinglish, not formal Hindi transliteration.

## 9. Iconography and imagery

- Lucide icons, 1.75 stroke: mic, mic-off, volume-2, check, x, file-text, rotate-ccw, phone.
- No stock photos of workers; no illustrations of real people. Use a simple brick-pattern SVG motif (subtle, 4% opacity) on the record header only.

## 10. Accessibility checklist

- [ ] All controls keyboard reachable; visible 3px `--accent` focus ring
- [ ] Touch targets ≥ 48px (mic ≥ 128px)
- [ ] Every spoken reply also shown as text (`aria-live`)
- [ ] State never conveyed by colour alone
- [ ] `lang="hi"` on Devanagari spans, `lang="en"` on Roman
- [ ] Reduced-motion variant
- [ ] Works at 200% zoom without horizontal scroll

## 11. Tailwind mapping

Extend `theme.colors` with the CSS variables (`bg: 'var(--bg)'`, etc.), `fontFamily.sans: ['Mukta', ...]`, and `borderRadius` sm/md/lg. Use class names like `bg-surface text-text border-border`. No hard-coded hex values in components.
