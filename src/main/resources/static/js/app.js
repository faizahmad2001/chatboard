"use strict";

// ==========================================
// 1. CONFIGURATION AND APPLICATION STATE
// ==========================================

const API_BASE = "/api";
const TOKEN_KEY = "chatboard_token";

let authToken = null;
let currentUser = null;
let selectedUser = null;
let allUsers = [];

const lastMessageByUser = new Map();

let chatRequestId = 0;
let noticeTimer = null;
let heartbeatTimer = null;
// ==========================================
// WEBSOCKET STATE
// ==========================================

let stompClient = null;
let websocketConnected = false;
let websocketConnecting = false;

// ==========================================
// 2. DOM ELEMENTS
// ==========================================

const $ = id => document.getElementById(id);

const loginScreen = $("login-screen");
const appContainer = $("app-container");
const loginForm = $("login-form");
const loginError = $("login-error");
const loginButton = $("login-button");
const logoutButton = $("logout-button");

const conversationList = $("conversation-list");
const searchInput = $("search-user");

const messageForm = $("message-form");
const messageInput = $("message");
const messageArea = $("message-area");

const activeChat = $("active-chat");
const emptyChat = $("empty-chat");

const profileMenuButton = $("profile-menu-button");
const profileDropdown = $("profile-dropdown");
const viewProfileButton = $("view-profile-button");
const profileLogoutButton = $("profile-logout-button");
const profileModal = $("profile-modal");
const closeProfileModal = $("close-profile-modal");

// ==========================================
// 3. COMMON HELPERS
// ==========================================

function showNotice(message) {
    const notice = $("app-notice");

    if (!notice) {
        console.log(message);
        return;
    }

    notice.textContent = message;
    notice.style.display = "block";

    if (noticeTimer) {
        clearTimeout(noticeTimer);
    }

    noticeTimer = setTimeout(() => {
        notice.style.display = "none";
    }, 3000);
}

function getInitials(name) {
    return String(name || "U")
        .trim()
        .charAt(0)
        .toUpperCase();
}

function getUserId(user) {
    return user?.id ?? user?.userId ?? user?.user_id ?? null;
}

function getUsername(user) {
    return user?.username ?? user?.name ?? user?.email ?? "User";
}

function normalizeList(data) {
    if (Array.isArray(data)) return data;
    if (Array.isArray(data?.content)) return data.content;
    if (Array.isArray(data?.users)) return data.users;
    if (Array.isArray(data?.data)) return data.data;

    return [];
}

function getMessageSenderId(message) {
    return message?.senderId ??
        message?.sender?.id ??
        message?.sender?.userId ??
        message?.sender_id ??
        null;
}

function getMessageContent(message) {
    return message?.content ??
        message?.message ??
        message?.text ??
        "";
}

function getMessageTime(message) {
    const rawTime = message?.sentAt ??
        message?.createdAt ??
        message?.timestamp ??
        message?.created_at;

    if (!rawTime) return "";

    const date = new Date(rawTime);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit"
    });
}
function getMessageDate(message) {
    const rawDate = message?.sentAt ??
        message?.createdAt ??
        message?.timestamp ??
        message?.created_at;

    if (!rawDate) return "";

    const date = new Date(rawDate);

    if (Number.isNaN(date.getTime())) return "";

    return date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric"
    });
}
function isMessageDelivered(message) {
    return message?.isDelivered === true ||
        message?.delivered === true;
}

function isMessageRead(message) {
    return message?.isRead === true ||
        message?.read === true;
}

function sortMessages(messages) {
    return [...messages].sort((a, b) => {
        const first = new Date(
            a.sentAt || a.createdAt || a.timestamp || 0
        ).getTime();

        const second = new Date(
            b.sentAt || b.createdAt || b.timestamp || 0
        ).getTime();

        return first - second;
    });
}

// ==========================================
// 4. JWT HELPERS
// ==========================================

function getTokenFromResponse(data) {
    if (typeof data === "string") {
        const value = data.trim();

        try {
            return getTokenFromResponse(JSON.parse(value));
        } catch {
            return value
                .replace(/^Bearer\s+/i, "")
                .replace(/^"|"$/g, "");
        }
    }

    if (data && typeof data === "object") {
        return data.token ||
            data.accessToken ||
            data.jwt ||
            data.access_token ||
            data.jwtToken ||
            null;
    }

    return null;
}

