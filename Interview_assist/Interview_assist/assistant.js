// AI Interview Assistant - Main Logic
class AIInterviewAssistant {
    constructor() {
        this.isVisible = true;
        this.isTransparent = false;
        this.isMinimized = false;
        this.isMuted = false;
        this.isScreenSharing = false;
        this.aiApiKey = null;
        this.currentQuestion = '';
        this.resumeData = null;
        this.manualScreenShare = false;
        this.ocrApiKey = null;
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        this.detectScreenSharing();
        this.loadSettings();
        this.setupKeyboardShortcuts();
        this.startScreenShareMonitoring();
        this.setupVoiceHandling();
        this.setupFocusBlurHandlers();
    }

    setupEventListeners() {
        // Control buttons
        document.getElementById('screenshot-btn').addEventListener('click', () => this.takeScreenshot());
        document.getElementById('solve-btn').addEventListener('click', () => this.solveCurrentQuestion());
        document.getElementById('clear-btn').addEventListener('click', () => this.clearSuggestions());
        document.getElementById('mute-btn').addEventListener('click', () => this.toggleMute());
        document.getElementById('scroll-btn').addEventListener('click', () => this.scrollToTop());
        const copyBtn = document.getElementById('copy-btn');
        if (copyBtn) copyBtn.addEventListener('click', () => this.copyLastResponse());
        const enlargeBtn = document.getElementById('enlarge-btn');
        if (enlargeBtn) enlargeBtn.addEventListener('click', () => this.toggleLargeText());
        document.getElementById('transparency-btn').addEventListener('click', () => this.toggleTransparency());
        document.getElementById('hide-btn').addEventListener('click', () => this.toggleVisibility());
        document.getElementById('quit-btn').addEventListener('click', () => this.quit());

        // OCR controls
        const ocrBtn = document.getElementById('ocr-btn');
        if (ocrBtn) {
            ocrBtn.addEventListener('click', () => this.triggerOCRFilePicker());
        }
        const ocrUploadBtn = document.getElementById('ocr-upload-btn');
        if (ocrUploadBtn) {
            ocrUploadBtn.addEventListener('click', () => this.triggerOCRFilePicker());
        }
        const ocrInput = document.getElementById('ocr-upload');
        if (ocrInput) {
            ocrInput.addEventListener('change', (e) => {
                if (e.target.files && e.target.files[0]) {
                    this.runOCRFromFile(e.target.files[0]);
                    e.target.value = '';
                }
            });
        }
        // Paste image from clipboard
        document.addEventListener('paste', (e) => {
            if (!e.clipboardData) return;
            const items = e.clipboardData.items;
            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                if (item.type && item.type.indexOf('image') === 0) {
                    const blob = item.getAsFile();
                    if (blob) {
                        this.runOCRFromBlob(blob);
                        e.preventDefault();
                        break;
                    }
                }
            }
        });

        // AI interaction
        document.getElementById('ask-btn').addEventListener('click', () => this.askAI());
        document.getElementById('question-input').addEventListener('keypress', (e) => {
            if (e.key === 'Enter' && e.ctrlKey) {
                this.askAI();
            }
        });

        // Auto-resize textarea
        document.getElementById('question-input').addEventListener('input', (e) => {
            e.target.style.height = 'auto';
            e.target.style.height = e.target.scrollHeight + 'px';
        });

        // Voice toggle button
        const voiceBtn = document.createElement('button');
        voiceBtn.id = 'voice-btn';
        voiceBtn.innerHTML = '🎤';
        voiceBtn.title = 'Toggle Voice Recognition: Ctrl+V';
        voiceBtn.style.cssText = `
            background: rgba(255, 255, 255, 0.2);
            border: none;
            color: white;
            padding: 6px 8px;
            border-radius: 6px;
            cursor: pointer;
            font-size: 12px;
            transition: all 0.2s ease;
            min-width: 30px;
            height: 30px;
            display: flex;
            align-items: center;
            justify-content: center;
        `;
        voiceBtn.addEventListener('click', () => this.toggleVoice());
        document.querySelector('.controls').appendChild(voiceBtn);

        // Resume upload functionality
        document.getElementById('upload-btn').addEventListener('click', () => {
            document.getElementById('resume-upload').click();
        });

        document.getElementById('resume-upload').addEventListener('change', (e) => {
            this.handleResumeUpload(e.target.files[0]);
        });

