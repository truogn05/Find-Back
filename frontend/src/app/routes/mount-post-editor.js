import { $ } from '../../utils/dom.js';
import { fm } from '../../components/ui.js';
import { toast } from '../../components/toast.js';
import { choose } from '../../components/dialog.js';
import { viewState } from '../../stores/view-state.js';
import { mountPostForm } from '../../features/posts/form.js';
import { mountPicker } from '../../features/index.js';

const DRAFT_FIELDS = [
    'title',
    'description',
    'categoryId',
    'areaId',
    'ward',
    'locationDetail',
    'lat',
    'lng',
];
const APPLY_FIELDS = [
    'type',
    'categoryId',
    'title',
    'description',
    'areaId',
    'locationDetail',
    'eventDate',
    'eventTime',
    'lat',
    'lng',
    'precision',
    'contactName',
    'contactPhone',
    'contactNote',
];

function createDraftStorage(key) {
    return {
        read() {
            try {
                const raw = localStorage.getItem(key);
                if (!raw) return null;
                const parsed = JSON.parse(raw);
                return parsed && typeof parsed === 'object' ? parsed : null;
            } catch {
                return null;
            }
        },
        write(data) {
            try {
                localStorage.setItem(key, JSON.stringify(data));
            } catch {}
        },
        clear() {
            try {
                localStorage.removeItem(key);
            } catch {}
        },
    };
}

function isFormDirty(f, initSnapshot) {
    if (f.elements.images?.files?.length) return true;
    if (DRAFT_FIELDS.some((k) => String(f.elements[k]?.value || '').trim() !== '')) return true;
    if (f.elements.type?.value === 'LOST' && f.elements.hasReward?.checked) return true;
    if (f.elements.hideContact?.checked) return true;
    if ((f.elements.contactName?.value || '') !== initSnapshot.contactName) return true;
    if ((f.elements.contactPhone?.value || '') !== initSnapshot.contactPhone) return true;
    return (f.elements.contactNote?.value || '') !== initSnapshot.contactNote;
}

function applyDraftToForm(app, f, b) {
    const normalized = { ...b };
    if (normalized.eventAt && (!normalized.eventDate || !normalized.eventTime)) {
        const [dPart, tPart] = String(normalized.eventAt).split('T');
        if (!normalized.eventDate && dPart) normalized.eventDate = dPart.slice(0, 10);
        if (!normalized.eventTime && tPart) normalized.eventTime = tPart.slice(0, 5);
    }
    for (const k of APPLY_FIELDS) {
        if (normalized[k] != null && f.elements[k]) f.elements[k].value = normalized[k];
    }
    if (f.elements.hasReward) {
        f.elements.hasReward.checked = normalized.type === 'LOST' && Boolean(normalized.hasReward);
    }
    if (f.elements.hideContact) f.elements.hideContact.checked = Boolean(normalized.hideContact);
    f.elements.lat?.dispatchEvent(new Event('change'));
    app.__syncPostFormUI?.();
    if (normalized.areaId) {
        app.__reloadWards?.(normalized.areaId, normalized.ward || '');
        const areaOpt = f.elements.areaId?.selectedOptions?.[0];
        if (areaOpt) app.__panMapToArea?.(areaOpt.textContent.trim(), normalized.ward || '');
    }
}

