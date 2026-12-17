// HELPERS ---------------------------------------------------------------
function toNumber(value, fallback = 0) {
	const n = Number(value);
	return Number.isFinite(n) ? n : fallback;
}

function getNodeBorderColor(el) {
    return '#d1d9e0';
}

function deselectAllNodes() {
	document.querySelectorAll('.node.selected').forEach(n => n.classList.remove('selected'));
	updateRightPanel(null);
}

function selectNode(node) {
	if (!node) return;
	deselectAllNodes();
	node.classList.add('selected');
	updateRightPanel(node);
    if(details.dataset.open=="false") {
        details.dataset.open = "true";
        details.style.transform = 'translateX(0px)';
        detailsToggle.textContent = '>>';
    }
}

function makeQuestionCard(q) {
    const container = document.createElement('div'); container.className = "qcard";
    const typeChip = document.createElement('div'); typeChip.className = "typechip"; typeChip.textContent = q.type || "Question";
    const qText = document.createElement('p'); qText.className = "qtext"; qText.textContent = q.text;

    container.appendChild(typeChip);container.appendChild(qText);
    return container;
}

function applyNodeTransform(node) {
	const tx = toNumber(node.dataset.tx, 0);
	const ty = toNumber(node.dataset.ty, 0);
	node.style.transform = `translate(${editor.panX + tx}px, ${editor.panY + ty}px)`;
}

function ensureSvgOverlay() {
	let svg = container.querySelector('svg.node-connections');
	if (!svg) {
		svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
		svg.classList.add('node-connections');
		svg.setAttribute('width', '100%');
		svg.setAttribute('height', '100%');
		svg.style.position = 'absolute';
		svg.style.left = '0';
		svg.style.top = '0';
		svg.style.pointerEvents = 'none';
		container.style.position = container.style.position || 'relative';
		container.appendChild(svg);
	}
	return svg;
}

// Compute attach points for nodes relative to container
function getAttachPoints(fromEl, toEl) {
	const cRect = container.getBoundingClientRect();
	const r1 = fromEl.getBoundingClientRect();
	const r2 = toEl.getBoundingClientRect();

	const fromX = r1.right - cRect.left;
	const fromY = r1.top + r1.height / 2 - cRect.top;
	const toX = r2.left - cRect.left;
	const toY = r2.top + r2.height / 2 - cRect.top;

	return { fromX, fromY, toX, toY };
}

// Create a smooth cubic Bezier path from right side of `fromEl` to left side of `toEl`
function connectRightToLeft(fromEl, toEl, fromHandle = null, toHandle = null) {
	const svg = ensureSvgOverlay();
	const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
	const border = getNodeBorderColor(fromEl);
	path.setAttribute('stroke', border);
	path.setAttribute('stroke-width', '2');
	path.setAttribute('fill', 'none');
	svg.appendChild(path);

	// choose default handles if not specified
	const fh = fromHandle || fromEl.querySelector('.attach-right');
	const th = toHandle || toEl.querySelector('.attach-left');

	// enforce single output per start handle: remove existing connection from same fromHandle
	for (let i = editor.connections.length - 1; i >= 0; i--) {
		const c = editor.connections[i];
		if (fh && c.fromHandle === fh) {
			try { c.path.parentNode.removeChild(c.path); } catch (e) {}
			exportState.connections.splice(i, 1);
			editor.connections.splice(i, 1);
		}
	}

	const conn = { from: fromEl, to: toEl, fromHandle: fh, toHandle: th, path };
	conn.type = 'side';
	editor.connections.push(conn);
	updateConnectionPath(conn);
	return path;

}

function handleIndexFromEl(handleEl) {
	if (!handleEl) return 0;
	if (handleEl.dataset && handleEl.dataset.handleIndex !== undefined) return Number(handleEl.dataset.handleIndex || 0);
	if (handleEl.id) {
		const parts = handleEl.id.split('-');
		const last = parts[parts.length - 1];
		const n = Number(last);
		if (Number.isFinite(n)) return n;
	}
	return 0;
}

function exportSurveyAsJson() {
	/*const exportObj = {};
	exportObj.id = `export-${Date.now()}`;
	exportObj.title = (editor.title || 'Exported Survey');
	exportObj.root = editor.root || (editor.nodes && editor.nodes[0] && editor.nodes[0].id) || null;
	// nodes: serialize editor.nodes (deep copy)
	exportObj.nodes = JSON.parse(JSON.stringify(editor.nodes || []));
	// connections: map editor.connections to serializable objects
	exportObj.connections = (editor.connections || []).map(c => {
		const fromId = c.from && c.from.id ? c.from.id : (c.from && c.from.dataset && c.from.dataset.id) || null;
		const toId = c.to && c.to.id ? c.to.id : (c.to && c.to.dataset && c.to.dataset.id) || null;
		return {
			from: fromId,
			fromHandle: handleIndexFromEl(c.fromHandle),
			to: toId,
			toHandle: handleIndexFromEl(c.toHandle)
		};
	}).filter(x => x.from && x.to);*/

	const dataStr = JSON.stringify(exportState);
	const blob = new Blob([dataStr], { type: 'application/json' });
	const url = URL.createObjectURL(blob);
	const a = document.createElement('a');
	a.href = url;
	a.download = 'survey-export.json';
	document.body.appendChild(a);
	a.click();
	a.remove();
	URL.revokeObjectURL(url);
}

function fetchNodeTypes() {
	// really fetch data from backend

	const unusedQgroups = [
		{
			id: "qg-free-I",
			type: "QGroupNode",
			title: "BDI",
			description: "Here, we inquire about depressive symptoms to establish a baseline estimation of the subject's wellbeing.",
			cta: "Answer intuitively on a scale from 1 to 10. Remember, there are no right or wrong answers.",
			level: 1,
			in: 1,
			out: 1,
			questions: [
				{
					id: "qf-1", text: "How lonely have you felt in the last 4 weeks?", type: "numeric",
				},
				{
					id: "qf-2", text: "Did your weight change significantly in the last month?", type: "numeric"
				}
			]
		},
		{
			id: "qg-free-II",
			type: "QGroupNode",
			title: "D2",
			description: "Here, we test vigilance and accuracy.",
			cta: "Do your best, you can not lose!",
			level: 1,
			in: 1,
			out: 1,
			questions: [
				{
					id: "qf-1", text: "How many d's?", type: "numeric"
				},
				{
					id: "qf-2", text: "How many b's?", type: "numeric"
				}
			]
		},
	]
	const controlNodeTypes = [
		{
			type: "BranchingNode"
		},
		{
			type: "BalancingNode"
		},
	]

	return { unused: unusedQgroups, control: controlNodeTypes }
}

