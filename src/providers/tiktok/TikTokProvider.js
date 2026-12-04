import {MediaProvider} from "../MediaProvider.js";
import {IframeFactory} from "../IframeFactory.js";
import {TikTokInfoParser} from "./TikTokInfoParser.js";
import {TikTokEmbedSrcBuilder} from "./TikTokEmbedSrcBuilder.js";
import {TikTokView} from "./TikTokView.js";

/**
 * @param {object} [options]
 * @param {TikTokInfoParser} [options.infoParser]
 * @param {TikTokEmbedSrcBuilder} [options.embedSrcBuilder]
 * @param {object} [options.embedOptions] Forwarded to TikTokEmbedSrcBuilder (musicInfo, description, rel...).
 * @param {IframeFactory} [options.iframeFactory] Must know the "tiktok" preset (see IframeFactory.defaultPresets).
 */
export class TikTokProvider extends MediaProvider {
    id = "tiktok";
    name = "TikTok";
    hosts = ["tiktok.com"];

    #infoParser;
    #embedSrcBuilder;
    #iframes;

    constructor({
                    infoParser = null,
                    embedSrcBuilder = null,
                    embedOptions = {},
                    iframeFactory = null
                } = {}) {
        super();
        this.#infoParser = infoParser ?? new TikTokInfoParser();
        this.#embedSrcBuilder = embedSrcBuilder ?? new TikTokEmbedSrcBuilder(embedOptions);
        this.#iframes = iframeFactory ?? new IframeFactory();
    }

    getInfoFromLink(link) {
        return this.#infoParser.parseFromLink(link);
    }

    getInfoFromFrame(frame) {
        return this.#infoParser.parseFromFrame(frame);
    }

    getInfoFromDefinition(definition) {
        if (!definition.url) definition.url = this.#infoParser.buildUrl(definition);
        return this.#infoParser.parseDefinition(definition);
    }

    createView({iframe = null, fullscreen = true, controls = true, related = true, autoAdvance = true} = {}) {
        return new TikTokView({
            builder: this.#embedSrcBuilder,
            createIframe: (src) => this.#iframes.create("tiktok", src, {fullscreen}),
            iframe,
            fullscreen,
            controls,
            related,
            autoAdvance
        });
    }
}