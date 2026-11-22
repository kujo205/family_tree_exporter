# Chrome Web Store listing

## Name
Family Tree Exporter

## Summary (max 132 characters)
Export your FamilySearch ancestors as a PDF pedigree chart, in your language. Runs in your browser; nothing is sent anywhere else.

## Category
Productivity

## Description
Turn your FamilySearch family tree into a PDF you can print, share or archive.

Sign in at familysearch.org, click the extension icon, choose how many generations to export, and get a clean portrait pedigree chart with you at the bottom and your ancestors above.

- Portrait pedigree PDF, with the start person at the bottom
- Six color schemes, with or without birth places
- PDF text in English, Ukrainian, German, Spanish, Portuguese, French, Italian and Polish
- Names in any alphabet, including Cyrillic
- Every person links back to their FamilySearch page
- JSON export of the collected data, or GEDCOM for genealogy software
- Private: everything runs in your browser, with no servers of ours and no tracking

Requests are sent from your signed-in browser session, throttled and retried gently. Living people are masked by FamilySearch and appear without details.

Not affiliated with or endorsed by FamilySearch. FamilySearch is a trademark of Intellectual Reserve, Inc.

## Single purpose
Export a FamilySearch ancestry tree to a PDF, JSON or GEDCOM file.

## Permission justifications
- activeTab: when the user opens the popup, read the URL of the current tab to check it is a FamilySearch page and to find the person page that is open. Access is limited to the tab the user is looking at.
- Host permission https://www.familysearch.org/*: call the FamilySearch API with the user's own signed-in session to read the ancestry they asked to export, read the URL of the open FamilySearch tab to find the person page, and run the content script on FamilySearch pages. The extension does not touch any other site.
- Remote code: none. All code, including pdf-lib and fonts, is bundled in the package.

## Data usage disclosures
- Collected: personally identifiable information and website content (names, dates and places of people in the user's FamilySearch tree), processed locally only.
- Not sold, not transferred to third parties, not used for anything unrelated to the single purpose, not used for creditworthiness or lending.

## Privacy policy URL
https://github.com/kujo205/family_tree_exporter/blob/main/store/PRIVACY.md

## Support / homepage URL
https://github.com/kujo205/family_tree_exporter

## Instructions for reviewers (Test instructions field)
The extension only works for signed-in FamilySearch users. Create a free account at https://www.familysearch.org, open any person in Family Tree (for example, yourself), click the extension icon and press Export. A PDF downloads when the crawl finishes. No other account or setup is needed.

## Graphic assets (store/assets)
| Dashboard field | File | Size |
| --- | --- | --- |
| Store icon | assets/icons/icon-128.png | 128x128 |
| Screenshot 1 | screenshot-1-pedigree.png | 1280x800 |
| Screenshot 2 | screenshot-2-options.png | 1280x800 |
| Screenshot 3 | screenshot-3-colors.png | 1280x800 |
| Screenshot 4 | screenshot-4-languages.png | 1280x800 |
| Screenshot 5 | screenshot-5-privacy.png | 1280x800 |
| Small promo tile | promo-tile-440x280.png | 440x280 |
| Marquee promo tile (optional) | promo-marquee-1400x560.png | 1400x560 |

All example images use a fictional family.

## Translations
The popup follows the browser language (src/_locales). Translated store listings are in LISTING_TRANSLATIONS.md.
