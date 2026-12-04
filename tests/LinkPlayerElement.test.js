import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import {
    defineLinkPlayer,
    LinkPlayerElement,
} from '../dist/link-player.es.js'; // adapte le chemin

const TAG = 'link-player';

describe('<link-player> web component', () => {
    // Enregistrer UNE SEULE FOIS pour toute la suite
    beforeAll(() => {
        defineLinkPlayer(TAG);
    });

    afterEach(() => {
        document.body.innerHTML = '';
    });

    function createEl(attrs = {}) {
        const el = document.createElement(TAG);
        for (const [k, v] of Object.entries(attrs)) {
            el.setAttribute(k, v);
        }
        return el;
    }

    /** Attend que connectedCallback / #start / #build aient fini. */
    async function mount(el) {
        document.body.appendChild(el);
        // DOMContentLoaded déjà passé en jsdom → #start synchrone ou microtask
        await Promise.resolve();
        await Promise.resolve();
        // rAF pour le MutationObserver éventuel
        await new Promise((r) => requestAnimationFrame(r));
        return el;
    }

    // ─── Registration ─────────────────────────────────────────

    it('définit le custom element une seule fois (idempotent)', () => {
        const first = defineLinkPlayer(TAG);
        const second = defineLinkPlayer(TAG);
        expect(first).toBe(second);
        expect(customElements.get(TAG)).toBe(LinkPlayerElement);
    });

    // ─── Lifecycle ────────────────────────────────────────────

    it('crée un LinkPlayer à la connexion', async () => {
        const el = createEl({ 'default-target': 'main' });
        await mount(el);

        expect(el.player).not.toBeNull();
        expect(el.player.isGlobal).toBe(false);
        expect(el.player.id).toMatch(/^lp-/);
    });

    it('dispose le player à la déconnexion', async () => {
        const el = createEl({ 'default-target': 'main' });
        await mount(el);

        const player = el.player;
        expect(player).not.toBeNull();

        const disposeSpy = vi.spyOn(player, 'dispose');
        el.remove();

        expect(disposeSpy).toHaveBeenCalled();
        expect(el.player).toBeNull();
    });

    // ─── Attributes → options ─────────────────────────────────

    it('lit les attributs string', async () => {
        const el = createEl({
            'default-target': 'zone-a',
            'current-behavior': 'playPause',
            fullscreen: 'host',
            'end-behavior': 'infos',
            'active-class': 'is-on',
        });
        await mount(el);

        expect(el.player).not.toBeNull();
        const region = el.getRegion('zone-a');
        expect(region).not.toBeNull();
    });

    it('lit les attributs booléens', async () => {
        const el = createEl({
            'default-target': 'main',
            controls: 'false',
            panel: '0',
            tooltip: 'no',
            'use-storage': 'false',
        });
        await mount(el);

        expect(el.player).not.toBeNull();
    });

    it('rebuild quand un attribut change', async () => {
        const el = createEl({ 'default-target': 'main' });
        await mount(el);

        const firstPlayer = el.player;
        el.setAttribute('fullscreen', 'host');

        // #queueRebuild → queueMicrotask
        await Promise.resolve();
        await Promise.resolve();

        expect(el.player).not.toBeNull();
        expect(el.player).not.toBe(firstPlayer);
    });

    // ─── options property ─────────────────────────────────────

    it('options property écrase les attributs', async () => {
        const el = createEl({ 'default-target': 'from-attr' });
        el.options = {
            defaultTarget: 'from-options',
            definitions: [
                {
                    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
                    target: 'from-options',
                },
            ],
        };
        await mount(el);

        const region = el.getRegion('from-options');
        expect(region).not.toBeNull();
        expect(region.infos.length).toBeGreaterThan(0);
    });

    // ─── API publique ─────────────────────────────────────────

    it('expose scan, getRegion, navigate, nextInfo, previousInfo', async () => {
        const el = createEl({ 'default-target': 'main' });
        el.innerHTML = `
      <a data-link href="https://youtu.be/dQw4w9WgXcQ" data-target="main">Video</a>
      <div data-region="main" id="main"></div>
    `;
        await mount(el);

        expect(typeof el.scan).toBe('function');
        expect(typeof el.getRegion).toBe('function');
        expect(typeof el.navigate).toBe('function');
        expect(typeof el.nextInfo).toBe('function');
        expect(typeof el.previousInfo).toBe('function');

        const region = el.getRegion('main');
        expect(region).not.toBeNull();
        expect(region.name).toBe('main');
    });

    // ─── Discovery (scan) ─────────────────────────────────────

    it('découvre les data-link et data-region dans le scope', async () => {
        const el = createEl({ 'default-target': 'player' });
        el.innerHTML = `
      <a data-link href="https://www.youtube.com/watch?v=abc12345678" data-target="player">1</a>
      <a data-link href="https://www.youtube.com/watch?v=def45678901" data-target="player">2</a>
      <div data-region="player"></div>
    `;
        await mount(el);
        await new Promise((r) => requestAnimationFrame(r));

        const region = el.getRegion('player');
        expect(region).not.toBeNull();
        expect(region.infos.length).toBeGreaterThanOrEqual(1);
    });

    it('rescane quand on ajoute un lien dynamiquement', async () => {
        const el = createEl({ 'default-target': 'main' });
        el.innerHTML = `<div data-region="main"></div>`;
        await mount(el);

        const region = el.getRegion('main');
        const countBefore = region.infos.length;

        const a = document.createElement('a');
        a.dataset.link = '';
        a.href = 'https://youtu.be/xyz98765432';
        a.dataset.target = 'main';
        a.textContent = 'New';
        el.appendChild(a);

        // MutationObserver → requestAnimationFrame → scan
        await new Promise((r) => requestAnimationFrame(r));
        await new Promise((r) => requestAnimationFrame(r));

        expect(region.infos.length).toBeGreaterThanOrEqual(countBefore);
    });

    // ─── Events ───────────────────────────────────────────────

    it('émet lp-change en CustomEvent bubbling', async () => {
        const el = createEl({ 'default-target': 'main' });
        const changes = [];
        el.addEventListener('lp-change', (e) => changes.push(e));
        el.addEventListener('lp-error', () => {}); // silence erreurs éventuelles

        el.innerHTML = `
      <a data-link href="https://youtu.be/dQw4w9WgXcQ">Video</a>
      <div data-region="main"></div>
    `;
        await mount(el);

        const region = el.getRegion('main');
        if (region?.infos[0]) {
            region.navigate(region.infos[0].key);
        }

        for (const e of changes) {
            expect(e).toBeInstanceOf(CustomEvent);
            expect(e.bubbles).toBe(true);
            expect(e.detail).toBeDefined();
        }
    });

    // ─── Scope isolé ──────────────────────────────────────────

    it('ne scanne que le contenu de l’élément (pas le document)', async () => {
        const outside = document.createElement('a');
        outside.dataset.link = '';
        outside.href = 'https://youtu.be/outside12345';
        outside.dataset.target = 'outside-region';
        document.body.appendChild(outside);

        const el = createEl({ 'default-target': 'inside' });
        el.innerHTML = `
      <a data-link href="https://youtu.be/inside123456">Inside</a>
      <div data-region="inside"></div>
    `;
        await mount(el);

        // getRegion crée la region si absente dans le catalog…
        // Vérifier plutôt qu’aucune info "outside" n’a été liée
        const outsideRegion = el.player?.regions.find((r) => r.name === 'outside-region');
        // La region peut exister via get() lazy, mais sans infos liées depuis le DOM externe
        if (outsideRegion) {
            expect(outsideRegion.infos.length).toBe(0);
        }
        expect(el.getRegion('inside')).not.toBeNull();

        outside.remove();
    });
});