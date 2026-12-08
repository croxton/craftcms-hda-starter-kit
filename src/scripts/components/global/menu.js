/**
 * Main menu
 */

class Menu {
  constructor() {
    const menuButtons = document.querySelectorAll('.c-menu a');

    // Mark current links with an 'is-current' class, and the exact page with aria-current
    htmx.on('htmx:pushedIntoHistory', (htmxEvent) => {
      this.manageMenuState(menuButtons, String(htmxEvent.detail.path));
    });

    htmx.on('htmx:historyRestore', (htmxEvent) => {
      this.manageMenuState(menuButtons, String(htmxEvent.detail.path));
    });

    // initial state
    this.manageMenuState(menuButtons, window.location.href);
  }

  /**
   * Normalise a URL to its pathname, without a trailing slash
   *
   * @param {string} url
   * @returns {string|null} null for links to other websites
   */
  pathOf(url) {
    const parsed = new URL(url, window.location.origin);
    if (parsed.origin !== window.location.origin) {
      return null;
    }
    return parsed.pathname.replace(/\/+$/, '') || '/';
  }

  manageMenuState(menuButtons, requestedUrl) {
    const requestedPath = this.pathOf(requestedUrl);

    menuButtons.forEach((button) => {
      const buttonPath = this.pathOf(button.href);

      // the link points to exactly this page
      const isPage = buttonPath !== null && buttonPath === requestedPath;

      // the link is for this page or a parent section of it
      // (the homepage only matches itself)
      const isCurrent =
        isPage ||
        (buttonPath !== null && buttonPath !== '/' && requestedPath.startsWith(buttonPath + '/'));

      button.classList.toggle('is-current', isCurrent);

      // aria-current="page" is only valid for the link to the current page itself
      if (isPage) {
        button.setAttribute('aria-current', 'page');
      } else {
        button.removeAttribute('aria-current');
      }
    });
  }
}

export default Menu;
