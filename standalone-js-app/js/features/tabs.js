import { dom } from '../dom/refs.js';

function setResponsiveMenuOpen(isOpen) {
    document.body.classList.toggle('sidebar-menu-open', isOpen);
    if (dom.appSidebar) {
        dom.appSidebar.inert = window.matchMedia('(max-width: 1550px)').matches && !isOpen;
    }
    if (dom.sidebarMenuToggle) {
        dom.sidebarMenuToggle.setAttribute('aria-expanded', String(isOpen));
        dom.sidebarMenuToggle.setAttribute('aria-label', isOpen ? 'メニューを閉じる' : 'メニューを開く');
        dom.sidebarMenuToggle.title = isOpen ? 'メニューを閉じる' : 'メニューを開く';
    }
}

export function setActiveTab(tabName) {
    setResponsiveMenuOpen(false);
    const tabItems = document.querySelectorAll('[data-tab-item]');
    tabItems.forEach((item) => {
        item.classList.toggle('active', item.getAttribute('data-tab-item') === tabName);
    });
    const tabViewMap = {
        memo: dom.memoView,
        'markdown-notes': dom.markdownNotesView,
        'technical-blog': dom.technicalBlogView,
        knowledge: dom.knowledgeView,
        'study-vault': dom.studyVaultView,
        agent: dom.agentView,
        calendar: dom.calendarView,
        expense: dom.expenseView,
        'project-map': dom.projectMapView
    };
    Object.entries(tabViewMap).forEach(([key, view]) => {
        if (view) view.classList.toggle('active', key === tabName);
    });
}

export function registerResponsiveAppMenu() {
    if (!dom.sidebarMenuToggle || !dom.appSidebar) return;
    setResponsiveMenuOpen(false);
    dom.sidebarMenuToggle.addEventListener('click', () => {
        setResponsiveMenuOpen(!document.body.classList.contains('sidebar-menu-open'));
    });
    dom.sidebarBackdrop?.addEventListener('click', () => setResponsiveMenuOpen(false));
    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') setResponsiveMenuOpen(false);
    });
    const compactLayout = window.matchMedia('(max-width: 1550px)');
    compactLayout.addEventListener?.('change', (event) => {
        if (!event.matches) setResponsiveMenuOpen(false);
    });
}