function wireDraftLifecycle(app, f, user, e, nav) {
    const store = createDraftStorage('findback-draft:' + user.id);
    const initSnapshot = {
        contactName: f.elements.contactName?.value || '',
        contactPhone: f.elements.contactPhone?.value || '',
        contactNote: f.elements.contactNote?.value || '',
    };
    const collect = () => {
        const b = fm(f);
        delete b.images;
        delete b.keep;
        b.hasReward = b.type === 'LOST' && Boolean(f.elements.hasReward?.checked);
        b.hideContact = Boolean(f.elements.hideContact?.checked);
        return b;
    };
    const dirty = () => isFormDirty(f, initSnapshot);

    const saveDraftBtn = $('#post-save-draft-btn');
    if (saveDraftBtn) {
        saveDraftBtn.onclick = () => {
            store.write(collect());
            toast('Đã lưu bản nháp.');
        };
    }

    viewState.beforeLeave = async () => {
        if (!dirty()) return true;
        const hasOld = Boolean(store.read());
        const msg = hasOld
            ? 'Tài khoản đang có sẵn một bản nháp khác. Lưu bài này sẽ ghi đè bản nháp cũ. (Ảnh đã chọn sẽ không được lưu.)'
            : 'Bạn đang điền dở bài đăng. Bạn có muốn lưu làm bản nháp để tiếp tục sau không? (Ảnh đã chọn sẽ không được lưu.)';
        const ans = await choose('Lưu bài đang viết làm bản nháp?', msg, [
            { value: 'save', label: hasOld ? 'Ghi đè bản nháp & rời đi' : 'Lưu bản nháp & rời đi', cls: 'primary' },
            { value: 'discard', label: 'Không lưu, rời đi', cls: 'danger' },
            { value: 'stay', label: 'Ở lại tiếp tục viết', cls: 'secondary' },
        ]);
        if (ans === 'save') {
            store.write(collect());
            toast('Đã lưu bản nháp.');
            return true;
        }
        return ans === 'discard';
    };

    const cancelBtn = $('#post-cancel-btn');
    if (cancelBtn) {
        cancelBtn.onclick = async () => {
            if (history.length > 1) {
                const ok = await viewState.beforeLeave?.();
                if (!ok) return;
                viewState.beforeLeave = null;
                history.back();
            } else {
                nav('/');
            }
        };
    }

    const onBeforeUnload = (ev) => {
        if (!dirty()) return;
        ev.preventDefault();
        ev.returnValue = '';
    };
    addEventListener('beforeunload', onBeforeUnload);

    const existingDraft = store.read();
    if (existingDraft) {
        Promise.resolve().then(async () => {
            if (e !== viewState.epoch) return;
            const choice = await choose(
                'Tiếp tục bản nháp trước đó?',
                'Tài khoản của bạn đang có một bài đăng chưa hoàn tất. Bạn muốn xử lý bản nháp này như thế nào?',
                [
                    { value: 'apply', label: 'Tiếp tục bài nháp', cls: 'primary' },
                    { value: 'delete', label: 'Xóa bản nháp', cls: 'danger' },
                    { value: 'keep', label: 'Giữ nháp, tạo bài mới', cls: 'secondary' },
                ]
            );
            if (e !== viewState.epoch) return;
            if (choice === 'apply') {
                applyDraftToForm(app, f, existingDraft);
                store.clear();
                toast('Đã khôi phục bản nháp; kiểm tra lại vị trí và ảnh.');
            } else if (choice === 'delete') {
                store.clear();
                toast('Đã xóa bản nháp cũ.');
            }
        });
    }

    return () => removeEventListener('beforeunload', onBeforeUnload);
}

export async function mountPostEditorRoute(app, p, e, user, nav) {
    const cleanupForm = mountPostForm(app);
    const cleanupPicker = await mountPicker(app);
    if (e !== viewState.epoch) {
        cleanupForm?.();
        cleanupPicker?.();
        return;
    }
    const f = app.querySelector('[data-form=post]');
    const cancelBtn = $('#post-cancel-btn');
    let removeUnload = null;
    if (p !== '/new') {
        if (cancelBtn && f?.dataset.id) cancelBtn.onclick = () => nav('/posts/' + f.dataset.id);
    } else if (f) {
        removeUnload = wireDraftLifecycle(app, f, user, e, nav);
    }
    viewState.cleanup = () => {
        removeUnload?.();
        viewState.beforeLeave = null;
        cleanupForm?.();
        cleanupPicker?.();
    };
}
