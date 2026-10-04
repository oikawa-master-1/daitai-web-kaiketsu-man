import { dom } from '../dom/refs.js';
import { escapeHtml } from '../utils/escape-html.js';

const TEMPLATE_DOWNLOAD_PATH = 'data/project-flow-map/project-flow-map-template.json';

const KIND_CLASS = {
    screen: 'pj-node-screen',
    next_route: 'pj-node-next_route',
    api_gateway: 'pj-node-api_gateway',
    lambda: 'pj-node-lambda',
    ddb: 'pj-node-ddb',
    s3: 'pj-node-s3',
    scheduler: 'pj-node-scheduler',
    external: 'pj-node-external',
    internal_api: 'pj-node-internal_api',
    backend_api: 'pj-node-backend_api',
    event: 'pj-node-event',
    batch: 'pj-node-batch',
    entity: 'pj-node-entity',
    table: 'pj-node-table'
};

const STATUS_CLASS = {
    confirmed: 'pj-status-confirmed',
    inferred: 'pj-status-inferred',
    doc_only: 'pj-status-doc_only'
};

const DEFAULT_KIND_LABELS = {
    screen: '画面',
    next_route: 'Next.js Route',
    api_gateway: 'API Gateway',
    lambda: 'Lambda',
    ddb: 'DynamoDB',
    s3: 'S3',
    scheduler: 'スケジューラ',
    external: '外部サービス',
    internal_api: '内部 API',
    backend_api: 'バックエンド API',
    event: 'イベント',
    batch: 'バッチ',
    entity: 'エンティティ',
    table: 'テーブル'
};

const projectMapState = {
    normalized: null,
    selectedViewId: '',
    renderNonce: 0,
    listenersRegistered: false
};

let mermaidInitialized = false;
let resizeTimer = 0;
const ZOOM_MIN = 0.75;
const ZOOM_MAX = 2.5;
const ZOOM_STEP = 0.2;

function textValue(value, fallback = '') {
    if (value == null) return fallback;
    return String(value);
}

function safeDomId(raw) {
    return 'pj-' + String(raw).replace(/[^a-zA-Z0-9_-]/g, '_');
}

function normalizeStatus(raw) {
    const status = textValue(raw).trim().toLowerCase();
    if (STATUS_CLASS[status]) return status;
    return '';
}

function normalizeKind(raw) {
    const value = textValue(raw, 'screen').trim().toLowerCase();
    const aliasMap = {
        next: 'next_route',
        next_api: 'next_route',
        route: 'next_route',
        api: 'api_gateway',
        gateway: 'api_gateway',
        dynamodb: 'ddb',
        database: 'ddb',
        cron: 'scheduler',
        job: 'batch'
    };
    const normalized = aliasMap[value] || value;
    return normalized || 'screen';
}

function escapeAttr(value) {
    return escapeHtml(textValue(value));
}

function renderRouteChildrenHtml(children) {
    if (!Array.isArray(children) || !children.length) return '';
    let inner = '<ul class="pj-map-routes">';
    children.forEach((c) => {
        if (typeof c === 'string') {
            inner += `<li><code>${escapeHtml(c)}</code></li>`;
        } else if (c && typeof c === 'object') {
            inner += `<li><code>${escapeHtml(c.path || '')}</code>`;
            if (c.label) inner += ` — ${escapeHtml(c.label)}`;
            inner += renderRouteChildrenHtml(c.children);
            inner += '</li>';
        }
    });
    inner += '</ul>';
    return inner;
}

function renderRoutesHtml(routes) {
    if (!Array.isArray(routes) || !routes.length) {
        return '<p class="pj-map-meta">—</p>';
    }
    let html = '<ul class="pj-map-routes">';
    routes.forEach((r) => {
        html += '<li>';
        html += `<code>${escapeHtml(r.path)}</code>`;
        if (r.label) html += ` <span>— ${escapeHtml(r.label)}</span>`;
        html += renderRouteChildrenHtml(r.children);
        html += '</li>';
    });
    html += '</ul>';
    return html;
}

function isVisualMapFormat(data) {
    if (!data || typeof data !== 'object') return false;
    if (data.format === 'removed-project-enet-visual-project-map') return true;
    if (Array.isArray(data.diagrams) && data.schemaVersion >= 2) return true;
    return false;
}

function isGraphProjectMapFormat(data) {
    return !!(
        data &&
        typeof data === 'object' &&
        Array.isArray(data.nodes) &&
        Array.isArray(data.edges) &&
        Array.isArray(data.views)
    );
}

function buildMetric(label, value) {
    return `<div class="pj-map-metric"><span>${escapeHtml(label)}</span><strong>${escapeHtml(textValue(value))}</strong></div>`;
}

function buildEmptyState(message) {
    return `<p class="pj-map-meta">${escapeHtml(message)}</p>`;
}

function clampZoom(value) {
    return Math.max(ZOOM_MIN, Math.min(ZOOM_MAX, value));
}

function buildZoomFrame(innerHtml, label) {
    return `<div class="pj-zoom-frame" data-pj-zoom-frame data-zoom="1">
        <div class="pj-zoom-toolbar">
            <span class="pj-zoom-label">${escapeHtml(label)}</span>
            <div class="pj-zoom-controls">
                <button type="button" class="btn-secondary btn-small pj-zoom-btn" data-pj-zoom-action="out" aria-label="${escapeAttr(`${label} を縮小`)}">-</button>
                <span class="pj-zoom-value" data-pj-zoom-value>100%</span>
                <button type="button" class="btn-secondary btn-small pj-zoom-btn" data-pj-zoom-action="in" aria-label="${escapeAttr(`${label} を拡大`)}">+</button>
                <button type="button" class="btn-secondary btn-small pj-zoom-btn" data-pj-zoom-action="reset">100%</button>
            </div>
        </div>
        <div class="pj-zoom-viewport" data-pj-zoom-viewport>
            <div class="pj-zoom-stage" data-pj-zoom-stage>
                ${innerHtml}
            </div>
        </div>
    </div>`;
}

