/**
 * Spotify playback through Spotify's official iFrame API (no keys, no login flow).
 * One invisible embed sits inside the viewport (embeds outside it never load)
 * and the pill player drives it. Visitors who aren't logged in to Spotify hear
 * the 30-second preview; visitors logged in to Spotify in that browser hear the full track.
 * Docs: https://developer.spotify.com/documentation/embeds/references/iframe-api
 */

export interface PlaybackState {
  isPaused: boolean;
  isBuffering: boolean;
  /** ms */
  duration: number;
  /** ms */
  position: number;
}

interface EmbedController {
  loadUri(uri: string): void;
  play(): void;
  pause(): void;
  resume(): void;
  togglePlay(): void;
  addListener(ev: 'ready', cb: () => void): void;
  addListener(ev: 'playback_update', cb: (e: { data: PlaybackState }) => void): void;
  destroy(): void;
}
interface IFrameAPI {
  createController(el: HTMLElement, opts: { uri: string; width?: number | string; height?: number | string }, cb: (c: EmbedController) => void): void;
}
declare global {
  interface Window {
    onSpotifyIframeApiReady?: (api: IFrameAPI) => void;
  }
}

/** https://open.spotify.com/track/ID?si=… (also intl-xx/… and embed/… links) → spotify:track:ID */
export function toUri(url: string): string {
  if (url.startsWith('spotify:')) return url;
  const m = url.match(/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|album|playlist|episode)\/([A-Za-z0-9]+)/);
  return m ? `spotify:${m[1]}:${m[2]}` : url;
}

let apiPromise: Promise<IFrameAPI> | null = null;
function loadApi(): Promise<IFrameAPI> {
  if (apiPromise) return apiPromise;
  apiPromise = new Promise((resolve, reject) => {
    window.onSpotifyIframeApiReady = resolve;
    const s = document.createElement('script');
    s.src = 'https://open.spotify.com/embed/iframe-api/v1';
    s.async = true;
    s.onerror = () => reject(new Error('spotify iframe api failed to load'));
    document.body.appendChild(s);
  });
  return apiPromise;
}

export class SpotifyPlayer {
  private ctrl: EmbedController | null = null;
  private ready: Promise<EmbedController> | null = null;
  private wrap: HTMLDivElement | null = null;
  private uri = '';
  private pending = false;

  constructor(private onUpdate: (s: PlaybackState) => void) {}

  /** create the hidden embed (call early so the first click plays instantly) */
  warm(firstUri: string): Promise<EmbedController> {
    if (this.ready) return this.ready;
    this.uri = firstUri;
    this.ready = loadApi().then(
      (api) =>
        new Promise<EmbedController>((resolve) => {
          const wrap = document.createElement('div');
          wrap.setAttribute('aria-hidden', 'true');
          wrap.style.cssText = 'position:fixed;right:0;bottom:0;width:300px;height:80px;opacity:0;pointer-events:none;z-index:-1;overflow:hidden';
          const host = document.createElement('div');
          wrap.appendChild(host);
          document.body.appendChild(wrap);
          this.wrap = wrap;
          api.createController(host, { uri: firstUri, width: 300, height: 80 }, (c) => {
            this.ctrl = c;
            c.addListener('playback_update', (e) => this.onUpdate(e.data));
            c.addListener('ready', () => {
              if (this.pending) c.play();
              this.pending = false;
            });
            resolve(c);
          });
        }),
    );
    return this.ready;
  }

  /** call from a click: plays synchronously when the embed is ready, otherwise as soon as it is */
  play(uri: string) {
    const c = this.ctrl;
    if (c) {
      if (uri !== this.uri) {
        this.uri = uri;
        c.loadUri(uri);
      }
      c.play();
      return;
    }
    this.pending = true;
    void this.warm(uri).then((ctrl) => {
      if (!this.pending) return;
      if (uri !== this.uri) {
        this.uri = uri;
        ctrl.loadUri(uri);
      }
      ctrl.play();
    });
  }

  pause() {
    this.pending = false;
    this.ctrl?.pause();
  }

  destroy() {
    this.ctrl?.destroy();
    this.wrap?.remove();
    this.ctrl = null;
    this.ready = null;
  }
}