        // Manual screen share toggle
        document.getElementById('screen-share-btn').addEventListener('click', () => {
            this.toggleManualScreenShare();
        });
    }

    setupFocusBlurHandlers() {
        const overlay = document.getElementById('ai-assistant');
        window.addEventListener('blur', () => {
            if (overlay) overlay.classList.add('blur-on-blur');
        });
        window.addEventListener('focus', () => {
            if (overlay) overlay.classList.remove('blur-on-blur');
        });
    }

    setupKeyboardShortcuts() {
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey) {
                switch(e.key) {
                    case 's':
                        e.preventDefault();
                        this.takeScreenshot();
                        break;
                    case 'e':
                        e.preventDefault();
                        this.solveCurrentQuestion();
                        break;
                    case 'c':
                        e.preventDefault();
                        this.clearSuggestions();
                        break;
                    case 'l':
                        e.preventDefault();
                        this.toggleMute();
                        break;
                    case 'f':
                        e.preventDefault();
                        this.scrollToTop();
                        break;
                    case '/':
                        e.preventDefault();
                        this.toggleTransparency();
                        break;
                    case 'h':
                        e.preventDefault();
                        this.toggleVisibility();
                        break;
                    case 'q':
                        e.preventDefault();
                        this.quit();
                        break;
                    case 'v':
                        e.preventDefault();
                        this.toggleVoice();
                        break;
                    case 'o':
                        e.preventDefault();
                        this.triggerOCRFilePicker();
                        break;
                    case 'C':
                        if (e.shiftKey) {
                            e.preventDefault();
                            this.copyLastResponse();
                        }
                        break;
                }
            }
            
            if (e.ctrlKey && e.shiftKey) {
                switch(e.key) {
                    case 'S':
                        e.preventDefault();
                        this.toggleManualScreenShare();
                        break;
                }
            }
        });
    }

    async loadSettings() {
        try {
            const result = await chrome.storage.sync.get(['aiApiKey', 'ocrApiKey', 'assistantSettings']);
            this.aiApiKey = result.aiApiKey;
            this.ocrApiKey = result.ocrApiKey;
            
            if (result.assistantSettings) {
                const settings = result.assistantSettings;
                this.isVisible = settings.isVisible !== false;
                this.isTransparent = settings.isTransparent || false;
                this.isMinimized = settings.isMinimized || false;
                this.isMuted = settings.isMuted || false;
                
                this.updateUI();
            }
        } catch (error) {
            console.log('Settings not available in this context');
        }
    }

    async saveSettings() {
        try {
            await chrome.storage.sync.set({
                assistantSettings: {
                    isVisible: this.isVisible,
                    isTransparent: this.isTransparent,
                    isMinimized: this.isMinimized,
                    isMuted: this.isMuted
                }
            });
        } catch (error) {
            console.log('Settings not available in this context');
        }
    }

    detectScreenSharing() {
        // Monitor for screen sharing indicators
        const checkScreenShare = () => {
            const screenShareIndicators = [
                '[data-is-muted="false"][aria-label*="screen"]',
                '[aria-label*="screen share"]',
                '[aria-label*="presenting"]',
                '.screen-share-indicator',
                '[data-testid*="screen"]'
            ];

            let isSharing = false;
            screenShareIndicators.forEach(selector => {
                if (document.querySelector(selector)) {
                    isSharing = true;
                }
            });

            // Check for common screen sharing text patterns
            const screenShareText = document.body.innerText.toLowerCase();
            const screenShareKeywords = [
                'screen sharing', 'presenting', 'sharing screen',
                'screen share', 'you are presenting'
            ];

            if (screenShareKeywords.some(keyword => screenShareText.includes(keyword))) {
                isSharing = true;
            }

            this.updateScreenShareStatus(isSharing);
        };

        // Initial check
        checkScreenShare();

        // Monitor for changes
        const observer = new MutationObserver(checkScreenShare);
        observer.observe(document.body, {
            childList: true,
            subtree: true,
            characterData: true
        });

        // Periodic check as backup
        setInterval(checkScreenShare, 2000);
    }

    updateScreenShareStatus(isSharing) {
        if (this.isScreenSharing !== isSharing) {
            this.isScreenSharing = isSharing;
            const statusElement = document.getElementById('screen-share-status');
            const overlay = document.getElementById('ai-assistant');
            
            if (isSharing) {
                statusElement.innerHTML = '<span class="status-dot warning"></span><span>Screen Sharing Detected!</span>';
                overlay.classList.add('screen-share-warning');
                
                // Auto-hide when screen sharing
                if (this.isVisible) {
                    this.toggleVisibility();
                }
            } else {
                statusElement.innerHTML = '<span class="status-dot active"></span><span>Screen Share Safe</span>';
                overlay.classList.remove('screen-share-warning');
            }
        }
    }

    startScreenShareMonitoring() {
        // Monitor for screen sharing API calls
        const originalGetDisplayMedia = navigator.mediaDevices?.getDisplayMedia;
        if (originalGetDisplayMedia) {
            navigator.mediaDevices.getDisplayMedia = async (...args) => {
                const stream = await originalGetDisplayMedia.apply(navigator.mediaDevices, args);
                this.updateScreenShareStatus(true);
                
                // Monitor when screen sharing stops
                stream.getVideoTracks().forEach(track => {
                    track.addEventListener('ended', () => {
                        this.updateScreenShareStatus(false);
                    });
                });
                
                return stream;
            };
        }
    }

    async askAI() {
        const question = document.getElementById('question-input').value.trim();
        if (!question) return;

        this.currentQuestion = question;
        const askBtn = document.getElementById('ask-btn');
        const suggestionsDiv = document.getElementById('ai-suggestions');

        askBtn.disabled = true;
        askBtn.textContent = 'Thinking...';

        try {
            const response = await this.getAIResponse(question);
            suggestionsDiv.innerHTML = `<p><strong>Question:</strong> ${question}</p><p><strong>AI Response:</strong> ${response}</p>`;
        } catch (error) {
            suggestionsDiv.innerHTML = `<p>Error: ${error.message}</p>`;
        } finally {
            askBtn.disabled = false;
            askBtn.textContent = 'Ask AI';
            document.getElementById('question-input').value = '';
        }
    }

    async getAIResponse(question) {
        // Use a free AI API - we'll use Hugging Face's free inference API
        const apiUrl = 'https://api-inference.huggingface.co/models/microsoft/DialoGPT-medium';
        
        // Prepare context with resume data if available
        let context = 'Interview context: You are helping someone during a technical interview.';
        if (this.resumeData) {
            context += ` Here is their resume information: ${this.resumeData.substring(0, 500)}...`;
        }
        context += ` Question: ${question}`;
        
        try {
            const response = await fetch(apiUrl, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    inputs: context,
                    parameters: {
                        max_length: 300,
                        temperature: 0.7
                    }
                })
            });

            if (!response.ok) {
                throw new Error(`API Error: ${response.status}`);
            }

            const data = await response.json();
            
            if (data.error) {
                throw new Error(data.error);
            }

            return data[0]?.generated_text || 'Sorry, I could not generate a response.';
        } catch (error) {
            // Fallback to a simple response system
            return this.getFallbackResponse(question);
        }
    }

    getFallbackResponse(question) {
        const lowerQuestion = question.toLowerCase();
        
        // Resume-based questions
        if (this.resumeData && (lowerQuestion.includes('resume') || lowerQuestion.includes('experience') || 
            lowerQuestion.includes('project') || lowerQuestion.includes('work') || 
            lowerQuestion.includes('background') || lowerQuestion.includes('skills'))) {
            return this.getResumeBasedResponse(question);
        }
        
        // Algorithm and Data Structure questions
        if (lowerQuestion.includes('algorithm') || lowerQuestion.includes('data structure')) {
            return `For algorithm questions:
1) Understand the problem clearly - ask clarifying questions
2) Think of examples and edge cases
3) Consider time and space complexity
4) Explain your approach step by step
5) Code the solution with proper variable names
6) Test with examples and edge cases

Common patterns: Two pointers, sliding window, hash maps, binary search, DFS/BFS, dynamic programming.`;
        }
        
        // System Design questions
        if (lowerQuestion.includes('system design')) {
            return `For system design questions:
1) Clarify requirements and constraints (scale, features, users)
2) Estimate scale (QPS, storage, bandwidth)
3) Design core components (APIs, databases, caching)
4) Consider scalability (load balancing, sharding, CDN)
5) Discuss trade-offs (consistency vs availability)
6) Address potential bottlenecks and monitoring

Start with high-level architecture, then dive into specific components.`;
        }
        
        // Behavioral questions
        if (lowerQuestion.includes('behavioral') || lowerQuestion.includes('experience')) {
            return `Use the STAR method for behavioral questions:
Situation: Set the context
Task: What you needed to accomplish
Action: What you did (be specific)
Result: What happened (quantify if possible)

Prepare examples for: leadership, conflict resolution, failure, success, teamwork, challenges.`;
        }
        
        // Coding questions
        if (lowerQuestion.includes('coding') || lowerQuestion.includes('programming')) {
            return `For coding interviews:
1) Read the problem carefully and ask clarifying questions
2) Think out loud - explain your thought process
3) Start with a brute force solution
4) Optimize step by step
5) Write clean, readable code
6) Test with examples and edge cases

Common topics: Arrays, strings, linked lists, trees, graphs, sorting, searching, dynamic programming.`;
        }
        
        // Specific coding problems
        if (lowerQuestion.includes('two sum') || lowerQuestion.includes('2sum')) {
            return `Two Sum Problem:
Approach 1: Brute Force O(n²)
- Nested loops to check all pairs

Approach 2: Hash Map O(n)
- Use hash map to store complements
- For each number, check if complement exists

Code (Python):
def twoSum(nums, target):
    seen = {}
    for i, num in enumerate(nums):
        complement = target - num
        if complement in seen:
            return [seen[complement], i]
        seen[num] = i
    return []`;
        }
        
        if (lowerQuestion.includes('reverse') && lowerQuestion.includes('string')) {
            return `Reverse String Problem:
Approach 1: Two Pointers O(n)
- Use two pointers from start and end
- Swap characters and move pointers inward

Code (Python):
def reverseString(s):
    left, right = 0, len(s) - 1
    while left < right:
        s[left], s[right] = s[right], s[left]
        left += 1
        right -= 1
    return s`;
        }
        
        if (lowerQuestion.includes('palindrome')) {
            return `Palindrome Problem:
Approach 1: Two Pointers O(n)
- Compare characters from both ends
- Skip non-alphanumeric characters

Approach 2: Reverse and Compare O(n)
- Reverse the string and compare

Code (Python):
def isPalindrome(s):
    left, right = 0, len(s) - 1
    while left < right:
        if not s[left].isalnum():
            left += 1
        elif not s[right].isalnum():
            right -= 1
        elif s[left].lower() != s[right].lower():
            return False
        else:
            left += 1
            right -= 1
    return True`;
        }
        
        if (lowerQuestion.includes('binary search')) {
            return `Binary Search Pattern:
- Works on sorted arrays
- Time: O(log n), Space: O(1)
- Use left and right pointers
- Calculate mid and compare with target

Code (Python):
def binarySearch(nums, target):
    left, right = 0, len(nums) - 1
    while left <= right:
        mid = (left + right) // 2
        if nums[mid] == target:
            return mid
        elif nums[mid] < target:
            left = mid + 1
        else:
            right = mid - 1
    return -1`;
        }
        
        if (lowerQuestion.includes('linked list')) {
            return `Linked List Common Patterns:
1) Two Pointers (fast/slow for cycle detection)
2) Reverse linked list
3) Merge two sorted lists
4) Find middle node
5) Remove duplicates

Example - Reverse Linked List:
def reverseList(head):
    prev = None
    current = head
    while current:
        next_temp = current.next
        current.next = prev
        prev = current
        current = next_temp
    return prev`;
        }
        
        if (lowerQuestion.includes('tree') || lowerQuestion.includes('binary tree')) {
            return `Binary Tree Traversals:
1) Inorder: Left -> Root -> Right
2) Preorder: Root -> Left -> Right  
3) Postorder: Left -> Right -> Root
4) Level order: BFS using queue

Common problems:
- Maximum depth
- Path sum
- Symmetric tree
- Lowest common ancestor

Example - Inorder Traversal:
def inorderTraversal(root):
    result = []
    def helper(node):
        if node:
            helper(node.left)
            result.append(node.val)
            helper(node.right)
    helper(root)
    return result`;
        }
        
        if (lowerQuestion.includes('dynamic programming') || lowerQuestion.includes('dp')) {
            return `Dynamic Programming Pattern:
1) Identify overlapping subproblems
2) Define state and recurrence relation
3) Choose bottom-up or top-down approach
4) Handle base cases

Common DP problems:
- Fibonacci numbers
- Climbing stairs
- House robber
- Coin change
- Longest common subsequence

Example - Fibonacci:
def fibonacci(n):
    if n <= 1:
        return n
    dp = [0] * (n + 1)
    dp[1] = 1
    for i in range(2, n + 1):
        dp[i] = dp[i-1] + dp[i-2]
    return dp[n]`;
        }
        
        return 'I understand you need help with your interview. Could you be more specific about the type of question or topic you\'re facing? I can help with algorithms, data structures, system design, behavioral questions, and coding problems.';
    }

    getResumeBasedResponse(question) {
        const lowerQuestion = question.toLowerCase();
        const resumeText = this.resumeData.toLowerCase();
        
        // Extract key information from resume
        const skills = this.extractSkills(resumeText);
        const experience = this.extractExperience(resumeText);
        const projects = this.extractProjects(resumeText);
        const education = this.extractEducation(resumeText);
        
        if (lowerQuestion.includes('tell me about yourself') || lowerQuestion.includes('introduce yourself')) {
            return `Based on your resume, here's how you can introduce yourself:

${this.generateSelfIntroduction(skills, experience, projects)}

Key points to mention:
- Your relevant experience and skills
- Specific projects that demonstrate your abilities
- What makes you unique for this role
- Your career goals and interests`;
        }
        
        if (lowerQuestion.includes('experience') || lowerQuestion.includes('work')) {
            return `Based on your resume, here's how to discuss your experience:

${this.generateExperienceResponse(experience)}

Tips for discussing experience:
- Use the STAR method (Situation, Task, Action, Result)
- Quantify your achievements with numbers
- Connect your experience to the job requirements
- Be specific about technologies and tools used`;
        }
        
        if (lowerQuestion.includes('project') || lowerQuestion.includes('portfolio')) {
            return `Based on your resume, here's how to discuss your projects:

${this.generateProjectResponse(projects)}

Project discussion tips:
- Explain the problem you solved
- Describe your approach and technologies used
- Highlight challenges and how you overcame them
- Discuss the impact and results
- Be ready to dive deep into technical details`;
        }
        
        if (lowerQuestion.includes('skill') || lowerQuestion.includes('technology')) {
            return `Based on your resume, here are your key skills:

${this.generateSkillsResponse(skills)}

Skills discussion tips:
- Be honest about your proficiency level
- Provide examples of how you've used each skill
- Mention any certifications or courses
- Show willingness to learn new technologies
- Connect skills to job requirements`;
        }
        
        return `Based on your resume, I can help you answer questions about:
- Your experience and background
- Specific projects you've worked on
- Your technical skills and technologies
- How to present yourself professionally

Please ask a more specific question about your resume or experience.`;
    }

    extractSkills(resumeText) {
        const commonSkills = [
            'javascript', 'python', 'java', 'react', 'node.js', 'sql', 'mongodb',
            'aws', 'docker', 'kubernetes', 'git', 'html', 'css', 'typescript',
            'angular', 'vue', 'express', 'django', 'flask', 'spring', 'mysql',
            'postgresql', 'redis', 'elasticsearch', 'kafka', 'microservices'
        ];
        
        return commonSkills.filter(skill => resumeText.includes(skill));
    }

    extractExperience(resumeText) {
        // Simple extraction - look for common experience patterns
        const experiencePatterns = [
            /(\d+)\+?\s*years?\s*of\s*experience/gi,
            /software\s*engineer/gi,
            /developer/gi,
            /senior/gi,
            /lead/gi,
            /manager/gi
        ];
        
        const experiences = [];
        experiencePatterns.forEach(pattern => {
            const matches = resumeText.match(pattern);
            if (matches) {
                experiences.push(...matches);
            }
        });
        
        return experiences;
    }

    extractProjects(resumeText) {
        const projectKeywords = ['project', 'application', 'system', 'platform', 'tool', 'website', 'app'];
        const projects = [];
        
        projectKeywords.forEach(keyword => {
            const regex = new RegExp(`\\b${keyword}[^.]*`, 'gi');
            const matches = resumeText.match(regex);
            if (matches) {
                projects.push(...matches.slice(0, 3)); // Limit to 3 projects
            }
        });
        
        return projects;
    }

    extractEducation(resumeText) {
        const educationKeywords = ['university', 'college', 'degree', 'bachelor', 'master', 'phd', 'certification'];
        const education = [];
        
        educationKeywords.forEach(keyword => {
            if (resumeText.includes(keyword)) {
                education.push(keyword);
            }
        });
        
        return education;
    }

    generateSelfIntroduction(skills, experience, projects) {
        return `"I'm a software engineer with experience in ${skills.slice(0, 3).join(', ')}. 
        I've worked on projects involving ${projects.slice(0, 2).join(' and ')} and have a strong background in 
        ${experience.length > 0 ? experience[0] : 'software development'}. I'm passionate about 
        creating efficient solutions and continuously learning new technologies."`;
    }

    generateExperienceResponse(experience) {
        if (experience.length === 0) {
            return "Focus on your projects, internships, or relevant coursework instead of work experience.";
        }
        
        return `Your experience includes: ${experience.slice(0, 3).join(', ')}. 
        When discussing experience, be specific about your contributions and achievements.`;
    }

    generateProjectResponse(projects) {
        if (projects.length === 0) {
            return "Consider highlighting any personal projects, coursework, or open-source contributions.";
        }
        
        return `Your key projects include: ${projects.slice(0, 3).join(', ')}. 
        Be ready to explain the technical challenges and solutions for each project.`;
    }

    generateSkillsResponse(skills) {
        if (skills.length === 0) {
            return "Make sure to highlight your technical skills clearly in your resume.";
        }
        
        return `Technical Skills: ${skills.slice(0, 5).join(', ')}. 
        Be prepared to discuss your proficiency level and provide examples of usage.`;
    }

    takeScreenshot() {
        // This would require additional permissions and implementation
        console.log('Screenshot functionality would be implemented here');
        this.showNotification('Screenshot feature requires additional setup');
    }

    solveCurrentQuestion() {
        if (this.currentQuestion) {
            this.askAI();
        } else {
            this.showNotification('No current question to solve');
        }
    }

    clearSuggestions() {
        document.getElementById('ai-suggestions').innerHTML = '<p>AI Assistant Ready! Ask me anything about your interview.</p>';
        document.getElementById('question-input').value = '';
        this.currentQuestion = '';
    }

    toggleMute() {
        this.isMuted = !this.isMuted;
        const muteBtn = document.getElementById('mute-btn');
        muteBtn.textContent = this.isMuted ? '🔊' : '🔇';
        muteBtn.title = this.isMuted ? 'Unmute: Ctrl+L' : 'Mute: Ctrl+L';
        
        if (this.isMuted) {
            this.showNotification('AI Assistant muted');
        } else {
            this.showNotification('AI Assistant unmuted');
        }
        
        this.saveSettings();
    }

    scrollToTop() {
        document.getElementById('ai-suggestions').scrollTop = 0;
    }

    toggleTransparency() {
        this.isTransparent = !this.isTransparent;
        const overlay = document.getElementById('ai-assistant');
        const transparencyBtn = document.getElementById('transparency-btn');
        
        if (this.isTransparent) {
            overlay.classList.add('transparent');
            transparencyBtn.textContent = '👁️';
            transparencyBtn.title = 'Make Opaque: Ctrl+/';
        } else {
            overlay.classList.remove('transparent');
            transparencyBtn.textContent = '👁️';
            transparencyBtn.title = 'Make Transparent: Ctrl+/';
        }
        
        this.saveSettings();
    }

    toggleVisibility() {
        this.isVisible = !this.isVisible;
        const overlay = document.getElementById('ai-assistant');
        const hideBtn = document.getElementById('hide-btn');
        
        if (this.isVisible) {
            overlay.classList.remove('hidden');
            hideBtn.textContent = '👁️‍🗨️';
            hideBtn.title = 'Hide: Ctrl+H';
        } else {
            overlay.classList.add('hidden');
            hideBtn.textContent = '👁️';
            hideBtn.title = 'Show: Ctrl+H';
        }
        
        this.saveSettings();
    }

    quit() {
        if (confirm('Are you sure you want to quit the AI Assistant?')) {
            document.getElementById('ai-assistant').remove();
        }
    }

    updateUI() {
        const overlay = document.getElementById('ai-assistant');
        const hideBtn = document.getElementById('hide-btn');
        const transparencyBtn = document.getElementById('transparency-btn');
        const muteBtn = document.getElementById('mute-btn');

        // Update visibility
        if (!this.isVisible) {
            overlay.classList.add('hidden');
            hideBtn.textContent = '👁️';
            hideBtn.title = 'Show: Ctrl+H';
        }

        // Update transparency
        if (this.isTransparent) {
            overlay.classList.add('transparent');
            transparencyBtn.textContent = '👁️';
            transparencyBtn.title = 'Make Opaque: Ctrl+/';
        }

        // Update mute status
        muteBtn.textContent = this.isMuted ? '🔊' : '🔇';
        muteBtn.title = this.isMuted ? 'Unmute: Ctrl+L' : 'Mute: Ctrl+L';
    }

    setupVoiceHandling() {
        // Listen for voice input from content script
        window.addEventListener('message', (event) => {
            if (event.data.type === 'voiceInput') {
                this.handleVoiceInput(event.data.transcript);
            } else if (event.data.type === 'voiceResponse') {
                this.displayVoiceResponse(event.data.response);
            } else if (event.data.type === 'screenShareStatus') {
                this.updateScreenShareStatus(event.data.isSharing);
            } else if (event.data.type === 'manualScreenShare') {
                this.handleManualScreenShareMessage(event.data.isManual);
            }
        });
    }

    handleVoiceInput(transcript) {
        // Display the voice input
        const suggestionsDiv = document.getElementById('ai-suggestions');
        suggestionsDiv.innerHTML = `<p><strong>Voice Input:</strong> ${transcript}</p><p>Processing with AI...</p>`;
        
        // Set the current question
        this.currentQuestion = transcript;
        
        // Auto-ask AI if enabled
        this.askAI();
    }

    displayVoiceResponse(response) {
        const suggestionsDiv = document.getElementById('ai-suggestions');
        suggestionsDiv.innerHTML = `<p><strong>Voice Response:</strong> ${response}</p>`;
    }

    toggleVoice() {
        // In standalone window mode there is no content-script parent; guard postMessage
        try {
            if (window.parent && window.parent !== window) {
                window.parent.postMessage({ action: 'toggleVoice' }, '*');
            }
        } catch (_) {}
        
        const voiceBtn = document.getElementById('voice-btn');
        if (voiceBtn) {
            voiceBtn.style.background = voiceBtn.style.background === 'rgba(34, 197, 94, 0.8)' ? 
                'rgba(255, 255, 255, 0.2)' : 'rgba(34, 197, 94, 0.8)';
        }
    }

    handleResumeUpload(file) {
        if (!file) return;

        const statusDiv = document.getElementById('resume-status');
        
        if (file.type === 'text/plain') {
            const reader = new FileReader();
            reader.onload = (e) => {
                this.resumeData = e.target.result;
                statusDiv.textContent = `Resume uploaded: ${file.name}`;
                statusDiv.className = 'resume-status uploaded';
                this.showNotification('Resume uploaded successfully!');
            };
            reader.readAsText(file);
        } else if (file.type === 'application/pdf') {
            // For PDF files, we'll extract text using a simple approach
            statusDiv.textContent = 'PDF upload detected. Please copy and paste your resume text for better analysis.';
            statusDiv.className = 'resume-status error';
            this.showNotification('PDF detected. Please paste your resume text for better analysis.');
        } else {
            statusDiv.textContent = 'Please upload a .txt or .pdf file';
            statusDiv.className = 'resume-status error';
        }
    }

    toggleManualScreenShare() {
        this.manualScreenShare = !this.manualScreenShare;
        const screenShareBtn = document.getElementById('screen-share-btn');
        const statusDiv = document.getElementById('screen-share-status');
        
        if (this.manualScreenShare) {
            screenShareBtn.classList.add('active');
            screenShareBtn.title = 'Screen Share Mode ON - Click to turn off';
            statusDiv.innerHTML = '<span class="status-dot warning"></span><span>Manual Screen Share Mode</span>';
            this.showNotification('Manual screen share mode activated - Assistant will hide');
            
            // Send message to content script if embedded
            try {
                if (window.parent && window.parent !== window) {
                    window.parent.postMessage({ 
                        action: 'toggleManualScreenShare', 
                        isManual: true 
                    }, '*');
                }
            } catch (_) {}
        } else {
            screenShareBtn.classList.remove('active');
            screenShareBtn.title = 'Manual Screen Share Toggle: Ctrl+Shift+S';
            statusDiv.innerHTML = '<span class="status-dot active"></span><span>Screen Share Safe</span>';
            this.showNotification('Manual screen share mode deactivated');
            
            // Send message to content script if embedded
            try {
                if (window.parent && window.parent !== window) {
                    window.parent.postMessage({ 
                        action: 'toggleManualScreenShare', 
                        isManual: false 
                    }, '*');
                }
            } catch (_) {}
        }
    }

    handleManualScreenShareMessage(isManual) {
        this.manualScreenShare = isManual;
        const screenShareBtn = document.getElementById('screen-share-btn');
        const statusDiv = document.getElementById('screen-share-status');
        
        if (isManual) {
            screenShareBtn.classList.add('active');
            statusDiv.innerHTML = '<span class="status-dot warning"></span><span>Manual Screen Share Mode</span>';
        } else {
            screenShareBtn.classList.remove('active');
            statusDiv.innerHTML = '<span class="status-dot active"></span><span>Screen Share Safe</span>';
        }
    }

    showNotification(message) {
        // Create a temporary notification
        const notification = document.createElement('div');
        notification.style.cssText = `
            position: fixed;
            top: 10px;
            left: 50%;
            transform: translateX(-50%);
            background: rgba(0, 0, 0, 0.8);
            color: white;
            padding: 10px 20px;
            border-radius: 6px;
            z-index: 10001;
            font-size: 14px;
        `;
        notification.textContent = message;
        document.body.appendChild(notification);

        setTimeout(() => {
            notification.remove();
        }, 3000);
    }

    triggerOCRFilePicker() {
        const input = document.getElementById('ocr-upload');
        if (input) input.click();
    }

    async runOCRFromFile(file) {
        if (!file || !file.type.startsWith('image/')) {
            this.updateOCRStatus('Please select an image file', true);
            return;
        }
        const blob = file;
        await this.runOCRFromBlob(blob, file.name);
    }

    async runOCRFromBlob(blob, fileName = 'clipboard.png') {
        try {
            this.updateOCRStatus('Running OCR...', false);
            const form = new FormData();
            if (this.ocrApiKey) {
                form.append('apikey', this.ocrApiKey);
            }
            form.append('language', 'eng');
            form.append('isOverlayRequired', 'false');
            form.append('scale', 'true');
            form.append('OCREngine', '2');
            form.append('file', blob, fileName);

            const resp = await fetch('https://api.ocr.space/parse/image', {
                method: 'POST',
                body: form
            });
            if (!resp.ok) {
                throw new Error('OCR API error: ' + resp.status);
            }
            const data = await resp.json();
            if (data.IsErroredOnProcessing) {
                throw new Error(data.ErrorMessage || 'OCR failed');
            }
            const text = (data.ParsedResults && data.ParsedResults[0] && data.ParsedResults[0].ParsedText) || '';
            if (!text.trim()) {
                this.updateOCRStatus('No text detected in image', true);
                return;
            }
            this.displayOCRText(text);
            this.updateOCRStatus('OCR complete', false);
        } catch (err) {
            this.updateOCRStatus('OCR error: ' + (err.message || String(err)), true);
        }
    }

    displayOCRText(text) {
        const suggestionsDiv = document.getElementById('ai-suggestions');
        const escaped = text.replace(/</g, '&lt;').replace(/>/g, '&gt;');
        suggestionsDiv.innerHTML = `<p><strong>OCR Text:</strong></p><pre style="white-space: pre-wrap; max-height: 240px; overflow: auto;">${escaped}</pre>`;
        // Put OCR text into the question box for quick follow-up
        const input = document.getElementById('question-input');
        input.value = (input.value ? input.value + '\n' : '') + escaped;
        this.currentQuestion = escaped;
        this.lastAnswer = escaped;
    }

    updateOCRStatus(message, isError) {
        const status = document.getElementById('ocr-status');
        if (!status) return;
        status.textContent = message;
        status.className = 'resume-status' + (isError ? ' error' : ' uploaded');
    }

    copyLastResponse() {
        const suggestionsDiv = document.getElementById('ai-suggestions');
        const text = suggestionsDiv ? (suggestionsDiv.innerText || '') : '';
        if (!text.trim()) {
            this.showNotification('Nothing to copy');
            return;
        }
        navigator.clipboard.writeText(text).then(() => {
            this.showNotification('Copied to clipboard');
        }).catch(() => this.showNotification('Copy failed'));
    }

    toggleLargeText() {
        const overlay = document.getElementById('ai-assistant');
        if (overlay) overlay.classList.toggle('large-text');
    }
}

// Initialize the assistant when the page loads
document.addEventListener('DOMContentLoaded', () => {
    new AIInterviewAssistant();
});