function normalizeNode(node, index) {
    return {
        id: textValue(node && node.id, `node_${index}`),
        label: textValue(node && (node.label || node.name), `Node ${index + 1}`),
        kind: normalizeKind(node && (node.kind || node.type)),
        group: textValue(node && node.group),
        status: normalizeStatus(node && node.status),
        access: textValue(node && node.access),
        description: textValue(node && node.description),
        sourceRefs: Array.isArray(node && node.source_refs) ? node.source_refs.map((item) => textValue(item)) : [],
        metadata: node && typeof node.metadata === 'object' ? node.metadata : null
    };
}

function normalizeEdge(edge, index) {
    return {
        id: textValue(edge && edge.id, `edge_${index}`),
        from: textValue(edge && edge.from),
        to: textValue(edge && edge.to),
        relation: textValue(edge && (edge.relation || edge.label), ''),
        status: normalizeStatus(edge && edge.status),
        description: textValue(edge && edge.description),
        metadata: edge && typeof edge.metadata === 'object' ? edge.metadata : null
    };
}

function buildKindLegendFromNodes(nodes) {
    const legend = {};
    (nodes || []).forEach((node) => {
        if (!legend[node.kind]) {
            legend[node.kind] = DEFAULT_KIND_LABELS[node.kind] || node.kind;
        }
    });
    return legend;
}

function collectUniqueSourceRefs(items) {
    const values = new Set();
    (items || []).forEach((item) => {
        if (!item) return;
        if (Array.isArray(item)) {
            item.forEach((entry) => values.add(textValue(entry)));
            return;
        }
        values.add(textValue(item));
    });
    return Array.from(values).filter(Boolean);
}

function normalizeVisualMapData(data) {
    const diagrams = Array.isArray(data.diagrams) ? data.diagrams : [];
    const views = diagrams.map((diagram, index) => {
        const nodes = Array.isArray(diagram.graph && diagram.graph.nodes)
            ? diagram.graph.nodes.map((node, nodeIndex) => normalizeNode(node, nodeIndex))
            : [];
        const edges = Array.isArray(diagram.graph && diagram.graph.edges)
            ? diagram.graph.edges.map((edge, edgeIndex) => normalizeEdge(edge, edgeIndex))
            : [];
        return {
            id: textValue(diagram.id, `diagram_${index + 1}`),
            name: textValue(diagram.titleJa || diagram.title || diagram.id, `diagram ${index + 1}`),
            diagramKind: textValue(diagram.diagramKind || 'graph'),
            mermaid: textValue(diagram.mermaid),
            layoutHint: textValue(diagram.graph && diagram.graph.layoutHint),
            nodes,
            edges,
            notes: [],
            summary: textValue(diagram.summary || diagram.description)
        };
    });

    const allNodes = views.flatMap((view) => view.nodes);
    const nodeKindLegend = data.nodeKindLegend && typeof data.nodeKindLegend === 'object'
        ? data.nodeKindLegend
        : buildKindLegendFromNodes(allNodes);

    return {
        title: textValue(data.title, 'PJ マップ'),
        description: textValue(data.description || data.generatedNote),
        schemaVersion: textValue(data.schemaVersion),
        format: textValue(data.format || 'visual-project-map'),
        kindLegend: nodeKindLegend,
        statusLegend: {},
        notes: Array.isArray(data.rendering && data.rendering.howToUse) ? data.rendering.howToUse.map((item) => textValue(item)) : [],
        sourceRefs: [],
        libraries: Array.isArray(data.rendering && data.rendering.suggestedLibraries)
            ? data.rendering.suggestedLibraries.map((item) => ({
                id: textValue(item.id),
                package: textValue(item.package),
                note: textValue(item.bindTo || item.note)
            }))
            : [],
        views
    };
}

function normalizeGraphProjectMapData(data) {
    const allNodes = Array.isArray(data.nodes) ? data.nodes.map((node, index) => normalizeNode(node, index)) : [];
    const nodeMap = new Map(allNodes.map((node) => [node.id, node]));
    const allEdges = Array.isArray(data.edges) ? data.edges.map((edge, index) => normalizeEdge(edge, index)) : [];
    const allNotes = Array.isArray(data.notes)
        ? data.notes.map((note, index) => ({
            id: textValue(note && note.id, `note_${index}`),
            text: textValue(note && note.text),
            status: normalizeStatus(note && note.status)
        }))
        : [];

    let views = Array.isArray(data.views) ? data.views.map((view, index) => {
        const requestedIds = Array.isArray(view.node_ids) ? view.node_ids.map((id) => textValue(id)) : [];
        const includedIds = new Set(requestedIds.filter((id) => nodeMap.has(id)));
        const nodes = requestedIds.filter((id) => nodeMap.has(id)).map((id) => nodeMap.get(id));
        const edges = allEdges.filter((edge) => includedIds.has(edge.from) && includedIds.has(edge.to));
        return {
            id: textValue(view.id, `view_${index + 1}`),
            name: textValue(view.name || view.id, `view ${index + 1}`),
            diagramKind: textValue(view.diagramKind || 'flow'),
            mermaid: textValue(view.mermaid),
            layoutHint: textValue(view.layoutHint),
            nodes,
            edges,
            notes: allNotes,
            summary: textValue(view.summary || view.description)
        };
    }) : [];

    if (!views.length && allNodes.length) {
        views = [{
            id: 'overview',
            name: '全体俯瞰',
            diagramKind: 'flow',
            mermaid: '',
            layoutHint: '',
            nodes: allNodes,
            edges: allEdges,
            notes: allNotes,
            summary: ''
        }];
    }

    return {
        title: textValue(data.project && data.project.name, 'PJ マップ'),
        description: textValue(data.project && data.project.description),
        schemaVersion: textValue(data.schemaVersion || data.version),
        format: textValue(data.format || data.documentType || 'project-flow-graph'),
        kindLegend: buildKindLegendFromNodes(allNodes),
        statusLegend: data.legend && data.legend.status_meaning && typeof data.legend.status_meaning === 'object'
            ? data.legend.status_meaning
            : {},
        notes: allNotes.map((note) => note.text).filter(Boolean),
        sourceRefs: Array.isArray(data.source_refs) ? data.source_refs.map((item) => textValue(item)) : [],
        libraries: [],
        views
    };
}

function normalizeProjectMapData(data) {
    if (isGraphProjectMapFormat(data)) return normalizeGraphProjectMapData(data);
    if (isVisualMapFormat(data)) return normalizeVisualMapData(data);
    return null;
}