function decodeTokenPayload(token) {
    try {
        const payload = token.split(".")[1];

        const base64 = payload
            .replace(/-/g, "+")
            .replace(/_/g, "/");

        const padded = base64.padEnd(
            Math.ceil(base64.length / 4) * 4,
            "="
        );

        return JSON.parse(atob(padded));
    } catch (error) {
        console.error("JWT decode failed:", error);
        return null;
    }
}

// ==========================================
// 5. API REQUEST HELPER
// ==========================================

async function apiRequest(url, options = {}) {
    const headers = {
        ...(options.headers || {})
    };

    if (authToken) {
        headers.Authorization = `Bearer ${authToken}`;
    }

    const response = await fetch(url, {
        ...options,
        headers
    });

    const responseText = await response.text();

    if (!response.ok) {
        let errorMessage = responseText ||
            `Request failed: ${response.status}`;

        try {
            const errorData = JSON.parse(responseText);

            errorMessage =
                errorData.message ||
                errorData.error ||
                errorMessage;

        } catch {
            // Keep original response text.
        }

        if (response.status === 401) {
            throw new Error(
                "Session expired. Please login again."
            );
        }

        if (response.status === 403) {
            throw new Error(
                "You are not authorized to perform this action."
            );
        }

        throw new Error(errorMessage);
    }

    if (response.status === 204 || !responseText) {
        return null;
    }

    try {
        return JSON.parse(responseText);
    } catch {
        return responseText;
    }
}
// ========================================
// 5A. USER PRESENCE - HEARTBEAT
// ========================================

async function sendHeartbeat() {
    if (!authToken) return;

    try {
        await apiRequest(`${API_BASE}/presence/heartbeat`, {
            method: "POST"
        });
    } catch (error) {
        console.error("Heartbeat failed:", error);
    }
}

function startHeartbeat() {
    stopHeartbeat();

    sendHeartbeat();

    heartbeatTimer = setInterval(() => {
        sendHeartbeat();
    }, 15000);
}

function stopHeartbeat() {
    if (heartbeatTimer !== null) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
    }
}
// ==========================================
// WEBSOCKET 1. CONNECTION
// ==========================================

function connectWebSocket() {

    if (!authToken) {
        console.error("JWT token missing.");
        return;
    }

    if (websocketConnected || websocketConnecting) {
        return;
    }

    if (typeof SockJS === "undefined" ||
        typeof Stomp === "undefined") {

        console.error("SockJS or STOMP library not loaded.");
        showNotice("WebSocket library not loaded.");
        return;
    }

    websocketConnecting = true;

    const socket = new SockJS("/ws");
    stompClient = Stomp.over(socket);

    // Disable unnecessary STOMP logs
    stompClient.debug = function () {};

    const headers = {
        Authorization: "Bearer " + authToken
    };

    stompClient.connect(
        headers,

        function (frame) {
            websocketConnected = true;
            websocketConnecting = false;

            console.log("WebSocket connected:", frame);

            showNotice("Real-time connection connected!");

            subscribeToMessages();
        },


        function (error) {
            websocketConnected = false;
            websocketConnecting = false;

            console.error("WebSocket connection error:", error);

            showNotice("WebSocket connection failed.");
        }
    );
}
// ==========================================
// WEBSOCKET 4. DISCONNECT
// ==========================================

function disconnectWebSocket() {

    if (stompClient && websocketConnected) {

        stompClient.disconnect(function () {
            console.log("WebSocket disconnected.");
        });
    }

    stompClient = null;
    websocketConnected = false;
    websocketConnecting = false;
}
// ==========================================
// WEBSOCKET 2. MESSAGE SUBSCRIPTION
// ==========================================

