# LinkPlayer

**Playlist panels for YouTube embeds, a clean API to drive any video iframe, and plug-ins for everything else.**

**[Live examples →](https://romagny13.github.io/link-player/demo/)**

Turn plain links, code definitions or existing iframes into **YouTube**, **OK.ru** and **TikTok** players, rendered in the container of your choice. Vanilla JS, ES modules, no framework, no DOM observer, and no YouTube API script to load.


```js
const lp = new LinkPlayer();                          // links with [data-link] become players
lp.getRegion("main").use(myBehavior);                 // add your own behavior in one line
lp.on("state", ({region, state}) => { /* playing, paused, ended */ });
```

---

## Highlights

**What you get out of the box**

- **A playlist panel for YouTube embeds.** Playlists and lists of video ids get a built-in panel (resizable, collapsible, keyboard-friendly, grouped by season if you want), even on an iframe that is already in your page. Not wanted? Turn it off for every region or for one container (`panel: false`, `data-panel="false"`).
- **A clean API to drive the iframe.** Play, pause, toggle, seek, next / previous item, mute and volume, plus events (`change`, `state`, `sound`, `time`, `error`). It talks to the player through `postMessage`: no `iframe_api` script, no global callback.
- **Smart iframe handling.** A new iframe is created only when the *info* changes. Same info + another item = a single player command (YouTube) or a `src` change (OK.ru), never a new player.
- **Three ways to declare videos**: HTML links, JavaScript definitions, or adopted `<iframe>`s. Without JavaScript, links still open the video page.
- **YouTube Shorts and formats.** Landscape, portrait (9/16, Shorts are detected) or square, exposed on the container for your CSS.
- **Fullscreen your way.** Keep the embed's own button (`native`), use a button of ours that puts the *whole region* in fullscreen so the panel stays visible (`host`), or turn fullscreen off (`off`). Falls back to a CSS fullscreen where the browser refuses (iPhone).
- **Web component.** Drop `<link-player>` on the page: scoped discovery, attributes for options, `lp-change` / `lp-state` / `lp-error` events, and a small DOM API on the element.
- **Your own controls.** Hide the embed's control bar (`controls: false`) and drive the player from your page, with a ready-made play / pause button that keeps its own state.
- **Autoplay that works.** Start muted to play on page load, mute / unmute from your own button.
- **Titles, channels and durations** completed through the YouTube Data API (cached), with your declared values always winning.
- **Resume where you left off.** Optional persistence of the last item per region.

**Built to be extended**

- **Behaviors.** Panel, metadata, persistence, active link, format, mute and fullscreen are small plug-ins of a region, and optional ones are exported (`LoopBehavior`, `PlayButtonBehavior`). Write your own on the public hook API (`afterNavigate`, events, commands): skip-intro buttons, analytics, auto-next...
- **Providers.** Support another platform by writing a provider and a view. YouTube and OK.ru are built the same way.
- **Pluggable UI.** Panel, items, header, toggle, groups and tooltip renderers can all be replaced or extended (vertical cards for Shorts, for example).
- **Regions.** Each container is a `Region`: one active item, a navigation journal (back / forward), hooks and behaviors. A region exists before its container does, and shows its *current* state as soon as the container is found.

---

## Install and build

```
npm run build
```

writes to `dist/` (see `vite.config.js`):

| File | Format |
|---|---|
| `link-player.es.js` | ES module |
| `link-player.js` | UMD, readable |
| `link-player.min.js` | UMD, minified |

Each one comes with a source map. The UMD builds expose a global `LinkPlayer`:

```html
<script src="dist/link-player.min.js"></script>
<script>new LinkPlayer();</script>
```

The global **is** the `LinkPlayer` class, and every other export (behaviors, renderers, helpers...) is a static property of it:

```html
<script src="dist/link-player.min.js"></script>
<script>
  const lp = new LinkPlayer();
  const loop = new LinkPlayer.LoopBehavior();
</script>
```

With the ES build, the same exports are named: `import {LinkPlayer, LoopBehavior} from "./dist/link-player.es.js"`.

With ES modules, you can also import the source directly: `import {LinkPlayer} from "./src/LinkPlayer.js"`.

---

## Quick start

```html
<a href="https://youtu.be/dQw4w9WgXcQ" data-link data-target="player-a" data-title="Demo">Watch</a>
<div id="player-a"></div>

<script type="module">
  import {LinkPlayer} from "./src/LinkPlayer.js";

  const lp = new LinkPlayer();   // scans the document once
</script>
```

Clicking the link renders the player inside `#player-a`. Without JavaScript the link still opens the video page: the click is only intercepted once the link is bound.

> Serve the page over `http(s)` (for example `npx vite`). ES modules do not load from `file://`, and the YouTube player needs a real page origin.

A **target** is the name of a region: the `id` of its container, or the value of its `data-region` attribute (see [Naming a container](#naming-a-container)). The container is looked up **inside the scan root** (the `scope`, or the document).

---

## Three usage modes

### 1. Links only

Every element marked `data-link` is bound. Configure it with `data-*` attributes (table below).

```html
<a href="https://www.youtube.com/watch?v=ID" data-link data-target="main" data-start="1m30s">Intro</a>
<a href="https://ok.ru/video/123456789"      data-link data-target="main">OK.ru clip</a>
```

### 2. Code only

```js
const lp = new LinkPlayer({
  definitions: [
    {url: "https://youtu.be/ID", target: "main", title: "Intro", autoplay: "click"},
    {url: "https://www.youtube.com/watch?list=PLxxxx", target: "side", key: "my-playlist"}
  ]
});
lp.getRegion("main").navigate("youtube:ID");
```

An invalid definition (unknown provider, missing target...) throws from the constructor.

### 3. Mixed

Definitions and links coexist. Definitions are registered **before** the first scan and **a key is unique: the first info added wins**. A definition therefore wins over a link with the same key (the link then drives the definition's info).

### Adopting an existing iframe

An iframe already in the page (YouTube `embed` or OK.ru `videoembed`) is parsed, its parent becomes the target container (an id `host:<uuid>` is generated if the parent has none) and the region *adopts* it. Needs `scanEmbeds: true` (default).

- An adopted YouTube iframe is reloaded **once** when its URL lacks `enablejsapi=1` or `origin`, otherwise commands would never reach it.
- An adopted YouTube iframe with `mute=1` in its URL is a muted info (see [Sound](#sound)).
- An embed URL does not tell the format: an adopted iframe is `landscape` unless you say otherwise (see [Format](#format)).
- When the region's [fullscreen mode](#fullscreen) is `host` or `off`, or when its [controls](#controls) are off, the iframe is changed for it (permission and / or URL parameters) and reloaded once, in the same reload as `enablejsapi` / `origin`.
- Iframes created by a region are claimed and never adopted again.

---

## Link data attributes

| Attribute | Meaning |
|---|---|
| `data-link` | Marks the element as a link to bind |
| `data-url` | URL of a **non-`<a>`** element (`<button data-link data-url="…">`). On an `<a>`, `href` is used |
| `data-target` | Target container id (falls back to `defaultTarget`) |
| `data-key` | Custom key (default derived from the URL) |
| `data-title`, `data-description` | Display texts |
| `data-channel`, `data-channel-url` | Channel name / link |
| `data-thumbnail` | Thumbnail URL |
| `data-duration`, `data-start` | Seconds (`90`) or `1h2m3s` style (`1m30s`). `m:ss` is **not** supported |
| `data-autoplay` | `""`, `true` or `init` → on init **and** on click, `click` → on click only, `false` / absent → never |
| `data-show-on-init` | Show this item when the page loads |
| `data-index` | Start index in a video list (0-based). The `index` of the URL wins over it |
| `data-videos` | JSON array describing the items of a list / playlist |
| `data-format` | `landscape`, `portrait`, `square` (aliases: `9/16`, `short`...). See [Format](#format) |
| `data-mute` | Start muted. See [Sound](#sound) |
| `data-extra` | Free string kept on the info object (not parsed) |

`data-*` booleans follow one rule: attribute present, `""` or `"true"` → true; absent, `"false"`, `"0"`, `"no"` → false.

> `data-fullscreen`, `data-controls` and `data-panel` are **not** link attributes: they go on the **container** of a region (see [Fullscreen](#fullscreen), [Controls](#controls) and [Panel](#panel)).

**Single videos vs lists.** `data-title`, `data-thumbnail`, `data-channel`... describe a **single video**. For a list or playlist, describe the items with `data-videos` (by position for a list; each item needs a `videoId` for a playlist), or let the YouTube Data API / OK.ru `labels=` fill them. The tooltip of a list link shows its first item.

An item of `data-videos` accepts `videoId`, `title`, `description`, `channel`, `channelUrl`, `thumbnail`, `duration`, `start`, `autoplay`, `format`, `key`, `extra`.

---

## Definitions

A definition takes the same fields as the attributes, in camelCase: `url`, `target`, `key`, `title`, `description`, `channel`, `channelUrl`, `thumbnail`, `duration`, `start`, `autoplay`, `showOnInit`, `index`, `videos`, `format`, `mute`, `extra`. `extra` can be any value (an object for example); a link can only give a string.

Without `url`, give a `provider` and an id; the URL is built for you:

```js
{provider: "youtube", videoId: "dQw4w9WgXcQ", target: "main"}
{provider: "youtube", videoIds: ["id1", "id2"], index: 1, target: "main"}
{provider: "youtube", playlistId: "PLxxxx", videoId: "start", target: "main"}
{provider: "okru",    videoId: "123456789", target: "main"}     // OK.ru: no playlists
```

`target` is required unless `defaultTarget` is set.

---

## Supported URLs

| Provider | Links | Iframes (adopted) |
|---|---|---|
| YouTube | `youtu.be/ID` (`?t=`, `?list=`), `watch?v=` (`&t=`, `&list=`), `watch?list=` (`&v=`, `&index=`), `watch_videos?video_ids=…&index=`, `shorts/ID` (`?t=`) | `embed/ID`, `embed/ID?playlist=a,b`, `embed?playlist=a,b`, `embed/videoseries?list=PL`, `embed/ID?list=PL` (also on `youtube-nocookie.com`) |
| OK.ru | `/video/ID`, `/videoembed/ID`, `?video_ids=…&labels=…&index=` | `/videoembed/ID` |

- YouTube ids are validated (11 characters of `A-Z a-z 0-9 _ -`); invalid ids of a `watch_videos` list are dropped.
- `m.youtube.com` and `music.youtube.com` are accepted.
- OK.ru `labels` are split **before** decoding: `%2C` is a comma inside a title, a raw comma separates two titles. An empty label keeps its position.

### Keys

| Kind | Key |
|---|---|
| Video | `provider:videoId` |
| Video list | `provider:list:id1,id2` |
| Playlist | `provider:playlist:PLid` |
| Custom | whatever you pass as `key` / `data-key` |

Two links to the same video without a custom key share the same info (and the same `data-title`...: the first one wins). Give them different keys to describe them differently.

---

## Options

```js
new LinkPlayer({ /* all optional */ })
```

| Option | Purpose |
|---|---|
| `scope` | Element, element id or CSS selector (`"#scope"`) of the root to scan; the document by default. An unknown scope throws |
| `definitions` | Array of code definitions |
| `autoScan` | Scan at construction (default `true`; call `scan()` yourself otherwise) |
| `defaultTarget` | Target for links and definitions without one |
| `currentBehavior` | A **click** on the link of the info already shown: `"toggle"` (default, hides / shows the container), `"skip"` (nothing), `"playPause"` (calls `togglePlay()`, the visibility does not change). `region.navigate()` always navigates, whatever this option says. Any other value throws from the constructor |
| `boundaryBehavior` | `nextInfo()` / `previousInfo()` at the ends of the list: `"stop"` (default) or `"loop"` (needs 2 infos or more). Any other value throws from the constructor |
| `fullscreen` | What regions do about fullscreen: `"native"` (default), `"host"` or `"off"` (`true` = `"native"`, `false` = `"off"`). `data-fullscreen` on a container overrides it. An invalid value throws. See [Fullscreen](#fullscreen) |
| `controls` | `true` (default): the embed shows its own controls. `false`: they are hidden (YouTube) or made unreachable (OK.ru). `data-controls` on a container overrides it. See [Controls](#controls) |
| `panel` | `true` (default): lists and playlists get a panel. `false`: no panel at all (no list, no toggle button). `data-panel` on a container overrides it. See [Panel](#panel) |
| `activeClass` | Class (or array / space-separated list) put on the links of the info being shown. Default `"is-active"`; `null` or `""` disables |
| `activeWhenPlaying` | `true`: the active class is only there while the player plays (default `false`: while the info is shown) |
| `useStorage`, `store` | Persist `{key, index}` per region. The default store is `localStorage` when reachable, memory otherwise. `store` replaces it (`get(key)`, `set(key, value, ttlMs)`, `remove(key)`). The YouTube API cache uses the same store, so `useStorage: false` also keeps it in memory |
| `scanEmbeds` | Also adopt existing iframes (default `true`) |
| `tooltip` | Hover tooltips (default `true`; never on touch devices) |
| `youtubeApiKey`, `youtubeMeta` | Resolve titles, channels, thumbnails via the YouTube Data API, or give your own resolver |
| `youtubeMetaScope` | `"playlists"` (default: lists and playlists only) or `"all"` (single videos too) |
| `youtubeMetaRequired` | Fields that must not stay empty to trigger the API (default `["title"]`) |
| `fallbackTitle` | `(index) => string`, title of a list item still without one (default `Video N`) |
| `okruEmbedBaseUrl` | Base URL of an OK.ru embed relay |
| `registry`, `regionHost` | Replace the provider registry / the discovery service |
| `panelOptions` | Options of the panel of every region (see [Panel options](#panel-options)) |
| `itemRenderer`, `headerRenderer`, `toggleRenderer`, `groupRenderer`, `tooltipRenderer`, `thumbnails` | UI injection points |
| `onChange`, `onState`, `onError` | Callbacks (same as `lp.on(...)`). `onError` logs a warning by default |

---

## LinkPlayer API

| Member | Purpose |
|---|---|
| `scan()` | Discover what is new in the page (see below) |
| `getRegion(name)` | The region of a target; **created when it does not exist yet** |
| `navigate(name, key, options)` | Shortcut for `getRegion(name).navigate(key, options)` |
| `nextInfo(name, options)` | Shortcut for `getRegion(name).nextInfo(options)` → `boolean` |
| `previousInfo(name, options)` | Shortcut for `getRegion(name).previousInfo(options)` → `boolean` |
| `refreshMeta(name, key?, {force})` | Ask the metadata of an info again (default: the current info, forced) → `Promise<boolean>` |
| `on(type, handler)` / `off(type, handler)` | Events of every region (`change`, `state`, `sound`, `time`, `error`, or `"*"`). `on` returns an unsubscribe function |
| `dispose()` | Remove listeners, regions, views and tooltips |
| `id`, `isGlobal`, `regions` | Read-only state |

### Facade methods

`navigate`, `nextInfo` and `previousInfo` are the only region commands wrapped by `LinkPlayer`. Each one takes the **target name** (the container id) first, then forwards the rest to the region. They are meant for buttons and code that do not hold the region.

```js
lp.navigate("main", "youtube:ID");                          // go to an info by key
lp.navigate("main", "youtube:list:a,b,c", {index: 2});      // start a list at its 3rd item
lp.navigate("main", "youtube:ID", {autoplay: true, params: {from: "menu"}});

lp.nextInfo("main");                                        // autoplay is on by default
lp.previousInfo("main", {autoplay: false});
```

- `options` are the ones of the region: `navigate` takes `{autoplay, index, params}`, `nextInfo` / `previousInfo` take `{autoplay, params}`.
- `navigate` always navigates, even toward the info already shown. What a *click* on the current info does (`currentBehavior`) belongs to links, not to this call.
- `nextInfo` / `previousInfo` return `false` when there is no info in that direction (see `boundaryBehavior`).
- An unknown **key** throws (a typo stays visible). An unknown **target** is fine: the region is created and waits for its container.

### Everything else goes through the region

History, items inside a list, player, sound and visibility have no shortcut. Get the region and use it:

```js
const region = lp.getRegion("main");

region.back();
region.nextItem();
region.selectItem(3);
region.togglePlay();
region.toggleMute();
region.toggle();
```

See [Region API](#region-api) for the full list.

## Region API

```js
const region = lp.getRegion("main");
```

| Group | Members |
|---|---|
| Navigate | `navigate(key, {autoplay, index, params})`, `replace(key, {autoplay, index, params})`, `restore(key, {index, params})` → `false` for an unknown key, `activate(key, options)` (what a click does: applies `currentBehavior`) |
| History | `back()`, `forward()` → `true` when something was restored |
| Between infos | `previousInfo(options)`, `nextInfo(options)` (autoplay is on by default) |
| Inside a list / playlist | `previousItem()`, `nextItem()`, `selectItem(index, {autoplay})` |
| Player | `play()`, `pause()`, `togglePlay()` → `false` without a view, `seekTo(seconds, {play})` |
| Sound | `mute()`, `unmute()`, `toggleMute()`, `setVolume(0..1)`, `muted`, `volume`, `canMute` |
| Clock | `time`, `duration` (seconds, `null` while unknown) |
| Visibility | `toggle()`, `show()`, `hide()` (`hide` hides the container and pauses the player; it does not stop navigation) |
| Fullscreen | `fullscreenMode` (`"native"` \| `"host"` \| `"off"`, read from `data-fullscreen`, else the option). See [Fullscreen](#fullscreen) |
| Controls | `controlsEnabled` (read from `data-controls`, else the option). See [Controls](#controls) |
| Panel | `panelEnabled` (read from `data-panel`, else the option). See [Panel](#panel) |
| Hooks | `afterNavigate(hook, {immediate})` → unsubscribe function, `use(behavior)`, `notify(reason)`, `report(error, context)`, `context(reason)` |
| Wiring | `add(info)` (returns the info the region holds for this key), `attach(element)`, `detach()`, `adopt(iframe, info, {index, params})` |
| Read | `name`, `element`, `view`, `current`, `currentIndex`, `currentParams`, `itemCount`, `infos`, `playerState`, `isVisible`, `canGoBack`, `canGoForward`, `canGoPreviousInfo`, `canGoNextInfo`, `canGoPreviousItem`, `canGoNextItem`, `has(key)`, `get(key)`, `isCurrent(key)` |
| Lifecycle | `on` / `off`, `dispose()` |

All indexes are **0-based**. `itemCount` is `0` for a single video and `null` when a list's length is unknown.

`togglePlay()` pauses when `playerState` is `"playing"`, and plays in every other case (nothing played yet, paused, ended): the views already know how to start from those states.

### Params

`navigate(key, {params})` carries free data of *that* navigation (who asked, why...). It is frozen (a snapshot), kept in the history (`back` / `forward` give it again), exposed as `region.currentParams`, in the `change` event and in the hooks. `{}` when none.

### Events

| Event | Detail |
|---|---|
| `change` | The navigation context: `{region, info, index, item, params, reason, view}`. `reason`: `navigate`, `replace`, `back`, `forward`, `restore`, `adopt`, `attach`, `detach`, `item`. Not emitted for `meta` and `immediate` (hooks only) nor for `show` / `hide` |
| `state` | `{region, state, index}`, `state`: `playing`, `paused`, `ended`. `play()` / `pause()` assume their state at once |
| `sound` | `{region, muted, volume}` (`volume` is 0..1, `null` when unknown). See [Sound](#sound) |
| `time` | `{region, time, duration}` in seconds, as the player reports it (several times per second while playing). `region.time` / `region.duration` hold the last values; both are reset when the view changes |
| `error` | `{region, error, info?}` (`{region, error, hook}` for a failing hook); on `lp`, scan errors come as `{error, element}` |

#### Listening to events

Through callbacks at construction, or with `on()` at any time. `lp.on()` receives the events of **every** region (`event.region` tells which one); `region.on()` only those of one region. `on()` returns a function that removes the handler.

```js
const lp = new LinkPlayer({
  // same as lp.on("change" | "state" | "error", ...)
  onChange: (e) => console.log("change", e.region.name, e.reason),
  onState:  (e) => console.log("state", e.state),
  onError:  (e) => console.warn("error", e.error)
});
```

**`change`**: keep a "now playing" label and the page title in sync.

```js
const label = document.querySelector("#now-playing");

const off = lp.on("change", ({region, reason, info, item, params}) => {
  label.textContent = item?.title ?? info.key;
  document.title = `${item?.title ?? "Player"} · ${region.name}`;

  if (params.from === "menu") console.log("opened from the menu");
});

off();                                            // stop listening
```

**`state`**: react to the player. Go to the next info once the last item of a list, or a single video, has ended.

```js
lp.on("state", ({region, state}) => {
  if (state === "ended" && !region.canGoNextItem) {
    region.nextInfo();                            // autoplay is on by default
  }
});
```

**`time`**: drive a progress bar.

```js
lp.on("time", ({region, time, duration}) => {
  if (duration) bar.value = time / duration;
});
```

**`error`**: load, player and metadata failures. Without a handler, errors are logged with `console.warn`.

```js
lp.on("error", ({region, error, info, element}) => {
  // `element` is set for scan errors (a link or iframe that could not be bound)
  console.error(region?.name ?? "scan", info?.key ?? element, error);
});
```

**One region only**, or **everything** with `"*"`:

```js
const main = lp.getRegion("main");
main.on("change", (e) => console.log("main is now", e.info.key));

lp.on("*", (e) => console.debug(e.type, e));
```

A handler that throws is logged and does not stop the other handlers.

### After-navigation hooks

A hook runs after every navigation (`navigate`, `replace`, `back`, `forward`, `restore`, `adopt`) and every item change: the view is shown, history and panel are up to date. Use it to update the page next to the video. It cannot cancel or alter the navigation, and is not run for `show` / `hide`.

```js
region.afterNavigate(({item, index, params, reason, view}, from) => {
  title.textContent = item?.title ?? "";
}, {immediate: true});
```

- The first argument is the same context as the `change` event: `{region, info, index, item, params, reason, view}` (frozen). `item` is the playing video (`info` for a single video, `info.videos[index]` for a list, `null` while unknown). `view` is the active view, `null` when there is none for this info. `from` is the previous context, or `null`.
- Hooks also run for the reasons `attach` / `detach` (the container came / left), `meta` (titles / thumbnails have just been completed) and `immediate` (the call made by `{immediate: true}`, or a `scan()` that notifies regions that are already initialised). The `change` event is not emitted for the last two.
- A hook that throws is reported through `error` and does not stop the others. The same function registered twice runs once.
- A hook runs in the same task as the navigation: changes it makes to the DOM (a class on the container, for example) are painted together with the new view, without a flash.

---

## Regions and containers

A region can exist before its container does (a definition, a `region.navigate()` call, a link whose target is added to the DOM later):

- Until the container is found, `navigate()` and friends only move the **journal**. Nothing is replayed: when `scan()` finds the container, the region shows its **current** state (the last navigation, not all of them).
- An `autoplay` requested while there was no container is kept for 2 seconds only.
- `show()`, `hide()` and the item / player commands do nothing without a container or a view (the boolean ones return `false`).
- A container that leaves the DOM is released at the next `scan()` (reason `detach`): the view goes, the state stays. Binding a new container shows the current state again.
- A container is bound to **one** region; binding it to a second name throws.

### Naming a container

A container gets its region name from `data-region`, or from its `id` when a link, a definition or `defaultTarget` names it:

```html
<div data-region="main"></div>                      <!-- region "main", no id needed -->
<a href="https://youtu.be/ID" data-link data-target="main">Watch</a>
```

- `data-region` **wins over `id`**: `<div id="box" data-region="main">` is the region `main`; a target named `box` does not find it. Target `main`.
- The name is trimmed; an empty `data-region` is ignored.
- Two containers with the same name: the first one in document order is used.
- Every `[data-region]` container found by a scan becomes a region, even when no link points to it (it stays empty until something does). A container found only by `id` still needs a link, a definition or `defaultTarget` to name it.
- A container that leaves the page and comes back (or is replaced by another one with the same name) is bound again at the next `scan()`.

---

## Initialisation and persistence

At the first `scan()` of a region (once per region; a second scan never toggles it):

1. A **saved state** is restored with `restore()` (it never plays).
2. Otherwise the first info with `show-on-init` is navigated to (autoplay only when its `autoplay` is on init).

The state `{key, index}` is saved at every navigation and item change when `useStorage` is on, under `lp:state:<region name>` with the default store. With `useStorage: false` everything stays in memory. A saved key that no longer exists is ignored.

---

## Active link class

The links of the info being shown get `activeClass` (default `is-active`), per region:

```js
new LinkPlayer({activeClass: "is-playing", activeWhenPlaying: true});
```
```css
a[data-link].is-playing { border-color: #f7931e; }
```

All links sharing a key are marked together. Infos without a registered link (a definition, an adopted iframe) mark nothing.

---

## Format

Every video has a `format`: `"landscape"` (default), `"portrait"` (9/16) or `"square"`.

**Where it comes from**, in order of priority:

1. `data-format` on the link, or `format` in a definition.
2. The URL: a YouTube `/shorts/ID` link is `portrait`.
3. `"landscape"`.

Accepted values and aliases: `portrait` (`vertical`, `short`, `shorts`, `reel`, `9/16`, `9:16`), `landscape` (`horizontal`, `wide`, `16/9`, `16:9`), `square` (`1/1`, `1:1`). An unknown value is ignored.

```html
<a data-link href="https://www.youtube.com/shorts/ID">Short</a>              <!-- portrait, detected -->
<a data-link data-format="9/16" href="https://ok.ru/video/123">Vertical</a>   <!-- forced -->
```

```js
{url: "https://youtu.be/ID", target: "main", format: "portrait"}
```

- On a list or playlist, the format applies to the list and to its items, unless an item of `data-videos` / `videos` sets its own.
- `youtu.be/ID` and embed URLs cannot tell a Short from a video: use `data-format` or `format`.
- Read it in code: `info.format`, `item.format`, or `ctx.item.format` in a hook.

**For your CSS.** `FormatBehavior` puts the format of the current item on the container as `data-lp-format` (it follows the item inside a playlist):

```css
.player-zone iframe { width: 100%; height: auto; aspect-ratio: 16 / 9; border: 0; }

/* the container takes the shape of the player: no bars around it */
.player-zone[data-lp-format="portrait"] { width: min(100%, 360px, 45vh); margin-inline: auto; }
.player-zone[data-lp-format="portrait"] iframe { aspect-ratio: 9 / 16; }
.player-zone[data-lp-format="square"]   { width: min(100%, 480px, 80vh); margin-inline: auto; }
.player-zone[data-lp-format="square"] iframe { aspect-ratio: 1; }
```

`height: auto` is needed: the iframes the plugin creates carry a `height="315"` attribute, which cancels `aspect-ratio`.

---

## Fullscreen

Each region has a fullscreen **mode**. It decides who owns the fullscreen button and *what* goes fullscreen.

| Mode | The iframe | What you get |
|---|---|---|
| `"native"` (default) | keeps its fullscreen permission | The embed's own button. **Only the iframe** goes fullscreen: the panel, the toggle and your controls are not visible |
| `"host"` | loses its fullscreen permission (the embed's button disappears) | A button of ours, in the container. It puts the **whole region element** in fullscreen: the iframe, the playlist panel and everything you placed in the container stay visible |
| `"off"` | loses its fullscreen permission | No fullscreen at all, no button |

### Choosing a mode

```js
new LinkPlayer({fullscreen: "host"});        // every region
```
```html
<!-- one region: data-fullscreen on the container wins over the option -->
<div id="main" data-fullscreen="host"></div>
<div id="clip" data-fullscreen="off"></div>
```

Accepted values: `native`, `host`, `off`, plus `true` (= `native`) and `false` / `"false"` / `"0"` / `"none"` (= `off`). Case and spaces do not matter. An invalid value in the **option** throws from the constructor; an invalid `data-fullscreen` is ignored and the option is used.

The mode is read when a view is **created** (it decides the permission of the iframe, which only applies at the next navigation of an iframe). Changing `data-fullscreen` afterwards applies to the next view, not to the one already shown. Read the current mode with `region.fullscreenMode`.

### The `host` button

`FullscreenBehavior` adds a `<button class="lp-fullscreen-button">` to the container (the container gets `position: relative` through `data-lp-positioned` when it is static). It is shown on hover and on keyboard focus, and always on touch screens, like the panel toggle. Its position comes from the view (`view.fullscreenPosition`, `"middle-right"` by default): `"bottom-right"`, `"bottom-left"`, `"top-right"`, `"top-left"`, `"middle-right"` or `"middle-left"` (placed with `data-position` on the button).

- **Real fullscreen first.** The button calls the Fullscreen API on the container (with the `webkit` prefix for Safari). Escape and the browser UI work as usual; the button follows the real state.
- **CSS fallback.** Where the browser forbids it (iPhone Safari only allows `<video>` elements) or the request is refused, the container is made "fullscreen" with CSS (`position: fixed; inset: 0`). Escape leaves it.
- **State on the container.** While fullscreen, the container carries `data-lp-fullscreen="native"` (browser fullscreen) or `data-lp-fullscreen="css"` (fallback). Use it in your CSS.
- **Accessibility.** The button has a `title`, an `aria-label` and `aria-pressed`.

```css
/* anything you put next to the iframe stays visible while the container is fullscreen */
#main[data-lp-fullscreen] .my-controls { display: flex; }

/* the iframe fills the container, whatever its aspect ratio (already the default) */
#main[data-lp-fullscreen] iframe { width: 100%; height: 100%; aspect-ratio: auto; }
```

Style the button with the same variables as the panel toggle: `--lp-toggle-bg`, `--lp-toggle-color`, `--lp-accent` (focus ring), `--lp-z`.

### What happens to the iframe

For `host` and `off`:

- **Created iframes** are made without `allowfullscreen` and without `fullscreen` in `allow`. A YouTube iframe also gets `fs=0` (added by the embed URL builder): YouTube keeps its own fullscreen button even without the permission, and this removes it.
- **Adopted iframes** have `allowfullscreen` and `fullscreen` removed from `allow` and are **reloaded once** so that the new permission applies (YouTube also gets `fs=0`, in the same reload as `enablejsapi` / `origin` and the [controls](#controls) parameters). The reload happens only when something was actually changed.

### Helpers

The module `src/utils/fullscreen.js` is public and testable on its own: `FULLSCREEN_MODES`, `toFullscreenMode(value, fallback)`, `stripFullscreenFromAllow(allow)`, `restrictIframeFullscreen(iframe)`, `canFullscreen(element)`, `enterFullscreen(element)`, `leaveFullscreen()` and `fullscreenElement()`. `FULLSCREEN_MODES`, `toFullscreenMode` and `FullscreenBehavior` are exported from the bundle.

---

## Controls

By default the embed shows its own controls (play bar, volume, fullscreen...). To build your own, turn them off and drive the player from your page.

```js
new LinkPlayer({controls: false, fullscreen: "host"});      // every region
```
```html
<!-- one region: data-controls on the container wins over the option -->
<div id="hero" data-controls="false"></div>
```

`data-controls` follows the usual boolean rule (`""` and `"true"` → on; `"false"`, `"0"`, `"no"` → off). Like the fullscreen mode, it is read when a view is **created**: changing it later applies to the next view. Read it with `region.controlsEnabled`.

| Provider | What `controls: false` does |
|---|---|
| YouTube | `controls=0` and `disablekb=1` in the embed URL: the control bar is hidden and its keyboard shortcuts are off. Clicking the video still plays / pauses it. An adopted iframe is reloaded once (in the same reload as the other parameters) |
| OK.ru | The embed has no such parameter: the iframe is made **non interactive** (`data-lp-controls="off"`, which a CSS rule turns into `pointer-events: none`). The controls never show on hover, but the video cannot be clicked either |

- **The embed's fullscreen button disappears with its control bar.** Combine `controls: false` with `fullscreen: "host"` to keep a fullscreen button, or `"off"` for none.
- **Start the video from your own button.** The ready-made [`PlayButtonBehavior`](#optional-behaviors) does it and keeps its label in sync; `region.togglePlay()` is the one-line version. Before the first start, OK.ru `play()` reloads the item with autoplay, so it works even though the embed's start card cannot be clicked.
- **Not hidden:** what the embed shows by itself (the end screen, suggestions, a title on YouTube). On OK.ru, the keyboard (Tab) still reaches the iframe.
- **Adopted OK.ru iframes** get their pointer events back when the view is disposed.

---

## Sound

### Start muted

`data-mute` on a link, or `mute: true` in a definition, makes the video start muted. The user can unmute it afterwards.

```html
<a data-link data-autoplay="click" data-mute href="https://www.youtube.com/watch?v=ID">Muted</a>
```

Browsers only allow autoplay **without a user gesture** when the video is muted, so this is the way to play a video when the page loads:

```html
<a data-link data-show-on-init data-autoplay data-mute href="https://www.youtube.com/watch?v=ID">Hero</a>
```

On YouTube, `mute=1` is added to the embed URL (that is what makes the autoplay possible), then the player is muted with a command. An adopted iframe with `mute=1` in its URL is muted too. `MuteBehavior` applies it once per view; there is one view per info.

### Control

```js
region.mute();   region.unmute();   region.toggleMute();
region.setVolume(0.5);                       // 0..1

region.muted;    // true | false | null (unknown)
region.volume;   // 0..1 | null (unknown)
region.canMute;  // false when the view cannot be controlled

lp.on("sound", ({region, muted, volume}) => button.textContent = muted ? "🔇" : "🔊");
button.onclick = () => lp.getRegion("hero").toggleMute();
```

`muted` and `volume` are reset when the view changes. The `sound` event also fires when the user changes the sound with the player's own controls.

### OK.ru

Sound goes through the `postMessage` protocol of the embed (`mute`, `unmute`, `volume` from 0 to 1), and the `sound` event follows the player's `mute` / `volumechange` messages. Two differences with YouTube:

- There is no URL parameter for it, so `data-mute` is applied **by command once the player is loaded**. An unattended autoplay at page load may still be blocked by the browser.
- The embed protocol is not documented by OK.ru: it may change without notice.

---

## Behaviors

A behavior is `{attach(region), dispose?(region)}`. It lives as long as its region and only uses the public API (hooks, events, commands). `LinkPlayer` plugs these ones in, in this order:

| Behavior | Role |
|---|---|
| `FormatBehavior` | `data-lp-format` on the container |
| `MetaBehavior` | Completes the metadata of an info the first time it is shown (`meta` reason) |
| `MuteBehavior` | Mutes the views of muted infos |
| `FullscreenBehavior` | In `host` mode, the fullscreen button and `data-lp-fullscreen` on the container (see [Fullscreen](#fullscreen)) |
| `PanelBehavior` | Draws the playlist panel and keeps it on the playing item. Draws nothing when the region disables it (`panel`), or while the items of the list are not known yet (see [Panel](#panel)) |
| `PersistenceBehavior` | Saves and restores `{key, index}` |
| `ActiveLinkBehavior` | The active class on the links (only when `activeClass` is set) |

The order matters: hooks run in this order. `FormatBehavior` is first so that the iframe has its final size when the panel measures it. `FullscreenBehavior` comes before the panel so that the container is positioned when the panel anchors to it.

Your own behavior, on a region:

```js
region.use({
  attach(region) {
    this.off = region.afterNavigate(({info, view}) => { /* ... */ });
  },
  dispose() { this.off?.(); }
});
```

### Optional behaviors

Exported by the bundle but **not** plugged in by default. Both keep their region: create **one instance per region**. They are disposed with it.

**`PlayButtonBehavior`** turns one or more elements into a play / pause button, kept in sync with the player.

```html
<button id="play" type="button"></button>
```
```js
import {LinkPlayer, PlayButtonBehavior} from "./dist/link-player.es.js";   // UMD: LinkPlayer.PlayButtonBehavior

const lp = new LinkPlayer({controls: false});
lp.getRegion("main").use(new PlayButtonBehavior(document.querySelector("#play")));
```

It never writes the text of the button: it sets state, and your CSS draws it.

| On each button | Value |
|---|---|
| `data-state` | `"idle"` (nothing played yet), `"playing"`, `"paused"` or `"ended"` |
| class `playingClass` | Present while playing (default `is-playing`, `""` to disable) |
| `aria-label`, `title` | `labels.play` or `labels.pause` (defaults `Play` / `Pause`) |
| `disabled` | While the region has no view to drive |

```css
#play[data-state="playing"]::before { content: "⏸ Pause"; }
#play:not([data-state="playing"])::before { content: "▶ Play"; }
```

```js
new PlayButtonBehavior(elements, {labels: {play: "Lire", pause: "Pause"}, playingClass: "on"});
```

- `elements` is one element or any list of them (`querySelectorAll(...)`): all get the same state.
- A click calls `region.togglePlay()`. The state follows the `state` event, so it also reflects what the user does with the embed's own controls, and goes back to `idle` when the view changes.
- There is no `buffering` state: until the player says otherwise, the button shows the last known state. `play()` assumes `"playing"` at once, so if the browser blocks a start, the button stays on "Pause" until the player says it is not playing.

**`LoopBehavior`** replays when the video ends, and exposes a switch for your page.

```js
import {LinkPlayer, LoopBehavior} from "./dist/link-player.es.js";   // UMD: LinkPlayer.LoopBehavior

const lp = new LinkPlayer();
const loop = new LoopBehavior({enabled: false});
lp.getRegion("main").use(loop);

button.onclick = () => loop.toggle();
loop.on("change", ({enabled}) => button.classList.toggle("on", enabled));
```

| Member | Purpose |
|---|---|
| `enabled` | Current state (`false` by default; `{enabled: true}` starts it on) |
| `set(bool)`, `enable()`, `disable()`, `toggle()` | Change the state, return the new one |
| `on("change", ({enabled}) => …)` | Fires only when the state really changes; returns an unsubscribe function |

- **Single video**: back to 0:00 and play.
- **List / playlist**: nothing while there is a next item (the player goes on by itself); when the **last** item ends, the list starts again at its first item. A list whose length is unknown never loops.
- **Broken videos**: two endings less than 1 second apart count as a video that "ends" at once, and are not looped.

---

## Discovery without observer

`RegionHost` only **discovers**: links (`[data-link]`), region containers (`[data-region]`, or an `id` matching a known target) and frames. It never manages regions. It does not watch the DOM: after injecting new markup, call:

```js
lp.scan();
```

A new container is attached to its region (which shows its current state); new links are bound; new iframes are adopted. `scan()` is idempotent: what is already known is not handled twice. An element that cannot be handled does not stop the others; the error is reported through the `error` event (`{error, element}`).

Handled elements carry `data-lp` (`lp` for a link, the region name for a container or an iframe a region owns). This attribute is only a mirror for the dev tools: ownership lives in a `WeakMap`, so a cloned element is a new element.

### Several instances

Create **scoped** `LinkPlayer`s (with `scope`) **before** the global one. Elements already claimed (`data-lp`) are skipped by the next instance.

---

## YouTube Data API and titles

With `youtubeApiKey`, missing titles, channels, durations and thumbnails are fetched.

- **Priority**: what you declared (`data-*`, `data-videos`, definitions) > API (cached) > fallback title (`Video 1`...). Declared values are never overwritten.
- **When**: only when a *required* field (`youtubeMetaRequired`, the title by default) is empty. Then every other empty field is filled too. Playlists and video lists by default; `youtubeMetaScope: "all"` includes single videos. `lp.refreshMeta()` asks again on demand. When the metadata arrives, hooks run again with `reason: "meta"`.
- **Cache**: in the store, 7 days for a video, 1 day for a playlist. An unavailable (private, deleted) video is simply absent from the API answer and keeps its fallback title.
- **Failure**: a refused key or an exhausted quota disables the API for the session; a failed call logs a warning and the defaults are used. Requests time out after 3 s.
- **Without a key**: thumbnails follow the standard `https://i.ytimg.com/vi/<id>/mqdefault.jpg` pattern, titles fall back to your data, then `fallbackTitle`. A single video has no fallback title. A YouTube **playlist** (`list=`) has no known items without a key (and without `data-videos`), so it has no panel (see [Panel](#panel)).

Your own resolver (`youtubeMeta`) needs `resolve(info, {force})` returning `[{id, title, description, channel, channelUrl, thumbnail, duration}]` (one item for a single video), or `null` when there is nothing to do.

> The key is visible in the page. Restrict it by HTTP referrer and to the *YouTube Data API v3* in the Google Cloud console.

---

## OK.ru

- Single videos and **video lists** (`?video_ids=a,b,c&labels=…&index=`). A list is emulated by the view: it changes the `src` for each item and moves on when a video ends.
- No playlists. Sound is driven through the embed's messages (see [Sound](#sound)).
- Before the player has started, `play()` and `seekTo()` reload the item with autoplay (the embed would only click its card). Once started, they send commands and do not reload. After the video ended, `play()` reloads again.
- Direct mode: `https://ok.ru/videoembed/ID?autoplay=1&fromTime=90`. With `okruEmbedBaseUrl` (relay): `<relay>?videoId=ID&autoplay=1&startSeconds=90&parentOrigin=…`.
- A per-item `start` is applied.
- Fullscreen: the permission of the iframe follows the region's [mode](#fullscreen) (the default preset allows it).
- Controls: `controls: false` makes the iframe non interactive, it cannot hide the embed's bar (see [Controls](#controls)).
- A relay is a small page that embeds the OK.ru iframe, forwards the player messages (`started`, `paused`, `ended`, `timeupdate`...) to your page and the commands (`play`, `pause`, `mute`, `unmute`, `volume`, `seek`) to the player. It lets the view get the player state in a context where the direct embed does not report it.

---

## UI and theming

### Panel

The panel appears for lists and playlists **whose items are known**. It can be closed and reopened with a toggle button, resized (drag the left edge, arrow keys, double-click to reset), and items are keyboard-selectable (`Enter` / `Space`). Every region has its own panel.

**When it is drawn.** A list or playlist without items yet (a YouTube playlist before the Data API answered, or without any API key and without `data-videos`) shows no panel rather than an empty one. It appears by itself, with reason `meta`, as soon as the items are known. A single video never has a panel.

**Turning it off.** Some pages only want the player, or build their own list next to it. The panel can be disabled for every region, or for one container:

```js
new LinkPlayer({panel: false});            // no panel anywhere
```
```html
<!-- data-panel on the container wins over the option -->
<div id="main" data-panel="false"></div>   <!-- no panel in this region -->
<div id="side" data-panel></div>           <!-- panel, even with panel: false -->
```

`data-panel` follows the usual boolean rule (`""` and `"true"` → on; `"false"`, `"0"`, `"no"` → off). Read it with `region.panelEnabled`. Unlike the fullscreen mode and the controls, it is read at **every navigation**: changing the attribute applies at the next navigation (or `scan()`), and a panel already drawn is removed together with its toggle button. The playlist itself is unaffected: `selectItem()`, `nextItem()`, `previousItem()`, the events and the hooks work the same without a panel, and `region.infos` and `info.videos` still hold the items.

`panel: false` removes the panel entirely. To keep it but start it closed, use `panelOptions.open: false` instead.

### Panel options

```js
new LinkPlayer({
  panelOptions: {open: false, header: false, togglePosition: "bottom-left", seasons: false}
});
```

| Option | Meaning |
|---|---|
| `open` | Panel open at start (default `true`). The toggle button stays; to remove the panel altogether use `panel: false` |
| `header` | Show the header (default `true`) |
| `togglePosition` | `"top-right"` (default), `"bottom-left"` or a style object |
| `seasons` | `true` (default): group items by `Season N` / `S02E05` read from titles; `false`: no grouping; array (`[10, 12]`): explicit number of items per season |
| `handleWidth` | Width of the resize handle |

A custom renderer can set `data-lp-action="close"` or `"toggle-group"` on any element, and `data-index` on an item to make it selectable.

### CSS variables

`--lp-bg`, `--lp-border`, `--lp-hover`, `--lp-text`, `--lp-text-active`, `--lp-muted`, `--lp-accent`, `--lp-w` (panel width), `--lp-z`, `--lp-font`, `--lp-toggle-bg`, `--lp-toggle-color` (the last two also style the fullscreen button). Put `data-lp-theme="light"` on an ancestor for the light palette.

### Tooltip

The tooltip shows the thumbnail and title of the link (first item for a list). A missing or failing thumbnail (including YouTube's grey 120 px placeholder) falls back to a provider-coloured card. A `tooltipRenderer` provides `render()`, `onShow(tip, {title, provider})`, `onLoading`, `onThumbLoaded(tip, url)` and `onFallback`.

---

## Writing a provider

Register it through `registry` (this replaces the default one: add `YouTubeProvider` / `OkruProvider` yourself if you still need them):

```js
import {ProviderRegistry} from "./src/providers/ProviderRegistry.js";

new LinkPlayer({registry: new ProviderRegistry([new MyProvider()])});
```

A provider extends `MediaProvider`: an `id`, a `hosts` array, an optional `name` (used by the tooltip), and:

| Method | Returns |
|---|---|
| `getInfoFromLink(element)` | `VideoInfo` / `VideoListInfo` / `PlaylistInfo` |
| `getInfoFromFrame(iframe)` | the same, for an adopted iframe |
| `getInfoFromDefinition(def)` | the same, from a code definition |
| `createView({iframe, fullscreen, controls})` | a view (below); an `iframe` means "adopt it". `fullscreen` is `false` when the region's mode is `host` or `off`; `controls` is `false` when the region hides the embed's controls |

An info carries `format` and `mute` like the others; a new provider can set its own default format (a TikTok provider would use `portrait`).

**Honouring `fullscreen: false`.** When the flag is `false`, the view must not leave the iframe fullscreen-capable: create it with `IframeFactory.create(name, src, {fullscreen})` (which drops `allowfullscreen` and the `fullscreen` entry of `allow`), and for an adopted iframe call `restrictIframeFullscreen(iframe)` (it returns `true` when something was removed: reload the iframe then, the permission only applies at the next navigation). If the embed keeps its own button anyway, remove it in its URL, as the YouTube embed builder does with `fs=0`.

**Honouring `controls: false`.** If the embed has a URL parameter to hide its controls, put it in the URL (YouTube: `controls=0`, see `YouTubeEmbedSrcBuilder`), and for an adopted iframe reload it once when the URL changed. If it has none, make the iframe non interactive, as `OkruView` does with `data-lp-controls="off"`, and give the iframe its pointer events back in `dispose()` when it was adopted.

**URL parameters belong to the builder.** `YouTubeEmbedSrcBuilder` is shared by all regions, so `fullscreen` and `controls` are not constructor options: they are passed **per call** (`buildVideoSrc(id, {fullscreen, controls})`, the same for lists and playlists), and `prepareAdopted(src, {fullscreen, controls})` returns `{src, changed}` for an iframe already in the page. It only adds parameters, it never removes `fs=0` or `controls=0` that are already there.

A **view** extends `MediaView`. It exposes `root` (the iframe), `owned`, `kind`, `togglePosition`, `fullscreenPosition` (where the `host` button sits, `"middle-right"` by default), `canMute`, `load(info, {autoplay, index})`, `subscribe(listener)` (returns an unsubscribe function), `play()`, `pause()`, `next()`, `previous()`, `playAt(index)`, `seekTo(seconds, {play})`, `mute()`, `unmute()`, `setVolume(0..1)`, `dispose()`, and optionally `selectItem(info, index, {autoplay})`. The commands it does not support stay no-ops, and `canMute` stays `false`. It notifies:

```
{type: "itemChange", index}                 the playing item of a list changed
{type: "state", state, index?}              "playing" | "paused" | "ended"
{type: "sound", muted, volume}              volume 0..1
{type: "time", time, duration}              seconds
{type: "error", error}
```

---

## Web component: `<link-player>`

A custom element that creates a **scoped** `LinkPlayer` whose root is the element itself. Links, regions and iframes **inside** the tag are discovered automatically; content outside is ignored. Useful when you want declarative markup, several independent players on one page, or framework-friendly integration.

```html
<link-player default-target="main" fullscreen="host">
  <a data-link href="https://youtu.be/dQw4w9WgXcQ" data-title="Demo">Watch</a>
  <div data-region="main"></div>
</link-player>
```

### Loading

**ES module** (after `npm run build`):

```html
<script type="module">
  import {defineLinkPlayer} from "./dist/link-player.es.js";
  defineLinkPlayer();          // registers <link-player>
</script>
```

**UMD**:

```html
<script src="dist/link-player.min.js"></script>
<script>
  LinkPlayer.defineLinkPlayer();   // or: defineLinkPlayer from the named exports on the global
</script>
```

`defineLinkPlayer(tagName?, registry?)` is **idempotent**: calling it twice with the same tag does nothing harmful. The default tag is `"link-player"`. It returns the registered class, or `null` when `customElements` is missing (SSR / Node).

With the source tree:

```js
import {defineLinkPlayer} from "./src/element/LinkPlayerElement.js";
defineLinkPlayer();
```

### Attributes

Attributes map to the same options as `new LinkPlayer({...})`. They are read when the element is connected and again when an attribute changes (the player is rebuilt).

**Strings**

| Attribute | Option |
|---|---|
| `default-target` | `defaultTarget` |
| `current-behavior` | `currentBehavior` |
| `boundary-behavior` | `boundaryBehavior` |
| `end-behavior` | `endBehavior` |
| `fullscreen` | `fullscreen` (`native` \| `host` \| `off`) |
| `active-class` | `activeClass` |
| `youtube-api-key` | `youtubeApiKey` |
| `youtube-meta-scope` | `youtubeMetaScope` |
| `okru-embed-base-url` | `okruEmbedBaseUrl` |

**Booleans** (present / `""` / `"true"` → true; `"false"` / `"0"` / `"no"` → false)

| Attribute | Option |
|---|---|
| `controls` | `controls` |
| `related` | `related` |
| `panel` | `panel` |
| `tooltip` | `tooltip` |
| `use-storage` | `useStorage` |
| `scan-embeds` | `scanEmbeds` |
| `active-when-playing` | `activeWhenPlaying` |

Example:

```html
<link-player
  default-target="main"
  fullscreen="host"
  controls="false"
  panel
  active-class="is-on"
>
  <a data-link href="https://www.youtube.com/watch?v=ID">Clip</a>
  <div data-region="main"></div>
</link-player>
```

Options that cannot be expressed as attributes (definitions, custom renderers, store, registry...) go through the **`options` property**, which wins over attributes:

```js
const el = document.querySelector("link-player");
el.options = {
  definitions: [
    {url: "https://youtu.be/ID", target: "main", title: "Intro"}
  ],
  panelOptions: {open: false, seasons: false},
  onChange: (e) => console.log(e.reason, e.info?.key)
};
// If the element is already connected, the player is rebuilt on the next microtask.
```

### Events

The element re-emits the lib events as **bubbling** `CustomEvent`s. The payload is in `event.detail` (same shape as `lp.on(...)`).

| DOM event | Lib event |
|---|---|
| `lp-change` | `change` |
| `lp-state` | `state` |
| `lp-error` | `error` |

```js
document.querySelector("link-player").addEventListener("lp-change", (e) => {
  const {region, info, item, reason} = e.detail;
  console.log(region.name, reason, item?.title ?? info.key);
});
```

### Element API

| Member | Purpose |
|---|---|
| `player` | The underlying `LinkPlayer` instance (`null` until connected and built) |
| `options` | Getter / setter for the options object (merged over attributes) |
| `scan()` | Forwarded to `player.scan()` |
| `getRegion(name)` | Forwarded; returns `null` if there is no player yet |
| `navigate(name, key, options)` | Forwarded |
| `nextInfo(name, options)` / `previousInfo(name, options)` | Forwarded; return `false` when there is no player |

```js
const el = document.querySelector("link-player");
el.scan();
el.getRegion("main")?.togglePlay();
el.navigate("main", "youtube:ID", {autoplay: true});
```

For history, items, sound and visibility, use the region: `el.getRegion("main")` (see [Region API](#region-api)).

### Dynamic content

Unlike a bare `LinkPlayer`, the element **observes** its own subtree (`MutationObserver`). Adding or removing `[data-link]`, `[data-region]` or candidate iframes inside the tag triggers a rescan on the next animation frame. You do **not** need to call `scan()` after injecting markup **into** the element; call it only if you change things the observer does not treat as relevant, or if you prefer to drive discovery yourself.

Nodes the library adds itself (panel, toggle, fullscreen button...) are ignored so they do not cause a rescan loop.

### Scope and several players

Each `<link-player>` is an independent instance with `scope` set to that element:

```html
<link-player default-target="a">
  <a data-link href="https://youtu.be/AAA">A</a>
  <div data-region="a"></div>
</link-player>

<link-player default-target="b" fullscreen="off">
  <a data-link href="https://youtu.be/BBB">B</a>
  <div data-region="b"></div>
</link-player>
```

Links outside any `<link-player>` are not bound by these instances. To also handle the rest of the page, create a classic `new LinkPlayer()` (global) **after** the custom elements, or put those links inside another `<link-player>`.

### Lifecycle

- **Connected**: styles are injected, a `LinkPlayer` is built from attributes + `options`, and a subtree observer is started. If the document is still loading, the build waits for `DOMContentLoaded`.
- **Attribute change**: the player is disposed and rebuilt on a microtask (coalesced if several attributes change at once).
- **Disconnected**: the observer is stopped and `player.dispose()` is called.

### Minimal complete example

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>LinkPlayer element</title>
  <style>
    link-player { display: block; max-width: 640px; }
    [data-region] iframe { width: 100%; aspect-ratio: 16 / 9; height: auto; border: 0; }
  </style>
</head>
<body>
  <link-player default-target="main" fullscreen="host">
    <p>
      <a data-link href="https://www.youtube.com/watch?v=dQw4w9WgXcQ" data-title="Demo">Play demo</a>
    </p>
    <div data-region="main"></div>
  </link-player>

  <script type="module">
    import {defineLinkPlayer} from "./dist/link-player.es.js";
    defineLinkPlayer();
  </script>
</body>
</html>
```

Serve over `http(s)` (for example `npx vite`). Same origin rules as the rest of the library apply.
```


## Project layout

```
src/
  LinkPlayer.js            composition root: builds the parts, wires them, scans the page
  umd.js                   entry of the UMD build
  core/                    Region, RegionCatalog, NavigationJournal
  element/                 LinkPlayerElement (`<link-player>`), defineLinkPlayer()
  page/                    RegionHost (discovery), CommandBinder (link -> command)
  meta/                    MetaService, metaMerge (completes the metadata of an info)
  behaviors/               Format, Meta, Mute, Fullscreen, Panel, Persistence, ActiveLink (+ Loop, PlayButton: optional)
  models/                  VideoInfo, VideoListInfo, PlaylistInfo, UrlInfo (+ SrcInfo)
  providers/               ProviderRegistry, MediaProvider, InfoParser, IframeFactory (base)
    youtube/               Provider, InfoParser, EmbedSrcBuilder (urls, fs / controls parameters), ThumbnailUrlBuilder, IframeBridge, View, DataApi, MetaResolver
    okru/                  Provider, InfoParser, EmbedSrcBuilder, IframeBridge, View
  views/                   MediaView, ViewFactory
    adapters/              ContentAdapter, SingleActiveAdapter (how views sit in the container)
  ui/                      ThumbnailService
    panel/                 PanelRenderer, ItemRenderer, HeaderRenderer, ToggleRenderer, GroupRenderer, groupBySeason
    tooltip/               Tooltip, TooltipRenderer
  utils/                   dom, helpers, items, ownership, storage, fullscreen, Emitter, ValueChecks
demo/index.html            demo page
tests/                     Vitest (jsdom)
```

## Demo and tests

- **Demo**: serve the project (`npx vite`) and open `demo/index.html`. It has one section per mode (links, definitions, adoption, YouTube Data API, dynamic scan, code only, global vs scoped, navigation buttons and behaviors, format and mute, fullscreen, player controls with a `PlayButtonBehavior` toggle) and an event log.
- **Tests**: `npx vitest run`. The fullscreen helpers are covered by `fullscreen.test.js` (jsdom does not implement the Fullscreen API: the tests define the `document` properties they need).

## Known limitations

- **OK.ru sound relies on an undocumented protocol**, and cannot start muted from the URL (see [Sound](#sound)). It has no playlists either.
- **OK.ru controls cannot be hidden**, only made unreachable: the iframe ignores the mouse, the keyboard still reaches it, and what the embed draws by itself stays visible (see [Controls](#controls)).
- **`controls: false` removes the embed's fullscreen button** (it is part of the control bar). Use `fullscreen: "host"` to keep one.
- **Format cannot be detected** from `youtu.be/ID` links or from embed URLs: declare it with `data-format` / `format`.
- **Fullscreen mode and controls are fixed per view.** `data-fullscreen` and `data-controls` are read when a view is created; changing them later applies to the next view. Switching an adopted iframe to `host` / `off`, or turning its controls off, reloads it once. An adopted iframe that already carries `fs=0` or `controls=0` keeps them if the region later allows fullscreen or controls again. (`data-panel` is different: it is read at every navigation.)
- **`host` fullscreen is not available everywhere.** Browsers that refuse element fullscreen (iPhone Safari, pages that forbid it) get the CSS fallback: the container fills the viewport, but the browser's own chrome is not hidden.
- **No `buffering` state.** Views report `playing`, `paused` and `ended`, so a play / pause button shows the last known state while a video loads.
- **No panel while a list has no items.** A YouTube playlist (`list=`) has no ids to show: without the Data API (`youtubeApiKey`) and without `data-videos` / `videos`, its panel never appears. Give the items yourself (each with a `videoId`) or set an API key.
- **YouTube list indexes can drift.** The YouTube player owns its internal list: a deleted or private video is skipped, and a list started at an index above 0 is re-based on it. The player's indexes can then differ from the panel's. Check that every id of a list is playable.
- **YouTube playlists (`list=`) ignore `index`**: `&index=` in the URL and `data-index` apply to video lists only. Use `region.navigate(key, {index})` from code.
- **A per-item `start` is not applied on YouTube lists and playlists** (they are loaded with `startSeconds: 0`). It works on a single video and on OK.ru lists.
- **Autoplay is subject to browser policies**: autoplay on click works; autoplay at load only works muted (`data-mute`) and may still be blocked.
- **`scan()` must be called again** after dynamic DOM changes.