function selectProjectMapView(viewId) {
    if (!projectMapState.normalized) return;
    const nextView = projectMapState.normalized.views.find((view) => view.id === viewId);
    if (!nextView) return;
    projectMapState.selectedViewId = nextView.id;
    renderNormalizedProjectMap();
}

function ensureProjectMapListeners() {
    if (projectMapState.listenersRegistered || !dom.projectMapContent) return;

    dom.projectMapContent.addEventListener('click', (event) => {
        const button = event.target.closest('[data-pj-view-id]');
        if (!button) return;
        event.preventDefault();
        selectProjectMapView(button.getAttribute('data-pj-view-id'));
    });

    dom.projectMapContent.addEventListener('click', (event) => {
        const button = event.target.closest('[data-pj-zoom-action]');
        if (!button) return;
        event.preventDefault();
        updateZoomFrame(button.closest('[data-pj-zoom-frame]'), button.getAttribute('data-pj-zoom-action'));
    });

    dom.projectMapContent.addEventListener('change', (event) => {
        const select = event.target.closest('#projectMapViewSelect');
        if (!select) return;
        selectProjectMapView(select.value);
    });

    dom.projectMapContent.addEventListener('wheel', (event) => {
        const viewport = event.target.closest('[data-pj-zoom-viewport]');
        if (!viewport || (!event.ctrlKey && !event.metaKey)) return;
        event.preventDefault();
        const frame = viewport.closest('[data-pj-zoom-frame]');
        const current = clampZoom(Number(frame.dataset.zoom || 1));
        applyZoom(frame, current + (event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP));
    }, { passive: false });

    window.addEventListener('resize', () => {
        if (!projectMapState.normalized) return;
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => {
            renderNormalizedProjectMap();
        }, 120);
    });

    projectMapState.listenersRegistered = true;
}

function getCurrentView(doc) {
    if (!doc || !Array.isArray(doc.views) || !doc.views.length) return null;
    return doc.views.find((view) => view.id === projectMapState.selectedViewId) || doc.views[0];
}

function buildViewOptionsHtml(views, selectedViewId) {
    if (!views.length) return '';
    const tabs = views.map((view) => {
        const activeClass = view.id === selectedViewId ? ' is-active' : '';
        return `<button type="button" class="pj-view-tab${activeClass}" data-pj-view-id="${escapeAttr(view.id)}">${escapeHtml(view.name)}</button>`;
    }).join('');

    const options = views.map((view) => {
        const selected = view.id === selectedViewId ? ' selected' : '';
        return `<option value="${escapeAttr(view.id)}"${selected}>${escapeHtml(view.name)}</option>`;
    }).join('');

    return `<div class="pj-view-switcher">
        <div class="pj-view-tabs" role="tablist" aria-label="PJマップ view 一覧">${tabs}</div>
        <label class="pj-view-select-wrap">
            <span class="pj-map-meta">view 切替</span>
            <select id="projectMapViewSelect" class="analysis-input">${options}</select>
        </label>
    </div>`;
}

function buildLegendHtml(doc) {
    const kindEntries = Object.entries(doc.kindLegend || {});
    const statusEntries = Object.entries(doc.statusLegend || {});
    let html = '<div class="pj-map-summary-grid">';

    html += '<div class="attachment-card"><h4>凡例</h4>';
    if (!kindEntries.length) {
        html += buildEmptyState('凡例はありません。');
    } else {
        html += '<dl class="pj-map-kv pj-legend-grid">';
        kindEntries.forEach(([kind, label]) => {
            const cls = KIND_CLASS[normalizeKind(kind)] || 'pj-node-default';
            html += `<dt><span class="pj-legend-swatch ${cls}"></span><code>${escapeHtml(kind)}</code></dt>`;
            html += `<dd>${escapeHtml(textValue(label))}</dd>`;
        });
        html += '</dl>';
    }
    html += '</div>';

    html += '<div class="attachment-card"><h4>状態の意味</h4>';
    if (!statusEntries.length) {
        html += buildEmptyState('状態定義はありません。');
    } else {
        html += '<div class="pj-status-list">';
        statusEntries.forEach(([status, label]) => {
            const cls = STATUS_CLASS[normalizeStatus(status)] || '';
            html += `<div class="pj-status-item"><span class="pj-status-pill ${cls}">${escapeHtml(status)}</span><span>${escapeHtml(textValue(label))}</span></div>`;
        });
        html += '</div>';
    }
    html += '</div>';
    html += '</div>';

    return html;
}

function wrapTextLines(label, maxChars) {
    const source = textValue(label).trim();
    if (!source) return [''];
    const tokens = source.split(/\s+/);
    const lines = [];
    let current = '';

    function pushChunk(chunk) {
        if (chunk.length <= maxChars) {
            lines.push(chunk);
            return;
        }
        for (let index = 0; index < chunk.length; index += maxChars) {
            lines.push(chunk.slice(index, index + maxChars));
        }
    }

    tokens.forEach((token) => {
        if (!current) {
            current = token;
            return;
        }
        const candidate = `${current} ${token}`;
        if (candidate.length <= maxChars) {
            current = candidate;
            return;
        }
        pushChunk(current);
        current = token;
    });
    if (current) pushChunk(current);
    return lines.slice(0, 4);
}

function computeNodeLevels(nodeIds, edges) {
    const level = new Map();
    nodeIds.forEach((id) => level.set(id, 0));
    let changed = true;
    let guard = 0;
    while (changed && guard < nodeIds.length + 8) {
        changed = false;
        guard++;
        edges.forEach((edge) => {
            if (!level.has(edge.from) || !level.has(edge.to)) return;
            const next = level.get(edge.from) + 1;
            if (next > level.get(edge.to)) {
                level.set(edge.to, next);
                changed = true;
            }
        });
    }
    return level;
}