function subscribeToMessages() {

    if (!stompClient || !websocketConnected) {
        return;
    }

    stompClient.subscribe(
        "/user/queue/messages",

        function (message) {

            try {
                const messageData = JSON.parse(message.body);

                console.log(
                    "WebSocket message received:",
                    messageData
                );

                handleIncomingWebSocketMessage(messageData);

            } catch (error) {
                console.error(
                    "WebSocket message parsing failed:",
                    error
                );
            }
        }
    );
// Subscribe to Delete for Everyone notifications
    stompClient.subscribe(
        "/user/queue/deletions",

        function (notification) {

            try {
                const event = JSON.parse(notification.body);

                console.log(
                    "Message deletion received:",
                    event
                );

                if (event.type === "MESSAGE_DELETED") {

                    if (
                        selectedUser &&
                        (
                            selectedUser.id === event.senderId ||
                            selectedUser.id === event.receiverId
                        )
                    ) {
                        loadMessages();
                    }
                }

            } catch (error) {
                console.error(
                    "Deletion notification failed:",
                    error
                );
            }
        }
    );

    console.log("Subscribed to /user/queue/deletions");
    console.log("Subscribed to /user/queue/messages");
}

// ==========================================
// WEBSOCKET 5. SEND MESSAGE
// ==========================================

function sendMessageViaWebSocket(receiverId, content) {

    if (!stompClient || !websocketConnected) {
        throw new Error("WebSocket is not connected.");
    }

    if (!receiverId || !content || !content.trim()) {
        throw new Error("Invalid message data.");
    }

    stompClient.send(
        "/app/chat.send",
        {},
        JSON.stringify({
            receiverId: Number(receiverId),
            content: content.trim()
        })
    );

    console.log("Message sent through WebSocket.");
}
// ==========================================
// WEBSOCKET 3. INCOMING MESSAGE HANDLER
// ==========================================
async function handleIncomingWebSocketMessage(message) {

    if (!message || !currentUser || !selectedUser) {
        return;
    }

    const senderId = getMessageSenderId(message);

    const receiverId =
        message.receiverId ??
        message.receiver?.id ??
        message.receiver_id ??
        null;

    const myId = String(getUserId(currentUser));
    const selectedId = String(getUserId(selectedUser));

    const isCurrentChat =
        (
            String(senderId) === selectedId &&
            String(receiverId) === myId
        ) ||
        (
            String(senderId) === myId &&
            String(receiverId) === selectedId
        );

    const contactId =
        String(senderId) === myId
            ? receiverId
            : senderId;

    if (contactId != null) {
        lastMessageByUser.set(String(contactId), {
            content: getMessageContent(message),
            time: getMessageTime(message)
        });
    }

    renderUsers(allUsers);

    if (isCurrentChat) {
        await loadMessages();
        return;
    }

    if (String(senderId) !== myId) {
        showNotice("New message received!");
    }


    // Update contact preview
    if (senderId != null) {
        lastMessageByUser.set(String(senderId), {
            content: getMessageContent(message),
            time: getMessageTime(message)
        });
    }

    if (senderUsername != null) {
        const sender = allUsers.find(user =>
            getUsername(user).toLowerCase() ===
            String(senderUsername).toLowerCase()
        );

        if (sender) {
            lastMessageByUser.set(
                String(getUserId(sender)),
                {
                    content: getMessageContent(message),
                    time: getMessageTime(message)
                }
            );
        }
    }

    renderUsers(allUsers);

    // If the sender is the currently open contact,
    // reload the conversation and update read status.
    if (isCurrentChat) {

        await loadMessages();

        await markIncomingMessagesAsDeliveredAndRead();

        return;
    }

    showNotice("New message received!");


}
// ==========================================
// 6. LOGIN AND SCREEN DISPLAY
// ==========================================

function showLogin() {
    if (loginScreen) {
        loginScreen.classList.remove("hidden");
        loginScreen.style.display = "flex";
    }

    if (appContainer) {
        appContainer.classList.add("hidden");
    }
}

function showApplication() {
    if (loginScreen) {
        loginScreen.classList.add("hidden");
        loginScreen.style.display = "none";
    }

    if (appContainer) {
        appContainer.classList.remove("hidden");
    }
}

