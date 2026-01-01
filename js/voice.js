/**
 * Voice Assistant Module
 * Uses Web Speech API for voice commands and text-to-speech
 */

class VoiceAssistant {
    constructor() {
        this.recognition = null;
        this.synthesis = window.speechSynthesis;
        this.isListening = false;
        this.isSupported = false;

        // Callbacks
        this.onCommand = null;
        this.onStatusChange = null;

        // AI Configuration (Hugging Face)
        this.hfKey = window.HF_KEY || ""; // Should be provided in index.html or global scope
        this.hfModel = "facebook/bart-large-mnli"; // Zero-shot classification model
        this.aiThreshold = 0.6; // Minimum confidence score for AI matching

        // Command patterns
        this.commands = {
            'explain solar': { action: 'explain', model: 'solar' },
            'explain heart': { action: 'explain', model: 'heart' },
            'explain eye': { action: 'explain', model: 'eye' },
            'explain reflection': { action: 'explain', model: 'reflection' },
            'explain model': { action: 'explain', model: 'current' },
            'rotate': { action: 'rotate' },
            'rotate model': { action: 'rotate' },
            'clear board': { action: 'clear' },
            'clear canvas': { action: 'clear' },
            'clear': { action: 'clear' },
            'zoom in': { action: 'zoom', direction: 'in' },
            'zoom out': { action: 'zoom', direction: 'out' },
            'stop': { action: 'stop' },
            'stop listening': { action: 'stopListening' },
            'undo': { action: 'undo' },
            'redo': { action: 'redo' },
            'save': { action: 'save' },
            'save image': { action: 'save' },
            'solar system': { action: 'loadModel', model: 'solar' },
            'show heart': { action: 'loadModel', model: 'heart' },
            'show eye': { action: 'loadModel', model: 'eye' },
            'hide model': { action: 'loadModel', model: 'none' },
            'no model': { action: 'loadModel', model: 'none' },
            // Color commands
            'red': { action: 'color', color: '#ef4444' },
            'color red': { action: 'color', color: '#ef4444' },
            'change to red': { action: 'color', color: '#ef4444' },
            'green': { action: 'color', color: '#22c55e' },
            'color green': { action: 'color', color: '#22c55e' },
            'change to green': { action: 'color', color: '#22c55e' },
            'blue': { action: 'color', color: '#3b82f6' },
            'color blue': { action: 'color', color: '#3b82f6' },
            'change to blue': { action: 'color', color: '#3b82f6' },
            'yellow': { action: 'color', color: '#facc15' },
            'color yellow': { action: 'color', color: '#facc15' },
            'change to yellow': { action: 'color', color: '#facc15' },
            'black': { action: 'color', color: '#000000' },
            'color black': { action: 'color', color: '#000000' },
            'change to black': { action: 'color', color: '#000000' },
            'white': { action: 'color', color: '#ffffff' },
            'color white': { action: 'color', color: '#ffffff' },
            'change to white': { action: 'color', color: '#ffffff' },
            'pink': { action: 'color', color: '#ff00aa' },
            'color pink': { action: 'color', color: '#ff00aa' },
            'change to pink': { action: 'color', color: '#ff00aa' },
            'orange': { action: 'color', color: '#f97316' },
            'color orange': { action: 'color', color: '#f97316' },
            'change to orange': { action: 'color', color: '#f97316' },
            // Tool commands
            'pen': { action: 'tool', tool: 'pen' },
            'use pen': { action: 'tool', tool: 'pen' },
            'eraser': { action: 'tool', tool: 'eraser' },
            'use eraser': { action: 'tool', tool: 'eraser' },
            // Mode commands
            'light mode': { action: 'mode', theme: 'light' },
            'dark mode': { action: 'mode', theme: 'dark' },
            'white background': { action: 'mode', theme: 'light' },
            'black background': { action: 'mode', theme: 'dark' },
            // Shape commands
            'circle': { action: 'shape', shape: 'circle' },
            'draw circle': { action: 'shape', shape: 'circle' },
            'rectangle': { action: 'shape', shape: 'rectangle' },
            'draw rectangle': { action: 'shape', shape: 'rectangle' },
            'square': { action: 'shape', shape: 'square' },
            'draw square': { action: 'shape', shape: 'square' },
            'oval': { action: 'shape', shape: 'oval' },
            'draw oval': { action: 'shape', shape: 'oval' },
            'star': { action: 'shape', shape: 'star' },
            'draw star': { action: 'shape', shape: 'star' },
            'triangle': { action: 'shape', shape: 'triangle' },
            'draw triangle': { action: 'shape', shape: 'triangle' }
        };

        this.initialize();
    }

