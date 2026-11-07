import { listMapPosts, searchPlaces, updatePostLocation } from './geolocation.controller.mjs';

export function registerGeo(route) {
    route('GET', '/map/posts', 'public', listMapPosts);
    route('GET', '/geo/search', 'public', searchPlaces);
    route('PUT', '/posts/:pid/location', 'user', updatePostLocation);
}
