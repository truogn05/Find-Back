import { button, handle, click } from '../../components/panel-events.js';
import { esc } from '../../components/ui.js';
import { accountShell } from '../../components/account-shell.js';
import { t } from '../../utils/preferences.js';

function renderCenterCard(c, user) {
    const hours = c.hours || t('centers.defaultHours');
    const manageBtn = user
        ? `<div class="center-card-actions">${button(t('centers.manageBtn'), 'open:' + c.id, 'secondary')}</div>`
        : '';
    return `<article class="center-card">
        <span class="center-status-badge">${esc(t('centers.statusActive'))}</span>
        <h3>${esc(c.name)}</h3>
        <p>${esc(c.address)}</p>
        <div class="center-hours">${esc(t('centers.hoursLine', { hours }))}</div>
        ${manageBtn}
    </article>`;
}

function renderCreateCenterPanel(user) {
    if (user?.role !== 'ADMIN') return '';
    return `<div class="account-panel">
        <h2 class="center-panel-title">${esc(t('centers.createHeading'))}</h2>
        <form id="center" class="profile-form-grid">
            <label>${esc(t('centers.nameLabel'))}<input name="name" required minlength="3" placeholder="${esc(t('centers.namePh'))}"></label>
            <label>${esc(t('centers.hoursLabel'))}<input name="hours" placeholder="${esc(t('centers.hoursPh'))}"></label>
            <label class="full">${esc(t('centers.addressLabel'))}<input name="address" required minlength="5" placeholder="${esc(t('centers.addressPh'))}"></label>
            <div class="profile-form-actions"><button class="primary">${esc(t('centers.createBtn'))}</button></div>
        </form>
    </div>`;
}

function renderInventoryItem(i) {
    const statusLabel = t(i.status === 'STORED' ? 'centers.statusStored' : 'centers.statusReleased');
    const releaseBtn =
        i.status === 'STORED' ? button(t('centers.releaseBtn'), 'release:' + i.id, 'secondary') : '';
    return `<div class="listrow center-item-row"><div><strong>${esc(i.title)}</strong> · ${esc(i.shelf)} · ${esc(statusLabel)}<p>${esc(t('centers.intakeId', { id: i.id }))}</p></div>${releaseBtn}</div>`;
}

function renderInventoryPanel(items, user) {
    const rowsHtml = items.map(renderInventoryItem).join('') || `<p class="muted">${esc(t('centers.emptyInventory'))}</p>`;
    const staffForm =
        user?.role === 'ADMIN'
            ? `<form id="staff" class="center-staff-form"><label class="center-staff-label">${esc(t('centers.staffEmailLabel'))}<input name="email" type="email" required></label><button class="primary">${esc(t('centers.addStaffBtn'))}</button></form>`
            : '';
    return `<div class="account-panel">
        <h2 class="center-panel-title">${esc(t('centers.inventoryHeading'))}</h2>
        ${rowsHtml}
        <form id="intake" class="profile-form-grid center-intake-form">
            <label>${esc(t('centers.foundPostIdLabel'))}<input name="postId" required placeholder="${esc(t('centers.foundPostIdPh'))}"></label>
            <label>${esc(t('centers.shelfLabel'))}<input name="shelf" required placeholder="${esc(t('centers.shelfPh'))}"></label>
            <div class="profile-form-actions"><button class="primary">${esc(t('centers.intakeBtn'))}</button></div>
        </form>
        ${staffForm}
    </div>`;
}

export async function centers(root, ctx) {
    const { get, post, toast, nav, user } = ctx;
    const list = await get('/centers');
    const cardsHtml =
        list.map((c) => renderCenterCard(c, user)).join('') ||
        `<p class="muted">${esc(t('centers.empty'))}</p>`;

    const inner = `<div class="account-panel">
        <h1>${esc(t('centers.title'))}</h1>
        <p class="account-panel-lead">${esc(t('centers.lead'))}</p>
        <div class="center-grid">${cardsHtml}</div>
    </div>
    ${renderCreateCenterPanel(user)}
    <div id="center-inventory"></div>`;

    root.innerHTML = user ? accountShell('centers', user, inner) : inner;

    let active;
    async function open(cid) {
        active = cid;
        const items = await get('/centers/' + cid + '/items');
        root.querySelector('#center-inventory').innerHTML = renderInventoryPanel(items, user);
    }

    handle(root, ctx, async (f, b) => {
        if (f.id === 'center') {
            await post('/centers', b);
            toast(t('centers.createdToast'));
            nav('/centers');
        } else if (f.id === 'staff') {
            await post('/centers/' + active + '/members', b);
            toast(t('centers.staffAddedToast'));
        } else if (f.id === 'intake') {
            await post('/centers/' + active + '/items', b);
            toast(t('centers.intakeToast'));
            await open(active);
        }
    });

    click(root, ctx, async (b) => {
        const [a, id] = b.dataset.v2.split(':');
        if (a === 'open') await open(id);
        if (a === 'release') {
            await post('/centers/' + active + '/items/' + id + '/release');
            toast(t('centers.releasedToast'));
            await open(active);
        }
    });
}
