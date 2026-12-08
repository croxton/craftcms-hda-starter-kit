import { BoosterConductor, loadStrategies } from 'htmx-booster-pack';

export default class ConductorFactory extends BoosterConductor {
  constructor(extension = 'booster', conductors = []) {
    super(extension, conductors);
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

    let promises = loadStrategies(entry.strategy, entry.selector);

    Promise.all(promises)
      .then(() => {
        return import(`../components/local/${entry.conductor}.js`)
          .then((lazyConductor) => {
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
          });
      });
  }
}
