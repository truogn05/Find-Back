import {
    listMapPosts,
    searchPlaces,
    reversePlace,
    updatePostLocation,
} from './geolocation.controller.mjs';

export function registerGeo(route) {
    route('GET', '/map/posts', 'public', listMapPosts);
    route('GET', '/geo/search', 'public', searchPlaces);
    route('GET', '/geo/reverse', 'public', reversePlace);
    route('PUT', '/posts/:pid/location', 'user', updatePostLocation);
}