function buildGraphSvg(nodes, edges, graphUid, layoutHint) {
    if (!Array.isArray(nodes) || !nodes.length) {
        return '<div class="pj-flow-graph-host"><p class="pj-map-meta">図にできるノードがありません。</p></div>';
    }

    const containerWidth = Math.max(320, dom.projectMapContent ? dom.projectMapContent.clientWidth : window.innerWidth || 960);
    const uid = graphUid != null ? String(graphUid) : '0';
    const markerId = `pj-arrow-${uid}`;
    const nodeIds = nodes.map((node) => node.id);
    const nodeIdSet = new Set(nodeIds);
    const validEdges = (edges || []).filter((edge) => nodeIdSet.has(edge.from) && nodeIdSet.has(edge.to));
    const levelMap = computeNodeLevels(nodeIds, validEdges);
    const maxLevel = Math.max(0, ...nodeIds.map((id) => levelMap.get(id) || 0));
    const narrow = containerWidth < 860;
    let orientation = layoutHint === 'vertical' ? 'vertical' : 'horizontal';
    if (narrow || nodes.length > 12 || maxLevel > 4) orientation = 'vertical';
    if (layoutHint === 'horizontal' && !narrow) orientation = 'horizontal';

    const nodeWidth = orientation === 'vertical' ? 148 : 168;
    const maxChars = orientation === 'vertical' ? 14 : 18;
    const linesByNode = new Map();
    let maxLines = 2;
    nodes.forEach((node) => {
        const lines = wrapTextLines(node.label || node.id, maxChars);
        linesByNode.set(node.id, lines);
        maxLines = Math.max(maxLines, lines.length);
    });

    const nodeHeight = 24 + maxLines * 14;
    const columnGap = orientation === 'vertical' ? 24 : 44;
    const rowGap = orientation === 'vertical' ? 54 : 28;
    const pad = 24;

    const grouped = new Map();
    for (let levelIndex = 0; levelIndex <= maxLevel; levelIndex++) grouped.set(levelIndex, []);
    nodes.forEach((node) => {
        const level = levelMap.get(node.id) || 0;
        grouped.get(level).push(node);
    });
    grouped.forEach((list) => list.sort((a, b) => a.id.localeCompare(b.id)));

    const positions = new Map();
    let svgWidth = pad * 2;
    let svgHeight = pad * 2;

    if (orientation === 'horizontal') {
        const colWidth = nodeWidth + columnGap;
        let maxRows = 1;
        grouped.forEach((list) => {
            maxRows = Math.max(maxRows, list.length);
        });
        const rowHeight = nodeHeight + rowGap;
        svgWidth = pad * 2 + (maxLevel + 1) * colWidth - columnGap;
        svgHeight = pad * 2 + maxRows * rowHeight - rowGap;
        grouped.forEach((list, level) => {
            list.forEach((node, row) => {
                const x = pad + level * colWidth;
                const y = pad + row * rowHeight;
                positions.set(node.id, {
                    x,
                    y,
                    cx: x + nodeWidth / 2,
                    cy: y + nodeHeight / 2,
                    node
                });
            });
        });
    } else {
        const rowHeight = nodeHeight + rowGap;
        let widestRow = 1;
        grouped.forEach((list) => {
            widestRow = Math.max(widestRow, list.length);
        });
        svgWidth = pad * 2 + widestRow * (nodeWidth + columnGap) - columnGap;
        svgHeight = pad * 2 + (maxLevel + 1) * rowHeight - rowGap;
        grouped.forEach((list, level) => {
            list.forEach((node, column) => {
                const x = pad + column * (nodeWidth + columnGap);
                const y = pad + level * rowHeight;
                positions.set(node.id, {
                    x,
                    y,
                    cx: x + nodeWidth / 2,
                    cy: y + nodeHeight / 2,
                    node
                });
            });
        });
    }

    const edgeGroups = new Map();
    validEdges.forEach((edge) => {
        const key = `${edge.from}|${edge.to}`;
        if (!edgeGroups.has(key)) edgeGroups.set(key, []);
        edgeGroups.get(key).push(edge);
    });

    const showEdgeLabels = !narrow && edgeGroups.size <= 8 && nodes.length <= 12;
    let edgeIndex = 0;
    let edgeSvg = '';
    edgeGroups.forEach((group, key) => {
        const [from, to] = key.split('|');
        const start = positions.get(from);
        const end = positions.get(to);
        if (!start || !end) return;
        const relationLabel = group.map((edge) => edge.relation).filter(Boolean).join(' · ');
        const status = group.map((edge) => edge.status).find(Boolean);
        const statusClass = STATUS_CLASS[status] || '';
        const dx = end.cx - start.cx;
        const dy = end.cy - start.cy;
        const distance = Math.hypot(dx, dy) || 1;
        const offset = (edgeIndex % 3) * 14 - 14;
        edgeIndex++;
        const ox = (-dy / distance) * offset;
        const oy = (dx / distance) * offset;
        const midX = (start.cx + end.cx) / 2 + ox * 0.6;
        const midY = (start.cy + end.cy) / 2 + oy * 0.6;
        const path = `M ${start.cx} ${start.cy} Q ${midX} ${midY} ${end.cx} ${end.cy}`;
        edgeSvg += `<path class="pj-graph-edge ${statusClass}" d="${path}" fill="none" marker-end="url(#${markerId})">`;
        edgeSvg += `<title>${escapeHtml(`${from} -> ${to}${relationLabel ? ` (${relationLabel})` : ''}`)}</title>`;
        edgeSvg += '</path>';
        if (showEdgeLabels && relationLabel) {
            edgeSvg += `<text class="pj-graph-edge-label" x="${midX}" y="${midY - 8}" text-anchor="middle">${escapeHtml(relationLabel)}</text>`;
        }
    });

    let nodeSvg = '';
    positions.forEach(({ x, y, node }) => {
        const kindClass = KIND_CLASS[node.kind] || 'pj-node-default';
        const statusClass = STATUS_CLASS[node.status] || '';
        const lines = linesByNode.get(node.id) || [node.label || node.id];
        const textStartY = y + (nodeHeight - lines.length * 14) / 2 + 11;
        const titleParts = [node.label || node.id];
        if (node.description) titleParts.push(node.description);
        nodeSvg += `<g class="pj-graph-node-group">`;
        nodeSvg += `<rect class="pj-graph-node ${kindClass} ${statusClass}" x="${x}" y="${y}" width="${nodeWidth}" height="${nodeHeight}" rx="10" id="${safeDomId(node.id)}">`;
        nodeSvg += `<title>${escapeHtml(titleParts.join('\n'))}</title>`;
        nodeSvg += '</rect>';
        nodeSvg += `<text class="pj-graph-node-text" x="${x + nodeWidth / 2}" y="${textStartY}" text-anchor="middle">`;
        lines.forEach((line, lineIndex) => {
            const dy = lineIndex === 0 ? 0 : 14;
            nodeSvg += `<tspan x="${x + nodeWidth / 2}" dy="${dy}">${escapeHtml(line)}</tspan>`;
        });
        nodeSvg += '</text>';
        nodeSvg += '</g>';
    });

    const graphHint = showEdgeLabels
        ? ''
        : '<p class="pj-map-meta">狭い幅ではエッジラベルを簡略化しています。詳細は下の関係一覧を参照してください。</p>';

    const svg = `<svg class="pj-graph-svg" viewBox="0 0 ${svgWidth} ${svgHeight}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="PJマップ graph">
<defs>
  <marker id="${markerId}" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
    <polygon class="pj-graph-arrowhead" points="0 0, 8 4, 0 8"/>
  </marker>
</defs>
${edgeSvg}
${nodeSvg}
</svg>`;

    const graphHtml = `<div class="pj-flow-graph-host pj-flow-graph-host-${orientation}">${svg}</div>`;
    return `${buildZoomFrame(graphHtml, 'フロー図ズーム')}${graphHint}`;
}

