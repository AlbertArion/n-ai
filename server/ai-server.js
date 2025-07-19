import fs from 'fs';
import { log } from './utils.js';
import { CONFIG } from './config.js';
import OpenAI from 'openai';

/**
 * Call OpenAI to generate tasks from a PRD
 * @param {string} prdContent - PRD content
 * @param {string} prdPath - Path to the PRD file
 * @param {number|null} numTasks - Number of tasks to generate, or null to let AI decide
 * @param {number} retryCount - Retry count
 * @param {string} knowledgeBase - Optional business knowledge context
 * @returns {Object} OpenAI's response
 */

const openai = new OpenAI({
    // 若没有配置环境变量，请用百炼API Key将下行替换为：apiKey: "sk-xxx",
    apiKey: "sk-94f7879f91794dc38fbb0d63f6456de9",
    baseURL: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
});

// `

//   4. Early tasks should focus on setup, core functionality first, then advanced features
// `

export async function callOpenAI(prdContent, prdPath, numTasks, retryCount = 0, knowledgeBase = null) {
    try {
        log('info', 'Calling OpenAI...');

        // Build the standard task structure
        let taskStructure = `{
    "id": number,
    "title": string,
    "titleTrans": string (Chinese translation of title),
    "description": string,
    "descriptionTrans": string (Chinese translation of description),
    "status": "pending",
    "dependencies": number[] (IDs of tasks this depends on),
    "priority": "high" | "medium" | "low",
    "details": string (implementation details),
    "detailsTrans": string (Chinese translation of details),
    "testStrategy": string (validation approach),
    "testStrategyTrans": string (Chinese translation of test strategy)
  }`;

    // Build the system prompt with dynamic task count handling
    const systemPrompt = `You are an AI assistant helping to break down a Product Requirements Document (PRD) into a set of sequential development tasks.
  ${
      numTasks === null
          ? `Your goal is to analyze the PRD's complexity and determine the OPTIMAL number of tasks. Break it down into as many tasks as are necessary to ensure each task is focused, atomic, and implementable. Use your judgment to create the most logical and efficient task breakdown structure based on the requirements.`
          : `Your goal is to create ${numTasks} well-structured, actionable development tasks based on the PRD provided.`
  }
  
  Each task should follow this JSON structure:
  ${taskStructure}
  
  Guidelines:
  1. ${numTasks === null ? 'Create the optimal number of tasks based on the PRD complexity - use your judgment to determine how many tasks are appropriate' : `Create exactly ${numTasks} tasks, numbered from 1 to ${numTasks}`}
  2. Each task should be atomic and focused on a single responsibility
  3. Order tasks logically - consider dependencies and implementation sequence
  4. Early tasks should focus on core functionality first, then advanced features
  5. Include clear validation/testing approach for each task
  6. Set appropriate dependency IDs (a task can only depend on tasks with lower IDs)
  7. Assign priority (high/medium/low) based on criticality and dependency order
  8. Include detailed implementation guidance in the "details" field${
      knowledgeBase
          ? `
  9. USE THE PROVIDED BUSINESS KNOWLEDGE AS A CRITICAL REFERENCE for terminology, domain concepts, and implementation requirements
  10. Ensure all tasks align with the business knowledge context and follow domain-specific patterns`
          : ''
  }
  11. Provide Chinese translations for each task's title, description, details, and test strategy fields
  12. The titleTrans field should contain a natural, fluent Chinese translation of the English title
  13. The descriptionTrans field should contain a natural, fluent Chinese translation of the English description
  14. The detailsTrans field should contain a natural, fluent Chinese translation of the English details
  15. The testStrategyTrans field should contain a natural, fluent Chinese translation of the English test strategy
  16. Keep all original English content intact in the primary fields (title, description, details, testStrategy)
  17. Ensure all technical terms are correctly translated
  18. At present, there is no need to generate Git repositories, only focus on generating project code, such as functional files in the src directory
  Expected output format:
  {
    "tasks": [
      {
        "id": 1,
        "title": "Create project directory",
        "description": "...",
        ...
      },
      ...
    ],
    "metadata": {
      "projectName": "PRD Implementation",
      "totalTasks": ${numTasks === null ? '[AI determined count]' : numTasks},
      "sourceFile": "${prdPath}",
      "generatedAt": "YYYY-MM-DD"
    }
  }
  
  Important: Your response must be valid JSON only, with no additional explanation or comments.`;

        // Use request to handle large responses and show progress
        return await handleRequest(prdContent, prdPath, numTasks, CONFIG.maxTokens, systemPrompt, knowledgeBase);
    } catch (error) {
        // Get user-friendly error message
        console.error('Error calling OpenAI:');
        console.error(error);
        //   const userMessage = handleOpenAIError(error);
        //   log('error', userMessage);

        //   // Check if we should retry
        //   const shouldRetry = retryCount < 5 && (
        //     error.details?.code === 'RESOURCE_EXHAUSTED' ||
        //     error.message?.toLowerCase().includes('timeout') ||
        //     error.message?.toLowerCase().includes('network') ||
        //     error.status === 429 ||
        //     error.message?.includes('429') ||
        //     error.message?.toLowerCase().includes('too many requests')
        //   );

        //   if (shouldRetry) {
        //     // For 429 errors, wait at least 30 seconds
        //     let waitTime = (retryCount + 1) * 5000; // 5s, 10s, 15s, 20s, 25s for other errors

        //     if (error.status === 429 || error.message?.includes('429') || error.message?.toLowerCase().includes('too many requests')) {
        //       waitTime = Math.max(30000, waitTime); // At least 30 seconds for rate limit errors
        //       log('info', `Rate limit (429) hit. Waiting ${waitTime/1000} seconds before retry ${retryCount + 1}/5...`);
        //     } else {
        //       log('info', `Waiting ${waitTime/1000} seconds before retry ${retryCount + 1}/5...`);
        //     }

        //     await new Promise(resolve => setTimeout(resolve, waitTime));
        //     return await callOpenAI(prdContent, prdPath, numTasks, retryCount + 1, knowledgeBase);
        //   } else {
        //     console.error(chalk.red(userMessage));
        //     if (CONFIG.debug) {
        //       log('debug', 'Full error:', error);
        //     }
        //     throw new Error(userMessage);
        //   }
    }
}

const handleRequest = async (prdContent, prdPath, numTasks, maxTokens, systemPrompt, knowledgeBase = null) => {
    let progressInterval;
    try {
        let fullPrompt = '';
        if (knowledgeBase) {
            fullPrompt = `${systemPrompt}\n\n${knowledgeBase}\n\nHere's the Product Requirements Document (PRD) to break down ${numTasks === null ? 'into appropriate tasks' : `into ${numTasks} tasks`}:\n\n${prdContent}`;
            log('info', '正在发送请求到 OpenAI（包含业务知识上下文）...');
        } else {
            fullPrompt = `${systemPrompt}\n\nHere's the Product Requirements Document (PRD) to break down ${numTasks === null ? 'into appropriate tasks' : `into ${numTasks} tasks`}:\n\n${prdContent}`;
            log('info', '正在发送请求到 OpenAI...');
        }
        
        // 启动进度指示器
        let progressCounter = 0;
        const progressMessages = [
            '🔄 正在分析需求文档...',
            '🤖 AI 正在思考任务结构...',
            '📝 正在生成任务列表...',
            '⚡ 即将完成，请稍候...',
            '🔍 AI 正在优化任务依赖关系...',
            '✨ 正在完善任务详情...'
        ];
        
        log('info', '🚀 开始生成任务，请耐心等待...');
        
        progressInterval = setInterval(() => {
            const message = progressMessages[progressCounter % progressMessages.length];
            log('info', message);
            progressCounter++;
        }, 3000); // 每3秒输出一次进度
        
        const response = await openai.chat.completions.create({
            model: 'qwen-max-latest',
            messages: [{ role: 'user', content: fullPrompt }],
        });
        
        // 清除进度指示器
        clearInterval(progressInterval);
        log('info', '✅ OpenAI 响应已接收，正在处理结果...');
        
        // 将生成内容写入文件
        fs.writeFileSync('response.txt', response.choices[0].message.content);
        
        log('info', '📋 正在解析任务列表...');
        const result = processClaudeResponse(response.choices[0].message.content, numTasks, 3, prdContent, prdPath);
        
        log('info', '🎉 任务生成完成！');
        return result;
        
    } catch (error) {
        // 确保清除进度指示器
        if (progressInterval) {
            clearInterval(progressInterval);
        }
        log('error', `❌ OpenAI 调用出错: ${error.message}`);
        throw new Error(error.message);
    }
};

