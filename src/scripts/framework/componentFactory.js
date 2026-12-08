import { BoosterFactory, loadStrategies } from 'htmx-booster-pack';
import { createApp } from 'vue';

export default class ComponentFactory extends BoosterFactory {
  constructor(extension = 'booster') {
    super(extension);
  }

  /**
   * Import a component on demand, optionally using a loading strategy
   *
   * @param el
   */
  lazyload(el) {
    const type = el.dataset.type ?? 'local'; // default
    const component = el.dataset[this.extension];
    const strategy = el.dataset.load ?? null;
    const id = el.getAttribute('id');

    if (!/^[A-Za-z0-9]+$/.test(component)) {
      console.warn(`Booster Pack: invalid component name "${component}". Skipping.`);
      return;
    }

    if (!id) {
      console.warn(`Booster Pack: an instance of ${component} doesn't have an ID attribute. Skipping.`);
      return;
    }

    const selector = `#${CSS.escape(id)}`;

    // prevent duplicate component instances for the same dom element
    if (
      this.loaded.some((item) => item.selector === selector) ||
      this.loading.includes(selector)
    ) {
      return;
    }

    this.loading.push(selector);

    const promises = loadStrategies(strategy, selector);
    const load = this.startLoad(selector, el);

    // lazy load the component
    if (type === 'vue') {
      this.importVue(el, component, selector, promises, load);
    } else {
      this.importLocal(component, selector, promises, load);
    }
  }

  /**
   * Record a pending load, replacing (and so cancelling) any earlier load
   * for the same selector.
   *
   * The map is created on first use because Booster calls lazyload() from
   * its constructor, before this class's own fields would be initialised.
   *
   * @param {string} selector
   * @param {HTMLElement} el The element the component is being loaded for
   * @returns {{el: HTMLElement, isCurrent: function(): boolean, isValid: function(Array=): boolean, done: function(): void}}
   */
  startLoad(selector, el) {
    this.pendingLoads ??= new Map();

    const token = {};
    this.pendingLoads.set(selector, token);

    const isCurrent = () => this.pendingLoads.get(selector) === token;

    return {
      el,
      isCurrent,
      // Still worth loading? A loading strategy resolves false when its
      // element is swapped out, and the element must still be in the page
      // (a swap can replace it with a new element that has the same id).
      isValid: (results = []) => isCurrent() && !results.includes(false) && el.isConnected,
      done: () => {
        if (isCurrent()) {
          this.pendingLoads.delete(selector);
          this.loading = this.loading.filter(item => item !== selector);
        }
      },
    };
  }

  /**
   * Import a local component on demand, optionally using a loading strategy
   *
   * @param component
   * @param selector
   * @param promises
   * @param load The pending load, from startLoad()
   */
  importLocal(component, selector, promises, load) {

    Promise.all(promises)
      .then((results) => {

        if (!load.isValid(results)) {
          return null;
        }

        // 1. Import path must be relative
        // 2. Do not use @alias's
        // 3. Must have a hardcoded extension
        return import(`../components/local/${component}.js`);
      }).then((lazyComponent) => {

        if (!lazyComponent) {
          return;
        }
        const ComponentClass = lazyComponent.default;

        // Do we have a default export?
        if (typeof ComponentClass !== 'function') {
          throw new TypeError(`Booster Pack: component ${component} does not export a default class.`);
        }

        // Component element is still in the dom after waiting for load strategy?
        if (!load.isValid()) {
          return;
        }

        const instance = new ComponentClass(selector);
        instance.mounted = true;
        try {
          instance.mount?.();
        } catch (error) {
          instance.mounted = false;
          throw error;
        }

        this.loaded.push({
          name: component,
          selector: selector,
          instance: instance,
        });
      })
      .catch((error) => {
        console.error(`Booster Pack: failed to load component ${component}.`, error);
      })
      .finally(() => {
        load.done();
      });
  }

  /**
   * Import a Vue component on demand, optionally using a loading strategy
   *
   * @param el
   * @param component
   * @param selector
   * @param promises
   * @param load The pending load, from startLoad()
   */
  importVue(el, component, selector, promises, load) {
    // props
    let options = {};
    const optionsFromAttribute = el.getAttribute('data-options');
    if (optionsFromAttribute) {
      try {
        options = JSON.parse(optionsFromAttribute);
      } catch (error) {
        console.error(`Booster Pack: invalid data-options JSON for Vue component ${component}.`, error);
        load.done();
        return;
      }
    }

    Promise.all(promises)
      .then((results) => {
        if (!load.isValid(results)) {
          return null;
        }
        return import(`../components/vue/${component}.vue`);
      })
      .then((vueComponent) => {
        if (!vueComponent || !load.isValid()) {
          return;
        }

        // Mount a Vue instance, passing options from root element
        let app = createApp(vueComponent.default, { ...options });
        app.config.warnHandler = () => null;
        app.mount(el);
        this.loaded.push({
          name: component,
          selector: selector,
          instance: app,
        });
      })
      .catch((error) => {
        console.error(`Booster Pack: failed to load Vue component ${component}.`, error);
      })
      .finally(() => {
        load.done();
      });
  }
}