async function login(username, password) {
    const params = new URLSearchParams();

    params.append("username", username);
    params.append("password", password);

    const data = await apiRequest(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: {
            "Content-Type": "application/x-www-form-urlencoded"
        },
        body: params.toString()
    });

    const token = getTokenFromResponse(data);

    if (!token) {
        throw new Error("JWT token was not received.");
    }

    authToken = token;

    const payload = decodeTokenPayload(token);
    const tokenUsername = payload?.sub || username;

    await loadUsers(tokenUsername);

    localStorage.setItem(TOKEN_KEY, token);

    showApplication();
    startHeartbeat();
    startPresenceRefresh();
    connectWebSocket();
}

// ==========================================
// 7. LOAD USERS AND CONTACTS
// ==========================================

async function loadUsers(loggedInUsername) {
    if (conversationList) {
        conversationList.innerHTML =
            '<p class="empty-state">Loading contacts...</p>';
    }

    const data = await apiRequest(`${API_BASE}/users`);

    allUsers = normalizeList(data);

    currentUser = allUsers.find(user =>
        getUsername(user).toLowerCase() ===
        String(loggedInUsername).toLowerCase()
    );

    if (!currentUser) {
        throw new Error(
            "Logged-in user was not found in the users list."
        );
    }

    const myName = $("my-name");
    const myAvatar = $("my-avatar");

    if (myName) {
        myName.textContent = getUsername(currentUser);
    }

    if (myAvatar) {
        myAvatar.textContent =
            getInitials(getUsername(currentUser));
    }

    updateProfileUI();
    renderUsers(allUsers);

    // Load previews without blocking contact display.
    loadContactPreviews();
}

// ==========================================
// 8. LOAD LAST MESSAGE PREVIEWS
// ==========================================

async function loadContactPreviews() {
    lastMessageByUser.clear();

    if (!currentUser) return;

    const myId = getUserId(currentUser);

    const contacts = allUsers.filter(user =>
        String(getUserId(user)) !== String(myId)
    );

    await Promise.all(contacts.map(async user => {
        const contactId = getUserId(user);

        try {
            const data = await apiRequest(
                `${API_BASE}/messages/${encodeURIComponent(contactId)}`
            );

            const messages = normalizeList(data);

            if (!messages.length) return;

            const sortedMessages = sortMessages(messages);
            const lastMessage =
                sortedMessages[sortedMessages.length - 1];

            lastMessageByUser.set(String(contactId), {
                content: getMessageContent(lastMessage),
                time: getMessageTime(lastMessage)
            });

        } catch (error) {
            console.error(
                "Contact preview failed:",
                contactId,
                error
            );
        }
    }));

    renderUsers(allUsers);
}

// ==========================================
// 9. RENDER CONTACT LIST
// ==========================================

function renderUsers(users) {
    if (!conversationList || !currentUser) return;

    conversationList.innerHTML = "";

    const myId = String(getUserId(currentUser));

    const uniqueUsers = [
        ...new Map(
            users
                .filter(user => getUserId(user) != null)
                .map(user => [
                    String(getUserId(user)),
                    user
                ])
        ).values()
    ];

    const otherUsers = uniqueUsers.filter(user =>
        String(getUserId(user)) !== myId
    );

    if (otherUsers.length === 0) {
        conversationList.innerHTML =
            '<p class="empty-state">No other users found.</p>';
        return;
    }

    otherUsers.forEach(user => {
        const userId = String(getUserId(user));
        const preview = lastMessageByUser.get(userId);

        const item = document.createElement("button");
        item.type = "button";
        item.className = "conversation-item";

        if (
            selectedUser &&
            String(getUserId(selectedUser)) === userId
        ) {
            item.classList.add("active");
        }

        const avatar = document.createElement("div");
        avatar.className = "avatar";
        avatar.textContent = getInitials(getUsername(user));

        const info = document.createElement("div");
        info.className = "contact-info";
        const isOnline = user.online ?? user.isOnline ?? false;

        const status = document.createElement("small");
        status.className = isOnline
            ? "contact-status online"
            : "contact-status offline";

        status.textContent = isOnline ? "Online" : "Offline";

        const name = document.createElement("strong");
        name.className = "contact-name";
        name.textContent = getUsername(user);

        const email = document.createElement("small");
        email.className = "contact-email";
        email.textContent =
            user.email || "Email not available";

        const previewText = document.createElement("small");
        previewText.className = "contact-preview";
        previewText.textContent = preview
            ? preview.content
            : "Start a conversation";

        const time = document.createElement("span");
        time.className = "contact-time";
        time.textContent = preview?.time || "";

        info.append(name, email, status, previewText);
        item.append(avatar, info, time);

        item.addEventListener("click", () => {
            openChat(user);
        });

        conversationList.appendChild(item);
    });
}
async function refreshPresence() {
    try {
        const users = await apiRequest(`${API_BASE}/users`);
        const updatedUsers = normalizeList(users);

        allUsers = updatedUsers;
        renderUsers(allUsers);

        if (selectedUser) {
            const updatedUser = allUsers.find(
                user =>
                    String(getUserId(user)) ===
                    String(getUserId(selectedUser))
            );

            if (updatedUser) {
                selectedUser = updatedUser;

                const receiverStatus = $("receiver-status");

                if (receiverStatus) {
                    const isOnline = updatedUser.online ?? updatedUser.isOnline ?? false;

                    receiverStatus.textContent = isOnline ? "Online" : "Offline";
                }
            }
        }
    } catch (error) {
        console.error("Presence refresh failed:", error);
    }
}

