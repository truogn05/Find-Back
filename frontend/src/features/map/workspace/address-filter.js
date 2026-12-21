import { shortProvince } from '../../../components/listing-card.js';
import { esc } from '../../../components/ui.js';
import { t } from '../../../utils/preferences.js';

export function normalizeVn(value) {
    return String(value || '')
        .toLocaleLowerCase('vi')
        .replace(/đ/g, 'd')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\b(thanh pho|tinh|tp\.?|phuong|xa|thi tran|quan|huyen|thi xa)\b/g, ' ')
        .replace(/[.,/-]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

export function resetWardSelect(wardSelect) {
    wardSelect.innerHTML = `<option value="">${esc(t('map.allWards'))}</option>`;
    wardSelect.value = '';
    wardSelect.disabled = true;
}

export async function loadWardsForArea({ get, esc, wardSelect, areaId, isDisposed }) {
    resetWardSelect(wardSelect);
    if (!areaId) return [];
    try {
        const wards = await get(`/areas/${areaId}/wards`);
        if (isDisposed()) return [];
        const list = Array.isArray(wards) ? wards : [];
        wardSelect.innerHTML =
            `<option value="">${esc(t('map.allWards'))}</option>` +
            list.map((w) => `<option value="${esc(w.name)}">${esc(w.name)}</option>`).join('');
        wardSelect.disabled = false;
        return list;
    } catch {
        resetWardSelect(wardSelect);
        return [];
    }
}

export async function matchAndFillAddress({ rawText, areas, areaSelect, wardSelect, loadWards, isDisposed }) {
    const norm = normalizeVn(rawText);
    if (!norm) return false;
    const aliasMatches = [];
    for (const a of areas) {
        const shortNorm = normalizeVn(shortProvince(a.name));
        const fullNorm = normalizeVn(a.name);
        if (shortNorm && (norm.includes(shortNorm) || fullNorm === norm)) {
            aliasMatches.push({ area: a, len: shortNorm.length });
        }
    }
    if (!aliasMatches.length) {
        if (norm.includes('ho chi minh') || norm.includes('sai gon') || norm.includes('hcm')) {
            const hcm = areas.find((a) => normalizeVn(a.name).includes('ho chi minh'));
            if (hcm) aliasMatches.push({ area: hcm, len: 11 });
        } else if (norm.includes('ha noi')) {
            const hn = areas.find((a) => normalizeVn(a.name).includes('ha noi'));
            if (hn) aliasMatches.push({ area: hn, len: 6 });
        }
    }
    if (!aliasMatches.length) return false;

    aliasMatches.sort((a, b) => b.len - a.len);
    const matchedArea = aliasMatches[0].area;
    areaSelect.value = matchedArea.id;
    const wards = await loadWards(matchedArea.id);
    if (isDisposed()) return true;

    const wardMatches = wards
        .map((w) => ({ ward: w, len: normalizeVn(w.name).length, wn: normalizeVn(w.name) }))
        .filter((x) => x.wn && norm.includes(x.wn))
        .sort((a, b) => b.len - a.len);
    if (wardMatches.length) wardSelect.value = wardMatches[0].ward.name;
    return true;
}

export async function applyDefaultUserLocation({ user, get, areas, areaSelect, wardSelect, loadWards, matchAddress, isDisposed }) {
    if (!user) return false;
    let profile = user;
    if (!profile.provinceId && !profile.ward && !profile.address) {
        profile = await get('/me').catch(() => user);
        if (isDisposed()) return false;
    }
    if (profile?.provinceId && areas.some((a) => a.id === profile.provinceId)) {
        areaSelect.value = profile.provinceId;
        const wards = await loadWards(profile.provinceId);
        if (isDisposed()) return false;
        if (profile.ward && wards.some((w) => w.name === profile.ward)) wardSelect.value = profile.ward;
        return true;
    }
    if (profile?.address) return matchAddress(profile.address);
    return false;
}
