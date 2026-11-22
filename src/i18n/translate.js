/**
 * @param {string} key a message name from _locales/<lang>/messages.json
 * @param {string[]=} substitutions values for $1, $2, ... in the message
 * @returns {string} the message in the browser's UI language, or English when it is not translated
 */
export function translate(key, substitutions = []) {
  return chrome.i18n.getMessage(key, substitutions);
}

/**
 * Fills elements marked with data-i18n (text) and data-i18n-aria-label (aria-label).
 * @param {ParentNode} root
 */
export function translateDocument(root) {
  for (const element of root.querySelectorAll('[data-i18n]')) {
    element.textContent = translate(element.dataset.i18n);
  }
  for (const element of root.querySelectorAll('[data-i18n-aria-label]')) {
    element.setAttribute('aria-label', translate(element.dataset.i18nAriaLabel));
  }
}
