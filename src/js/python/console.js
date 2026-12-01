// Shared writer for the Python Lab console. The autopilot (runtime messages)
// and the real-drone link (command progress) both print through here, so a
// take-off can report its state without importing the autopilot (cycle).

import { expandPythonConsole } from '../ui/python-lab.js';

const MAX_CHARS = 12000;

let showingDefault = false;

function consoleElement() {
    return document.getElementById('python-console');
}

// Replaces the console content with the idle/default message.
export function setDefaultConsoleText(text) {
    const consoleEl = consoleElement();
    if (!consoleEl) return;
    consoleEl.textContent = text;
    consoleEl.classList.remove('python-console-error');
    showingDefault = true;
}

export function hasDefaultConsoleText() {
    return showingDefault;
}

export function clearConsole() {
    const consoleEl = consoleElement();
    if (!consoleEl) return;
    consoleEl.textContent = '';
    consoleEl.classList.remove('python-console-error');
    showingDefault = false;
}

export function appendConsole(text, { error = false } = {}) {
    const consoleEl = consoleElement();
    if (!consoleEl || !text) return;

    if (error) expandPythonConsole();

    if (showingDefault) {
        consoleEl.textContent = '';
        showingDefault = false;
    }

    consoleEl.classList.toggle('python-console-error', error);
    consoleEl.textContent += `${text.replace(/\s+$/, '')}\n`;
    if (consoleEl.textContent.length > MAX_CHARS) {
        consoleEl.textContent = consoleEl.textContent.slice(-MAX_CHARS);
    }
    consoleEl.scrollTop = consoleEl.scrollHeight;
}