function renderNodeList(nodes) {
    if (!nodes.length) return buildEmptyState('ノードはありません。');
    return `<div class="pj-entity-list">${nodes.map((node) => {
        const kindLabel = DEFAULT_KIND_LABELS[node.kind] || node.kind;
        const statusClass = STATUS_CLASS[node.status] || '';
        let meta = `<code>${escapeHtml(node.id)}</code>`;
        if (node.group) meta += ` <span>${escapeHtml(node.group)}</span>`;
        if (node.access) meta += ` <span>${escapeHtml(node.access)}</span>`;
        return `<article class="pj-entity-item">
            <div class="pj-entity-item-top">
                <strong>${escapeHtml(node.label)}</strong>
                <span class="pj-kind-pill">${escapeHtml(kindLabel)}</span>
                ${node.status ? `<span class="pj-status-pill ${statusClass}">${escapeHtml(node.status)}</span>` : ''}
            </div>
            <div class="pj-entity-item-meta">${meta}</div>
            ${node.description ? `<p class="pj-entity-item-desc">${escapeHtml(node.description)}</p>` : ''}
        </article>`;
    }).join('')}</div>`;
}

function renderEdgeList(edges) {
    if (!edges.length) return buildEmptyState('関係はありません。');
    return `<div class="pj-entity-list">${edges.map((edge) => {
        const statusClass = STATUS_CLASS[edge.status] || '';
        return `<article class="pj-entity-item">
            <div class="pj-entity-item-top">
                <strong>${escapeHtml(edge.relation || 'relation')}</strong>
                ${edge.status ? `<span class="pj-status-pill ${statusClass}">${escapeHtml(edge.status)}</span>` : ''}
            </div>
            <div class="pj-entity-item-meta"><code>${escapeHtml(edge.from)}</code> → <code>${escapeHtml(edge.to)}</code></div>
            ${edge.description ? `<p class="pj-entity-item-desc">${escapeHtml(edge.description)}</p>` : ''}
        </article>`;
    }).join('')}</div>`;
}

function renderSourceRefs(sourceRefs) {
    if (!sourceRefs.length) return buildEmptyState('参照元はありません。');
    return `<ul class="pj-source-list">${sourceRefs.map((ref) => `<li><code>${escapeHtml(ref)}</code></li>`).join('')}</ul>`;
}

function buildNormalizedProjectMapHtml(doc, selectedView) {
    const totalNodes = doc.views.reduce((sum, view) => sum + view.nodes.length, 0);
    const totalEdges = doc.views.reduce((sum, view) => sum + view.edges.length, 0);
    const selectedNodes = selectedView ? selectedView.nodes : [];
    const selectedEdges = selectedView ? selectedView.edges : [];
    const templateLink = `${TEMPLATE_DOWNLOAD_PATH}`;
    let html = '';

    html += '<div class="attachment-card pj-map-toolbar">';
    html += '<div class="pj-map-toolbar-head">';
    html += '<div>';
    html += `<h4>${escapeHtml(doc.title)}</h4>`;
    if (doc.description) html += `<p class="attachment-desc">${escapeHtml(doc.description)}</p>`;
    html += '<div class="pj-map-metrics">';
    html += buildMetric('views', doc.views.length);
    html += buildMetric('nodes', totalNodes);
    html += buildMetric('relations', totalEdges);
    if (doc.schemaVersion) html += buildMetric('schema', doc.schemaVersion);
    html += '</div></div>';
    html += `<div class="analysis-actions pj-map-toolbar-actions"><a class="btn-secondary btn-small pj-template-link" href="${escapeAttr(templateLink)}" download>テンプレートDL</a></div>`;
    html += '</div>';
    html += '<dl class="pj-map-kv pj-map-meta-grid">';
    html += `<dt>format</dt><dd><code>${escapeHtml(doc.format || 'project-flow-map')}</code></dd>`;
    html += `<dt>選択中 view</dt><dd>${escapeHtml(selectedView ? selectedView.name : '—')}</dd>`;
    html += '</dl>';
    html += buildViewOptionsHtml(doc.views, selectedView ? selectedView.id : '');
    html += '</div>';

    html += buildLegendHtml(doc);

    html += '<div class="pj-map-main-grid">';
    html += '<div class="pj-map-visual-column">';
    html += '<div class="attachment-card pj-map-view-summary">';
    html += `<h4>${escapeHtml(selectedView ? selectedView.name : 'view')}</h4>`;
    html += '<p class="pj-diagram-meta">';
    if (selectedView && selectedView.diagramKind) html += `<span class="pj-diagram-badge">${escapeHtml(selectedView.diagramKind)}</span> `;
    if (selectedView) html += `<code>${escapeHtml(selectedView.id)}</code>`;
    html += '</p>';
    if (selectedView && selectedView.summary) html += `<p class="pj-map-meta">${escapeHtml(selectedView.summary)}</p>`;
    html += '<div class="pj-map-metrics pj-map-metrics-inline">';
    html += buildMetric('nodes', selectedNodes.length);
    html += buildMetric('relations', selectedEdges.length);
    html += '</div>';
    html += '</div>';

    if (selectedView && selectedView.mermaid) {
        html += '<div class="attachment-card pj-diagram-card">';
        html += '<h4>Mermaid</h4>';
        html += buildZoomFrame('<div class="pj-mermaid-host" data-pj-mermaid-index="0" id="pj-mmd-host-selected"></div>', 'Mermaid ズーム');
        html += '<details class="pj-mermaid-source"><summary>Mermaid ソース</summary>';
        html += `<pre class="pj-map-mermaid">${escapeHtml(selectedView.mermaid)}</pre>`;
        html += '</details></div>';
    }

    html += '<div class="attachment-card pj-diagram-card">';
    html += '<h4>フロー図</h4>';
    html += buildGraphSvg(selectedNodes, selectedEdges, `selected-${selectedView ? selectedView.id : 'view'}`, selectedView ? selectedView.layoutHint : '');
    html += '</div>';
    html += '</div>';

    html += '<div class="pj-map-detail-column">';
    html += '<div class="attachment-card"><h4>ノード一覧</h4>';
    html += renderNodeList(selectedNodes);
    html += '</div>';
    html += '<div class="attachment-card"><h4>関係一覧</h4>';
    html += renderEdgeList(selectedEdges);
    html += '</div>';

    if (doc.notes.length) {
        html += '<div class="attachment-card"><h4>補足メモ</h4>';
        html += `<ul class="pj-note-list">${doc.notes.map((note) => `<li>${escapeHtml(note)}</li>`).join('')}</ul>`;
        html += '</div>';
    }

    if (doc.libraries.length) {
        html += '<div class="attachment-card"><h4>推奨ライブラリ</h4>';
        html += '<div class="pj-entity-list">';
        doc.libraries.forEach((library) => {
            html += `<article class="pj-entity-item">
                <div class="pj-entity-item-top"><strong>${escapeHtml(library.id)}</strong></div>
                <div class="pj-entity-item-meta">${escapeHtml(library.package)}</div>
                ${library.note ? `<p class="pj-entity-item-desc">${escapeHtml(library.note)}</p>` : ''}
            </article>`;
        });
        html += '</div></div>';
    }

    html += '<div class="attachment-card"><h4>参照元</h4>';
    html += renderSourceRefs(collectUniqueSourceRefs([
        doc.sourceRefs,
        selectedNodes.flatMap((node) => node.sourceRefs || [])
    ]));
    html += '</div>';
    html += '</div>';
    html += '</div>';

    return html;
}

