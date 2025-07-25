// Process Demonstration Module - Main JavaScript File

class ProcessDemo {
  constructor() {
    this.isRecording = false;
    this.recognition = null;
    this.finalTranscript = '';
    this.interimTranscript = '';
    
    this.initializeElements();
    this.initializeSpeechRecognition();
    this.bindEvents();
  }
  
  initializeElements() {
    this.startBtn = document.getElementById('startBtn');
    this.stopBtn = document.getElementById('stopBtn');
    this.clearBtn = document.getElementById('clearBtn');
    this.textDisplay = document.getElementById('textDisplay');
    this.statusText = document.getElementById('statusText');
    this.saveBtn = document.getElementById('saveBtn');
    this.autoSaveCheckbox = document.getElementById('autoSaveCheckbox');
  }
  
  initializeSpeechRecognition() {
    // Check for Web Speech API support
    if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      this.recognition = new SpeechRecognition();
      
      // Configure recognition settings
      this.recognition.continuous = true;
      this.recognition.interimResults = true;
      this.recognition.lang = 'zh-CN';
      
      // Event handlers
      this.recognition.onstart = () => {
        this.isRecording = true;
        this.updateStatus('正在录音，请说话...');
        this.toggleButtons();
      };
      
      this.recognition.onresult = (event) => {
        this.processRecognitionResults(event);
      };
      
      this.recognition.onerror = (event) => {
        console.error('Speech recognition error:', event.error);
        this.updateStatus(`识别错误: ${event.error}`);
        this.stopRecording();
      };
      
      this.recognition.onend = () => {
        this.isRecording = false;
        this.updateStatus('录音已停止');
        this.toggleButtons();
        
        // Auto-restart if still in recording mode
        if (this.isRecording) {
          this.startRecording();
        }
      };
    } else {
      this.updateStatus('您的浏览器不支持语音识别功能');
      this.startBtn.disabled = true;
      this.stopBtn.disabled = true;
    }
  }
  
  bindEvents() {
    this.startBtn.addEventListener('click', () => this.startRecording());
    this.stopBtn.addEventListener('click', () => this.stopRecording());
    this.clearBtn.addEventListener('click', () => this.clearText());
    this.saveBtn.addEventListener('click', () => this.saveText());
    this.autoSaveCheckbox.addEventListener('change', () => this.toggleAutoSave());
    
    // Auto-save every 10 seconds if enabled
    setInterval(() => {
      if (this.autoSaveCheckbox.checked) {
        this.saveText();
      }
    }, 10000);
  }
  
  startRecording() {
    if (!this.recognition) return;
    
    try {
      this.recognition.start();
    } catch (error) {
      console.error('Failed to start recording:', error);
      this.updateStatus('启动录音失败，请重试');
    }
  }
  
  stopRecording() {
    if (!this.recognition) return;
    
    this.recognition.stop();
    this.isRecording = false;
    this.toggleButtons();
  }
  
  clearText() {
    this.finalTranscript = '';
    this.interimTranscript = '';
    this.textDisplay.textContent = '';
    this.updateStatus('文本已清空');
  }
  
  processRecognitionResults(event) {
    let finalTranscript = '';
    let interimTranscript = '';
    
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        finalTranscript += transcript + ' ';
      } else {
        interimTranscript += transcript;
      }
    }
    
    this.finalTranscript += finalTranscript;
    this.interimTranscript = interimTranscript;
    
    // Update display with both final and interim results
    this.textDisplay.innerHTML = this.finalTranscript + 
      `<span class="interim">${this.interimTranscript}</span>`;
    
    // Scroll to bottom
    this.textDisplay.scrollTop = this.textDisplay.scrollHeight;
    
    // Update status with interim results
    if (interimTranscript) {
      this.updateStatus(`识别中: ${interimTranscript}`);
    }
  }
  
  updateStatus(message) {
    this.statusText.textContent = message;
  }
  
  toggleButtons() {
    this.startBtn.disabled = this.isRecording;
    this.stopBtn.disabled = !this.isRecording;
  }
  
  saveText() {
    const textToSave = this.finalTranscript;
    
    if (!textToSave.trim()) {
      this.updateStatus('没有可保存的文本');
      return;
    }
    
    // Save to localStorage
    try {
      localStorage.setItem('processDemoText', textToSave);
      this.updateStatus('文本已保存到本地存储');
      
      // Send to server if needed
      this.sendToServer(textToSave);
    } catch (error) {
      console.error('Failed to save text:', error);
      this.updateStatus('保存失败，请重试');
    }
  }
  
  toggleAutoSave() {
    if (this.autoSaveCheckbox.checked) {
      this.updateStatus('已启用自动保存');
    } else {
      this.updateStatus('已禁用自动保存');
    }
  }
  
  async sendToServer(text) {
    try {
      const response = await fetch('/api/process-demo/save', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text })
      });
      
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      
      const result = await response.json();
      console.log('Server response:', result);
    } catch (error) {
      console.error('Failed to send text to server:', error);
    }
  }
}

// Initialize the app when the DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
  new ProcessDemo();
});