function autoLoadSample() {
	const samplePath = 'surveys/sampleeditor.json';
	const run = async () => {
		try {
			await window.nodeflow.loadSurveyFromUrl(samplePath);
		} catch (err) {
			console.warn('Failed to load sample via fetch, falling back to embedded JSON', err);
			const script = document.getElementById('sampleSurvey');
			if (script && script.textContent) {
				const raw = script.textContent.trim();
				try {
					const obj = JSON.parse(raw);
					window.nodeflow.loadSurveyFromObject(obj);
				} catch (e1) {
					// try to recover by extracting the first JSON object in the script content
					try {
						const first = raw.indexOf('{');
						const last = raw.lastIndexOf('}');
						if (first !== -1 && last !== -1 && last > first) {
							const sub = raw.substring(first, last + 1);
							const obj = JSON.parse(sub);
							window.nodeflow.loadSurveyFromObject(obj);
							return;
						}
					} catch (e2) {
						console.error('Failed to recover embedded sample survey', e2);
					}
					console.error('Failed to parse embedded sample survey', e1);
				}
			} else {
				console.warn('No embedded sample survey found in page');
			}
		}
	};
	if (document.readyState === 'complete' || document.readyState === 'interactive') run(); else window.addEventListener('DOMContentLoaded', run);
}


// CLASSES ----------------------------------------------------------------

class Node {
    constructor(level, type, input, output){
        this.level = level;
        this.type = type;
        this.in = input;
        this.out = output;
        this.connections = [];
    }
}

// store information that needs to be exported here
/**
 * nodes
 * connections
 * meta
 * */
class SurveyState {
	constructor(id = null, title = null){
		this.id = id;
		this.title = title;
		this.nodes = [];
		this.connections = [];
		this.meta = {}
	}
	validate(){
		// check if one root node
		// check if no unreachable nodes
		// check if branching can be performed in current order
		// check if conditions complete
		// 
	 }
}

/**
 * unused questions groups, control node types
 */
class EditorMeta {
	constructor(){
		this.unusedQGroups = [];
		this.controlNodeTypes = [];
		this.jsonUrl = "http://127.0.0.1:5900/survey.json"
	}
}

// store information needed for the panning, dragging, etc. here
/**
 * draggingNode
 * draggingStart
 * origT
 */
class EditorState {
	constructor(){
		this.root = null;
		this.nodes = [];
		this.connections = [];
		// dragging node state
		this.draggingNode = null;
		this.dragStartX = 0;
		this.dragStartY = 0;
		this.origTx = 0;
		this.origTy = 0;
		// connector preview
		this.draggingConnector = null; // { fromNode, fromHandle, path, startX, startY, pointerId }
	}
}

class SurveyModel{
	constructor(){
		this.root = null;
		this.nodes = [];
		this.connections = [];
		// dragging node state
		this.draggingNode = null;
		this.dragStartX = 0;
		this.dragStartY = 0;
		this.origTx = 0;
		this.origTy = 0;
		// connector preview
		this.draggingConnector = null; // { fromNode, fromHandle, path, startX, startY, pointerId }
	}
}

class QGroupNode extends Node {
    constructor(level, type, input, output){
        super(level, type, input, output);
        this.questions = [];
    }
}

class BranchingNode extends Node {
    constructor(level, type, input, output){
        super(level, type, input, output);
        this.conditions = []; // { condition, nextNodeId }
    }
}

class BalancingNode extends Node {
    constructor(level, type, input, output){
        super(level, type, input, output);
    }
}

// Create a node element from a selected palette type at given tx/ty (container-relative, without pan)
function createNodeFromType(type, tx = 0, ty = 0) {
	const id = `${type.toLowerCase()}-${Date.now()}`;
	const el = craftNode({
		type: type,
		in: 1,
		out: 2,
		title: type,
		id: id
	}, exportState.connections, 1, 2);

	container.appendChild(el);
	// set position (account for pan)
	el.dataset.tx = String(tx || 0);
	el.dataset.ty = String(ty || 0);
	applyNodeTransform(el);
	makeNodeDraggable(el);
	layoutAttachHandles(el);
	updateConnections();
	// add to Survey state
	const content = el.querySelector(".node-content")
	const model = { id, type, title: type, in: Number(content.dataset.in), out: Number(content.dataset.out) };

	switch(type){
		case "QGroupNode":
			console.log("Unexpected QGroupNode in createNodeFromType")
		case "BranchingNode":
			let mockConditions = []
			for(let i = 0; i < Number(content.dataset.out); i++){
				mockConditions.push({
					handleId: i,
					targetId: "example"+i,
					to: null,
					expr: `${i}==${i}`
				})
			}
			model.conditions = mockConditions;
		case "BalancingNode":
			model.covariates = []
			model.groups = [{
				name: "Example1",
				groupId: "g1",
				to: null,
				handleId: 0
			}, {
				name: "Example2",
				groupId: "g2",
				to: null,
				handleId: 1
			}],
			model.mode = "random"
	}

	exportState.nodes.push(model);
	editor.nodes.push(model);
	return el;
}

function getNodeCard(node){
	const card = document.createElement("div"); card.className="node-type-card";
	switch(node.type){
		case "QGroupNode":
			const title = document.createElement("h3"); title.innerHTML=node.title;
			// const description = document.createElement("p"); description.innerHTML=node.description;
			const count = document.createElement("p"); count.innerHTML=`${node.questions.length} Questions`;

			card.appendChild(title);
			//card.appendChild(description);
			card.appendChild(count);
			break;
		case "BranchingNode":
			card.classList.add("control-node-card");
			card.innerHTML=`<span>Branch</span><img src='./assets/branch.svg'>`;
			break;

		case "BalancingNode":
			card.classList.add("control-node-card");
			card.innerHTML=`<span>Balance</span><img src='./assets/balance.svg'>`
			break;
	}

	return card;
}

