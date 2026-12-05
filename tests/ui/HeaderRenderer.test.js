import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {HeaderRenderer} from "../../src/index.js";

describe("HeaderRenderer", () => {
    it("doit afficher le titre et le bouton close si canClose", () => {
        const el = new HeaderRenderer().render({ count: 4, canClose: true });
        expect(el.className).toBe("lp-head");
        expect(el.querySelector(".lp-head-title").textContent).toBe("Playlist · 4");
        const close = el.querySelector(".lp-close");
        expect(close).not.toBeNull();
        expect(close.dataset.lpAction).toBe("close");
    });

    it("ne doit pas afficher close si canClose est false", () => {
        const el = new HeaderRenderer().render({ count: 2, canClose: false });
        expect(el.querySelector(".lp-close")).toBeNull();
    });
});