function getZoomSvg(frame) {
    if (!frame) return null;
    return frame.querySelector('.pj-zoom-stage svg');
}

function setZoomLabel(frame, zoom) {
    const valueEl = frame && frame.querySelector('[data-pj-zoom-value]');
    if (!valueEl) return;
    valueEl.textContent = `${Math.round(zoom * 100)}%`;
}

function initializeZoomFrame(frame, forceBase = false) {
    const svg = getZoomSvg(frame);
    if (!frame || !svg) return;
    const zoom = clampZoom(Number(frame.dataset.zoom || 1));
    const rect = svg.getBoundingClientRect();
    const viewBox = svg.viewBox && svg.viewBox.baseVal ? svg.viewBox.baseVal : null;
    const baseWidth = rect.width || (viewBox ? viewBox.width : 0) || svg.clientWidth || 640;
    const baseHeight = rect.height || (viewBox ? viewBox.height : 0) || svg.clientHeight || 360;
    if (forceBase || !frame.dataset.baseWidth) {
        frame.dataset.baseWidth = String(baseWidth);
        frame.dataset.baseHeight = String(baseHeight);
    }
    applyZoom(frame, zoom, false);
}

function applyZoom(frame, nextZoom, keepCenter = true) {
    if (!frame) return;
    const svg = getZoomSvg(frame);
    const viewport = frame.querySelector('[data-pj-zoom-viewport]');
    if (!svg || !viewport) return;
    const zoom = clampZoom(nextZoom);
    const baseWidth = Number(frame.dataset.baseWidth || 0) || svg.getBoundingClientRect().width || 640;
    const baseHeight = Number(frame.dataset.baseHeight || 0) || svg.getBoundingClientRect().height || 360;
    let ratioX = 0;
    let ratioY = 0;
    if (keepCenter && viewport.scrollWidth > viewport.clientWidth) {
        ratioX = viewport.scrollLeft / Math.max(1, viewport.scrollWidth - viewport.clientWidth);
    }
    if (keepCenter && viewport.scrollHeight > viewport.clientHeight) {
        ratioY = viewport.scrollTop / Math.max(1, viewport.scrollHeight - viewport.clientHeight);
    }

    svg.style.width = `${Math.max(220, baseWidth * zoom)}px`;
    svg.style.height = `${Math.max(140, baseHeight * zoom)}px`;
    svg.style.maxWidth = 'none';
    frame.dataset.zoom = String(zoom);
    setZoomLabel(frame, zoom);

    requestAnimationFrame(() => {
        if (keepCenter) {
            viewport.scrollLeft = Math.max(0, (viewport.scrollWidth - viewport.clientWidth) * ratioX);
            viewport.scrollTop = Math.max(0, (viewport.scrollHeight - viewport.clientHeight) * ratioY);
        } else {
            viewport.scrollLeft = 0;
            viewport.scrollTop = 0;
        }
    });
}

function updateZoomFrame(frame, action) {
    if (!frame) return;
    const current = clampZoom(Number(frame.dataset.zoom || 1));
    if (action === 'in') {
        applyZoom(frame, current + ZOOM_STEP);
        return;
    }
    if (action === 'out') {
        applyZoom(frame, current - ZOOM_STEP);
        return;
    }
    applyZoom(frame, 1, false);
}

function initializeZoomFrames(container, forceBase = false) {
    if (!container) return;
    container.querySelectorAll('[data-pj-zoom-frame]').forEach((frame) => {
        initializeZoomFrame(frame, forceBase);
    });
}