// Initialize palette card pointer handlers
function initPalette() {
	const palette = document.getElementById('leftPalette');
	if (!palette) return;

	const { unused, control } = fetchNodeTypes();

	for(let i = 0; i < unused.length; i++){
		const qg = unused[i]

		const card = getNodeCard(qg);

		card.addEventListener('pointerdown', (ev) => {
			ev.preventDefault();
			// start dragging a ghost and preserve pointer offset inside the card
			const rect = card.getBoundingClientRect();
			const offsetX = ev.clientX - rect.left;
			const offsetY = ev.clientY - rect.top;
			// clone content and preserve its classes/styles so it looks identical while dragging
			const ghost = card.cloneNode(true);
			ghost.classList.add('drag-ghost');
			// copy computed size and visual styles so layout matches exactly when moved to body
			const cs = window.getComputedStyle(card);
			ghost.style.width = rect.width + 'px';
			ghost.style.height = rect.height + 'px';
			ghost.style.boxSizing = cs.boxSizing || 'border-box';
			const props = [
				'padding','margin','border','borderRadius','background','backgroundColor','color',
				'fontFamily','fontSize','fontWeight','lineHeight','boxShadow','display','alignItems','justifyContent'
			];
			props.forEach(p => {
				try { const v = cs.getPropertyValue(p); if (v) ghost.style.setProperty(p, v); } catch(e) {}
			});
			ghost.style.left = (ev.clientX - offsetX) + 'px';
			ghost.style.top = (ev.clientY - offsetY) + 'px';
			ghost.style.transform = 'none';
			document.body.appendChild(ghost);
			editor.draggingType = { type: qg.type, ghost, pointerId: ev.pointerId, offsetX, offsetY, qgid: qg.id };
			try { card.setPointerCapture(ev.pointerId); } catch (e) {}
		});
		palette.appendChild(card);
	}

	for(let i = 0; i < control.length; i++){
		const c = control[i]

		const card = getNodeCard(c);

		card.addEventListener('pointerdown', (ev) => {
			ev.preventDefault();
			// start dragging a ghost and preserve pointer offset inside the card
			const rect = card.getBoundingClientRect();
			const offsetX = ev.clientX - rect.left;
			const offsetY = ev.clientY - rect.top;
			// clone content and preserve its classes/styles so it looks identical while dragging
			const ghost = card.cloneNode(true);
			ghost.classList.add('drag-ghost');
			// copy computed size and visual styles so layout matches exactly when moved to body
			const cs = window.getComputedStyle(card);
			ghost.style.width = rect.width + 'px';
			ghost.style.height = rect.height + 'px';
			ghost.style.boxSizing = cs.boxSizing || 'border-box';
			const props = [
				'padding','margin','border','borderRadius','background','backgroundColor','color',
				'fontFamily','fontSize','fontWeight','lineHeight','boxShadow','display','alignItems','justifyContent'
			];
			props.forEach(p => {
				try { const v = cs.getPropertyValue(p); if (v) ghost.style.setProperty(p, v); } catch(e) {}
			});
			ghost.style.left = (ev.clientX - offsetX) + 'px';
			ghost.style.top = (ev.clientY - offsetY) + 'px';
			ghost.style.transform = 'none';
			document.body.appendChild(ghost);
			editor.draggingType = { type: c.type, ghost, pointerId: ev.pointerId, offsetX, offsetY };
			try { card.setPointerCapture(ev.pointerId); } catch (e) {}
		});
		palette.appendChild(card);
	}

	/* const cards = Array.from(palette.querySelectorAll('.node-type-card'));
	cards.forEach(card => {
		card.style.touchAction = 'none';
		card.addEventListener('pointerdown', (ev) => {
			ev.preventDefault();
			// start dragging a ghost and preserve pointer offset inside the card
			const rect = card.getBoundingClientRect();
			const offsetX = ev.clientX - rect.left;
			const offsetY = ev.clientY - rect.top;
			// clone content and preserve its classes/styles so it looks identical while dragging
			const ghost = card.cloneNode(true);
			ghost.classList.add('drag-ghost');
			// copy computed size and visual styles so layout matches exactly when moved to body
			const cs = window.getComputedStyle(card);
			ghost.style.width = rect.width + 'px';
			ghost.style.height = rect.height + 'px';
			ghost.style.boxSizing = cs.boxSizing || 'border-box';
			const props = [
				'padding','margin','border','borderRadius','background','backgroundColor','color',
				'fontFamily','fontSize','fontWeight','lineHeight','boxShadow','display','alignItems','justifyContent'
			];
			props.forEach(p => {
				try { const v = cs.getPropertyValue(p); if (v) ghost.style.setProperty(p, v); } catch(e) {}
			});
			ghost.style.left = (ev.clientX - offsetX) + 'px';
			ghost.style.top = (ev.clientY - offsetY) + 'px';
			ghost.style.transform = 'none';
			document.body.appendChild(ghost);
			editor.draggingType = { type: card.dataset.type, ghost, pointerId: ev.pointerId, offsetX, offsetY };
			try { card.setPointerCapture(ev.pointerId); } catch (e) {}
		});
	});*/
}

function updateQGroupPanel(node, panel) {
	// display QGroup info
	const details = document.createElement("div"); details.className="qg-details";
	const title = document.createElement("h4"); title.className="qg-title";
	const stats = document.createElement("p"); stats.className="qg-stats";
	
	title.innerHTML=node.title;
	stats.innerHTML=`${node.questions.length} question(s)`;

	details.appendChild(title);
	
	if(node.description != undefined){
		const desc = document.createElement("p"); desc.className="qg-desc";
		desc.innerHTML=node.description;
		details.appendChild(desc);
	}
	details.appendChild(stats);
	// display Questions
	const qcontainer = document.createElement("div"); qcontainer.className="qcontainer";
	node.questions.forEach(q => {
		const d = document.createElement("details"); d.name=node.id;
		const s = document.createElement("summary");
		const qdiv = document.createElement("div");qdiv.className="qdiv"

		s.innerHTML=`<div>${q.id}</div><div class="qchip">${q.type}</div>`;
		qdiv.innerHTML=`<div class="qdetails">${q.text}</div>`;

		d.appendChild(s);d.appendChild(qdiv);
		qcontainer.appendChild(d);
	});

	panel.appendChild(details);
	panel.appendChild(qcontainer);
}

function makeEditField(val, object, prop, el){
	const inp = document.createElement("input");inp.type="text";inp.classList.add("cond-input");
	inp.value=val;
	inp.addEventListener("change", ev => {
		object[prop] = inp.value;
		updateRightPanel(el);
	});
	return inp;
}

