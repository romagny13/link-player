import {describe, it, expect, vi, beforeEach, afterEach} from "vitest";
import {LoopBehavior} from "../src/behaviors/LoopBehavior.js";
import {ItemLoopBehavior} from "../src/behaviors/ItemLoopBehavior.js";
import {Emitter} from "../src/utils/Emitter.js";

/**
 * The part of a Region that LoopBehavior / ItemLoopBehavior use: on(), current, currentIndex, playerState,
 * canGoNextItem, view.kind, command(), seekTo(), selectItem(). The helpers play the role of the player:
 *   region.setState("playing" | "ended" ...)   the view announces a state (also stored as playerState)
 *   region.setItem(index)                      the view announces another item (journal index + "change" event)
 *   region.setTime(time, duration)             the view announces the clock
 */
export function fakeRegion({playlist = true, kind = "youtube", canGoNextItem = playlist} = {}) {
    const events = new Emitter();
    const region = {
        currentIndex: 0,
        playerState: null,
        canGoNextItem,
        current: {isPlaylist: playlist},
        view: {kind},
        on: (type, handler) => events.on(type, handler),
        command: vi.fn(() => true),
        seekTo: vi.fn(),
        selectItem: vi.fn(),
        setState(state) {
            region.playerState = state;
            events.emit("state", {region, state, index: region.currentIndex});
        },
        setItem(index) {
            region.currentIndex = index;
            events.emit("change", {region, reason: "item", index});
        },
        setTime(time, duration) {
            events.emit("time", {region, time, duration});
        }
    };
    return region;
}

// Date.now() is read by the behavior (restart gap, guard window): the clock is under control.
beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(1_000_000);
});
afterEach(() => vi.useRealTimers());


