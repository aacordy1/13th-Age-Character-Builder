# 13th Age 2e Character Builder

A free, unofficial fan tool for building 13th Age Second Edition characters and filling in a character sheet PDF. It is one HTML file that runs in the browser, online or offline.

- Keeps a roster of characters, so you can level them up as you play.
- Works out the numbers, and fills the general sheet or your class sheet.
- Can add rules reference pages for your character's features.

## Using it

1. Open the page, or save it with **Download this page to use offline** in the ⋯ menu.
2. Get your sheet from [Pelgrane Press's 13th Age page](https://pelgranepress.com/13th-age/): the form-fillable general sheet or a class sheet, in US letter size.
3. Press **Fill character sheet PDF** and choose that file. The page detects which sheet it is and remembers it in your browser.

Characters and sheets stay in your browser and are not sent anywhere. An online page and a downloaded copy keep separate rosters. Use **Export all characters** in one and **Import characters** in the other to move them.

This repository contains no character sheets, because they are licensed for personal use only.

## Bugs and feedback

Use the **Report a bug / Give feedback** button on the page, or [open an issue](https://github.com/aacordy1/13th-Age-Character-Builder/issues/new/choose). Issues are public.

## Use of AI

AI helped write this project. Claude, by Anthropic, wrote much of the code in the HTML file and helps check and fix reported bugs.

## Rules text

Ability text follows the 13th Age 2e System Reference Document v2.0. Where its numbers differ from the Heroes' Handbook, the Handbook's are used.

## Notices

This website uses trademarks and/or copyrights owned by Fire Opal Media Inc., which are used under the Fire Opal Media Inc., 13th Age Community Use Policy. We are expressly prohibited from charging you to use or access this content. This website is not published, endorsed, or specifically approved by Fire Opal Media.

Rules text is used under the Open Game License v1.0a. See [OGL.txt](OGL.txt) for the licence and its copyright notice.

- **Open Game Content:** the names and rules text of kin, classes, talents, features, powers, spells, feats, companions and items, and the rules tables.
- **Not Open Game Content:** trademarks and other Product Identity of Fire Opal Media, Inc., and the program code, page design and fonts.

The page includes pdf-lib and fontkit (MIT License), and the Barlow Condensed and Sofia Sans Condensed fonts (SIL Open Font License 1.1).

## For maintainers

`node tools/check_builder.js SHEETS_DIR index.html [OLD.html]` tests the whole page. It needs Playwright and your own sheet PDFs. `tools/make_private.py` makes a personal copy with those PDFs built in. Never commit either the PDFs or that copy.