function updateBranchingPanel(node, panel, el) {
	const conds = node.conditions;
	const usedVars = []
	conds.forEach(el => usedVars.push(el.expr.split(" ")[0]))
	
	// Details
	const details = document.createElement("div"); details.className="qg-details";
	const title = document.createElement("h4"); title.className="qg-title";
	const stats = document.createElement("p"); stats.className="qg-stats";
	
	title.innerHTML=node.title;
	stats.innerHTML=`<p>${conds.length} condition(s)</p><p>Variables: ${[...new Set(usedVars)]}</p>`;

	details.appendChild(title);
	details.appendChild(stats);

	panel.appendChild(details);
	// draw conditions
	const condDiv = document.createElement("ul");condDiv.className="cond-container";
	conds.forEach((cond, idx) => {
		const handleIdx = cond.handleId;
		// make addable, deletable, updatable
		const c = document.createElement("li");c.className="cond-item";
		const inp = document.createElement("input");inp.className="cond-input";
		inp.id=`to-${cond.handleId}`;inp.name=`to-${cond.handleId}`;inp.value=cond.expr;
		
		inp.addEventListener("change", ev => {
			cond.expr = ev.target.value;
			updateRightPanel(el);
		});

		const inf = document.createElement("div");inf.className="cond-info";
		const to = document.querySelector(`#${cond.to}`);
		inf.innerHTML=`→ ${cond.to}`;
		inf.addEventListener("mouseover", () => {to.classList.add("selected-preview")});
		inf.addEventListener("mouseout", () => {to.classList.remove("selected-preview")});
		
		const del = document.createElement("button");del.className="cond-delete";
		del.innerHTML="✕";

		let handleCleared = false;
		let idxToSlice = null;
		del.addEventListener("click", (ev)=>{
			const oldConnections = exportState.connections;
			oldConnections.forEach((conn, idx) => {
				if(conn.from == node.id && conn.to == cond.to){
					if (conn.fromHandle == cond.handleId){
						idxToSlice = idx;
						const old = editor.connections.splice(idx, 1)[0];
						try { 
							const svg = container.querySelector('svg.node-connections');
							const content = old.from.querySelector('.node-content');
							svg.removeChild(old.path);
							content.removeChild(old.fromHandle);
							handleCleared = true;
						} catch (e) {
							console.log(e);
						}
					}
				}
				// when deleting unconnected node, still update fromHandle of other connections
				if(conn.from == node.id && conn.fromHandle > cond.handleId){
					exportState.connections[idx].fromHandle = conn.fromHandle -1;
				}
			});

			if(idxToSlice != null){
				exportState.connections.splice(idxToSlice, 1);
			}

			// remove condition
			node.conditions.splice(idx, 1);

			//
			const content = el.querySelector('.node-content');
			
			if (!handleCleared){
				const oldHandles = Array.from(content.querySelectorAll(".attach-right"));
				const oldHandle = oldHandles.filter((handle) => handle.dataset.handleIndex == cond.handleId)[0];
				content.removeChild(oldHandle);
			};

			// update handle association for each condition/branch
			node.conditions.forEach((cond, i) => cond.handleId = i);

			// update node's out count so handles render
			if (content) { content.dataset.out = String(node.conditions.length); }

			layoutAttachHandles(el);
			updateConnections();
			// re-render panel
			updateRightPanel(el);
		});
		c.appendChild(inp);
		c.appendChild(inf);
		c.appendChild(del);
		condDiv.appendChild(c);
	})

	const add = document.createElement('button'); add.type = 'button'; add.className = 'add-btn'; add.textContent = '+ Add Condition';
	add.addEventListener('click', () => {
		// update node's out count so handles render
		const content = el.querySelector('.node-content');
		
		const newCond = { handleId: null, targetId: ``, expr: 'example', to: null };
		node.conditions.push(newCond);
		node.conditions.forEach((cond, i) => {cond.handleId = i;}); // update handleId for all conditions
		
		if (content) { content.dataset.out = String(node.conditions.length); }
		// node.out = node.out + 1;

		layoutAttachHandles(el);
		updateConnections();
		// re-render panel
		updateRightPanel(el);
	});

	condDiv.appendChild(add);

	panel.appendChild(condDiv)
}