function renderLegacyProjectFlowMap(data) {
    const apps = Array.isArray(data.applications) ? data.applications : [];
    const gateways = Array.isArray(data.apiGateways) ? data.apiGateways : [];
    const httpRoutes = data.httpRoutes && typeof data.httpRoutes === 'object' ? data.httpRoutes : {};
    const flows = Array.isArray(data.flows) ? data.flows : [];
    const graphs = Array.isArray(data.graphs) ? data.graphs : [];

    let html = '';

    html += '<div class="attachment-card">';
    html += '<h4>メタ情報</h4>';
    html += '<dl class="pj-map-kv">';
    html += `<dt>documentType</dt><dd><code>${escapeHtml(data.documentType)}</code></dd>`;
    html += `<dt>schemaVersion</dt><dd>${escapeHtml(data.schemaVersion)}</dd>`;
    if (data.generatedNote) {
        html += `<dt>備考</dt><dd>${escapeHtml(data.generatedNote)}</dd>`;
    }
    html += '</dl></div>';

    html += '<div class="attachment-card">';
    html += '<h4>アプリケーション</h4>';
    if (!apps.length) {
        html += '<p class="pj-map-meta">データがありません。</p>';
    } else {
        apps.forEach((app) => {
            html += `<h5 style="margin: 0.75rem 0 0.35rem; font-size: 0.95rem;">${escapeHtml(app.name || app.id)}</h5>`;
            html += '<dl class="pj-map-kv">';
            html += `<dt>id</dt><dd><code>${escapeHtml(app.id)}</code></dd>`;
            if (app.basePath !== undefined) html += `<dt>basePath</dt><dd><code>${escapeHtml(app.basePath)}</code></dd>`;
            if (app.auth) html += `<dt>auth</dt><dd>${escapeHtml(app.auth)}</dd>`;
            html += '</dl>';
            html += '<p class="pj-map-meta" style="margin-top:0.5rem;">ルート</p>';
            html += renderRoutesHtml(app.routes);
            if (app.nextApiProxies && app.nextApiProxies.length) {
                html += '<p class="pj-map-meta" style="margin-top:0.6rem;">Next.js API プロキシ</p>';
                html += '<div class="pj-map-table-wrap"><table class="pj-map-table"><thead><tr><th>pattern</th><th>mapsTo</th></tr></thead><tbody>';
                app.nextApiProxies.forEach((p) => {
                    html += '<tr>';
                    html += `<td><code>${escapeHtml(p.pattern)}</code></td>`;
                    html += `<td>${escapeHtml(p.mapsTo)}</td>`;
                    html += '</tr>';
                });
                html += '</tbody></table></div>';
            }
        });
    }
    html += '</div>';

    html += '<div class="attachment-card">';
    html += '<h4>API ゲートウェイ</h4>';
    if (!gateways.length) {
        html += '<p class="pj-map-meta">データがありません。</p>';
    } else {
        html += '<div class="pj-map-table-wrap"><table class="pj-map-table"><thead><tr><th>logicalId</th><th>typicalHostExample</th><th>auth</th></tr></thead><tbody>';
        gateways.forEach((g) => {
            html += '<tr>';
            html += `<td><code>${escapeHtml(g.logicalId)}</code></td>`;
            html += `<td>${escapeHtml(g.typicalHostExample)}</td>`;
            html += `<td>${escapeHtml(g.auth)}</td>`;
            html += '</tr>';
        });
        html += '</tbody></table></div>';
    }
    html += '</div>';

    html += '<div class="attachment-card">';
    html += '<h4>HTTP ルート（Lambda）</h4>';
    const gatewayKeys = Object.keys(httpRoutes);
    if (!gatewayKeys.length) {
        html += '<p class="pj-map-meta">データがありません。</p>';
    } else {
        gatewayKeys.forEach((key) => {
            const list = httpRoutes[key];
            html += `<h5 style="margin: 0.75rem 0 0.35rem; font-size: 0.95rem;"><code>${escapeHtml(key)}</code></h5>`;
            if (!Array.isArray(list) || !list.length) {
                html += '<p class="pj-map-meta">—</p>';
            } else {
                html += '<div class="pj-map-table-wrap"><table class="pj-map-table"><thead><tr><th>method</th><th>path</th><th>lambda</th><th>auth</th></tr></thead><tbody>';
                list.forEach((row) => {
                    html += '<tr>';
                    html += `<td><code>${escapeHtml(row.method)}</code></td>`;
                    html += `<td><code>${escapeHtml(row.path)}</code></td>`;
                    html += `<td><code>${escapeHtml(row.lambda)}</code></td>`;
                    html += `<td>${row.auth === false ? 'false' : escapeHtml(row.auth ?? '—')}</td>`;
                    html += '</tr>';
                });
                html += '</tbody></table></div>';
            }
        });
    }
    html += '</div>';

    html += '<div class="attachment-card">';
    html += '<h4>フロー</h4>';
    if (!flows.length) {
        html += '<p class="pj-map-meta">データがありません。</p>';
    } else {
        flows.forEach((flow) => {
            html += `<h5 style="margin: 0.75rem 0 0.35rem; font-size: 0.95rem;">${escapeHtml(flow.titleJa || flow.id)}</h5>`;
            html += `<p class="pj-map-meta"><code>${escapeHtml(flow.id)}</code></p>`;
            if (flow.actors && flow.actors.length) {
                html += `<p class="pj-map-actors">関係者: ${escapeHtml(flow.actors.join(' → '))}</p>`;
            }
            if (flow.steps && flow.steps.length) {
                html += '<ol class="pj-map-steps">';
                flow.steps
                    .slice()
                    .sort((a, b) => (a.order || 0) - (b.order || 0))
                    .forEach((s) => {
                        const actor = s.actor ? `[${escapeHtml(s.actor)}] ` : '';
                        html += `<li>${actor}${escapeHtml(s.actionJa)}</li>`;
                    });
                html += '</ol>';
            }
            if (flow.mermaid) {
                html += '<pre class="pj-map-mermaid" aria-label="Mermaid ソース">' + escapeHtml(flow.mermaid) + '</pre>';
            }
        });
    }
    html += '</div>';

    html += '<div class="attachment-card">';
    html += '<h4>グラフ（ノード/エッジ）</h4>';
    if (!graphs.length) {
        html += '<p class="pj-map-meta">データがありません。</p>';
    } else {
        graphs.forEach((g) => {
            html += `<h5 style="margin: 0.75rem 0 0.35rem; font-size: 0.95rem;">${escapeHtml(g.titleJa || g.id)}</h5>`;
            html += `<p class="pj-map-meta"><code>${escapeHtml(g.id)}</code></p>`;
            if (g.nodes && g.nodes.length) {
                html += '<p class="pj-map-meta">ノード</p>';
                html += '<div class="pj-map-table-wrap"><table class="pj-map-table"><thead><tr><th>id</th><th>label</th><th>type</th></tr></thead><tbody>';
                g.nodes.forEach((n) => {
                    html += '<tr>';
                    html += `<td><code>${escapeHtml(n.id)}</code></td>`;
                    html += `<td>${escapeHtml(n.label)}</td>`;
                    html += `<td>${escapeHtml(n.type)}</td>`;
                    html += '</tr>';
                });
                html += '</tbody></table></div>';
            }
            if (g.edges && g.edges.length) {
                html += '<p class="pj-map-meta" style="margin-top:0.5rem;">エッジ</p>';
                html += '<div class="pj-map-table-wrap"><table class="pj-map-table"><thead><tr><th>from</th><th>to</th><th>label</th></tr></thead><tbody>';
                g.edges.forEach((e) => {
                    html += '<tr>';
                    html += `<td><code>${escapeHtml(e.from)}</code></td>`;
                    html += `<td><code>${escapeHtml(e.to)}</code></td>`;
                    html += `<td>${escapeHtml(e.label)}</td>`;
                    html += '</tr>';
                });
                html += '</tbody></table></div>';
            }
        });
    }
    html += '</div>';

    return html;
}