describe('LoopBehavior', () => {


    const start = (options, regionOptions) => {
        const region = fakeRegion(regionOptions);
        const loop = new LoopBehavior(options);
        loop.attach(region);
        return {region, loop};
    };

    /** The video at `index` plays, then ends (what a player does at the end of a video). */
    const playThenEnd = (region, index) => {
        region.currentIndex = index;
        region.setState("playing");
        region.setState("ended");
    };

    describe("LoopBehavior: API", () => {
        it("is off by default and on with { enabled: true }", () => {
            expect(new LoopBehavior().enabled).toBe(false);
            expect(new LoopBehavior({enabled: true}).enabled).toBe(true);
        });

        it("set / enable / disable / toggle return the new state", () => {
            const loop = new LoopBehavior();
            expect(loop.enable()).toBe(true);
            expect(loop.disable()).toBe(false);
            expect(loop.toggle()).toBe(true);
            expect(loop.toggle()).toBe(false);
            expect(loop.set(1)).toBe(true);
            expect(loop.set(0)).toBe(false);
        });

        it('emits "change" with { enabled } only when the state changes', () => {
            const loop = new LoopBehavior();
            const seen = [];
            loop.on("change", (e) => seen.push(e.enabled));
            loop.enable();
            loop.enable();
            loop.disable();
            loop.disable();
            expect(seen).toEqual([true, false]);
        });

        it("on() returns an unsubscribe function", () => {
            const loop = new LoopBehavior();
            const handler = vi.fn();
            const off = loop.on("change", handler);
            off();
            loop.enable();
            expect(handler).not.toHaveBeenCalled();
        });
    });

    describe("LoopBehavior: when it does nothing", () => {
        it("is disabled: nothing happens at the end of a video", () => {
            const {region} = start();
            playThenEnd(region, 1);
            expect(region.command).not.toHaveBeenCalled();
            expect(region.seekTo).not.toHaveBeenCalled();
            expect(region.selectItem).not.toHaveBeenCalled();
        });

        it("nothing is shown (no current info)", () => {
            const {region} = start({enabled: true});
            region.current = null;
            region.setState("ended");
            expect(region.command).not.toHaveBeenCalled();
            expect(region.seekTo).not.toHaveBeenCalled();
        });

        it("ignores the other states", () => {
            const {region} = start({enabled: true});
            region.setState("playing");
            region.setState("paused");
            expect(region.command).not.toHaveBeenCalled();
        });
    });

    describe("LoopBehavior: a single video", () => {
        it("goes back to 0:00 and plays", () => {
            const {region} = start({enabled: true}, {playlist: false});
            region.setState("ended");
            expect(region.seekTo).toHaveBeenCalledTimes(1);
            expect(region.seekTo).toHaveBeenCalledWith(0, {play: true});
            expect(region.command).not.toHaveBeenCalled();
        });

        it("ignores a second end within one second, then loops again", () => {
            const {region} = start({enabled: true}, {playlist: false});
            region.setState("ended");
            region.setState("ended");
            expect(region.seekTo).toHaveBeenCalledTimes(1);
            vi.advanceTimersByTime(1001);
            region.setState("ended");
            expect(region.seekTo).toHaveBeenCalledTimes(2);
        });
    });

    describe("LoopBehavior: a video of a list (YouTube)", () => {
        it("plays the same video again, whatever its position", () => {
            const {region} = start({enabled: true});
            playThenEnd(region, 2);
            expect(region.command).toHaveBeenCalledTimes(1);
            expect(region.command).toHaveBeenCalledWith("playVideoAt", [2]);
        });

        it("loops the video even when it is not the last one (this is not a list loop)", () => {
            const {region} = start({enabled: true});
            region.canGoNextItem = true;
            playThenEnd(region, 0);
            expect(region.command).toHaveBeenCalledWith("playVideoAt", [0]);
        });

        it("loops the last video of the list too", () => {
            const {region} = start({enabled: true});
            region.canGoNextItem = false;
            playThenEnd(region, 3);
            expect(region.command).toHaveBeenCalledWith("playVideoAt", [3]);
        });

        it("follows the item the user picked", () => {
            const {region} = start({enabled: true});
            region.setState("playing");
            region.setTime(2, 10);
            region.setItem(2); // picked in the panel, in the middle of a video
            expect(region.command).not.toHaveBeenCalled();
            region.setState("ended");
            expect(region.command).toHaveBeenCalledWith("playVideoAt", [2]);
        });

        it("uses the index known when the video was playing, not the one of the end", () => {
            const {region} = start({enabled: true});
            region.currentIndex = 1;
            region.setState("playing");
            region.currentIndex = 2; // the list already points to the next one when "ended" arrives
            region.setState("ended");
            expect(region.command).toHaveBeenCalledWith("playVideoAt", [1]);
        });
    });

    describe("LoopBehavior: a video of a list (another provider)", () => {
        it("goes through region.selectItem", () => {
            const {region} = start({enabled: true}, {kind: "tiktok"});
            playThenEnd(region, 1);
            expect(region.selectItem).toHaveBeenCalledWith(1, {autoplay: true});
            expect(region.command).not.toHaveBeenCalled();
        });
    });

    describe("LoopBehavior: the list moves on by itself after the restart", () => {
        it("asks again for the looped video", () => {
            const {region} = start({enabled: true});
            playThenEnd(region, 1);
            region.setItem(2); // YouTube went to the next video anyway
            expect(region.command).toHaveBeenCalledTimes(2);
            expect(region.command).toHaveBeenLastCalledWith("playVideoAt", [1]);
        });

        it("does not ask again when the list lands on the looped video", () => {
            const {region} = start({enabled: true});
            playThenEnd(region, 1);
            region.setItem(1);
            expect(region.command).toHaveBeenCalledTimes(1);
        });

        it("gives up after 3 new attempts", () => {
            const {region} = start({enabled: true});
            playThenEnd(region, 1);
            for (let i = 0; i < 6; i++) region.setItem(2 + (i % 2));
            expect(region.command).toHaveBeenCalledTimes(1 + 3);
        });

        it("stops watching after 2.5 seconds: a later change is a real change", () => {
            const {region} = start({enabled: true});
            playThenEnd(region, 1);
            vi.advanceTimersByTime(2501);
            region.setState("playing");
            region.setItem(3);
            expect(region.command).toHaveBeenCalledTimes(1);
        });

        it("does not take a change of item for the current video while watching", () => {
            const {region} = start({enabled: true});
            playThenEnd(region, 1);
            region.setItem(2);
            region.setState("playing"); // the wrong video is playing: it must not become the video to loop
            region.setItem(1); // our restart landed
            vi.advanceTimersByTime(2501);
            region.setState("playing");
            region.setState("ended");
            expect(region.command).toHaveBeenLastCalledWith("playVideoAt", [1]);
        });

        it("disabling the loop cancels the watch", () => {
            const {region, loop} = start({enabled: true});
            playThenEnd(region, 1);
            loop.disable();
            region.setItem(2);
            expect(region.command).toHaveBeenCalledTimes(1);
        });
    });

    describe('LoopBehavior: the "ended" event is missed', () => {
        it("an item change right at the end of a video is a move by the list: the video is asked again", () => {
            const {region} = start({enabled: true});
            region.setState("playing");
            region.setTime(9.9, 10);
            region.setItem(1);
            expect(region.command).toHaveBeenCalledTimes(1);
            expect(region.command).toHaveBeenCalledWith("playVideoAt", [0]);
        });

        it("an item change far from the end is left alone", () => {
            const {region} = start({enabled: true});
            region.setState("playing");
            region.setTime(3, 10);
            region.setItem(1);
            expect(region.command).not.toHaveBeenCalled();
        });

        it("does nothing when the loop is off", () => {
            const {region} = start();
            region.setState("playing");
            region.setTime(9.9, 10);
            region.setItem(1);
            expect(region.command).not.toHaveBeenCalled();
        });

        it("an unknown duration is never near the end", () => {
            const {region} = start({enabled: true});
            region.setState("playing");
            region.setTime(0, 0);
            region.setItem(1);
            expect(region.command).not.toHaveBeenCalled();
        });
    });

    describe("LoopBehavior: broken video and lifecycle", () => {
        it("ignores a second end within one second, then loops again", () => {
            const {region} = start({enabled: true});
            playThenEnd(region, 1);
            region.setState("playing");
            region.setState("ended");
            expect(region.command).toHaveBeenCalledTimes(1);
            vi.advanceTimersByTime(1001);
            region.setState("playing");
            region.setState("ended");
            expect(region.command).toHaveBeenCalledTimes(2);
        });

        it("dispose() stops listening and clears the handlers", () => {
            const {region, loop} = start({enabled: true});
            const handler = vi.fn();
            loop.on("change", handler);
            loop.dispose();
            playThenEnd(region, 1);
            loop.enable();
            expect(region.command).not.toHaveBeenCalled();
            expect(handler).not.toHaveBeenCalled();
        });
    });

});

