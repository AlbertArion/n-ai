# Process Demonstration Module

This module demonstrates the process of converting voice input to text using the Web Speech API and automatically saving the recognized text.

## Features

- Real-time speech recognition using Web Speech API
- Display of both final and interim recognition results
- Manual and automatic saving of recognized text
- Responsive UI design that works on desktop and mobile devices

## Files

- `index.html` - Main HTML file with UI elements
- `index.js` - JavaScript implementation for speech recognition and text handling
- `styles.css` - CSS styling for the module

## Usage

1. Open `index.html` in a modern browser (Chrome, Edge, Safari)
2. Click the "开始录音" button to start voice recognition
3. Speak into your microphone
4. The recognized text will appear in the text display area
5. Use "停止录音" to stop recording
6. Use "清空文本" to clear the text display
7. Enable "自动保存" to automatically save text every 10 seconds
8. Use "保存文本" to manually save the recognized text

## Browser Support

This module requires a browser that supports the Web Speech API:
- Google Chrome (Desktop and Android)
- Microsoft Edge
- Safari (limited support)

Firefox does not currently support the Web Speech API.