async function runMermaidOnHosts(container, data) {
    const diagrams = Array.isArray(data.diagrams) ? data.diagrams : [];
    const nonce = ++projectMapState.renderNonce;
    if (typeof window.mermaid === 'undefined' || typeof window.mermaid.render !== 'function') {
        container.querySelectorAll('[data-pj-mermaid-index]').forEach((host) => {
            const idx = Number(host.getAttribute('data-pj-mermaid-index'));
            const d = diagrams[idx];
            if (!d || !d.mermaid) return;
            host.innerHTML = `<p class="pj-map-meta pj-mermaid-fallback">Mermaid ライブラリが読み込まれていないため、図を描画できません。下のソースをコピーして別環境で表示してください。</p>`;
        });
        return;
    }

    const m = window.mermaid;
    if (!mermaidInitialized) {
        try {
            m.initialize({
                startOnLoad: false,
                theme: 'dark',
                securityLevel: 'loose',
                flowchart: { useMaxWidth: true, htmlLabels: true },
                sequence: { useMaxWidth: true }
            });
            mermaidInitialized = true;
        } catch (e) {
            console.warn('mermaid.initialize', e);
        }
    }

    for (let i = 0; i < diagrams.length; i++) {
        const d = diagrams[i];
        if (!d || !d.mermaid) continue;
        const host = container.querySelector(`[data-pj-mermaid-index="${i}"]`);
        if (!host) continue;
        const id = `pjmd_${i}_${safeDomId(d.id || 'd')}`;
        try {
            const { svg } = await m.render(id, d.mermaid);
            if (nonce !== projectMapState.renderNonce) return;
            host.innerHTML = svg;
            host.classList.add('pj-mermaid-rendered');
        } catch (err) {
            console.error('Mermaid render failed', d.id, err);
            host.innerHTML = `<p class="pj-map-error">Mermaid の描画に失敗しました: ${escapeHtml(String(err.message || err))}</p>`;
        }
    }
    initializeZoomFrames(container, true);
}

function renderNormalizedProjectMap() {
    if (!dom.projectMapContent || !projectMapState.normalized) return;
    const doc = projectMapState.normalized;
    const selectedView = getCurrentView(doc);
    if (!selectedView) {
        dom.projectMapContent.innerHTML = '<p class="pj-map-error">表示できる view がありません。</p>';
        return;
    }
    projectMapState.selectedViewId = selectedView.id;
    dom.projectMapContent.innerHTML = buildNormalizedProjectMapHtml(doc, selectedView);
    initializeZoomFrames(dom.projectMapContent, true);
    if (selectedView.mermaid) {
        void runMermaidOnHosts(dom.projectMapContent, { diagrams: [selectedView] });
    }
}

export function renderProjectFlowMap(data) {
    if (!dom.projectMapContent) return;
    ensureProjectMapListeners();
    const normalized = normalizeProjectMapData(data);
    if (normalized) {
        projectMapState.normalized = normalized;
        if (!normalized.views.find((view) => view.id === projectMapState.selectedViewId)) {
            projectMapState.selectedViewId = normalized.views[0] ? normalized.views[0].id : '';
        }
        renderNormalizedProjectMap();
        return;
    }

    projectMapState.normalized = null;
    projectMapState.selectedViewId = '';
    dom.projectMapContent.innerHTML = renderLegacyProjectFlowMap(data);
}

export function setProjectMapFallbackVisible(visible) {
    if (dom.projectMapFileFallback) {
        dom.projectMapFileFallback.hidden = !visible;
    }
}

export function applyProjectFlowMapFromJsonText(text) {
    const data = JSON.parse(text);
    renderProjectFlowMap(data);
    setProjectMapFallbackVisible(false);
}

export async function loadProjectFlowMap() {
    if (!dom.projectMapContent) return;

    if (location.protocol === 'file:') {
        dom.projectMapContent.innerHTML = '';
        setProjectMapFallbackVisible(true);
        return;
    }

    dom.projectMapContent.innerHTML = '<div class="chat-empty">読み込み中…</div>';
    setProjectMapFallbackVisible(false);

    try {
        const candidates = [
            'data/project-flow-map/removed-project-pj.json',
            'data/project-flow-map/project-flow-map.json'
        ];
        let loaded = false;
        for (const candidate of candidates) {
            const url = new URL(candidate, window.location.href).href;
            const res = await fetch(url);
            if (!res.ok) continue;
            const data = await res.json();
            renderProjectFlowMap(data);
            loaded = true;
            break;
        }
        if (!loaded) throw new Error('PJマップ JSON が見つかりません。');
    } catch (err) {
        console.error('PJマップ JSON の読み込みに失敗しました', err);
        dom.projectMapContent.innerHTML = '';
        setProjectMapFallbackVisible(true);
    }
}