function updateBalancingPanel(node, panel, el) {
	const groups = node.groups;
	
	// Build & append Details
	const details = document.createElement("div"); details.className="qg-details";
	const title = document.createElement("h4"); title.className="qg-title";
	const stats = document.createElement("p"); stats.className="qg-stats";
	
	title.innerHTML=node.title;
	stats.innerHTML=`<p>${groups.length} Groups</p><p>Mode: ${node.mode}</p>`;

	details.appendChild(title);
	details.appendChild(stats);

	panel.appendChild(details);

	// Build and append balance mode toggle
	const toggleContainer = document.createElement("div"); toggleContainer.className="toggle-container";
	const modeInfo = document.createElement("p"); modeInfo.className="qg-desc";
	modeInfo.innerHTML=`${node.mode}`;
	const toggle = document.createElement("div");toggle.className="mode-toggle";
	const bal = document.createElement("div");bal.classList.add("toggle-bal", "toggle-option");
	const rand = document.createElement("div");rand.classList.add("toggle-rand", "toggle-option");

	if(node.mode=="random"){ rand.classList.add("selected-toggle"); }
	if(node.mode=="balanced"){ bal.classList.add("selected-toggle"); }

	bal.innerHTML="<img src='./assets/balance_dark.svg'>";
	rand.innerHTML="<img src='./assets/dice.svg'>";

	// toggle functionality
	toggle.addEventListener("click", (ev) => {
		if(node.mode == "random"){
			node.mode = "balanced";
			rand.classList.remove("selected-toggle");
			bal.classList.add("selected-toggle");

			updateRightPanel(el);
		} else {
			node.mode = "random";
			bal.classList.remove("selected-toggle");
			rand.classList.add("selected-toggle");

			updateRightPanel(el);
		}
	});

	toggle.appendChild(bal);toggle.appendChild(rand);
	toggleContainer.appendChild(modeInfo); toggleContainer.appendChild(toggle);

	panel.appendChild(toggleContainer);

	// GROUPS
	const gc = document.createElement("ul"); gc.className="cond-container";
	const gcTitle = document.createElement("h3");gcTitle.classList.add("qg-title");gcTitle.innerHTML="Groups";
	gc.appendChild(gcTitle);

	groups.forEach((g, i) => {
		// make and append content for group card
		const item = document.createElement("li"); item.classList.add("group-item");
		const header = document.createElement("div");header.className="qg-title";header.innerHTML=g.name;
		const details = document.createElement("div");details.className="qg-desc";details.innerHTML=g.handleId;
		const to = document.createElement("aside");to.innerHTML=`→${g.to}`;
		const name = makeEditField(g.name, g, "name", el);name.placeholder="Name";
		const gId = makeEditField(g.groupId, g, "groupId", el);gId.placeholder="Group-ID";

		item.appendChild(header);item.appendChild(details);item.appendChild(name); item.appendChild(gId); item.appendChild(to);

		// delete button
		const del = document.createElement("button");del.className="del-btn";
		del.innerHTML="✕";

		const toNode = document.querySelector(`#${g.to}`);
		item.addEventListener("mouseover", () => {toNode.classList.add("selected-preview")});
		item.addEventListener("mouseout", () => {toNode.classList.remove("selected-preview")});

		del.addEventListener("click", ()=>{
			let handleCleared = false;
			let idxToSlice = null;
			const oldConnections = exportState.connections;

			oldConnections.forEach((conn, idx) => {
				if(conn.from == node.id && conn.to == g.to){
					if (conn.fromHandle == g.handleId){
						// store index of connection that needs to be removed for later
						idxToSlice = idx;
						// remove editor connection representation
						const old = editor.connections.splice(idx, 1)[0];
						try { 
							const svg = container.querySelector('svg.node-connections');
							const content = old.from.querySelector('.node-content');
							svg.removeChild(old.path);
							content.removeChild(old.fromHandle);
							handleCleared = true;
						} catch (e) {
							console.log(e);
						}
					}
				}
				// when deleting node, update fromHandle of later connections
				if(conn.from == node.id && conn.fromHandle > g.handleId){
					exportState.connections[idx].fromHandle = conn.fromHandle - 1;
				}
			});

			// remove condition
			if(idxToSlice != null){
				exportState.connections.splice(idxToSlice, 1);
			}

			node.groups.splice(i, 1);

			const content = el.querySelector('.node-content');
			const oldHandles = Array.from(content.querySelectorAll(".attach-right"));
			const oldHandle = oldHandles.filter((handle) => handle.dataset.handleIndex == g.handleId)[0];
			
			// clear unconnected handle manually
			if (!handleCleared){ content.removeChild(oldHandle) };
			
			// update handleIds of remaining groups to prevent gaps
			node.groups.forEach((g, i) => {g.handleId = i;});

			// update node's out count so handles render correctly
			if (content) { content.dataset.out = String(node.groups.length); }

			layoutAttachHandles(el);
			updateConnections();
			// re-render panel
			updateRightPanel(el);
		});

		item.appendChild(del);
		gc.appendChild(item);
	});

	panel.appendChild(gc);

	// ADD GROUP BUTTON
	const add = document.createElement("button");add.classList.add("add-btn");
	add.innerHTML="+ Add Group";
	const content = el.querySelector('.node-content');

	add.addEventListener("click", (ev)=>{
		node.groups.push({
			name: "New Group",
			groupId: `group${node.groups.length + 1}`,
			to: null,
			handleId: ''
		});
		node.groups.forEach((g, i) => {g.handleId = i;}); // update handleId for all groups
		
		if (content) { content.dataset.out = String(node.groups.length); }
		// node.out = node.out + 1;

		layoutAttachHandles(el);
		updateConnections();
		updateRightPanel(el);
	});

	panel.appendChild(add);
}	


// LOGIC -----------------------------------------------------------------
function updateRightPanel(node) {
	const panel = document.getElementById('rightPanelContent');
	if (!panel) return;
	if (!node) {
		panel.innerHTML = 'Select a node to see details';
		return;
	}

	const model = exportState.nodes.find((n) => n.id == node.id)

	// build panel DOM
	panel.innerHTML = '';

	switch(model.type){
		case "QGroupNode":
			updateQGroupPanel(model, panel);
			break;
		case "BranchingNode":
			updateBranchingPanel(model, panel, node);
			break;
		case "BalancingNode":
			updateBalancingPanel(model, panel, node);
			break;
	}
}

function deleteNode(node) {
    console.log("Deleting node: " + node.id);
	if (!node) return;
	// clear drag state if needed
	if (editor.draggingNode === node) editor.draggingNode = null;
	// remove any connections referencing this node
	for (let i = editor.connections.length - 1; i >= 0; i--) {
		const c = editor.connections[i];
		if (c.from === node || c.to === node) {
			try { c.path.parentNode.removeChild(c.path); } catch (e) {}
			editor.connections.splice(i, 1);
		}
	}
    console.log("Deleting node: " + node.id);
	// remove DOM node
	try { node.parentNode.removeChild(node); } catch (e) { console.log(e.message)}
	updateConnections();

	// remove from Survey state
	try {
		if (editor.nodes) editor.nodes = editor.nodes.filter(n => n.id !== node.id);
		exportState.nodes = exportState.nodes.filter(n => n.id != node.id);
	} catch (e) {}
}

function layoutAttachHandles(el) {
	const content = el.querySelectorAll('.node-content')[0];
	const oldSize = content.querySelectorAll('.attach-right').length;
	const oldHandles = Array.from(content.querySelectorAll('.attach-right'));
    const outCount = Number(content.dataset.out) || 0;
	const inCount = Number(content.dataset.in) || 0;
	content.style.minHeight = 35 * outCount + "px";
    let percent = 100 / (outCount + 1);
	
	// reposition old handles
    if(oldSize > 0){
        for(let i = 0; i < oldSize; i++) {
            oldHandles[i].style.top = (i + 1) * percent + '%';
			oldHandles[i].dataset.handleIndex = String(i);
    	}
    }

	if (outCount > oldSize) {
		for(let i = oldSize; i < outCount; i++) {
			const el = document.createElement('div');
			el.classList.add('attach-right');
			el.dataset.handleIndex = String(i);
			el.style.top = (i + 1) * percent + '%';
			el.style.transform = 'translateY(-50%)';
			content.appendChild(el);
		};
	}

	if (inCount > content.querySelectorAll('.attach-left').length) {
		for(let i = 0; i < inCount; i++) {
			const el = document.createElement('div');
			el.classList.add('attach-left');
			el.dataset.handleIndex = String(i);
			el.style.transform = 'translateY(-50%)';
			content.appendChild(el);
		};
	}
}