let presenceRefreshTimer = null;

function startPresenceRefresh() {
    if (presenceRefreshTimer) {
        clearInterval(presenceRefreshTimer);
    }

    refreshPresence();

    presenceRefreshTimer = setInterval(refreshPresence, 15000);
}
function stopPresenceRefresh() {
    if (presenceRefreshTimer !== null) {
        clearInterval(presenceRefreshTimer);
        presenceRefreshTimer = null;
    }
}
// ==========================================
// 10. OPEN CHAT
// ==========================================

async function openChat(user) {
    if (!user || getUserId(user) == null) return;

    selectedUser = user;
    chatRequestId++;

    const receiverName = $("receiver-name");
    const receiverAvatar = $("receiver-avatar");
    const receiverStatus = $("receiver-status");

    if (receiverName) {
        receiverName.textContent = getUsername(user);
    }

    if (receiverAvatar) {
        receiverAvatar.textContent =
            getInitials(getUsername(user));
    }

    if (receiverStatus) {
        const latestUser = allUsers.find(
            u => String(getUserId(u)) === String(getUserId(user))
        );

        const isOnline = latestUser
            ? (latestUser.online ?? latestUser.isOnline ?? false)
            : (user.online ?? user.isOnline ?? false);
        receiverStatus.textContent = isOnline ? "Online" : "Offline";
    }

    if (emptyChat) {
        emptyChat.classList.add("hidden");
    }

    if (activeChat) {
        activeChat.classList.remove("hidden");
    }

    renderUsers(allUsers);

    await loadMessages();
}

// ==========================================
// 11. MESSAGE DELIVERY AND READ STATUS
// ==========================================

async function markIncomingMessagesAsDeliveredAndRead() {
    if (!currentUser || !selectedUser) return;

    const contactId = getUserId(selectedUser);

    try {
        await apiRequest(
            `${API_BASE}/messages/${contactId}/delivered`,
            { method: "PUT" }
        );

        await apiRequest(
            `${API_BASE}/messages/${contactId}/read`,
            { method: "PUT" }
        );

    } catch (error) {
        console.error(
            "Message status update failed:",
            error
        );
    }
}

// ==========================================
// 12. RENDER CHAT MESSAGES
// ==========================================

