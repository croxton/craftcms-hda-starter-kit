/**
 * Revision
 *
 * Prompt user to hard-refresh the page when a new app bundle is deployed
 */

class Revision {
  constructor() {

    htmx.on('htmx:afterSwap', (htmxEvent) => {
      // the latest application revision value
      let revision;
      try {
        revision = htmxEvent.detail.xhr.getResponseHeader('x-revision');
      } catch (e) {
        revision = null;
      }

      // Revision header isn't set for Sprig requests
      if (revision) {
        // the revision value currently loaded for this client
        let currentRevision = revision;
        const metaRev = document.querySelector('meta[name="application-name"]');
        if (metaRev) {
          currentRevision = metaRev.dataset.revision;
        }

        // New revision deployed, so we need to hard refresh - alert user with a dialog
        if (currentRevision !== revision) {
          document.documentElement.classList.add('is-revision');
        }
      }
    });
  }
}

export default Revision;
