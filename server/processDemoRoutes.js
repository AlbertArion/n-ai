import express from 'express';

const router = express.Router();

// API endpoint to save recognized text
router.post('/save', (req, res) => {
  try {
    const { text } = req.body;
    
    if (!text || typeof text !== 'string') {
      return res.status(400).json({
        success: false,
        error: '请提供有效的文本内容'
      });
    }
    
    // In a real application, you would save this to a database
    // For this demo, we'll just log it and return success
    console.log('Received text for saving:', text.substring(0, 100) + '...');
    
    // Simulate saving to a database or file
    // In a real implementation, you would add your database logic here
    
    res.json({
      success: true,
      message: '文本已成功保存',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error saving text:', error);
    res.status(500).json({
      success: false,
      error: '保存文本时发生错误'
    });
  }
});

// Get saved text (for demonstration purposes)
router.get('/text', (req, res) => {
  try {
    // In a real application, you would retrieve this from a database
    // For this demo, we'll return a placeholder
    res.json({
      success: true,
      text: '这是从服务器获取的保存文本示例',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    console.error('Error retrieving text:', error);
    res.status(500).json({
      success: false,
      error: '获取文本时发生错误'
    });
  }
});

export default router;