function renderMessages(messages) {
    if (!messageArea) return;

    messageArea.innerHTML = "";

    if (!messages || messages.length === 0) {
        messageArea.innerHTML =
            '<p class="empty-state">No messages yet. Start chatting!</p>';
        return;
    }

    const sortedMessages = sortMessages(messages);
    let previousDate = "";

    sortedMessages.forEach(message => {

        // Date separator
        const messageDate = getMessageDate(message);

        if (messageDate && messageDate !== previousDate) {
            const dateSeparator = document.createElement("div");
            dateSeparator.className = "date-separator";
            dateSeparator.textContent = messageDate;

            messageArea.appendChild(dateSeparator);
            previousDate = messageDate;
        }

        // Check sender
        const isSent =
            String(getMessageSenderId(message)) ===
            String(getUserId(currentUser));

        const isDeleted = message.deleted === true;

        // Message row
        const row = document.createElement("div");
        row.className = isSent
            ? "message-row sent"
            : "message-row received";

        // Message bubble
        const bubble = document.createElement("div");
        bubble.className = "message-bubble";

        // Message content
        const content = document.createElement("div");
        content.className = "message-content";
        content.textContent = getMessageContent(message);

        if (isDeleted) {
            content.textContent = "This message was deleted";
            content.classList.add("deleted-message");
        }

        // Message metadata
        const meta = document.createElement("div");
        meta.className = "message-meta";

        const time = document.createElement("span");
        time.className = "message-time";
        time.textContent = getMessageTime(message);

        meta.appendChild(time);

        // Sent / Delivered / Read status
        if (isSent) {
            const status = document.createElement("span");
            status.className = "message-status";

            if (isMessageRead(message)) {
                status.textContent = "✓✓";
                status.classList.add("read");
            } else if (isMessageDelivered(message)) {
                status.textContent = "✓✓";
                status.classList.add("delivered");
            } else {
                status.textContent = "✓";
                status.classList.add("sent");
            }

            meta.appendChild(status);
        }

        // Message options menu
        if (!isDeleted) {
            const menuContainer = document.createElement("div");
            menuContainer.className = "message-action-menu";

            const menuButton = document.createElement("button");
            menuButton.type = "button";
            menuButton.className = "message-menu-button";
            menuButton.textContent = "⋮";
            menuButton.title = "Message options";

            const menu = document.createElement("div");
            menu.className = "message-menu";
            menu.hidden = true;

            menuButton.addEventListener("click", event => {
                event.stopPropagation();
                menu.hidden = !menu.hidden;
            });

            // Delete for me
            const deleteForMeButton = document.createElement("button");
            deleteForMeButton.type = "button";
            deleteForMeButton.textContent = "Delete for me";

            deleteForMeButton.addEventListener("click", async () => {
                if (!confirm("Delete this message for you?")) return;

                try {
                    await apiRequest(
                        `${API_BASE}/messages/${message.id}/me`,
                        { method: "DELETE" }
                    );

                    showNotice("Message deleted for you.");
                    await loadMessages();

                } catch (error) {
                    showNotice("Delete failed: " + error.message);
                    console.error(error);
                }
            });

            menu.appendChild(deleteForMeButton);

            // Delete for everyone - sender only
            if (isSent) {
                const deleteForEveryoneButton =
                    document.createElement("button");

                deleteForEveryoneButton.type = "button";
                deleteForEveryoneButton.textContent =
                    "Delete for everyone";

                deleteForEveryoneButton.addEventListener(
                    "click",
                    async () => {
                        if (!confirm(
                            "Delete this message for everyone?"
                        )) return;

                        try {
                            await apiRequest(
                                `${API_BASE}/messages/${message.id}`,
                                { method: "DELETE" }
                            );

                            showNotice("Message deleted for everyone.");
                            await loadMessages();

                        } catch (error) {
                            showNotice("Delete failed: " + error.message);
                            console.error(error);
                        }
                    }
                );

                menu.appendChild(deleteForEveryoneButton);
            }

            menuContainer.append(menuButton, menu);
            meta.appendChild(menuContainer);
        }

        // IMPORTANT: Add content and metadata to bubble
        bubble.append(content, meta);

        // Add bubble to row
        row.appendChild(bubble);

        // Add row to chat area
        messageArea.appendChild(row);
    });

    messageArea.scrollTop = messageArea.scrollHeight;
}
// ==========================================
// 13. UPDATE CONTACT PREVIEW
// ==========================================

function updateContactPreview(messages) {
    if (!selectedUser) return;

    const contactId = String(getUserId(selectedUser));

    if (!messages || messages.length === 0) {
        lastMessageByUser.delete(contactId);
        renderUsers(allUsers);
        return;
    }

    const sortedMessages = sortMessages(messages);

    const lastMessage =
        sortedMessages[sortedMessages.length - 1];

    lastMessageByUser.set(contactId, {
        content: getMessageContent(lastMessage),
        time: getMessageTime(lastMessage)
    });

    renderUsers(allUsers);
}

