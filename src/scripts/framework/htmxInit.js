/*
 * Htmx init
 *
 * Initialise htmx
 */

export default class HtmxInit {
  constructor() {
    // log all events for debugging
    //htmx.logger = function(elt, event, data) {
    //    if(console) {
    //        console.log("INFO:", event, elt, data);
    //    }
    //}
    //htmx.logAll();

    // lock down htmx
    htmx.config.selfRequestsOnly = true;
    htmx.config.allowScriptTags = false;
    htmx.config.scrollIntoViewOnBoost = false;

    // handle boosted link clicks for current page
    htmx.on('htmx:beforeRequest', (event) => {
      if (event.detail.boosted) {
        // Trying to load current page?
        // compare full URLs: link paths may be relative or absolute
        const normalise = (url) => {
          const parsed = new URL(url, window.location.href);
          parsed.hash = '';
          return parsed.href.replace(/\/+$/, '');
        };
        const thisPage = normalise(window.location.href);
        const requestedPage = normalise(event.detail.pathInfo.requestPath);
        if (thisPage === requestedPage) {
          // scroll to top
          window.scrollTo({top: 0, behavior: 'smooth'});
          // prevent reloading the same page
          event.preventDefault();
          return false;
        }
      }
    });

    // handle response and swap errors on page navigations:
    // hard redirect to the final path, to let Craft handle it.
    // Partial requests (e.g. Sprig components) are left alone.
    const redirectOnError = (event) => {
      if (!event.detail.boosted) {
        return;
      }
      const pathInfo = event.detail.pathInfo ?? {};
      const path = pathInfo.responsePath ?? pathInfo.finalRequestPath ?? null;
      if (!path) {
        return;
      }
      try {
        // paths are usually relative, so resolve them against this site
        const redirectUrl = new URL(path, window.location.origin);
        if (redirectUrl.origin === window.location.origin) {
          window.location.href = redirectUrl.href;
        }
      } catch (e) {
        // ignore
      }
    };
    htmx.on('htmx:responseError', redirectOnError);
    htmx.on('htmx:swapError', redirectOnError);

    // This extension adds the X-Requested-With header to requests with the value "XMLHttpRequest".
    htmx.defineExtension('ajax-header', {
      onEvent: function (name, evt) {
        if (name === 'htmx:configRequest') {
          evt.detail.headers['X-Requested-With'] = 'XMLHttpRequest';
        }
      },
    });
  }
}
