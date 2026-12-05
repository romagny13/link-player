export class ThumbnailService {
    #pending = new Map();

    /** @param {{ createImage?: () => HTMLImageElement }} options Injectable for tests. */
    constructor({ createImage = () => new Image() } = {}) {
        this.createImage = createImage;
    }

    resolve(url) {
        if (!url) return Promise.resolve(null);
        if (!this.#pending.has(url)) this.#pending.set(url, this.#load(url));
        return this.#pending.get(url); // failures are cached too: a dead URL is requested once
    }

    #load(url) {
        return new Promise((resolve) => {
            const image = this.createImage();
            image.onload = () => resolve(url);
            image.onerror = () => resolve(null);
            image.src = url;
        });
    }
}