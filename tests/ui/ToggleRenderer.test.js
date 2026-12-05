import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {ToggleRenderer} from "../../src/index.js";

describe("ToggleRenderer", () => {
    it("doit créer un bouton toggle avec position string", () => {
        const el = new ToggleRenderer().render({ position: "bottom-left" });
        expect(el.className).toBe("lp-toggle");
        expect(el.dataset.pos).toBe("bottom-left");
        expect(el.getAttribute("aria-label")).toBe("Show playlist");
    });

    it("doit appliquer des styles si position est un objet", () => {
        const el = new ToggleRenderer().render({
            position: { top: "10px", left: "20px" },
        });
        expect(el.style.top).toBe("10px");
        expect(el.style.left).toBe("20px");
    });
});
