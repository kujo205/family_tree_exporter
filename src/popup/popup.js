import { CRAWL_EVENT, CRAWL_PORT_NAME, GET_START_OPTIONS } from '../messaging/messages.js';
import { listColorSchemes, pickPreviewColors } from '../pdf/color-schemes.js';
import { getLanguage, listLanguages } from '../pdf/languages.js';
import { translate, translateDocument } from '../i18n/translate.js';
import { exportTree } from './export-output.js';

const DEFAULT_COLOR_SCHEME_ID = 'classic';

const startPersonSelect = document.getElementById('start-person');
const generationsInput = document.getElementById('generations');
const generationLimitRadio = document.getElementById('generation-limit');
const formatGroup = document.getElementById('format-group');
const gedcomOptions = document.getElementById('gedcom-options');
const includeSiblingsCheckbox = document.getElementById('include-siblings');
const pdfOptions = document.getElementById('pdf-options');
const colorSchemeGrid = document.getElementById('color-schemes');
const languageSelect = document.getElementById('language');
const exportButton = document.getElementById('export');
const cancelButton = document.getElementById('cancel');
const progressBar = document.getElementById('progress');
const statusLine = document.getElementById('status');

let activeTabId = 0;
let crawlPort = undefined;

colorSchemeGrid.replaceChildren(...listColorSchemes().map(toSwatchElement));
languageSelect.replaceChildren(...listLanguages().map(toLanguageOption));
languageSelect.value = pickLanguageIdForUi();
document.documentElement.lang = chrome.i18n.getUILanguage();
translateDocument(document);
generationsInput.addEventListener('focus', selectGenerationLimit);
formatGroup.addEventListener('change', showOptionsForFormat);
exportButton.addEventListener('click', startExport);
cancelButton.addEventListener('click', cancelExport);
showOptionsForFormat();
init();

async function init() {
  setStatus({ text: translate('statusLoading') });
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.url?.startsWith('https://www.familysearch.org/')) {
    setStatus({ text: translate('statusOpenFamilySearch') });
    return;
  }
  activeTabId = tab.id;
  try {
    const response = await chrome.tabs.sendMessage(activeTabId, { type: GET_START_OPTIONS });
    showStartOptions(response);
  } catch {
    setStatus({ text: translate('statusReloadTab'), tone: 'error' });
  }
}

function toSwatchElement(scheme) {
  const colors = pickPreviewColors(scheme);
  const label = document.createElement('label');
  label.className = 'swatch';
  const schemeName = translate(`colorScheme_${scheme.id}`);
  label.title = schemeName;
  label.innerHTML = `
    <input type="radio" name="color-scheme" value="${scheme.id}" ${scheme.id === DEFAULT_COLOR_SCHEME_ID ? 'checked' : ''} />
    <span class="swatch-preview"></span>
    <span class="swatch-name">${schemeName}</span>`;
  const preview = label.querySelector('.swatch-preview');
  preview.style.setProperty('--swatch-bg', colors.background);
  preview.style.setProperty('--swatch-banner', colors.banner);
  preview.style.setProperty('--swatch-fill', colors.fill);
  preview.style.setProperty('--swatch-accent', colors.accent);
  return label;
}

function toLanguageOption({ id, name }) {
  const element = document.createElement('option');
  element.value = id;
  element.textContent = name;
  return element;
}

function pickLanguageIdForUi() {
  const uiLanguageCode = chrome.i18n.getUILanguage().split('-')[0].toLowerCase();
  return getLanguage(uiLanguageCode).id;
}

function showOptionsForFormat() {
  pdfOptions.hidden = readChoice('format') !== 'portrait-pdf';
  gedcomOptions.hidden = readChoice('format') !== 'gedcom';
}

function showStartOptions({ options, error }) {
  if (options.length === 0) {
    setStatus({ text: error ?? translate('statusNoPerson'), tone: 'error' });
    return;
  }
  startPersonSelect.replaceChildren(...options.map(toPersonOption));
  exportButton.disabled = false;
  setStatus({ text: '' });
}

function toPersonOption({ personId, label, name, lifespan }) {
  const element = document.createElement('option');
  element.value = personId;
  element.textContent = `${label}: ${name} (${lifespan})`;
  return element;
}

function startExport() {
  crawlPort = chrome.tabs.connect(activeTabId, { name: CRAWL_PORT_NAME });
  crawlPort.onMessage.addListener(handleCrawlEvent);
  crawlPort.postMessage({
    type: CRAWL_EVENT.START,
    personId: startPersonSelect.value,
    maxGenerations: readMaxGenerations(),
    includeSiblings: readIncludeSiblings(),
  });
  showCrawlRunning();
  setStatus({ text: translate('statusCollecting') });
}

function cancelExport() {
  crawlPort?.postMessage({ type: CRAWL_EVENT.CANCEL });
  crawlPort?.disconnect();
  showCrawlStopped();
  setStatus({ text: translate('statusCancelled') });
}

function selectGenerationLimit() {
  generationLimitRadio.checked = true;
}

function readMaxGenerations() {
  if (readChoice('generation-mode') === 'all') {
    return undefined;
  }
  const value = parseInt(generationsInput.value, 10);
  const min = Number(generationsInput.min);
  const max = Number(generationsInput.max);
  return Number.isInteger(value) ? Math.min(max, Math.max(min, value)) : min;
}

function readIncludeSiblings() {
  return readChoice('format') === 'gedcom' && includeSiblingsCheckbox.checked;
}

function readChoice(name) {
  return document.querySelector(`input[name="${name}"]:checked`).value;
}

function readExportSettings() {
  return {
    format: readChoice('format'),
    colorSchemeId: readChoice('color-scheme'),
    detail: readChoice('detail'),
    languageId: languageSelect.value,
  };
}

function handleCrawlEvent(event) {
  if (event.type === CRAWL_EVENT.PROGRESS) {
    setStatus({ text: describeProgress(event.progress) });
  }
  if (event.type === CRAWL_EVENT.DONE) {
    finishExport(event.tree);
  }
  if (event.type === CRAWL_EVENT.FAILED) {
    showCrawlStopped();
    setStatus({ text: translate('statusFailed', [event.message]), tone: 'error' });
  }
}

function describeProgress({ peopleFound, generation, siblings }) {
  if (siblings === undefined) {
    return translate('statusProgress', [String(peopleFound), String(generation)]);
  }
  return translate('statusProgressSiblings', [String(peopleFound), String(siblings.requestCount), String(siblings.requestTotal)]);
}

async function finishExport(tree) {
  const peopleCount = tree.people.length + (tree.relatives?.length ?? 0);
  setStatus({ text: translate('statusBuilding', [String(peopleCount)]) });
  try {
    await exportTree({ tree, settings: readExportSettings() });
    setStatus({ text: translate('statusDone', [String(peopleCount)]), tone: 'success' });
  } catch (error) {
    setStatus({ text: translate('statusFailed', [error.message]), tone: 'error' });
  }
  showCrawlStopped();
}

function showCrawlRunning() {
  exportButton.disabled = true;
  cancelButton.hidden = false;
  progressBar.hidden = false;
}

function showCrawlStopped() {
  exportButton.disabled = false;
  cancelButton.hidden = true;
  progressBar.hidden = true;
}

function setStatus({ text, tone = 'neutral' }) {
  statusLine.textContent = text;
  statusLine.dataset.tone = tone;
}