    initialize() {
        // Check for Web Speech API support
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

        if (!SpeechRecognition) {
            console.warn('Speech Recognition not supported');
            this.isSupported = false;
            return;
        }

        this.isSupported = true;
        this.recognition = new SpeechRecognition();

        // Configure recognition
        this.recognition.continuous = true;
        this.recognition.interimResults = false;
        this.recognition.lang = 'en-US';
        this.recognition.maxAlternatives = 3;

        // Event handlers
        this.recognition.onresult = (event) => this.handleResult(event);
        this.recognition.onerror = (event) => this.handleError(event);
        this.recognition.onend = () => this.handleEnd();
        this.recognition.onstart = () => {
            this.isListening = true;
            this.onStatusChange?.('Listening...');
        };
    }

    start() {
        if (!this.isSupported) {
            this.onStatusChange?.('Voice not supported');
            return false;
        }

        try {
            this.recognition.start();
            return true;
        } catch (error) {
            console.warn('Recognition start error:', error);
            return false;
        }
    }

    stop() {
        if (this.recognition && this.isListening) {
            this.recognition.stop();
            this.isListening = false;
            this.onStatusChange?.('Voice Off');
        }
    }

    toggle() {
        if (this.isListening) {
            this.stop();
        } else {
            this.start();
        }
        return this.isListening;
    }

    async handleResult(event) {
        const results = event.results;
        const lastResult = results[results.length - 1];

        if (lastResult.isFinal) {
            const transcript = lastResult[0].transcript.toLowerCase().trim();
            console.log('Voice transcript:', transcript);

            // 1. Try Simple Match first (fast)
            let command = this.matchCommand(transcript);

            // 2. If no simple match and HF Key available, try AI
            if (!command && this.hfKey) {
                this.onStatusChange?.('Processing...');
                command = await this.recognizeIntentAI(transcript);
            }

            if (command) {
                this.onCommand?.(command);
                this.onStatusChange?.(`"${transcript}"`);
            } else {
                this.onStatusChange?.('No command recognized');
            }
        }
    }

