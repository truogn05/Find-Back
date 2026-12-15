export const button = (t, a) =>
    `<button type="button" class="secondary" data-v2="${a}">${t}</button>`;
export const date = (x) => new Date(x).toLocaleString('vi-VN');
export const formData = (f) => Object.fromEntries(new FormData(f));
export function handle(root, ctx, fn, options) {
    root.addEventListener(
        'submit',
        async (e) => {
            e.preventDefault();
            const b = e.target.querySelector('button[type=submit],button:not([type])');
            if (b?.disabled) return;
            if (b) b.disabled = true;
            try {
                await fn(e.target, formData(e.target));
            } catch (e) {
                ctx.toast(e.message);
            } finally {
                if (b) b.disabled = false;
            }
        },
        options
    );
}
export function click(root, ctx, fn, options) {
    root.addEventListener(
        'click',
        async (e) => {
            const b = e.target.closest('[data-v2]');
            if (!b || b.disabled) return;
            b.disabled = true;
            try {
                await fn(b);
            } catch (e) {
                ctx.toast(e.message);
            } finally {
                b.disabled = false;
            }
        },
        options
    );
}
