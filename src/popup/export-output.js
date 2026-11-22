import { getColorScheme } from '../pdf/color-schemes.js';
import { renderGedcom } from '../gedcom/render-gedcom.js';
import { getLanguage } from '../pdf/languages.js';
import { renderPortraitPdf } from '../pdf/render-portrait-pdf.js';

/**
 * @typedef {Object} ExportSettings
 * @property {'portrait-pdf' | 'json' | 'gedcom'} format
 * @property {string} colorSchemeId
 * @property {'compact' | 'detailed'} detail
 * @property {string} languageId
 */

/**
 * Turns a crawled tree into a downloaded file.
 * @param {{ tree: import('../crawler/crawl-ancestry.js').AncestryTree, settings: ExportSettings }} request
 * @returns {Promise<void>}
 */
export async function exportTree({ tree, settings }) {
  if (settings.format === 'json') {
    downloadBlob({
      blob: new Blob([JSON.stringify(tree, null, 2)], { type: 'application/json' }),
      filename: `${findRootName(tree)}_Family-tree-data.json`,
    });
    return;
  }
  if (settings.format === 'gedcom') {
    downloadBlob({
      blob: new Blob([renderGedcom({ tree, exportedAt: new Date() })], { type: 'text/plain;charset=utf-8' }),
      filename: `${findRootName(tree)}_Family-tree.ged`,
    });
    return;
  }
  const bytes = await renderPortraitPdf({
    tree,
    colorScheme: getColorScheme(settings.colorSchemeId),
    detail: settings.detail,
    language: getLanguage(settings.languageId),
    fontBytes: await loadFontBytes(),
    exportedAt: new Date(),
  });
  downloadBlob({
    blob: new Blob([bytes], { type: 'application/pdf' }),
    filename: `${findRootName(tree)}_Pedigree_${tree.generationCount}-generations.pdf`,
  });
}

function findRootName(tree) {
  const root = tree.people.find((person) => person.id === tree.rootId);
  const safeName = (root?.name ?? '').replace(/[\\/:*?"<>|]/g, '').trim().replace(/\s+/g, '_');
  return safeName === '' ? tree.rootId : safeName;
}

async function loadFontBytes() {
  const [regular, bold] = await Promise.all([
    fetchBytes('assets/fonts/NotoSans-Regular.ttf'),
    fetchBytes('assets/fonts/NotoSans-Bold.ttf'),
  ]);
  return { regular, bold };
}

async function fetchBytes(extensionPath) {
  const response = await fetch(chrome.runtime.getURL(extensionPath));
  return response.arrayBuffer();
}

function downloadBlob({ blob, filename }) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}