describe('ItemLoopBehavior', () => {

    const start = (options, regionOptions) => {
        const region = fakeRegion(regionOptions);
        const loop = new ItemLoopBehavior(options);
        loop.attach(region);
        return {region, loop};
    };

    describe("ItemLoopBehavior: API", () => {
        it("is off by default and on with { enabled: true }", () => {
            expect(new ItemLoopBehavior().enabled).toBe(false);
            expect(new ItemLoopBehavior({enabled: true}).enabled).toBe(true);
        });

        it("set / enable / disable / toggle return the new state", () => {
            const loop = new ItemLoopBehavior();
            expect(loop.enable()).toBe(true);
            expect(loop.disable()).toBe(false);
            expect(loop.toggle()).toBe(true);
            expect(loop.toggle()).toBe(false);
        });

        it('emits "change" with { enabled } only when the state changes', () => {
            const loop = new ItemLoopBehavior();
            const seen = [];
            loop.on("change", (e) => seen.push(e.enabled));
            loop.enable();
            loop.enable();
            loop.disable();
            expect(seen).toEqual([true, false]);
        });

        it("on() returns an unsubscribe function", () => {
            const loop = new ItemLoopBehavior();
            const handler = vi.fn();
            loop.on("change", handler)();
            loop.enable();
            expect(handler).not.toHaveBeenCalled();
        });
    });

    describe("ItemLoopBehavior: a list / playlist", () => {
        it("does nothing while there is a next item (the player goes on by itself)", () => {
            const {region} = start({enabled: true});
            region.canGoNextItem = true;
            region.setState("ended");
            expect(region.selectItem).not.toHaveBeenCalled();
            expect(region.command).not.toHaveBeenCalled();
            expect(region.seekTo).not.toHaveBeenCalled();
        });

        it("starts the list again at its first item when the last one ends", () => {
            const {region} = start({enabled: true});
            region.canGoNextItem = false;
            region.setState("ended");
            expect(region.selectItem).toHaveBeenCalledTimes(1);
            expect(region.selectItem).toHaveBeenCalledWith(0, {autoplay: true});
        });

        it("never loops a list whose length is unknown (it always has a next item)", () => {
            const {region} = start({enabled: true});
            region.canGoNextItem = true; // what Region says when itemCount is null
            region.setState("ended");
            expect(region.selectItem).not.toHaveBeenCalled();
        });

        it("does not loop a single video of the list in the middle (this is not a video loop)", () => {
            const {region} = start({enabled: true});
            region.canGoNextItem = true;
            region.currentIndex = 1;
            region.setState("playing");
            region.setState("ended");
            expect(region.selectItem).not.toHaveBeenCalled();
            expect(region.command).not.toHaveBeenCalled();
        });

        it("is disabled: nothing happens at the end of the list", () => {
            const {region} = start();
            region.canGoNextItem = false;
            region.setState("ended");
            expect(region.selectItem).not.toHaveBeenCalled();
        });

        it("ignores the other states", () => {
            const {region} = start({enabled: true});
            region.canGoNextItem = false;
            region.setState("playing");
            region.setState("paused");
            expect(region.selectItem).not.toHaveBeenCalled();
        });

        it("nothing is shown (no current info)", () => {
            const {region} = start({enabled: true});
            region.canGoNextItem = false;
            region.current = null;
            region.setState("ended");
            expect(region.selectItem).not.toHaveBeenCalled();
            expect(region.seekTo).not.toHaveBeenCalled();
        });

        it("works the same for any provider (it goes through region.selectItem)", () => {
            const {region} = start({enabled: true}, {kind: "tiktok"});
            region.canGoNextItem = false;
            region.setState("ended");
            expect(region.selectItem).toHaveBeenCalledWith(0, {autoplay: true});
        });
    });

    describe("ItemLoopBehavior: a single video", () => {
        it("goes back to 0:00 and plays", () => {
            const {region} = start({enabled: true}, {playlist: false});
            region.setState("ended");
            expect(region.seekTo).toHaveBeenCalledWith(0, {play: true});
            expect(region.selectItem).not.toHaveBeenCalled();
        });
    });

    describe("ItemLoopBehavior: broken video and lifecycle", () => {
        it("ignores a second end within one second, then loops again", () => {
            const {region} = start({enabled: true});
            region.canGoNextItem = false;
            region.setState("ended");
            region.setState("ended");
            expect(region.selectItem).toHaveBeenCalledTimes(1);
            vi.advanceTimersByTime(1001);
            region.setState("ended");
            expect(region.selectItem).toHaveBeenCalledTimes(2);
        });

        it("enabling it after the list started works at the next end", () => {
            const {region, loop} = start();
            region.canGoNextItem = false;
            region.setState("ended");
            expect(region.selectItem).not.toHaveBeenCalled();
            loop.enable();
            vi.advanceTimersByTime(1001);
            region.setState("ended");
            expect(region.selectItem).toHaveBeenCalledTimes(1);
        });

        it("dispose() stops listening and clears the handlers", () => {
            const {region, loop} = start({enabled: true});
            const handler = vi.fn();
            loop.on("change", handler);
            loop.dispose();
            region.canGoNextItem = false;
            region.setState("ended");
            loop.enable();
            expect(region.selectItem).not.toHaveBeenCalled();
            expect(handler).not.toHaveBeenCalled();
        });
    });

    describe("LoopBehavior and ItemLoopBehavior together (one button each)", () => {
        it("the list loop leaves the middle of the list alone while the video loop would not", async () => {
            const {LoopBehavior} = await import("../src/behaviors/LoopBehavior.js");
            const region = fakeRegion();
            const videoLoop = new LoopBehavior({enabled: true});
            const listLoop = new ItemLoopBehavior({enabled: false});
            videoLoop.attach(region);
            listLoop.attach(region);

            region.currentIndex = 1;
            region.setState("playing");
            region.setState("ended");
            expect(region.command).toHaveBeenCalledWith("playVideoAt", [1]); // video loop: same video
            expect(region.selectItem).not.toHaveBeenCalled();
        });
    });

});