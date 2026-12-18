import { h, createApp } from './vdom.js';

const linkIcon = `<svg class="item-title-link-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path fill-rule="evenodd" clip-rule="evenodd" d="M4.21325 18.7865C2.76209 17.3353 2.76209 14.9825 4.21325 13.5314L8.2742 9.47043C9.76587 7.97876 12.1843 7.97876 13.676 9.47043L14.207 10.0014L12.7928 11.4156L12.2618 10.8846C11.5512 10.174 10.399 10.174 9.68841 10.8846L5.62747 14.9456C4.95735 15.6157 4.95735 16.7022 5.62747 17.3723C6.29758 18.0424 7.38405 18.0424 8.05416 17.3723L9.68267 15.7438L11.0969 17.158L9.46838 18.7865C8.01722 20.2377 5.66442 20.2377 4.21325 18.7865Z" fill="currentColor"/>
    <path fill-rule="evenodd" clip-rule="evenodd" d="M20.121 5.21326C21.5721 6.66442 21.5721 9.01722 20.121 10.4684L16.06 14.5293C14.5684 16.021 12.1499 16.021 10.6582 14.5293L9.6019 13.473L11.0161 12.0588L12.0724 13.1151C12.783 13.8257 13.9352 13.8257 14.6458 13.1151L18.7068 9.05417C19.3769 8.38405 19.3769 7.29759 18.7068 6.62747C18.0366 5.95736 16.9502 5.95736 16.2801 6.62747L14.6516 8.25598L13.2373 6.84176L14.8659 5.21326C16.317 3.7621 18.6698 3.7621 20.121 5.21326Z" fill="currentColor"/>
</svg>`;

const state = {
    content: { sections: [] },
    expanded: new Set(),
};

async function getContent() {
    const response = await fetch('./content.json');
    return response.json();
}

function toggleSection(id) {
    if (state.expanded.has(id)) state.expanded.delete(id);
    else state.expanded.add(id);
    rerender();
}

function collapseAll() {
    state.expanded.clear();
    rerender();
}

function TechLink(tech) {
    return h('a', { className: 'item-tech', href: tech.link, target: '_blank', rel: 'noopener noreferrer' }, tech.name);
}

function Item(item) {
    const inactive = item.link === '';
    // active items are real external links; inactive ones aren't links at all
    const linkProps = inactive ? {} : { href: item.link, target: '_blank', rel: 'noopener noreferrer' };
    return h('div', { className: 'item-container' },
        h('a', {
            className: inactive ? 'item-image-container-inactive' : 'item-image-container',
            ...linkProps,
        },
            // decorative: the project name is in the adjacent heading
            h('img', { className: 'item-image', src: item.image, alt: '' }),
        ),
        h('div', { className: 'item-text-container' },
            h('a', {
                className: inactive ? 'item-title-link item-title-link-inactive' : 'item-title-link',
                ...linkProps,
            },
                h('h3', { className: inactive ? 'item-title item-title-inactive' : 'item-title' }, item.title),
                !inactive && h('span', { className: 'item-title-link-icon-wrap', html: linkIcon }),
            ),
            h('p', { className: 'item-description selectable-text' }, item.description),
            h('div', { className: 'item-tech-container' }, item.technology.map(TechLink)),
        ),
    );
}

function Section(section) {
    const open = state.expanded.has(section.id);
    return h('section', { id: section.id, className: 'fade-in' },
        h('div', {
            className: open ? 'section-title-container expanded' : 'section-title-container',
            role: 'button',
            tabindex: '0',
            'aria-expanded': open ? 'true' : 'false',
            onClick: () => toggleSection(section.id),
            onKeydown: (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    toggleSection(section.id);
                }
            },
        },
            h('h2', null, section.title),
            h('span', { className: 'section-count' }, `(${section.content.length})`),
            h('h2', { className: open ? 'section-title-arrow expanded' : 'section-title-arrow collapsed', 'aria-hidden': 'true' }, '→'),
        ),
        h('div', { className: open ? 'section-container expanded' : 'section-container collapsed' },
            h('div', { className: 'section-inner' }, section.content.map(Item)),
        ),
    );
}

function view(s) {
    return h('div', { className: 'sections' }, s.content.sections.map(Section));
}

let rerender;

function setupAccentBloom() {
    const underline = document.querySelector('.header-underline');
    const title = document.querySelector('header h1');
    const LINE_MAX = 150;
    const TITLE_MAX = 120;
    let pending = null;
    let raf = null;

    const apply = () => {
        raf = null;
        const { x, y } = pending;

        if (underline) {
            const r = underline.getBoundingClientRect();
            const ax = r.left, ay = r.bottom, bx = r.right, by = r.top;
            const dx = bx - ax, dy = by - ay;
            const len2 = dx * dx + dy * dy || 1;
            let t = ((x - ax) * dx + (y - ay) * dy) / len2;
            t = Math.max(0, Math.min(1, t));
            const d = Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
            const glow = Math.max(0, 1 - d / LINE_MAX);
            underline.style.setProperty('--pos', (t * underline.offsetWidth).toFixed(1) + 'px');
            underline.style.setProperty('--glow', (glow * glow).toFixed(3));
        }

        if (title) {
            const r = title.getBoundingClientRect();
            const dx = Math.max(r.left - x, 0, x - r.right);
            const dy = Math.max(r.top - y, 0, y - r.bottom);
            const glow = Math.max(0, 1 - Math.hypot(dx, dy) / TITLE_MAX);
            title.style.setProperty('--tx', (x - r.left).toFixed(1) + 'px');
            title.style.setProperty('--ty', (y - r.top).toFixed(1) + 'px');
            title.style.setProperty('--tglow', (glow * glow).toFixed(3));
        }
    };

    window.addEventListener('mousemove', e => {
        pending = { x: e.clientX, y: e.clientY };
        if (!raf) raf = requestAnimationFrame(apply);
    });
    window.addEventListener('mouseout', e => {
        if (!e.relatedTarget) {
            if (underline) underline.style.setProperty('--glow', '0');
            if (title) title.style.setProperty('--tglow', '0');
        }
    });
}

function syncSectionHeights() {
    document.querySelectorAll('.section-container').forEach(container => {
        const inner = container.firstElementChild;
        const height = inner ? inner.scrollHeight : container.scrollHeight;
        container.style.setProperty('--section-height', `${height}px`);
    });
}

document.addEventListener('DOMContentLoaded', async () => {
    const main = document.querySelector('main');
    const render = createApp(main, view);
    rerender = () => {
        render(state);
        syncSectionHeights();
    };

    state.content = await getContent();
    rerender();

    const titleLink = document.querySelector('.title-link');
    titleLink.addEventListener('click', collapseAll);
    titleLink.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            collapseAll();
        }
    });
    setupAccentBloom();

    const breakpoint = 768;
    let lastWidth = window.innerWidth;
    window.addEventListener('resize', () => {
        const width = window.innerWidth;
        const crossed =
            (lastWidth < breakpoint && width >= breakpoint) ||
            (lastWidth >= breakpoint && width < breakpoint);
        if (crossed) syncSectionHeights();
        lastWidth = width;
    });
});
