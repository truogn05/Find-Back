import {
    createConversation,
    listConversations,
    getConversation,
    confirmConversationHandover,
    decideConversation,
    updateConversationSettings,
    setTyping,
    markRead,
    listMessages,
    sendMessage,
    getMessageImage,
    recallMessage,
    reportMessage,
    setBlock,
    listChatReports,
    resolveChatReport,
} from './messenger.controller.mjs';

export function registerMessenger(route) {
    route('POST', '/messenger/conversations', 'user', createConversation);
    route('GET', '/messenger/conversations', 'user', listConversations);
    route('GET', '/messenger/conversations/:cid', 'user', getConversation);
    route(
        'POST',
        '/messenger/conversations/:cid/handover/confirm',
        'user',
        confirmConversationHandover
    );
    route('POST', '/messenger/conversations/:cid/decision', 'user', decideConversation);
    route('PATCH', '/messenger/conversations/:cid/settings', 'user', updateConversationSettings);
    route('POST', '/messenger/conversations/:cid/typing', 'user', setTyping);
    route('POST', '/messenger/conversations/:cid/read', 'user', markRead);
    route('GET', '/messenger/conversations/:cid/messages', 'user', listMessages);
    route('POST', '/messenger/conversations/:cid/messages', 'user', sendMessage);
    route('GET', '/messenger/messages/:mid/image', 'user', getMessageImage);
    route('POST', '/messenger/messages/:mid/recall', 'user', recallMessage);
    route('POST', '/messenger/messages/:mid/report', 'user', reportMessage);
    route('PUT', '/messenger/blocks/:uid', 'user', setBlock);
    route('GET', '/admin/chat-reports', 'admin', listChatReports);
    route('POST', '/admin/chat-reports/:rid/resolve', 'admin', resolveChatReport);
}
