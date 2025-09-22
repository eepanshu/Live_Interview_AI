// Popup script for AI Interview Assistant
document.addEventListener('DOMContentLoaded', () => {
    const extensionToggle = document.getElementById('extensionToggle');
    const autoHideToggle = document.getElementById('autoHide');
    const transparencyToggle = document.getElementById('transparency');
    const mutedToggle = document.getElementById('muted');
    const voiceEnabledToggle = document.getElementById('voiceEnabled');
    const autoAnswerToggle = document.getElementById('autoAnswer');
    const apiKeyInput = document.getElementById('apiKey');
    const saveSettingsBtn = document.getElementById('saveSettings');
    const openAssistantBtn = document.getElementById('openAssistant');
    const testScreenShareBtn = document.getElementById('testScreenShare');
    const statusDiv = document.getElementById('status');

    // Load current settings
    loadSettings();

    // Event listeners
    extensionToggle.addEventListener('click', () => toggleExtension());
    autoHideToggle.addEventListener('click', () => toggleSetting(autoHideToggle));
    transparencyToggle.addEventListener('click', () => toggleSetting(transparencyToggle));
    mutedToggle.addEventListener('click', () => toggleSetting(mutedToggle));
    voiceEnabledToggle.addEventListener('click', () => toggleSetting(voiceEnabledToggle));
    autoAnswerToggle.addEventListener('click', () => toggleSetting(autoAnswerToggle));
    saveSettingsBtn.addEventListener('click', saveSettings);
    openAssistantBtn.addEventListener('click', openAssistantWindow);
    testScreenShareBtn.addEventListener('click', testScreenShare);

    function toggleSetting(toggle) {
        toggle.classList.toggle('active');
    }

    async function toggleExtension() {
        try {
            const response = await chrome.runtime.sendMessage({ action: 'toggleExtension' });
            extensionToggle.classList.toggle('active', response.enabled);
            showStatus(response.enabled ? 'Extension enabled!' : 'Extension disabled!', 'success');
        } catch (error) {
            showStatus('Error toggling extension: ' + error.message, 'error');
        }
    }

    async function loadSettings() {
        try {
            const result = await chrome.storage.sync.get(['assistantSettings', 'aiApiKey', 'extensionEnabled']);
            
            if (result.extensionEnabled !== false) {
                extensionToggle.classList.add('active');
            }
            
            if (result.assistantSettings) {
                const settings = result.assistantSettings;
                if (settings.autoHide !== false) autoHideToggle.classList.add('active');
                if (settings.isTransparent) transparencyToggle.classList.add('active');
                if (settings.isMuted) mutedToggle.classList.add('active');
                if (settings.voiceEnabled !== false) voiceEnabledToggle.classList.add('active');
                if (settings.autoAnswer !== false) autoAnswerToggle.classList.add('active');
            }
            
            if (result.aiApiKey) {
                apiKeyInput.value = result.aiApiKey;
            }
        } catch (error) {
            console.log('Could not load settings:', error);
        }
    }

    async function saveSettings() {
        try {
            const settings = {
                autoHide: autoHideToggle.classList.contains('active'),
                isTransparent: transparencyToggle.classList.contains('active'),
                isMuted: mutedToggle.classList.contains('active'),
                voiceEnabled: voiceEnabledToggle.classList.contains('active'),
                autoAnswer: autoAnswerToggle.classList.contains('active')
            };

            await chrome.storage.sync.set({
                assistantSettings: settings,
                aiApiKey: apiKeyInput.value
            });

            showStatus('Settings saved successfully!', 'success');
        } catch (error) {
            showStatus('Error saving settings: ' + error.message, 'error');
        }
    }

    async function openAssistantWindow() {
        try {
            const response = await chrome.runtime.sendMessage({ action: 'openAssistantWindow' });
            if (response && response.success) {
                showStatus('Assistant window opened!', 'success');
            } else {
                showStatus('Could not open assistant window' + (response?.error ? (': ' + response.error) : ''), 'error');
            }
        } catch (error) {
            showStatus('Error opening assistant window: ' + error.message, 'error');
        }
    }

    async function testScreenShare() {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            chrome.tabs.sendMessage(tab.id, { action: 'testScreenShare' }, (response) => {
                if (response && response.isSharing) {
                    showStatus('Screen sharing detected!', 'success');
                } else {
                    showStatus('No screen sharing detected.', 'success');
                }
            });
        } catch (error) {
            showStatus('Error testing screen share detection: ' + error.message, 'error');
        }
    }

    function showStatus(message, type = '') {
        statusDiv.textContent = message;
        statusDiv.className = `status ${type}`;
        
        setTimeout(() => {
            statusDiv.textContent = 'Ready to assist with your interviews!';
            statusDiv.className = 'status';
        }, 3000);
    }
});
