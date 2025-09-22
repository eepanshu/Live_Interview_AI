// Content script for AI Interview Assistant
// This script runs on video conferencing pages

(function() {
    'use strict';

    let isExtensionEnabled = true;
    let assistantContainer = null;
    let voiceRecognition = null;
    let isListening = false;

    // Check if extension is enabled
    async function checkExtensionStatus() {
        try {
            const response = await chrome.runtime.sendMessage({ action: 'getExtensionStatus' });
            isExtensionEnabled = response.enabled;
            return isExtensionEnabled;
        } catch (error) {
            console.log('Could not check extension status:', error);
            return true;
        }
    }

    // Initialize the assistant
    async function initializeAssistant() {
        if (!isExtensionEnabled) return;
        
        // Check if assistant is already injected
        if (document.getElementById('ai-assistant-container')) {
            return;
        }

        // Create container for the assistant
        assistantContainer = document.createElement('div');
        assistantContainer.id = 'ai-assistant-container';
        assistantContainer.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            pointer-events: none;
            z-index: 9999;
        `;

        // Create iframe for the assistant
        const iframe = document.createElement('iframe');
        iframe.src = chrome.runtime.getURL('assistant.html');
        iframe.style.cssText = `
            width: 100%;
            height: 100%;
            border: none;
            pointer-events: auto;
        `;

        assistantContainer.appendChild(iframe);
        document.body.appendChild(assistantContainer);

        // Initialize voice recognition
        initializeVoiceRecognition();

        // Listen for messages from the assistant
        window.addEventListener('message', (event) => {
            if (event.source !== iframe.contentWindow) return;

            switch (event.data.action) {
                case 'close':
                    assistantContainer.remove();
                    break;
                case 'minimize':
                    iframe.style.width = '60px';
                    iframe.style.height = '60px';
                    break;
                case 'maximize':
                    iframe.style.width = '100%';
                    iframe.style.height = '100%';
                    break;
                case 'toggleVoice':
                    toggleVoiceRecognition();
                    break;
                case 'toggleManualScreenShare':
                    handleManualScreenShare(event.data.isManual);
                    break;
            }
        });

        console.log('AI Interview Assistant loaded successfully!');
        
        // Add a floating trigger button as backup
        addFloatingTriggerButton();
        
        // Also try to show the assistant immediately
        setTimeout(() => {
            if (!assistantContainer) {
                console.log('AI Interview Assistant: Auto-showing assistant after delay');
                initializeAssistant();
            }
        }, 2000);
    }

    function addFloatingTriggerButton() {
        // Check if trigger button already exists
        if (document.getElementById('ai-trigger-btn')) return;

        const triggerBtn = document.createElement('div');
        triggerBtn.id = 'ai-trigger-btn';
        triggerBtn.innerHTML = '🤖';
        triggerBtn.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            width: 60px;
            height: 60px;
            background: #007bff;
            color: white;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 28px;
            cursor: pointer;
            z-index: 99999;
            box-shadow: 0 4px 12px rgba(0,0,0,0.5);
            transition: all 0.3s ease;
            border: 3px solid #fff;
            animation: pulse 2s infinite;
        `;
        
        // Add pulse animation
        const style = document.createElement('style');
        style.textContent = `
            @keyframes pulse {
                0% { transform: scale(1); }
                50% { transform: scale(1.1); }
                100% { transform: scale(1); }
            }
        `;
        document.head.appendChild(style);
        
        triggerBtn.addEventListener('click', () => {
            console.log('AI Interview Assistant: Manual trigger clicked');
            if (assistantContainer) {
                if (assistantContainer.style.display === 'none') {
                    assistantContainer.style.display = 'block';
                    triggerBtn.style.display = 'none';
                } else {
                    initializeAssistant();
                    triggerBtn.style.display = 'none';
                }
            } else {
                initializeAssistant();
                triggerBtn.style.display = 'none';
            }
        });

        triggerBtn.addEventListener('mouseenter', () => {
            triggerBtn.style.transform = 'scale(1.1)';
            triggerBtn.style.background = '#0056b3';
        });

        triggerBtn.addEventListener('mouseleave', () => {
            triggerBtn.style.transform = 'scale(1)';
            triggerBtn.style.background = '#007bff';
        });

        document.body.appendChild(triggerBtn);
        
        // Show a notification that the extension is ready
        showNotification('AI Interview Assistant Ready! Click the 🤖 button or press Alt+A');
        
        // Hide the trigger button after 15 seconds if assistant loads
        setTimeout(() => {
            if (assistantContainer && assistantContainer.style.display !== 'none') {
                triggerBtn.style.display = 'none';
            }
        }, 15000);
    }

    function showNotification(message) {
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 80px;
            right: 20px;
            background: #22c55e;
            color: white;
            padding: 15px 20px;
            border-radius: 8px;
            font-family: Arial, sans-serif;
            font-size: 14px;
            font-weight: 600;
            z-index: 100000;
            box-shadow: 0 4px 12px rgba(0,0,0,0.3);
            max-width: 300px;
            animation: slideIn 0.3s ease;
        `;
        notification.textContent = message;
        document.body.appendChild(notification);

        // Add slide-in animation
        const style = document.createElement('style');
        style.textContent = `
            @keyframes slideIn {
                from { transform: translateX(100%); opacity: 0; }
                to { transform: translateX(0); opacity: 1; }
            }
        `;
        document.head.appendChild(style);

        // Remove notification after 5 seconds
        setTimeout(() => {
            notification.style.animation = 'slideIn 0.3s ease reverse';
            setTimeout(() => notification.remove(), 300);
        }, 5000);
    }

    // Initialize voice recognition
    function initializeVoiceRecognition() {
        if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
            console.log('Speech recognition not supported');
            return;
        }

        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        voiceRecognition = new SpeechRecognition();
        
        voiceRecognition.continuous = true;
        voiceRecognition.interimResults = true;
        voiceRecognition.lang = 'en-US';

        voiceRecognition.onstart = () => {
            console.log('Voice recognition started');
            isListening = true;
        };

        voiceRecognition.onresult = (event) => {
            let finalTranscript = '';
            let interimTranscript = '';

            for (let i = event.resultIndex; i < event.results.length; i++) {
                const transcript = event.results[i][0].transcript;
                if (event.results[i].isFinal) {
                    finalTranscript += transcript;
                } else {
                    interimTranscript += transcript;
                }
            }

            if (finalTranscript) {
                console.log('Voice detected:', finalTranscript);
                handleVoiceInput(finalTranscript);
            }
        };

        voiceRecognition.onerror = (event) => {
            console.log('Voice recognition error:', event.error);
            if (event.error === 'not-allowed') {
                console.log('Microphone permission denied');
            }
        };

        voiceRecognition.onend = () => {
            console.log('Voice recognition ended');
            isListening = false;
            // Restart listening after a short delay
            setTimeout(() => {
                if (isExtensionEnabled && assistantContainer) {
                    voiceRecognition.start();
                }
            }, 1000);
        };
    }

    // Handle voice input
    async function handleVoiceInput(transcript) {
        if (!assistantContainer) return;

        const iframe = assistantContainer.querySelector('iframe');
        if (!iframe) return;

        // Send voice input to assistant
        iframe.contentWindow.postMessage({
            type: 'voiceInput',
            transcript: transcript
        }, '*');

        // Auto-answer if enabled
        try {
            const response = await chrome.runtime.sendMessage({ 
                action: 'getSettings' 
            });
            
            if (response.settings.autoAnswer) {
                // Process the question and get AI response
                const aiResponse = await processQuestion(transcript);
                if (aiResponse) {
                    iframe.contentWindow.postMessage({
                        type: 'voiceResponse',
                        response: aiResponse
                    }, '*');
                }
            }
        } catch (error) {
            console.log('Error processing voice input:', error);
        }
    }

    // Process question and get AI response
    async function processQuestion(question) {
        try {
            // Use the same AI logic as the assistant
            const response = await fetch('https://api-inference.huggingface.co/models/microsoft/DialoGPT-medium', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    inputs: `Interview context: You are helping someone during a technical interview. ${question}`,
                    parameters: {
                        max_length: 200,
                        temperature: 0.7
                    }
                })
            });

            if (!response.ok) {
                throw new Error(`API Error: ${response.status}`);
            }

            const data = await response.json();
            return data[0]?.generated_text || getFallbackResponse(question);
        } catch (error) {
            return getFallbackResponse(question);
        }
    }

    // Fallback response system
    function getFallbackResponse(question) {
        const lowerQuestion = question.toLowerCase();
        
        if (lowerQuestion.includes('algorithm') || lowerQuestion.includes('data structure')) {
            return 'For algorithm questions: 1) Understand the problem clearly, 2) Think of examples, 3) Consider edge cases, 4) Explain your approach step by step, 5) Code the solution, 6) Test with examples.';
        }
        
        if (lowerQuestion.includes('system design')) {
            return 'For system design: 1) Clarify requirements and constraints, 2) Estimate scale, 3) Design core components, 4) Consider scalability, 5) Discuss trade-offs, 6) Address potential bottlenecks.';
        }
        
        if (lowerQuestion.includes('behavioral') || lowerQuestion.includes('experience')) {
            return 'Use the STAR method: Situation, Task, Action, Result. Be specific with examples and quantify your achievements when possible.';
        }
        
        if (lowerQuestion.includes('coding') || lowerQuestion.includes('programming')) {
            return 'For coding: 1) Read the problem carefully, 2) Ask clarifying questions, 3) Think out loud, 4) Start with a brute force solution, 5) Optimize, 6) Test your code.';
        }
        
        return 'I understand you need help with your interview. Could you be more specific about the type of question or topic you\'re facing?';
    }

    // Toggle voice recognition
    function toggleVoiceRecognition() {
        if (!voiceRecognition) return;

        if (isListening) {
            voiceRecognition.stop();
        } else {
            voiceRecognition.start();
        }
    }

    // Monitor for screen sharing
    let screenShareDetected = false;
    
    const checkForScreenSharing = () => {
        if (!assistantContainer) return;

        // Common selectors for screen sharing indicators
        const screenShareSelectors = [
            '[data-is-muted="false"][aria-label*="screen"]',
            '[aria-label*="screen share"]',
            '[aria-label*="presenting"]',
            '.screen-share-indicator',
            '[data-testid*="screen"]',
            '[aria-label*="You are presenting"]',
            '[aria-label*="Stop presenting"]',
            '[aria-label*="sharing"]',
            '[title*="screen"]',
            '[title*="present"]',
            '.presenting',
            '.screen-share',
            '.sharing'
        ];

        let isCurrentlySharing = false;
        screenShareSelectors.forEach(selector => {
            if (document.querySelector(selector)) {
                isCurrentlySharing = true;
            }
        });

        // Check for text patterns
        const bodyText = document.body.innerText.toLowerCase();
        const screenShareKeywords = [
            'screen sharing', 'presenting', 'sharing screen',
            'screen share', 'you are presenting', 'stop presenting',
            'sharing your screen', 'presentation mode', 'sharing',
            'presenting your screen', 'screen is being shared',
            'you are sharing', 'stop sharing', 'end presentation'
        ];

        if (screenShareKeywords.some(keyword => bodyText.includes(keyword))) {
            isCurrentlySharing = true;
        }

        // Check for video elements that might indicate screen sharing
        const videos = document.querySelectorAll('video');
        videos.forEach(video => {
            if (video.srcObject && video.srcObject.getVideoTracks) {
                const tracks = video.srcObject.getVideoTracks();
                tracks.forEach(track => {
                    if (track.label.toLowerCase().includes('screen') || 
                        track.label.toLowerCase().includes('desktop') ||
                        track.label.toLowerCase().includes('window') ||
                        track.label.toLowerCase().includes('application') ||
                        track.label.toLowerCase().includes('vscode') ||
                        track.label.toLowerCase().includes('code')) {
                        isCurrentlySharing = true;
                    }
                });
            }
        });

        // Check for VSCode or other development tools being shared
        const vscodeIndicators = [
            'vscode', 'visual studio code', 'code editor',
            'terminal', 'command line', 'bash', 'powershell',
            'git', 'github', 'repository', 'project folder'
        ];

        if (vscodeIndicators.some(indicator => bodyText.includes(indicator))) {
            // Additional check: if we detect VSCode-related content and user is in a meeting
            if (window.location.href.includes('meet.google.com') || 
                window.location.href.includes('zoom.us') ||
                window.location.href.includes('teams.microsoft.com')) {
                isCurrentlySharing = true;
            }
        }

        if (isCurrentlySharing !== screenShareDetected) {
            screenShareDetected = isCurrentlySharing;
            
            // Send message to iframe
            const iframe = assistantContainer.querySelector('iframe');
            if (iframe) {
                iframe.contentWindow.postMessage({
                    type: 'screenShareStatus',
                    isSharing: screenShareDetected
                }, '*');
            }

            // Auto-hide assistant when screen sharing
            if (screenShareDetected) {
                assistantContainer.style.pointerEvents = 'none';
                assistantContainer.style.opacity = '0.1';
                // Stop voice recognition during screen sharing
                if (voiceRecognition && isListening) {
                    voiceRecognition.stop();
                }
            } else {
                assistantContainer.style.pointerEvents = 'auto';
                assistantContainer.style.opacity = '1';
                // Resume voice recognition
                if (voiceRecognition && !isListening) {
                    voiceRecognition.start();
                }
            }
        }
    }

    // Handle manual screen share toggle
    function handleManualScreenShare(isManual) {
        if (!assistantContainer) return;

        const iframe = assistantContainer.querySelector('iframe');
        if (iframe) {
            iframe.contentWindow.postMessage({
                type: 'manualScreenShare',
                isManual: isManual
            }, '*');
        }

        if (isManual) {
            assistantContainer.style.pointerEvents = 'none';
            assistantContainer.style.opacity = '0.1';
            // Stop voice recognition during manual screen share
            if (voiceRecognition && isListening) {
                voiceRecognition.stop();
            }
        } else {
            assistantContainer.style.pointerEvents = 'auto';
            assistantContainer.style.opacity = '1';
            // Resume voice recognition
            if (voiceRecognition && !isListening) {
                voiceRecognition.start();
            }
        }
    };

    // Monitor for screen sharing API calls
    const originalGetDisplayMedia = navigator.mediaDevices?.getDisplayMedia;
    if (originalGetDisplayMedia) {
        navigator.mediaDevices.getDisplayMedia = async (...args) => {
            try {
                const stream = await originalGetDisplayMedia.apply(navigator.mediaDevices, args);
                
                // Notify that screen sharing started
                const iframe = assistantContainer?.querySelector('iframe');
                if (iframe) {
                    iframe.contentWindow.postMessage({
                        type: 'screenShareStatus',
                        isSharing: true
                    }, '*');
                }

                // Monitor when screen sharing stops
                stream.getVideoTracks().forEach(track => {
                    track.addEventListener('ended', () => {
                        if (iframe) {
                            iframe.contentWindow.postMessage({
                                type: 'screenShareStatus',
                                isSharing: false
                            }, '*');
                        }
                    });
                });

                return stream;
            } catch (error) {
                console.log('Screen sharing error:', error);
                throw error;
            }
        };
    }

    // Listen for messages from background script
    chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
        switch (request.action) {
            case 'toggleAssistant':
                if (assistantContainer) {
                    if (assistantContainer.style.display === 'none') {
                        assistantContainer.style.display = 'block';
                    } else {
                        assistantContainer.style.display = 'none';
                    }
                } else {
                    initializeAssistant();
                }
                break;
            case 'toggleExtension':
                isExtensionEnabled = !isExtensionEnabled;
                if (isExtensionEnabled) {
                    initializeAssistant();
                } else {
                    if (assistantContainer) {
                        assistantContainer.remove();
                        assistantContainer = null;
                    }
                    if (voiceRecognition && isListening) {
                        voiceRecognition.stop();
                    }
                }
                break;
        }
    });

    // Add keyboard shortcuts for quick access
    document.addEventListener('keydown', (e) => {
        // Alt + A to toggle assistant visibility
        if (e.altKey && e.key === 'a') {
            e.preventDefault();
            console.log('AI Interview Assistant: Alt+A pressed');
            if (assistantContainer) {
                if (assistantContainer.style.display === 'none') {
                    assistantContainer.style.display = 'block';
                    console.log('AI Interview Assistant: Showing assistant');
                } else {
                    assistantContainer.style.display = 'none';
                    console.log('AI Interview Assistant: Hiding assistant');
                }
            } else {
                console.log('AI Interview Assistant: Creating new assistant');
                initializeAssistant();
            }
        }
        
        // Ctrl + Shift + A as alternative shortcut
        if (e.ctrlKey && e.shiftKey && e.key === 'A') {
            e.preventDefault();
            console.log('AI Interview Assistant: Ctrl+Shift+A pressed');
            if (assistantContainer) {
                assistantContainer.style.display = 'block';
            } else {
                initializeAssistant();
            }
        }
    });

    // Initialize when page loads
    function initializeWhenReady() {
        console.log('AI Interview Assistant: Initializing...');
        checkExtensionStatus().then(enabled => {
            console.log('AI Interview Assistant: Extension enabled:', enabled);
            if (enabled) {
                initializeAssistant();
            }
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializeWhenReady);
    } else {
        // Page already loaded, initialize immediately
        setTimeout(initializeWhenReady, 1000); // Small delay to ensure page is fully loaded
    }

    // Also try to initialize after a longer delay as backup
    setTimeout(initializeWhenReady, 3000);

    // Monitor for changes
    const observer = new MutationObserver(() => {
        if (assistantContainer) {
            checkForScreenSharing();
        }
    });
    observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true
    });

    // Periodic check as backup
    setInterval(() => {
        if (assistantContainer) {
            checkForScreenSharing();
        }
    }, 2000);
})();