function startConnectorDrag(fromNode, ev) {
	const svg = ensureSvgOverlay();
	const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
	const stroke = getNodeBorderColor(fromNode);
	path.setAttribute('stroke', stroke);
	path.setAttribute('stroke-width', '2');
	path.setAttribute('fill', 'none');
	path.setAttribute('stroke-dasharray', '6 6');
	svg.appendChild(path);

	const cRect = container.getBoundingClientRect();
	const handle = ev.target && ev.target.closest ? ev.target.closest('.attach-right') : null;
	const r = handle ? handle.getBoundingClientRect() : fromNode.getBoundingClientRect();
	const startX = (r.left + r.width / 2) - cRect.left;
	const startY = (r.top + r.height / 2) - cRect.top;

	editor.draggingConnector = { fromNode, fromHandle: handle, path, startX, startY, pointerId: ev.pointerId };
	// initial draw
	updateConnectorPreview(ev);
}

function updateConnectorPreview(ev) {
	if (!editor.draggingConnector) return;
	const { path, startX, startY } = editor.draggingConnector;
	const cRect = container.getBoundingClientRect();
	const endX = ev.clientX - cRect.left;
	const endY = ev.clientY - cRect.top;
	const dx = Math.abs(endX - startX);
	const offset = Math.max(30, dx * 0.5);
	const cx1 = startX + offset;
	const cx2 = endX - offset;
	const d = `M ${startX} ${startY} C ${cx1} ${startY} ${cx2} ${endY} ${endX} ${endY}`;
	path.setAttribute('d', d);

	// highlight potential target
	const el = document.elementFromPoint(ev.clientX, ev.clientY);
	document.querySelectorAll('.attach-left.highlight').forEach(e => e.classList.remove('highlight'));
	if (el) {
		const left = el.closest && el.closest('.attach-left');
		if (left) left.classList.add('highlight');
	}
}

function endConnectorDrag(ev) {
	if (!editor.draggingConnector) return;
	const { fromNode, fromHandle, path } = editor.draggingConnector;

	const el = document.elementFromPoint(ev.clientX, ev.clientY);
	let droppedOn = null;
	let droppedOnHandle = null;
	if (el) {
		const left = el.closest && el.closest('.attach-left');
		if (left) {
			droppedOnHandle = left;
			droppedOn = left.closest('.node');
		}
	}

	// remove preview path
	try { path.parentNode.removeChild(path); } catch (e) { /* ignore */ }
	document.querySelectorAll('.attach-left.highlight').forEach(e => e.classList.remove('highlight'));

	if (droppedOn && droppedOn !== fromNode) {
		// ensure one-to-one: remove any existing connection from this exact start handle
		connectRightToLeft(fromNode, droppedOn, fromHandle, droppedOnHandle);

		const model = exportState.nodes.find(n => n.id == fromNode.id);

		// adapt export state
		exportState.connections.push({
			from: fromNode.id, 
			to: droppedOn.id, 
			fromHandle: Number(fromHandle.dataset.handleIndex), 
			toHandle: Number(droppedOnHandle.dataset.handleIndex)
		})

		console.log(exportState.connections);

		if(model.type == "BranchingNode"){
			const cond = model.conditions.find(c => c.handleId == String(fromHandle.dataset.handleIndex));
			cond.to = droppedOn.id;
		}

		if(model.type == "BalancingNode"){
			const group = model.groups.find(c => c.handleId == String(fromHandle.dataset.handleIndex));
			group.to = droppedOn.id;
		}
	}

	editor.draggingConnector = null;
}

function updateConnectionPath(conn) {
	const { from, to, fromHandle, toHandle, path } = conn;

	if( from == to ) { return };
	const cRect = container.getBoundingClientRect();
	const r1 = fromHandle ? fromHandle.getBoundingClientRect() : from.getBoundingClientRect();
	const r2 = toHandle ? toHandle.getBoundingClientRect() : to.getBoundingClientRect();


	// center points
	let fromX = (r1.left + r1.width / 2) - cRect.left;
	let fromY = (r1.top + r1.height / 2) - cRect.top;
	let toX = (r2.left + r2.width / 2) - cRect.left;
	let toY = (r2.top + r2.height / 2) - cRect.top;

	// offset endpoints slightly outward so the path doesn't cover the handle
	const outOffset = 8; // pixels
	if (fromHandle) fromX += outOffset; else fromX += Math.max(6, r1.width / 2 + outOffset);
	if (toHandle) toX -= outOffset; else toX -= Math.max(6, r2.width / 2 + outOffset);


	const dx = Math.abs(toX - fromX);
	const offset = Math.max(30, dx * 0.5);
	const cx1 = fromX + offset;
	const cy1 = fromY;
	const cx2 = toX - offset;
	const cy2 = toY;
	const d = `M ${fromX} ${fromY} C ${cx1} ${cy1} ${cx2} ${cy2} ${toX} ${toY}`;
	path.setAttribute('d', d);
}

function updateConnections() {
	for (const c of editor.connections) {
		updateConnectionPath(c);
	}
}

