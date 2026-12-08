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

    // lazy load the component
    if (type === 'vue') {
      this.importVue(el, component, selector, promises);
    } else {
      this.importLocal(component, selector, promises);
    }
  }

  /**
   * Import a local component on demand, optionally using a loading strategy
   *
   * @param component
   * @param selector
   * @param promises
   */
  importLocal(component, selector, promises) {

    Promise.all(promises)
      .then(() => {

        if (!document.querySelector(selector)) {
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

        // Component is still in the dom after waiting for load strategy?
        if (!document.querySelector(selector)) {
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
        this.loading = this.loading.filter(item => !(item === selector));
      });
  }

  /**
   * Import a Vue component on demand, optionally using a loading strategy
   *
   * @param el
   * @param component
   * @param selector
   * @param promises
   */
  importVue(el, component, selector, promises) {
    // props
    let options = {};
    let optionsFromAttribute = el.getAttribute('data-options');
    if (optionsFromAttribute) {
      options = JSON.parse(optionsFromAttribute);
    }

    Promise.all(promises).then(() => {
      // Mount a Vue instance, passing options from root element
      import(`../components/vue/${component}.vue`).then((vueComponent) => {
        let app = createApp(vueComponent.default, { ...options });
        app.config.warnHandler = () => null;
        app.mount(el);
        this.loaded.push({
          name: component,
          selector: selector,
          instance: app,
        });
      });
    });
  }
}
