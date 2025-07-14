import { parsePRD } from './server/task-manager.js';
import chalk from 'chalk';

const main = async() => {
    try {
        console.log(chalk.blue('🚀 Starting AI-Niuma Task Generator...'));
        
        const defaultPrdPath = 'txt/prd.txt';
        const numTasks = null;
        // const numTasks = options.numTasks ? parseInt(options.numTasks, 10) : null;
        const outputPath = 'txt/tasks.json';
        // const outputPath = options.output;
        const knowledgeBasePath = null;
        // const knowledgeBasePath = options.knowledgeBase;

        console.log(chalk.blue(numTasks ? `Generating ${numTasks} tasks...` : 'Analyzing PRD to determine optimal task count...'));

        if (knowledgeBasePath) {
            console.log(chalk.blue(`Using business knowledge from: ${knowledgeBasePath}`));
        }

        await parsePRD(defaultPrdPath, outputPath, numTasks, knowledgeBasePath);
        
        console.log(chalk.green('✅ Task generation completed successfully!'));
    } catch (error) {
        console.error(chalk.red('❌ Error occurred:'), error.message);
        console.error(error.stack);
        process.exit(1);
    }
}

main();