// ==========================================
// 14. LOAD CHAT HISTORY
// ==========================================

async function loadMessages() {
    if (!currentUser || !selectedUser) return;

    const requestId = chatRequestId;
    const contactId = getUserId(selectedUser);

    if (messageArea) {
        messageArea.innerHTML =
            '<p class="empty-state">Loading messages...</p>';
    }

    try {
        const data = await apiRequest(
            `${API_BASE}/messages/${encodeURIComponent(contactId)}`
        );

        // Ignore old responses if the user switched chats.
        if (requestId !== chatRequestId) return;

        const messages = normalizeList(data);

        renderMessages(messages);
        updateContactPreview(messages);

        await markIncomingMessagesAsDeliveredAndRead();

    } catch (error) {
        if (requestId !== chatRequestId) return;

        if (messageArea) {
            messageArea.innerHTML = "";
        }

        showNotice(
            "Messages load nahi hue: " + error.message
        );

        console.error("Chat history failed:", error);
    }
}

// ==========================================
// 15. SEND MESSAGE
// ==========================================

async function sendMessage(content) {
    if (!currentUser || !selectedUser) {
        throw new Error("Please select a contact first.");
    }

    const receiverId = getUserId(selectedUser);

    if (!receiverId) {
        throw new Error("Invalid receiver ID.");
    }

    if (!content || !content.trim()) {
        throw new Error("Message cannot be empty.");
    }

    if (content.length > 5000) {
        throw new Error("Message cannot exceed 5000 characters.");
    }

    return await apiRequest(
        `${API_BASE}/messages/send`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                receiverId: Number(receiverId),
                content: content.trim()
            })
        }
    );
}

// ==========================================
// 16. LOGOUT
// ==========================================

     async  function logout() {
         // Stop heartbeat and notify backend
         stopHeartbeat();
         stopPresenceRefresh();
         disconnectWebSocket();

         try {
             if (authToken) {
                 await apiRequest(`${API_BASE}/presence/logout`, {
                     method: "POST"
                 });
             }
         } catch (error) {
             console.error("Logout request failed:", error);
         }
    localStorage.removeItem(TOKEN_KEY);

    authToken = null;
    currentUser = null;
    selectedUser = null;
    allUsers = [];

    chatRequestId++;
    lastMessageByUser.clear();

    if (messageArea) messageArea.innerHTML = "";
    if (messageInput) messageInput.value = "";
    if (searchInput) searchInput.value = "";

    if (activeChat) {
        activeChat.classList.add("hidden");
    }

    if (emptyChat) {
        emptyChat.classList.remove("hidden");
    }

    if (conversationList) {
        conversationList.innerHTML = "";
    }

    if (loginForm) loginForm.reset();
    if (loginError) loginError.textContent = "";

    if (profileDropdown) {
        profileDropdown.classList.add("hidden");
    }

    if (profileModal) {
        profileModal.classList.add("hidden");
    }

    showLogin();
}
async function restoreSession() {

    const savedToken = localStorage.getItem(TOKEN_KEY);

    // No saved token: show login screen
    if (!savedToken) {
        showLogin();
        return;
    }

    // Restore JWT token
    authToken = savedToken;

    // Decode token payload
    const payload = decodeTokenPayload(savedToken);

    const username = payload?.sub || payload?.username;

    // Invalid token payload
    if (!username) {
        logout();
        return;
    }

    try {
        // Load logged-in user's contacts
        await loadUsers(username);

        // Show application
        showApplication();
        startHeartbeat();
        startPresenceRefresh();
        connectWebSocket();

    } catch (error) {

        console.error(
            "Session restore failed:",
            error
        );

        // Clear invalid session
        logout();

        if (loginError) {
            loginError.textContent =
                "Session restore failed. Please login again.";
        }
    }
}

