import {
    listCategories,
    listAreas,
    listAreaWards,
    listPublicPosts,
    listOwnPosts,
    listModerationPosts,
    getPostDetail,
    incrementPostView,
    getRelatedPosts,
    toggleSavePost,
    getPostImage,
    createPost,
    updatePost,
    closePost,
    moderatePost,
} from './posts.controller.mjs';
import { registerMatching } from '../matching/matching.routes.mjs';

export function register(route) {
    route('GET', '/categories', 'public', listCategories);
    route('GET', '/areas', 'public', listAreas);
    route('GET', '/areas/:aid/wards', 'public', listAreaWards);
    route('GET', '/posts', 'public', listPublicPosts);
    route('GET', '/me/posts', 'user', listOwnPosts);
    route('GET', '/admin/posts', 'admin', listModerationPosts);
    route('GET', '/posts/:pid', 'public', getPostDetail);
    route('POST', '/posts/:pid/view', 'public', incrementPostView);
    route('GET', '/posts/:pid/related', 'public', getRelatedPosts);
    route('POST', '/posts/:pid/save', 'user', toggleSavePost);
    route('GET', '/posts/:pid/images/:iid', 'public', getPostImage);
    route('POST', '/posts', 'user', createPost);
    route('PATCH', '/posts/:pid', 'user', updatePost);
    route('POST', '/posts/:pid/close', 'user', closePost);
    registerMatching(route);
    route('POST', '/admin/posts/:pid/moderate', 'admin', moderatePost);
}
