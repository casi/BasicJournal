let entries = [];
let filterStar = 0;
let editIndex = -1;
let fileHandle = null;
let currentStar = 3;

const fmt = d => d.split('-').reverse().join('.');
const starsHtml = n => '★'.repeat(n) + '☆'.repeat(5 - n);

const sorters = {
    'date-desc': (a, b) => b.date.localeCompare(a.date),
    'date-asc': (a, b) => a.date.localeCompare(b.date),
    'stars-desc': (a, b) => b.stars - a.stars || b.date.localeCompare(a.date),
    'stars-asc': (a, b) => a.stars - b.stars || b.date.localeCompare(a.date),
};

function reindex() {
    entries.forEach((e, i) => e.idx = i);
}

function parseFile(text) {
    return text.trim().split('\n').filter(l => l.trim()).map((l, i) => {
        const parts = l.split(',');
        return {
            idx: i,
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
    const list = (filterStar === 0 ? [...entries] : entries.filter(e => e.stars === filterStar))
        .sort(sorters[sort]);

    const container = document.getElementById('entryList');
    if (!list.length) {
        container.innerHTML = '<div class="empty">' +
            '<i class="ti ti-notebook" style="font-size:36px; display:block; margin-bottom:10px;"></i>' +
            (entries.length ? 'No entries match this filter.' : 'No entries yet.<br>Open a file or create a new entry.') +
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
          <button class="icon-btn" onclick="openModal(${e.idx})" title="Edit"><i class="ti ti-edit" aria-hidden="true"></i></button>
          <button class="icon-btn" onclick="deleteEntry(${e.idx})" title="Delete"><i class="ti ti-trash" aria-hidden="true"></i></button>
        </div>
      </div>`;
        }).join('');
    }

    const total = entries.length;
    const shown = list.length;
    const avg = total ? (entries.reduce((s, e) => s + e.stars, 0) / total).toFixed(1) : '-';
    document.getElementById('statusBar').textContent =
        total ? `${shown} of ${total} entries · Average ${avg} ★` : '';
}

function openModal(idx = -1) {
    editIndex = idx;
    const e = idx >= 0 ? entries[idx] : null;
    document.getElementById('fDate').value = e ? e.date : new Date().toISOString().slice(0, 10);
    document.getElementById('fText').value = e ? e.text : '';
    document.getElementById('modalTitle').textContent = e ? 'Edit Entry' : 'New Entry';
    setStar(e ? e.stars : 3);
    document.getElementById('modal').style.display = 'block';
    setTimeout(() => document.getElementById('fText').focus(), 100);
}

function closeModal() {
    document.getElementById('modal').style.display = 'none';
}

function saveEntry() {
    const date = document.getElementById('fDate').value;
    const text = document.getElementById('fText').value.trim();
    if (!date) { alert('Please enter a date.'); return; }
    const entry = { date, stars: currentStar, text };
    if (editIndex >= 0) {
        entries[editIndex] = entry;
    } else {
        entries.push(entry);
    }
    reindex();
    closeModal();
    render();
}

function deleteEntry(idx) {
    if (confirm('Delete this entry?')) {
        entries.splice(idx, 1);
        reindex();
        render();
    }
}

async function openFile() {
    if (window.showOpenFilePicker) {
        try {
            const [handle] = await window.showOpenFilePicker({
                types: [{ description: 'Journal file', accept: { 'text/plain': ['.txt', '.csv'] } }]
            });
            fileHandle = handle;
            const file = await handle.getFile();
            entries = parseFile(await file.text());
            render();
        } catch (e) {
            if (e.name !== 'AbortError') alert('Error loading file.');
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
                    types: [{ description: 'Journal file', accept: { 'text/plain': ['.txt'] } }]
                });
            }
            const writable = await fileHandle.createWritable();
            await writable.write(csv);
            await writable.close();
            return;
        } catch (e) {
            // AbortError: user cancelled -- return silently
            // Any other error: fall through to download fallback below
            if (e.name === 'AbortError') return;
        }
    }
    // Fallback: trigger a file download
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
