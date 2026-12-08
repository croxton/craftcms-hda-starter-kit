/**
 * Main script bundle used throughout the website
 *
 * @author: Mark Croxton, mcroxton@hallmark-design.co.uk
 * @copyright: Hallmark Design
 */

/* import styles */
import '../styles/main.css';

/* import framework */
import './framework/getEventListeners';
import HtmxInit from './framework/htmxInit';
import Start from './framework/start';

// .no-js to .js
let html = document.getElementsByTagName('html')[0];
html.className = html.className.replace('no-js', 'js');

// Initialise htmx
if (typeof htmx != 'undefined') {
  new HtmxInit();
}

// Bootstrap our js framework
new Start();

// No HMR accept() here: re-running this module would initialise htmx and
// the global components a second time. Vite falls back to a full reload for
// JS changes; CSS changes are still hot-replaced.