/**
 * Process OpenAI's response
 * @param {string} textContent - Text content from OpenAI
 * @param {number|null} numTasks - Number of tasks, null means AI determines
 * @param {number} retryCount - Retry count
 * @param {string} prdContent - PRD content
 * @param {string} prdPath - Path to the PRD file
 * @returns {Object} Processed response
 */
function processClaudeResponse(textContent, numTasks, retryCount, prdContent, prdPath) {
    try {
        // Attempt to parse the JSON response
        let jsonStart = textContent.indexOf('{');
        let jsonEnd = textContent.lastIndexOf('}');

        if (jsonStart === -1 || jsonEnd === -1) {
            throw new Error("Could not find valid JSON in OpenAI's response");
        }

        let jsonContent = textContent.substring(jsonStart, jsonEnd + 1);
        let parsedData = JSON.parse(jsonContent);

        // Validate the structure of the generated tasks
        if (!parsedData.tasks || !Array.isArray(parsedData.tasks)) {
            throw new Error("OpenAI's response does not contain a valid tasks array");
        }

        // Check task count only if numTasks was specified
        if (numTasks !== null && parsedData.tasks.length !== numTasks) {
            log('warn', `Expected ${numTasks} tasks, but received ${parsedData.tasks.length}`);
        } else if (numTasks === null) {
            log('info', `AI determined ${parsedData.tasks.length} tasks based on PRD complexity`);
        }

        // Add metadata if missing
        if (!parsedData.metadata) {
            parsedData.metadata = {
                projectName: 'PRD Implementation',
                totalTasks: parsedData.tasks.length,
                sourceFile: prdPath,
                generatedAt: new Date().toISOString().split('T')[0],
            };
        } else {
            // Update totalTasks with actual count if AI determined it
            if (parsedData.metadata.totalTasks === '[AI determined count]') {
                parsedData.metadata.totalTasks = parsedData.tasks.length;
            }
        }

        return parsedData;
    } catch (error) {
        log('error', "Error processing OpenAI's response:", error.message);

        // Retry logic
        if (retryCount < 2) {
            log('info', `Retrying to parse response (${retryCount + 1}/2)...`);

            // Try again with OpenAI for a cleaner response
            if (retryCount === 1) {
                log('info', 'Calling OpenAI again for a cleaner response...');
                return callOpenAI(prdContent, prdPath, numTasks, retryCount + 1);
            }

            return processClaudeResponse(textContent, numTasks, retryCount + 1, prdContent, prdPath);
        } else {
            // Create a fallback response with empty tasks
            log('warn', 'Failed to process after retries. Creating fallback task structure.');

            // Default to 5 tasks if AI was supposed to determine count
            const actualTaskCount = numTasks !== null ? numTasks : 5;
            const tasks = [];
            for (let i = 1; i <= actualTaskCount; i++) {
                const task = {
                    id: i,
                    title: `Task ${i}`,
                    description: `Task ${i} generated as fallback due to parsing error.`,
                    status: 'pending',
                    dependencies: i > 1 ? [i - 1] : [],
                    priority: 'medium',
                    details: 'Please fill in the implementation details for this task.',
                    testStrategy: 'Manual verification.',
                };

                // Add Chinese translation fields if enabled
                if (CONFIG.useChinese) {
                    task.titleTrans = `任务 ${i}`;
                    task.descriptionTrans = `因解析错误而生成的备用任务 ${i}。`;
                    task.detailsTrans = '请为此任务填写实现细节。';
                    task.testStrategyTrans = '';
                }

                tasks.push(task);
            }

            const fallbackResponse = {
                tasks: tasks,
                metadata: {
                    projectName: 'PRD Implementation',
                    totalTasks: actualTaskCount,
                    sourceFile: prdPath,
                    generatedAt: new Date().toISOString().split('T')[0],
                    note: 'Generated as fallback due to parsing error.',
                },
            };

            return fallbackResponse;
        }
    }
}
