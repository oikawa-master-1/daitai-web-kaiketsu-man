export function showInlineStatus(element, text, isError = false) {
    element.textContent = text;
    element.classList.add('show');
    element.classList.toggle('error', isError);
    setTimeout(() => {
        element.classList.remove('show');
        element.classList.remove('error');
    }, 2500);
}
