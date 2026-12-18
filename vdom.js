// For fun, I decided to write my own virtual DOM for this site.
//
// The idea in four steps:
//   1. h(...) builds a lightweight JS tree describing the UI you want (vnodes).
//   2. createElement(vnode) turns that description into real DOM nodes.
//   3. patch(old, new) compares the previous tree with the next one and makes
//      only the minimal real-DOM changes needed to go from one to the other.
//   4. createApp(container, view) wires it together: first render builds the
//      DOM, every render after that diffs against the previous tree.
//
// app.js drives this: it keeps a `state` object, and whenever the state changes
// it calls view(state) to get a fresh vnode tree and lets patch() reconcile it.

// Step 1: a vnode is just { tag, props, children }. h() is the builder.
// Children are flattened and falsy values dropped so views can write things
// like `cond && h(...)` or spread arrays of children freely.
export function h(tag, props, ...children) {
    return {
        tag,
        props: props || {},
        children: children
            .flat(Infinity)
            .filter(c => c !== null && c !== undefined && c !== false && c !== true),
    };
}

// A vnode is "text" when it's a bare string/number rather than an {tag,...} node.
function isText(vnode) {
    return typeof vnode === 'string' || typeof vnode === 'number';
}

// Apply a single prop to a real element: class, inner HTML, inline styles,
// on* event listeners (tracked on the node so patch can swap them), or a plain
// attribute. Falsy values remove the attribute.
function setProp(el, name, value) {
    if (name === 'key') return;
    if (name === 'className') {
        el.setAttribute('class', value);
    } else if (name === 'html') {
        el.innerHTML = value;
    } else if (name === 'style' && typeof value === 'object') {
        el.removeAttribute('style');
        Object.assign(el.style, value);
    } else if (name.startsWith('on') && typeof value === 'function') {
        const event = name.slice(2).toLowerCase();
        el.__handlers = el.__handlers || {};
        if (el.__handlers[event]) el.removeEventListener(event, el.__handlers[event]);
        el.__handlers[event] = value;
        el.addEventListener(event, value);
    } else if (value === false || value === null || value === undefined) {
        el.removeAttribute(name);
    } else {
        el.setAttribute(name, value === true ? '' : value);
    }
}

// Remove a prop that existed in the old vnode but not the new one.
function removeProp(el, name, oldValue) {
    if (name === 'className') {
        el.removeAttribute('class');
    } else if (name === 'html') {
        el.innerHTML = '';
    } else if (name.startsWith('on') && typeof oldValue === 'function') {
        const event = name.slice(2).toLowerCase();
        if (el.__handlers && el.__handlers[event]) {
            el.removeEventListener(event, el.__handlers[event]);
            delete el.__handlers[event];
        }
    } else {
        el.removeAttribute(name);
    }
}

// Step 2: realise a vnode into an actual DOM node (recursively for children).
export function createElement(vnode) {
    if (isText(vnode)) return document.createTextNode(String(vnode));
    const el = document.createElement(vnode.tag);
    for (const [name, value] of Object.entries(vnode.props)) setProp(el, name, value);
    vnode.children.forEach(child => el.appendChild(createElement(child)));
    return el;
}

// Can two nodes be updated in place, or must one replace the other? Different
// type (text vs element), different text, or different tag => replace.
function changed(a, b) {
    if (typeof a !== typeof b) return true;
    if (isText(a)) return a !== b;
    return a.tag !== b.tag;
}

// Diff the props of a kept element: remove gone props, set changed ones.
function updateProps(el, oldProps, newProps) {
    for (const name of new Set([...Object.keys(oldProps), ...Object.keys(newProps)])) {
        if (!(name in newProps)) {
            removeProp(el, name, oldProps[name]);
        } else if (oldProps[name] !== newProps[name]) {
            setProp(el, name, newProps[name]);
        }
    }
}

// Step 3: the reconciler. For the node at parent.childNodes[index], compare the
// old vnode with the new one and make the smallest change: append (node is new),
// remove (node is gone), replace (incompatible), or update-in-place then recurse
// into children. This is what makes re-renders cheap: untouched nodes stay put.
export function patch(parent, oldVNode, newVNode, index = 0) {
    const existing = parent.childNodes[index];

    if (oldVNode === undefined || oldVNode === null) {
        parent.appendChild(createElement(newVNode));
    } else if (newVNode === undefined || newVNode === null) {
        if (existing) parent.removeChild(existing);
    } else if (changed(oldVNode, newVNode)) {
        parent.replaceChild(createElement(newVNode), existing);
    } else if (!isText(newVNode)) {
        updateProps(existing, oldVNode.props, newVNode.props);
        const oldCh = oldVNode.children;
        const newCh = newVNode.children;
        for (let i = 0; i < newCh.length; i++) {
            patch(existing, oldCh[i], newCh[i], i);
        }
        // trim children that no longer exist (back-to-front keeps indices valid)
        for (let i = oldCh.length - 1; i >= newCh.length; i--) {
            if (existing.childNodes[i]) existing.removeChild(existing.childNodes[i]);
        }
    }
}

// Step 4: mount a view() against a container and return a render(state) fn.
// First call builds the DOM from scratch; every later call diffs the new tree
// against the one we kept from last time, so only real differences hit the DOM.
export function createApp(container, view) {
    let prevTree = null;
    return function render(state) {
        const nextTree = view(state);
        if (prevTree === null) {
            // first mount: clear the container (e.g. stray whitespace text nodes)
            // so our root is reliably childNodes[0] for future patches
            container.textContent = '';
            container.appendChild(createElement(nextTree));
        } else {
            patch(container, prevTree, nextTree, 0);
        }
        prevTree = nextTree;
    };
}
