/**
 * Video player (with Video.js 10)
 *
 * Video player controls for native <video>
 * Also supports Vimeo and YouTube
 *
 * @see https://videojs.org/docs/framework/html
 */

/**
 * Example markup
 *
 <div class="c-video" data-component="videoPlayer" id="video-2">

    <!-- Poster image -->
     <img
        class="c-video__poster"
        src="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/images/BigBuckBunny.jpg"
        alt="">

    <!-- Play button -->
     <button class="c-video__btn">Play</button>

     <!-- Video player -->
     <div
        class="c-video__player w-1/2"
        data-class="w-full h-full"
        data-src-mp4="https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4">
     </div>
 </div>
 */

import { Booster } from 'htmx-booster-pack';
import '@videojs/html/video/player';
import '@videojs/html/video/skin';
import PubSub from 'pubsub-js';

// Topic used to make sure only one video plays at a time
const PLAY_TOPIC = 'video.play';

export default class VideoPlayer extends Booster {
  videoMount = null;
  videoPlayer = null;
  playerInstance = null;
  media = null;
  playerId = null;
  playerSubscriber = null;
  listeners = null;

  constructor(elm) {
    super(elm);
    this.videoMount = document.querySelector(elm);
    this.videoPlayer = this.videoMount.querySelector('.c-video__player');
  }

  mount() {
    const videoBtn = this.videoMount.querySelector('.c-video__btn');
    const { srcWebm, srcMp4, srcVimeo, srcYoutube, poster } =
      this.videoPlayer.dataset;

    // a single AbortController lets us remove every listener in one go
    this.listeners = new AbortController();
    const { signal } = this.listeners;

    let media;

    if (srcWebm || srcMp4) {
      // HTML5 native <video>
      media = document.createElement('video');

      if (srcWebm && media.canPlayType('video/webm')) {
        // Use webm, if supported
        media.setAttribute('type', 'video/webm');
        media.setAttribute('src', srcWebm);
      } else if (srcMp4) {
        // fallback to mp4
        media.setAttribute('type', 'video/mp4');
        media.setAttribute('src', srcMp4);
      }
    } else if (srcVimeo) {
      // Vimeo embed: accepts a numeric id or a Vimeo URL
      import('@videojs/html/media/vimeo-video');
      media = document.createElement('vimeo-video');
      media.setAttribute('src', srcVimeo);
    } else if (srcYoutube) {
      // YouTube embed (privacy-enhanced mode)
      import('@videojs/html/media/youtube-video');
      media = document.createElement('youtube-video');
      media.setAttribute('src', this.youtubeNoCookieUrl(srcYoutube));
    } else {
      return;
    }

    // Video.js components:
    // <video-player> owns state, <video-skin> renders the controls
    const player = document.createElement('video-player');
    const skin = document.createElement('video-skin');

    // add poster image
    if (poster) {
      player.setAttribute('poster', poster);
    }

    // add classes (the skin is the visible layout element)
    skin.style.aspectRatio = '16 / 9';
    const cssClass = this.videoPlayer.dataset.class;
    if (cssClass) {
      skin.setAttribute('class', cssClass);
    }

    skin.appendChild(media);
    player.appendChild(skin);

    // insert into dom
    this.videoPlayer.replaceChildren(player); // make sure we only add one instance

    // save a unique ID
    this.playerId = 'vjs-' + this.videoMount.id;

    // Add a class to use for unveiling the player once loaded
    const mediaTag = media.localName;
    Promise.all([
      customElements.whenDefined('video-player'),
      mediaTag.includes('-') ? customElements.whenDefined(mediaTag) : null,
    ]).then(() => {
      if (!signal.aborted) {
        this.videoMount.classList.add('is-ready');
      }
    });

    // subscribe to 'video.play': pause if another video starts playing
    this.playerSubscriber = PubSub.subscribe(PLAY_TOPIC, (msg, id) => {
      if (id !== this.playerId && !media.paused) {
        media.pause();
      }
    });

    media.addEventListener(
      'play',
      () => {
        this.videoMount.classList.add('is-playing');
        // pause any other videos mounted on the page that are playing
        PubSub.publish(PLAY_TOPIC, this.playerId);
      },
      { signal },
    );

    media.addEventListener(
      'pause',
      () => {
        this.videoMount.classList.remove('is-playing');
      },
      { signal },
    );

    // allow .c-video__btn to toggle playback
    videoBtn?.addEventListener(
      'click',
      () => {
        if (media.paused) {
          media.play()?.catch(() => {});
        } else {
          media.pause();
        }

        // class indicates video has been played (hide poster image)
        this.videoMount.classList.add('is-active');
      },
      { signal },
    );

    // save the instance refs
    this.playerInstance = player;
    this.media = media;
  }

  /**
   * Clean up while the player is still in the DOM, before htmx swaps it out
   * (or before htmx snapshots the page for its history cache).
   */
  beforeUnmount() {
    if (!this.mounted || !this.videoMount) {
      return;
    }

    // remove listeners on the media and play button
    this.listeners?.abort();

    // unsubscribe
    if (this.playerSubscriber) {
      PubSub.unsubscribe(this.playerSubscriber);
    }

    if (this.media) {
      this.media.pause?.();

      // release the native <video> buffer: this must happen before the
      // element is removed from the DOM
      if (this.media.localName === 'video') {
        this.media.removeAttribute('src');
        this.media.load();
      }
    }

    // destroy the player (and its store); removing the elements from the
    // DOM tears down the media component's playback engine
    this.playerInstance?.destroy?.();
    this.media?.adapter?.destroy?.();

    // reset classes on root element
    this.videoMount.classList.remove('is-ready', 'is-active', 'is-playing');

    // remove markup inside video player container, so the original markup
    // is restored if htmx caches this page for history navigation
    this.videoPlayer.replaceChildren();

    // reset properties
    this.videoMount = null;
    this.videoPlayer = null;
    this.playerInstance = null;
    this.media = null;
    this.playerId = null;
    this.playerSubscriber = null;
    this.listeners = null;
  }

  /**
   * Convert a YouTube URL or id to a privacy-enhanced (youtube-nocookie.com) URL
   *
   * @param {string} src
   * @returns {string}
   */
  youtubeNoCookieUrl(src) {
    const match = src.match(
      /(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/|v\/))([\w-]{11})/,
    );
    const id = match ? match[1] : /^[\w-]{11}$/.test(src) ? src : null;
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : src;
  }
}
