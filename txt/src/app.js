
document.addEventListener('DOMContentLoaded', () => {
    const taskInput = document.getElementById('task-input');
    const addTaskBtn = document.getElementById('add-task-btn');
    const taskList = document.getElementById('task-list');

    // Load tasks from localStorage
    const getTasks = () => {
        return JSON.parse(localStorage.getItem('tasks')) || [];
    };

    // Save tasks to localStorage
    const saveTasks = (tasks) => {
        localStorage.setItem('tasks', JSON.stringify(tasks));
    };

    // Render tasks
    const renderTasks = () => {
        const tasks = getTasks();
        taskList.innerHTML = '';
        tasks.forEach((task, index) => {
            const taskItem = document.createElement('li');
            taskItem.className = `task-item ${task.completed ? 'completed' : ''}`;
            taskItem.innerHTML = `
                <span contenteditable="false">${task.text}</span>
                <div class="actions">
                    <button class="edit-btn">✏️</button>
                    <button class="delete-btn">🗑️</button>
                </div>
            `;

            // Edit button
            const editBtn = taskItem.querySelector('.edit-btn');
            const taskSpan = taskItem.querySelector('span');
            editBtn.addEventListener('click', () => {
                if (taskSpan.isContentEditable) {
                    taskSpan.contentEditable = false;
                    editBtn.textContent = '✏️';
                    const newText = taskSpan.textContent.trim();
                    if (newText) {
                        tasks[index].text = newText;
                        saveTasks(tasks);
                    }
                } else {
                    taskSpan.contentEditable = true;
                    taskSpan.focus();
                    editBtn.textContent = '💾';
                }
            });

            // Delete button
            taskItem.querySelector('.delete-btn').addEventListener('click', () => {
                tasks.splice(index, 1);
                saveTasks(tasks);
                renderTasks();
            });

            // Toggle completion
            taskSpan.addEventListener('click', () => {
                if (!taskSpan.isContentEditable) {
                    tasks[index].completed = !tasks[index].completed;
                    saveTasks(tasks);
                    renderTasks();
                }
            });

            taskList.appendChild(taskItem);
        });
    };

    // Add new task
    addTaskBtn.addEventListener('click', () => {
        const text = taskInput.value.trim();
        if (text) {
            const tasks = getTasks();
            tasks.push({ text, completed: false });
            saveTasks(tasks);
            renderTasks();
            taskInput.value = '';
        }
    });

    // Initial render
    renderTasks();
});