// Attach pointer handlers to a node element
function makeNodeDraggable(node) {
	node.dataset.tx = node.dataset.tx || '0';
	node.dataset.ty = node.dataset.ty || '0';
	applyNodeTransform(node);
	node.style.touchAction = 'none';
	node.style.userSelect = 'none';
	node.style.position = node.style.position || 'relative';

	node.addEventListener('pointerdown', (ev) => {
		// If pointerdown originates from the delete button, ignore here
		if (ev.target && (ev.target.closest && ev.target.closest('.delete-btn'))) {
			return;
		}
		// If pointerdown originates from an attach handle, run attach-specific behavior
		if (ev.target && (ev.target.closest('.attach-right') || ev.target.closest('.attach-left'))) {
			const isRight = !!ev.target.closest('.attach-right');
			if (isRight) {
				// start connector drag from the node's right attach
				ev.preventDefault();
				ev.stopPropagation();
				startConnectorDrag(node, ev);
				try { ev.target.closest('.attach-right').setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
			}
			return;
		}
		ev.preventDefault();
		editor.draggingNode = node;
		node.setPointerCapture(ev.pointerId);

		editor.dragStartX = ev.clientX;
		editor.dragStartY = ev.clientY;
		editor.origTx = toNumber(node.dataset.tx, 0);
		editor.origTy = toNumber(node.dataset.ty, 0);
	});

	node.addEventListener('pointermove', (ev) => {
		// local move handler: only update when this node has pointer capture
		if (editor.draggingNode !== node) return;
		if (ev.pressure === 0 && ev.buttons === 0) return;
		const dx = ev.clientX - editor.dragStartX;
		const dy = ev.clientY - editor.dragStartY;
		const newX = editor.origTx + dx;
		const newY = editor.origTy + dy;

		node.dataset.tx = String(newX);
		node.dataset.ty = String(newY);
		applyNodeTransform(node);
		updateConnections();
	});

	node.addEventListener('pointerup', (ev) => {
		try { node.releasePointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
		editor.draggingNode = null;
	});

	// selection on click
	node.addEventListener('click', (ev) => {
		// ignore clicks originating from the delete button
		ev.stopPropagation();
		selectNode(node);
	});

	// create delete button if missing
	if (!node.querySelector('.delete-btn')) {
		const del = document.createElement('button');
		del.className = 'delete-btn';
		del.type = 'button';
		del.title = 'Delete node';
		del.textContent = '✕';
		node.appendChild(del);
		del.addEventListener('click', (ev) => {
			ev.stopPropagation();
			deleteNode(node);
		});
	}

	// layout handles evenly if there are multiple
	// layoutAttachHandles(node);
}

// Attach to all existing nodes
function attachToAllNodes() {
	const nodes = document.querySelectorAll('.node');
	nodes.forEach((n) => {
		makeNodeDraggable(n);
		layoutAttachHandles(n);
	});
}

function craftNode(nodeDef, connections = [], inc = undefined, out = undefined) {
	const el = document.createElement('div');
	el.className = 'node';
	el.id = nodeDef.id;
	el.dataset.type = nodeDef.type || 'QGroupNode';
	el.style.position = 'absolute';

	// header
	const header = document.createElement('div');
	header.className = 'node-header';
	header.textContent = nodeDef.title || nodeDef.id;
	el.appendChild(header);

	const incoming = inc || Math.min(1, connections.reduce((acc, conn)=>{ 
		if (conn.to == nodeDef.id){
			 return acc + 1; 
		} else { 
			return acc;
		 }}, 0));

	const outgoing = out || connections.reduce((acc, conn)=>{ 
		if (conn.from == nodeDef.id){
			 return acc + 1; 
		} else { 
			return acc;
		 }}, 0);

	// content
	const content = document.createElement('div');
	content.className = 'node-content';
	content.dataset.out = outgoing;
	content.dataset.in = incoming;

	switch(nodeDef.type){
		case "QGroupNode":
			const p = document.createElement('div');
			p.textContent = `${nodeDef.questions.length} questions`;
			content.appendChild(p);
			break;
		case "BranchingNode":
			content.innerHTML="<img class='node-img' src='./assets/branch.svg'>";
			break;
		case "BalancingNode":
			content.innerHTML="<img class='node-img' src='./assets/balance.svg'>";
			break;
	}
	
	el.appendChild(content);

	return el;
}

// Load a SurveyModel-like object and create DOM nodes + connections
function loadSurveyFromObject(surveyObj) {
	if (!surveyObj || !Array.isArray(surveyObj.nodes)) return;

	const created = {};

	surveyObj.nodes.forEach((nodeDef) => {
		const el = craftNode(nodeDef, surveyObj.connections);

		container.appendChild(el);

		makeNodeDraggable(el);
		layoutAttachHandles(el);

		created[nodeDef.id] = el;
	});

	// place nodes starting from root node
	const root = surveyObj.nodes.find(n => n.in == 0);

	const X_OFFSET = 220;
	const Y_OFFSET = 150;

	let visited = []


	// recurse into tree and place on (x,y) grid based on (recursion-level, index in tree level)
	const placeNode = (current, rec = 0, idx = 0) => {
		let candidates = surveyObj.connections.filter((conn)=>conn.from == current).sort((a, b) => Number(a.fromHandle) - Number(b.fromHandle));
		if(candidates.length > 0 && candidates != undefined){
			for(let i = 0; i < candidates.length; i++){
				placeNode(candidates[i].to, rec + 1, i + idx);
			}
		}

		if(visited.find(el=>el==current) == undefined){
			const el = created[current];
			const x = X_OFFSET + (rec * 220) + 10;
			const y = Y_OFFSET + (1.2 * idx * 150) + (rec % 2) * 100;

			el.dataset.tx = String(x);
			el.dataset.ty = String(y);
			applyNodeTransform(el);

			visited.push(current);
		}
	}

	placeNode(root.id);

	// create connections
	if (Array.isArray(surveyObj.connections)) {
		surveyObj.connections.forEach((c) => {
			const fromEl = created[c.from];
			const toEl = created[c.to];
			if (!fromEl || !toEl) return;
			// resolve handles by index if provided
			let fh = null;
			let th = null;
			if (typeof c.fromHandle === 'number') {
				const rights = Array.from(fromEl.querySelectorAll('.attach-right'));
				fh = rights[c.fromHandle] || null;
			}
			if (typeof c.toHandle === 'number') {
				const lefts = Array.from(toEl.querySelectorAll('.attach-left'));
				th = lefts[c.toHandle] || null;
			}
			connectRightToLeft(fromEl, toEl, fh, th);
		});
	}
	// refresh connections
	updateConnections();
}

// INIT ------------------------------------------------------------------

const container = document.getElementById('container');
const editor = new EditorState();

const editorMeta = new EditorMeta();
let exportState = new SurveyState();

editor.nodes = editor.nodes || [];
editor.nodes = editor.nodes || [];

// pan state
editor.panX = 0;
editor.panY = 0;
editor.panning = false;
// palette drag state (dragging a NodeTypeCard)
editor.draggingType = null;

editor.panX = 0;
editor.panY = 0;
editor.panning = false;
// palette drag state (dragging a NodeTypeCard)
editor.draggingType = null;


const exportBtn = document.getElementById('exportSurvey');
const menu = document.getElementById('leftPalette');
const menuToggle = document.getElementById('menu-toggle');
const details = document.getElementById('rightPanel');
const detailsToggle = document.getElementById('details-toggle');

// Ensure `window.nodeflow` namespace exists before exporting methods
window.nodeflow = window.nodeflow || {};
window.nodeflow.loadSurveyFromObject = loadSurveyFromObject;

// EVENT LISTENERS --------------------------------------------------------
document.addEventListener('pointermove', (ev) => {
	// If user is dragging a palette card, move the ghost and skip other interactions
		if (editor.draggingType) {
			try {
				const info = editor.draggingType;
				const g = info.ghost;
				if (g) {
					// preserve the initial pointer offset so the ghost doesn't jump/resize
					const ox = typeof info.offsetX === 'number' ? info.offsetX : 0;
					const oy = typeof info.offsetY === 'number' ? info.offsetY : 0;
					g.style.left = (ev.clientX - ox) + 'px';
					g.style.top = (ev.clientY - oy) + 'px';
				}
			} catch (e) {}
			return;
		}
	// Update preview if active
	if (editor.draggingConnector) {
		updateConnectorPreview(ev);
	}
	// Handle panning
	if (editor.panning) {
		const dx = ev.clientX - editor.panStartX;
		const dy = ev.clientY - editor.panStartY;
		editor.panX = editor.origPanX + dx;
		editor.panY = editor.origPanY + dy;
		document.querySelectorAll('.node').forEach(applyNodeTransform);
		updateConnections();
	}
});

function placeQgNode(node, tx = 0, ty = 0){
	if(node == undefined) return;

	// render in dom
	const id = node.id;
	const el = document.createElement('div');
	el.className = 'node';
	el.id = id;
	el.style.position = 'absolute';
	el.dataset.type = node.type;

	const header = document.createElement('div');
	header.className = 'node-header';
	header.textContent = node.type;
	el.appendChild(header);

	const content = document.createElement('div');
	content.className = 'node-content';

	content.dataset.in = '1'; 
	content.dataset.out = '1';
	if(node){
		content.innerHTML=`${node.questions.length} questions`;
		header.innerHTML=node.title;
	}
	el.appendChild(content);

	container.appendChild(el);

	el.dataset.tx = String(tx || 0);
	el.dataset.ty = String(ty || 0);
	applyNodeTransform(el);
	makeNodeDraggable(el);
	layoutAttachHandles(el);
	updateConnections();

	// attach to exportState
	exportState.nodes.push(node);
}


document.addEventListener('pointerup', (ev) => {
	// If finishing a palette card drag, create node if dropped into container
	if (editor.draggingType) {
		try {
			const info = editor.draggingType;
			const g = info.ghost;
			const el = document.elementFromPoint(ev.clientX, ev.clientY);
			const droppedIn = el && (el === container || (el.closest && el.closest('#container')));
			if (droppedIn) {
				const cRect = container.getBoundingClientRect();
				// position centered at pointer
				const x = ev.clientX - cRect.left - ((g && g.offsetWidth) ? g.offsetWidth / 2 : 0);
				const y = ev.clientY - cRect.top - ((g && g.offsetHeight) ? g.offsetHeight / 2 : 0);
				const tx = x - (editor.panX || 0);
				const ty = y - (editor.panY || 0);
				if(info.type == "QGroupNode"){
					const node = unused.find(qg => qg.id == info.qgid);
					placeQgNode(node, tx, ty);
					// TODO: removeFromPalette(node);
				} else {
					// only used when drag/drop-creating
					createNodeFromType(info.type, tx, ty);
				}
			}
			try { if (g && g.parentNode) g.parentNode.removeChild(g); } catch(e){ console.log(e) }
		} finally {
			editor.draggingType = null;
		}
		return;
	}
	// finalize connector drag if active
	if (editor.draggingConnector) {
		endConnectorDrag(ev);
	}
	// finalize panning
	if (editor.panning) {
		try { container.releasePointerCapture(ev.pointerId); } catch (e) {}
		editor.panning = false;
		// keep panX/Y as-is
		container.classList.remove('panning');
	}
});


if (exportBtn) exportBtn.addEventListener('click', exportSurveyAsJson);

// Start panning when pointerdown on empty container background
container.addEventListener('pointerdown', (ev) => {
    if (ev.target !== container) return;
	ev.preventDefault();
	// clicking background deselects any selected node
	deselectAllNodes();
	editor.panning = true;
	editor.panStartX = ev.clientX;
	editor.panStartY = ev.clientY;
	editor.origPanX = editor.panX || 0;
	editor.origPanY = editor.panY || 0;
	try { container.setPointerCapture(ev.pointerId); } catch (e) {}
	container.classList.add('panning');
});

document.addEventListener('keydown', (ev) => {
	if (ev.key === 'Delete' || ev.key === 'Backspace') {
		const active = document.activeElement;
		if (active && (['INPUT','TEXTAREA','SELECT'].includes(active.tagName) || active.isContentEditable)) return;
		const sel = document.querySelector('.node.selected');
		if (sel) {
			ev.preventDefault();
			deleteNode(sel);
		}
	}
});


menuToggle.addEventListener('click', (ev) => {
    if(menu.dataset.open=="true" || menu.dataset.open===undefined) {
        menu.dataset.open = "false";
        menu.style.transform = 'translateX(-160px)';
        menuToggle.textContent = '>>';
    } else {
        menu.dataset.open = "true";
        menu.style.transform = 'translateX(0px)';
        menuToggle.textContent = '<<';
    }
});


detailsToggle.addEventListener('click', (ev) => {
    if(details.dataset.open=="true" || details.dataset.open===undefined) {
        details.dataset.open = "false";
        details.style.transform = 'translateX(235px)';
        detailsToggle.textContent = '<<';
    } else {
        details.dataset.open = "true";
        details.style.transform = 'translateX(0px)';
        detailsToggle.textContent = '>>';
    }
});

// Call init functions ------------------------------------------------------
let { unused, control } = fetchNodeTypes();

attachToAllNodes();
initPalette();

const getInitJson = async () => {
	const res = await fetch(editorMeta.jsonUrl);
	const data = await res.json();
	window.nodeflow.loadSurveyFromObject(data);

	exportState = data;
}

if (document.readyState === 'complete' || document.readyState === 'interactive') getInitJson(); else window.addEventListener('DOMContentLoaded', run);