
let entries = [];
let filterStar = 0;
let editIndex = -1;
let fileHandle = null;
let currentStar = 3;

function fmt(d) {
    const p = d.split('-');
    return p[2] + '.' + p[1] + '.' + p[0];
}

function starsHtml(n) {
    return '★'.repeat(n) + '☆'.repeat(5 - n);
}

function parseFile(text) {
    return text.trim().split('\n').filter(l => l.trim()).map(l => {
        const parts = l.split(',');
        return {
            date: parts[0].trim(),
            stars: parseInt(parts[1]) || 3,
            text: parts.slice(2).join(',').trim().replace(/\\n/g, '\n')
        };
    });
}

function toCSV() {
    return entries.map(e => {
        const safeText = e.text.replace(/\n/g, '\\n');
        return `${e.date},${e.stars},${safeText}`;
    }).join('\n') + '\n';
}

function setFilter(n) {
    filterStar = n;
    document.querySelectorAll('.star-btn').forEach((b, i) => {
        b.classList.toggle('active', i === n);
    });
    render();
}

function setStar(n) {
    currentStar = n;
    document.querySelectorAll('#starInput .s').forEach((s, i) => {
        s.classList.toggle('on', i < n);
    });
}

function render() {
    const sort = document.getElementById('sortSelect').value;
    let list = (filterStar === 0 ? [...entries] : entries.filter(e => e.stars === filterStar))
        .map(e => ({ ...e, _idx: entries.indexOf(e) }));

    if (sort === 'date-desc') list.sort((a, b) => b.date.localeCompare(a.date));
    else if (sort === 'date-asc') list.sort((a, b) => a.date.localeCompare(b.date));
    else if (sort === 'stars-desc') list.sort((a, b) => b.stars - a.stars || b.date.localeCompare(a.date));
    else if (sort === 'stars-asc') list.sort((a, b) => a.stars - b.stars || b.date.localeCompare(a.date));

    const container = document.getElementById('entryList');
    if (!list.length) {
        container.innerHTML = '<div class="empty">' +
            '<i class="ti ti-notebook" style="font-size:36px; display:block; margin-bottom:10px;"></i>' +
            (entries.length ? 'Keine Einträge für diesen Filter.' : 'Noch keine Einträge.<br>Lade eine vorhandene Datei oder erstelle einen neuen Eintrag.') +
            '</div>';
    } else {
        container.innerHTML = list.map(e => {
            const textHtml = e.text
                .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                .replace(/(#\w+)/g, '<span class="tag">$1</span>')
                .replace(/(@\w+)/g, '<span class="tag">$1</span>');
            return `<div class="entry-card">
        <div class="entry-header">
          <span class="entry-date"><i class="ti ti-calendar" style="font-size:13px; margin-right:4px; vertical-align:-1px;" aria-hidden="true"></i>${fmt(e.date)}</span>
          <span class="entry-stars">${starsHtml(e.stars)}</span>
        </div>
        ${e.text ? `<div class="entry-text">${textHtml}</div>` : ''}
        <div class="entry-actions">
          <button class="icon-btn" onclick="openModal(${e._idx})" title="Bearbeiten"><i class="ti ti-edit" aria-hidden="true"></i></button>
          <button class="icon-btn" onclick="deleteEntry(${e._idx})" title="Löschen"><i class="ti ti-trash" aria-hidden="true"></i></button>
        </div>
      </div>`;
        }).join('');
    }

    const total = entries.length;
    const shown = list.length;
    const avg = total ? (entries.reduce((s, e) => s + e.stars, 0) / total).toFixed(1) : '-';
    document.getElementById('statusBar').textContent =
        total ? `${shown} von ${total} Einträgen · Durchschnitt ${avg} ★` : '';
}

function openModal(idx = -1) {
    editIndex = idx;
    const today = new Date().toISOString().slice(0, 10);
    if (idx >= 0) {
        const e = entries[idx];
        document.getElementById('fDate').value = e.date;
        document.getElementById('fText').value = e.text;
        document.getElementById('modalTitle').textContent = 'Eintrag bearbeiten';
        setStar(e.stars);
    } else {
        document.getElementById('fDate').value = today;
        document.getElementById('fText').value = '';
        document.getElementById('modalTitle').textContent = 'Neuer Eintrag';
        setStar(3);
    }
    document.getElementById('modal').style.display = 'block';
    setTimeout(() => document.getElementById('fText').focus(), 100);
}

function closeModal() {
    document.getElementById('modal').style.display = 'none';
}

function saveEntry() {
    const date = document.getElementById('fDate').value;
    const text = document.getElementById('fText').value.trim();
    if (!date) { alert('Bitte ein Datum angeben.'); return; }
    const entry = { date, stars: currentStar, text };
    if (editIndex >= 0) {
        entries[editIndex] = entry;
    } else {
        entries.push(entry);
    }
    closeModal();
    render();
}

function deleteEntry(idx) {
    if (confirm('Diesen Eintrag wirklich löschen?')) {
        entries.splice(idx, 1);
        render();
    }
}

async function openFile() {
    if (window.showOpenFilePicker) {
        try {
            const [handle] = await window.showOpenFilePicker({
                types: [{ description: 'Journal-Datei', accept: { 'text/plain': ['.txt', '.csv'] } }]
            });
            fileHandle = handle;
            const file = await handle.getFile();
            entries = parseFile(await file.text());
            render();
        } catch (e) {
            if (e.name !== 'AbortError') alert('Fehler beim Laden der Datei.');
        }
    } else {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.txt,.csv';
        input.onchange = async () => {
            entries = parseFile(await input.files[0].text());
            render();
        };
        input.click();
    }
}

async function saveFile() {
    const csv = toCSV();
    if (window.showSaveFilePicker) {
        try {
            if (!fileHandle) {
                fileHandle = await window.showSaveFilePicker({
                    suggestedName: 'journal.txt',
                    types: [{ description: 'Journal-Datei', accept: { 'text/plain': ['.txt'] } }]
                });
            }
            const writable = await fileHandle.createWritable();
            await writable.write(csv);
            await writable.close();
            return;
        } catch (e) {
            if (e.name === 'AbortError') return;
        }
    }
    const blob = new Blob([csv], { type: 'text/plain' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'journal.txt';
    a.click();
}

document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeModal();
});

render();
