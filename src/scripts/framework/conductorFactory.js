import { BoosterConductor, loadStrategies } from 'htmx-booster-pack';

export default class ConductorFactory extends BoosterConductor {
  constructor(extension = 'booster', conductors = []) {
    super(extension, conductors);
  }

  /**
   * Manage the conductor lifecycle
   *
   * A conductor waiting on its loading strategy (e.g. 'visible') watches the
   * element that matched its selector when it started loading. If a swap
   * removes that element, cancel the load so it can start again for the
   * conductor's new elements.
   *
   * @param {object}  entry
   */
  lifeCycle(entry) {
    const pending = this.pendingLoads?.get(entry?.conductor);

    if (pending?.el && !pending.el.isConnected) {
      this.pendingLoads.delete(entry.conductor);
      this.loading = this.loading.filter(item => item !== entry.conductor);

      // let its loading strategies clean up
      this.publish('booster:detached', {
        selector: entry.selector,
        target: null,
      });
    }

    super.lifeCycle(entry);
  }

  /**
   * Import a conductor and run its constructor
   * We'll use lazy loading for the chunk file
   *
   * @param {object}  entry
   */
  lazyload(entry) {

    if (!/^[A-Za-z0-9]+$/.test(entry.conductor)) {
      console.warn(`Booster Pack: invalid conductor name "${entry.conductor}". Skipping.`);
      return;
    }

    if (this.loaded[entry.conductor] || this.loading.includes(entry.conductor)) {
      return;
    }

    this.loading.push(entry.conductor);

    // Created on first use: Booster registers conductors from its
    // constructor, before this class's own fields would be initialised.
    this.pendingLoads ??= new Map();

    // Loading strategies wait on the first element matching the selector
    const pending = {
      el: entry.selector ? document.querySelector(entry.selector) : null,
    };
    this.pendingLoads.set(entry.conductor, pending);
    const isCurrent = () => this.pendingLoads.get(entry.conductor) === pending;

    let promises = loadStrategies(entry.strategy, entry.selector);

    Promise.all(promises)
      .then((results) => {
        // A loading strategy resolves false when its element is swapped out
        if (!isCurrent() || results.includes(false)) {
          return null;
        }
        return import(`../components/local/${entry.conductor}.js`);
      })
      .then((lazyConductor) => {
        if (!lazyConductor || !isCurrent()) {
          return;
        }

        const ConductorClass = lazyConductor.default;

        // Do we have a default export?
        if (typeof ConductorClass !== 'function') {
          throw new TypeError(`Booster Pack: conductor ${entry.conductor} does not export a default class.`);
        }

        // Conductor selector is still in the dom after waiting for the load strategy?
        if (entry.selector && !document.querySelector(entry.selector)) {
          return;
        }

        const conductor = new ConductorClass(entry.selector);
        conductor.mounted = true;
        try {
          conductor.mount?.();
        } catch (error) {
          conductor.mounted = false;
          throw error;
        }

        this.loaded[entry.conductor] = conductor;
      })
      .catch((error) => {
        console.error(`Booster Pack: failed to load conductor ${entry.conductor}.`, error);
      })
      .finally(() => {
        if (isCurrent()) {
          this.pendingLoads.delete(entry.conductor);
          this.loading = this.loading.filter(item => item !== entry.conductor);
        }
      });
  }
}
