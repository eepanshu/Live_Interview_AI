// Background script for AI Interview Assistant (standalone window mode)
let isExtensionEnabled = true;
let assistantWindowId = null;
const meetingHosts = ['meet.google.com', 'teams.microsoft.com', 'zoom.us', 'webex.com'];
let assistantAlwaysOnTop = false;
let keepOpen = false;

chrome.runtime.onInstalled.addListener((details) => {
    if (details.reason === 'install') {
        console.log('AI Interview Assistant installed');
        
        // Set default settings
        chrome.storage.sync.set({
            assistantSettings: {
                isVisible: true,
                isTransparent: false,
                isMinimized: false,
                isMuted: false,
                voiceEnabled: true,
                autoAnswer: true
            },
            extensionEnabled: true
        });
        
        // Set initial icon state
        updateIcon(true);
    }
});

// Handle messages from popup (and future contexts)
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    switch (request.action) {
        case 'getSettings':
            chrome.storage.sync.get(['assistantSettings', 'extensionEnabled'], (result) => {
                sendResponse({
                    settings: result.assistantSettings || {},
                    enabled: result.extensionEnabled !== false
                });
            });
            return true;
            
        case 'saveSettings':
            chrome.storage.sync.set({
                assistantSettings: request.settings
            }, () => {
                sendResponse({ success: true });
            });
            return true;
            
        case 'toggleExtension':
            isExtensionEnabled = !isExtensionEnabled;
            chrome.storage.sync.set({ extensionEnabled: isExtensionEnabled }, () => {
                updateIcon(isExtensionEnabled);
                sendResponse({ enabled: isExtensionEnabled });
            });
            return true;
            
        case 'getExtensionStatus':
            sendResponse({ enabled: isExtensionEnabled });
            return true;
            
        case 'openAssistantWindow':
            openOrFocusAssistantWindow()
                .then(() => sendResponse({ success: true }))
                .catch((error) => sendResponse({ success: false, error: error?.message || String(error) }));
            return true;
    }
});

// Global keyboard commands
chrome.commands.onCommand.addListener(async (command) => {
    if (command === 'toggle_assistant_visibility') {
        await toggleAssistantVisibility();
    } else if (command === 'toggle_always_on_top') {
        await toggleAssistantAlwaysOnTop();
    } else if (command === 'quick_peek') {
        await quickPeekAssistant();
    } else if (command === 'toggle_keep_open') {
        keepOpen = !keepOpen;
        // Give a small visual cue by focusing window
        await openOrFocusAssistantWindow();
    }
});

// Handle extension icon click -> open/focus assistant window
chrome.action.onClicked.addListener(async () => {
    if (!isExtensionEnabled) {
        isExtensionEnabled = true;
        await chrome.storage.sync.set({ extensionEnabled: true });
        updateIcon(true);
    }
    await openOrFocusAssistantWindow();
});

// Auto open/focus assistant when navigating to meeting sites (no page injection)
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
    if (!isExtensionEnabled) return;
    if (changeInfo.status === 'complete' && tab?.url) {
        if (meetingHosts.some(host => tab.url.includes(host))) {
            try {
                await openOrFocusAssistantWindow();
            } catch (e) {
                console.log('Could not open assistant window onUpdated:', e);
            }
        }
    }
});

// When user switches to a meeting tab, refocus assistant window
chrome.tabs.onActivated.addListener(async ({ tabId }) => {
    if (!isExtensionEnabled) return;
    try {
        const tab = await chrome.tabs.get(tabId);
        if (tab?.url && meetingHosts.some(host => tab.url.includes(host))) {
            // Auto-minimize if already open to keep hidden during interview focus
            if (assistantWindowId !== null && !keepOpen) {
                try {
                    await chrome.windows.update(assistantWindowId, { state: 'minimized' });
                } catch (e) { /* ignore */ }
            }
        }
    } catch (e) {
        // ignore
    }
});

// Update extension icon based on state
function updateIcon(enabled) {
    // Use the custom bot.png icon
    // Add a badge to indicate status
    chrome.action.setBadgeText({ text: enabled ? '' : 'OFF' });
    chrome.action.setBadgeBackgroundColor({ color: enabled ? '#22c55e' : '#ef4444' });
}

// Load extension state on startup
chrome.storage.sync.get(['extensionEnabled'], (result) => {
    isExtensionEnabled = result.extensionEnabled !== false;
    updateIcon(isExtensionEnabled);
});

async function openOrFocusAssistantWindow() {
    // If we already have a window, try to focus it
    if (assistantWindowId !== null) {
        try {
            const win = await chrome.windows.get(assistantWindowId, { populate: false });
            if (win) {
                await chrome.windows.update(assistantWindowId, { focused: true });
                return;
            }
        } catch (e) {
            // Window likely closed; fall through to create
            assistantWindowId = null;
        }
    }

    const url = chrome.runtime.getURL('assistant.html');
    const created = await chrome.windows.create({
        url,
        type: 'popup',
        focused: true,
        width: 420,
        height: 640
    });
    assistantWindowId = created.id || null;

    // Clear id when window is removed
    if (assistantWindowId !== null) {
        const onRemoved = (removedId) => {
            if (removedId === assistantWindowId) {
                assistantWindowId = null;
                chrome.windows.onRemoved.removeListener(onRemoved);
            }
        };
        chrome.windows.onRemoved.addListener(onRemoved);
    }
}

async function toggleAssistantVisibility() {
    if (assistantWindowId === null) {
        await openOrFocusAssistantWindow();
        return;
    }
    try {
        const win = await chrome.windows.get(assistantWindowId, { populate: false });
        if (!win) throw new Error('No window');
        const wasFocused = win.focused;
        await chrome.windows.update(assistantWindowId, { state: wasFocused ? 'minimized' : 'normal', focused: !wasFocused });
    } catch (e) {
        assistantWindowId = null;
        await openOrFocusAssistantWindow();
    }
}

async function toggleAssistantAlwaysOnTop() {
    assistantAlwaysOnTop = !assistantAlwaysOnTop;
    if (assistantWindowId !== null) {
        try {
            await chrome.windows.update(assistantWindowId, { drawAttention: assistantAlwaysOnTop });
        } catch (e) {
            // ignore
        }
    }
}

async function quickPeekAssistant() {
    await openOrFocusAssistantWindow();
    // Auto-hide after 10 seconds unless keepOpen is on
    setTimeout(async () => {
        if (keepOpen) return;
        if (assistantWindowId !== null) {
            try {
                await chrome.windows.update(assistantWindowId, { state: 'minimized' });
            } catch (e) {
                // ignore
            }
        }
    }, 10000);
}
