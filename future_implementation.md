# Future Implementation Plan

This document outlines the development roadmap for implementing advanced LAN and offline capabilities in CommuniSync.

---

### 1. Server Connection Management

**Goal:** To provide a clear and easy way for users to configure, manage, and monitor their connection to the central server.

**Proposed Implementation Steps:**

1.  **Create a Server Connection Modal:**
    *   **Client:** Develop a modal that appears during initial setup or when a connection fails.
    *   This modal will prompt the user to enter the server's address (e.g., a hostname like `http://communisync-server.local:5000` or an IP address).

2.  **Store Server Address:**
    *   **Client:** Upon a successful connection, save the server address in `localStorage`. The app will use this address for all subsequent connections.

3.  **Display Global Connectivity Status:**
    *   **Client:** Create a persistent UI indicator (e.g., a colored dot in the sidebar) that shows the real-time WebSocket connection status: Green for connected, Yellow for connecting, Red for disconnected.
    *   This provides users with constant, at-a-glance feedback.

4.  **Create a Server Settings Page:**
    *   **Client:** Add a section in the application's settings page that allows users to view and update the saved server address.

5.  **Add mDNS Broadcast (for future desktop clients):**
    *   **Server:** Integrate a library like `bonjour-service` to broadcast a service name (e.g., `_communasync._tcp.local`), enabling future desktop clients to find the server automatically.

**Files to Modify/Create:**
*   `client/src/App.tsx`: To manage the connection modal and global state.
*   `client/src/pages/Settings.tsx`: (New or existing page) To host the server configuration input.
*   `client/src/components/ServerConnectionModal.tsx`: (New file) The UI for entering the server address.
*   `client/src/components/ConnectionStatusIndicator.tsx`: (New file) The UI for the status dot.
*   `client/src/components/Sidebar.tsx`: To integrate the `ConnectionStatusIndicator`.
*   `client/src/lib/serverUtils.ts`: (New file) Logic for saving, retrieving, and managing the server address.
*   `server/index.ts`: To add the mDNS broadcast service.

---

### 2. Delta Message Synchronization

**Goal:** To make reconnection significantly faster and more data-efficient by only fetching messages that the user has actually missed.

**Proposed Implementation Steps:**

1.  **Track Last Sync Timestamp:**
    *   **Client:** For each channel, store the timestamp of the most recent message in `IndexedDB`.

2.  **Create a Sync API Endpoint:**
    *   **Server:** Create a new endpoint, e.g., `GET /api/sync/messages`.
    *   This endpoint will accept a map of channel IDs and their last known timestamps from the client.
    *   It will query the database to find and return only the messages newer than the provided timestamps for each channel.

3.  **Implement Reconnection Logic:**
    *   **Client:** In the `useWebSocket.ts` hook, upon reconnection, call the new sync endpoint with the timestamps from `IndexedDB`.
    *   Update the chat views with the returned delta of messages.

**Files to Modify/Create:**
*   `server/routes.ts`: To add the new `/api/sync/messages` route.
*   `client/src/hooks/useWebSocket.ts`: To add the sync logic on reconnection.
*   `client/src/lib/db.ts`: (New file) A helper for managing client-side `IndexedDB` operations.

---

### 3. Offline Message Queue

**Goal:** To provide a seamless user experience by allowing messages to be written and sent even when the user is temporarily disconnected.

**Proposed Implementation Steps:**

1.  **Create an Offline Queue:**
    *   **Client:** When the user sends a message and the WebSocket is disconnected, add the message to a "pending" queue in `IndexedDB`. The message should be given a temporary ID.

2.  **Update Message UI State:**
    *   **Client:** Messages in the offline queue should be displayed in the UI with a "Pending" or "Sending..." status.

3.  **Send Queue on Reconnection:**
    *   **Client:** In `useWebSocket.ts`, after a successful reconnection and message sync, send all messages from the pending queue to the server.
    *   The server will process them and broadcast them as normal.
    *   When the client receives the message back from the server broadcast (with its permanent ID and timestamp), it can remove the message from the queue and update its UI to "Sent".

**Files to Modify/Create:**
*   `client/src/components/MessageInput.tsx`: To add logic for queuing messages when offline.
*   `client/src/components/MessageBubble.tsx`: To display the different UI states (Pending, Sent).
*   `client/src/lib/db.ts`: To manage the `IndexedDB` queue.
*   `client/src/hooks/useWebSocket.ts`: To trigger sending the queue on reconnect.