    async recognizeIntentAI(transcript) {
        if (!this.hfKey) return null;

        const API_URL = `https://api-inference.huggingface.co/models/${this.hfModel}`;
        // Map common synonyms to our command keys for better classification
        const candidateLabels = [
            "explain solar system", "explain human heart", "explain human eye", "explain light reflection",
            "rotate the model", "clear the whiteboard", "zoom in", "zoom out", "stop everything",
            "undo last action", "redo action", "save drawing as image",
            "show solar system", "show human heart", "show human eye", "hide 3d model",
            "change color to red", "change color to green", "change color to blue",
            "change color to yellow", "change color to black", "change color to white",
            "change color to pink", "change color to orange",
            "use pen tool", "use eraser tool",
            "switch to light mode", "switch to dark mode",
            "draw a circle", "draw a rectangle", "draw a square", "draw an oval", "draw a star", "draw a triangle"
        ];

        // Mapping labels back to command keys
        const labelMap = {
            "explain solar system": "explain solar",
            "explain human heart": "explain heart",
            "explain human eye": "explain eye",
            "explain light reflection": "explain reflection",
            "rotate the model": "rotate",
            "clear the whiteboard": "clear",
            "zoom in": "zoom in",
            "zoom out": "zoom out",
            "stop everything": "stop",
            "undo last action": "undo",
            "redo action": "redo",
            "save drawing as image": "save",
            "show solar system": "solar system",
            "show human heart": "show heart",
            "show human eye": "show eye",
            "hide 3d model": "hide model",
            "change color to red": "red",
            "change color to green": "green",
            "change color to blue": "blue",
            "change color to yellow": "yellow",
            "change color to black": "black",
            "change color to white": "white",
            "change color to pink": "pink",
            "change color to orange": "orange",
            "use pen tool": "pen",
            "use pen tool": "pen",
            "use eraser tool": "eraser",
            "switch to light mode": "light mode",
            "switch to dark mode": "dark mode",
            "draw a circle": "circle",
            "draw a rectangle": "rectangle",
            "draw a square": "square",
            "draw an oval": "oval",
            "draw a star": "star",
            "draw a triangle": "triangle"
        };

        try {
            const response = await fetch(API_URL, {
                headers: { Authorization: `Bearer ${this.hfKey}` },
                method: "POST",
                body: JSON.stringify({
                    inputs: transcript,
                    parameters: { candidate_labels: candidateLabels }
                }),
            });

            const result = await response.json();

            if (result.labels && result.scores && result.scores[0] > this.aiThreshold) {
                const bestLabel = result.labels[0];
                const commandKey = labelMap[bestLabel];
                console.log(`AI Intent: "${bestLabel}" (Score: ${result.scores[0].toFixed(2)})`);
                return this.commands[commandKey];
            }
        } catch (error) {
            console.error("AI Recognition Error:", error);
        }
        return null;
    }

    matchCommand(transcript) {
        // Direct match
        if (this.commands[transcript]) {
            return this.commands[transcript];
        }

        // Partial match
        for (const [phrase, command] of Object.entries(this.commands)) {
            if (transcript.includes(phrase)) {
                return command;
            }
        }

        return null;
    }

    handleError(event) {
        console.warn('Recognition error:', event.error);

        switch (event.error) {
            case 'no-speech':
                // Ignore, continue listening
                break;
            case 'audio-capture':
                this.onStatusChange?.('No microphone');
                break;
            case 'not-allowed':
                this.onStatusChange?.('Mic blocked');
                this.isListening = false;
                break;
            default:
                this.onStatusChange?.('Voice error');
        }
    }

    handleEnd() {
        // Restart if still supposed to be listening
        if (this.isListening) {
            try {
                this.recognition.start();
            } catch (e) {
                this.isListening = false;
                this.onStatusChange?.('Voice Off');
            }
        } else {
            this.onStatusChange?.('Voice Off');
        }
    }

    speak(text, onEnd = null) {
        if (!this.synthesis) return;

        // Cancel any current speech
        this.synthesis.cancel();

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = 1.0;
        utterance.pitch = 1.0;
        utterance.volume = 1.0;

        // Use a good voice if available
        const voices = this.synthesis.getVoices();
        const preferredVoice = voices.find(v =>
            v.lang.startsWith('en') && v.name.includes('Google')
        ) || voices.find(v => v.lang.startsWith('en'));

        if (preferredVoice) {
            utterance.voice = preferredVoice;
        }

        if (onEnd) {
            utterance.onend = onEnd;
        }

        this.synthesis.speak(utterance);
    }

    explainModel(modelData) {
        if (!modelData) return;

        let text = `${modelData.name}. ${modelData.description}`;

        // Add part descriptions
        if (modelData.parts) {
            const partNames = Object.keys(modelData.parts).slice(0, 3);
            if (partNames.length > 0) {
                text += ` Key parts include: `;
                partNames.forEach((part, i) => {
                    text += `${part}: ${modelData.parts[part]}`;
                    if (i < partNames.length - 1) text += '. ';
                });
            }
        }

        this.speak(text);
    }

    getIsListening() {
        return this.isListening;
    }

    getIsSupported() {
        return this.isSupported;
    }
}

export default VoiceAssistant;
