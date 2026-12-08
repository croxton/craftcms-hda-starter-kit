/**
 * Metadata
 *
 * Update <head> metadata from the newly swapped page
 */

// <meta> data, page-specific <link> tags and JSON-LD structured data
// Note that hx-boost automatically swaps the <title> tag
const SELECTOR =
  'head > meta:not([data-revision]), head *[rel="canonical"], head *[rel="alternate"], body script[type="application/ld+json"]';

class Metadata {
  constructor() {
    htmx.on('htmx:beforeSwap', (htmxEvent) => {
      // Only full page navigations carry page metadata: ignore partial
      // requests (e.g. Sprig components) and error responses
      if (!htmxEvent.detail.boosted || !htmxEvent.detail.shouldSwap) {
        return;
      }

      const incomingDOM = new DOMParser().parseFromString(htmxEvent.detail.xhr.response, 'text/html');
      const incoming = incomingDOM.querySelectorAll(SELECTOR);

      // Leave the current metadata alone if the response has none to replace it
      if (!incomingDOM.querySelector('head > meta')) {
        return;
      }

      document.querySelectorAll(SELECTOR).forEach((e) => {
        e.remove();
      });
      incoming.forEach((e) => {
        if (e.tagName === 'SCRIPT') {
          document.body.appendChild(e);
        } else {
          document.head.appendChild(e);
        }
      });
    });
  }
}

export default Metadata;
