const digits = value => String(value).replace(/[۰-۹٠-٩]/g, digit =>
    String(digit.charCodeAt(0) - (digit >= '۰' ? 0x06f0 : 0x0660)));

function landline(value) {
    if (typeof value !== 'string' || value.length > 40 || !/^[+\d۰-۹٠-٩()\s-]*$/.test(value)) return '';
    const number = digits(value).replace(/[()\s-]/g, '').replace(/^(?:\+98|0098)/, '0');
    return /^0[1-8][0-9]{9}$/.test(number) ? number : '';
}

export function normalizePublicLandlines(input) {
    const invalid = () => Object.assign(new Error('invalid_public_landlines'), {status: 400});
    if (!Array.isArray(input) || input.length > 20) throw invalid();
    const numbers = [];
    for (const value of input) {
        if (typeof value === 'string' && !value.trim()) continue;
        const number = landline(value);
        if (!number) throw invalid();
        numbers.push(number);
    }
    return [...new Set(numbers)];
}

export const labSiteContactColumns = `site_contact.pickup_address AS location_address,
    site_contact.pickup_lat AS location_lat, site_contact.pickup_lng AS location_lng,
    site_contact.public_landlines`;
export const labSiteContactJoin = 'LEFT JOIN lab_delivery_settings site_contact ON site_contact.lab_id=labs.id';

function coordinate(value, maximum) {
    if (typeof value !== 'string' && typeof value !== 'number' || String(value).trim() === '') return null;
    const number = Number(value);
    return Number.isFinite(number) && Math.abs(number) <= maximum ? number : null;
}

export function publicBusinessContact(business, legacyPhone) {
    const previous = landline(legacyPhone);
    const numbers = Array.isArray(business.public_landlines) ? business.public_landlines : [];
    const landlines = [...new Set(numbers.map(landline))].filter(number => number && number !== previous);
    const lat = coordinate(business.location_lat, 90);
    const lng = coordinate(business.location_lng, 180);
    if (lat === null || lng === null) return {landlines, mapUrl: null, directionsUrl: null};
    const point = encodeURIComponent(lat + ',' + lng);
    return {
        landlines,
        mapUrl: 'https://www.google.com/maps/search/?api=1&query=' + point,
        directionsUrl: 'https://www.google.com/maps/dir/?api=1&destination=' + point
    };
}

export function publicTelephoneHref(phone) {
    const number = landline(phone);
    if (number) return 'tel:+98' + number.slice(1);
    const oldNumber = digits(phone ?? '').replace(/[^+0-9]/g, '');
    return /^\+?[0-9]+$/.test(oldNumber) ? 'tel:' + oldNumber : '';
}

export function renderPublicLandlines(landlines) {
    if (!landlines.length) return '';
    return '<div><span>تلفن ثابت</span><div class="business-contact-links">' +
        landlines.map(number => `<a dir="ltr" href="tel:+98${number.slice(1)}">${number}</a>`).join('') +
        '</div></div>';
}

export function renderPublicLocation({mapUrl, directionsUrl}) {
    if (!mapUrl) return '';
    return `<div class="business-contact-links">
      <a href="${mapUrl.replace('&', '&amp;')}" target="_blank" rel="noopener noreferrer">نمایش روی نقشه</a>
      <a href="${directionsUrl.replace('&', '&amp;')}" target="_blank" rel="noopener noreferrer">مسیریابی</a>
    </div>`;
}