function updateProfileUI() {
    if (!currentUser) return;

    const username = getUsername(currentUser);
    const email = currentUser.email || "Email not available";
    const userId = getUserId(currentUser);

    const fields = {
        "profile-menu-name": username,
        "profile-menu-email": email,
        "modal-profile-name": username,
        "modal-profile-email": email,
        "modal-profile-username": username,
        "modal-profile-id": userId ?? "Not available",
        "modal-avatar": getInitials(username)
    };

    Object.entries(fields).forEach(([id, value]) => {
        const element = document.getElementById(id);

        if (element) {
            element.textContent = value;
        }
    });
}
// LOGIN EVENT
if (loginForm) {
    loginForm.addEventListener("submit", async event => {
        event.preventDefault();

        if (loginError) loginError.textContent = "";

        if (loginButton) {
            loginButton.disabled = true;
            loginButton.textContent = "Logging in...";
        }

        const username =
            document.getElementById("username")?.value.trim();

        const password =
            document.getElementById("password")?.value;

        try {
            await login(username, password);

            loginForm.reset();
            showNotice("Login successful!");

        } catch (error) {
            authToken = null;
            currentUser = null;

            localStorage.removeItem(TOKEN_KEY);

            if (loginError) {
                loginError.textContent = error.message;
            }

        } finally {
            if (loginButton) {
                loginButton.disabled = false;
                loginButton.textContent = "Login";
            }
        }
    });
}

// SEND MESSAGE EVENT
if (messageForm) {
    messageForm.addEventListener("submit", async event => {
        event.preventDefault();

        const content = messageInput?.value.trim();

        if (!content) return;

        const sendButton =
            document.getElementById("send-button");

        if (sendButton) sendButton.disabled = true;

        try {
            sendMessageViaWebSocket(
                getUserId(selectedUser),
                content
            );

            if (messageInput) {
                messageInput.value = "";
                messageInput.focus();
            }

            await loadMessages();

            showNotice("Message sent!");

        } catch (error) {
            showNotice(
                "Message send failed: " + error.message
            );

            console.error("Send message failed:", error);

        } finally {
            if (sendButton) sendButton.disabled = false;
        }
    });
}

// SEARCH CONTACTS
if (searchInput) {
    searchInput.addEventListener("input", () => {
        const searchText =
            searchInput.value.trim().toLowerCase();

        const filteredUsers = allUsers.filter(user => {
            if (
                String(getUserId(user)) ===
                String(getUserId(currentUser))
            ) {
                return false;
            }

            return (
                getUsername(user).toLowerCase().includes(searchText) ||
                String(user.email || "")
                    .toLowerCase()
                    .includes(searchText)
            );
        });

        renderUsers(filteredUsers);
    });
}

// LOGOUT EVENTS
if (logoutButton) {
    logoutButton.addEventListener("click", logout);
}

if (profileLogoutButton) {
    profileLogoutButton.addEventListener("click", logout);
}

// PROFILE DROPDOWN
if (profileMenuButton && profileDropdown) {
    profileMenuButton.addEventListener("click", event => {
        event.stopPropagation();
        profileDropdown.classList.toggle("hidden");
    });
}

// OPEN PROFILE MODAL
if (viewProfileButton && profileModal) {
    viewProfileButton.addEventListener("click", event => {
        event.stopPropagation();

        updateProfileUI();

        profileDropdown?.classList.add("hidden");
        profileModal.classList.remove("hidden");
    });
}

// CLOSE PROFILE MODAL
if (closeProfileModal && profileModal) {
    closeProfileModal.addEventListener("click", () => {
        profileModal.classList.add("hidden");
    });
}

// CLICK OUTSIDE MODAL TO CLOSE
if (profileModal) {
    profileModal.addEventListener("click", event => {
        if (event.target === profileModal) {
            profileModal.classList.add("hidden");
        }
    });
}

// CLICK OUTSIDE DROPDOWN TO CLOSE
document.addEventListener("click", event => {
    if (
        profileDropdown &&
        profileMenuButton &&
        !profileDropdown.contains(event.target) &&
        !profileMenuButton.contains(event.target)
    ) {
        profileDropdown.classList.add("hidden");
    }
});

// ESCAPE KEY
document.addEventListener("keydown", event => {
    if (event.key === "Escape") {
        profileDropdown?.classList.add("hidden");
        profileModal?.classList.add("hidden");
    }
});

document.addEventListener("DOMContentLoaded", () => {
    restoreSession();
});










































































