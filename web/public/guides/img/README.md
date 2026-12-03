# Guide screenshots

Put one screenshot per step here. The guide player finds them by name, so no JSON edit is needed:

    <brand>/<guideId>/<stepId>.webp   (or .png / .jpg)
    default/<guideId>/<stepId>.webp   used when the brand has none

Example: `honor/wa-delete-chat/bin.png` is step "bin" of "wa-delete-chat" on Honor phones.

Brand folders: honor, samsung, xiaomi, oppo, vivo, realme, huawei.

## Drawn pictures (.svg)

Every step already has a drawn picture (`.svg`), made by `npm run guide-art` (`web/scripts/guide-art.mjs`).
That script also writes each step's `highlight` into the guide JSON, so edit the script, not the SVGs.
The order is: any real `.webp/.png/.jpg` (brand folder, then default), then the drawings. A real screenshot
therefore replaces the drawing as soon as you add it. When you add one, also redraw its `highlight` with the dev
tool below, because the button won't sit in exactly the same place as in the drawing. Running `guide-art` again
would overwrite that highlight, so re-run it only to change the drawings.

The built site only requests pictures listed in `src/lib/guide-images.json`. That list is rebuilt before every
`npm run dev` and `npm run build`; the dev server ignores it, so new screenshots show without a restart.

Before adding a screenshot:
- Blur or crop real contacts' names, numbers and photos (or use a demo WhatsApp account).
- Never include a screen that shows a code, password or bank details.

To circle the button: run `npm run dev`, open the step, press "draw highlight (dev only)", drag a box
over the button, tap the JSON line to copy it, and paste it into the step (or its `byBrand.<brand>`)
in `web/src/guides/<guideId>.json`.
