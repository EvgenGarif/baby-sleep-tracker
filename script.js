// Инициализация
let currentDate = new Date().toISOString().split('T')[0];
let records = JSON.parse(localStorage.getItem('babySleepRecords')) || [];
let activeSleep = null;

// DOM элементы
const recordForm = document.getElementById('recordForm');
const recordsList = document.getElementById('recordsList');
const selectedDate = document.getElementById('selectedDate');
const addRecordSection = document.getElementById('addRecordSection');

// Инициализация при загрузке
document.addEventListener('DOMContentLoaded', () => {
    selectedDate.value = currentDate;
    renderRecords();
    updateStats();
    setupEventListeners();
});

// Настройка событий
function setupEventListeners() {
    // Быстрые кнопки
    document.getElementById('btnSleepStart').addEventListener('click', () => {
        activeSleep = new Date();
        showAddForm('sleep', activeSleep);
    });

    document.getElementById('btnSleepEnd').addEventListener('click', () => {
        if (activeSleep) {
            const endTime = new Date();
            saveRecord({
                type: 'sleep',
                startTime: activeSleep,
                endTime: endTime,
                note: 'Автоматическая запись'
            });
            activeSleep = null;
            alert('Сон записан! 😴');
        } else {
            showAddForm('sleep');
        }
    });

    document.getElementById('btnFeed').addEventListener('click', () => {
        showAddForm('feed');
    });

    document.getElementById('btnDiaper').addEventListener('click', () => {
        saveRecord({
            type: 'diaper',
            startTime: new Date(),
            note: prompt('Тип подгузника? (мокрый/полный)') || 'мокрый'
        });
    });

    // Форма
    recordForm.addEventListener('submit', handleFormSubmit);
    document.getElementById('cancelBtn').addEventListener('click', () => {
        addRecordSection.style.display = 'none';
    });

    // Выбор даты
    selectedDate.addEventListener('change', (e) => {
        currentDate = e.target.value;
        renderRecords();
        updateStats();
    });

    document.getElementById('prevDay').addEventListener('click', () => {
        changeDate(-1);
    });

    document.getElementById('nextDay').addEventListener('click', () => {
        changeDate(1);
    });

    // Экспорт
    document.getElementById('exportBtn').addEventListener('click', exportToCSV);
    document.getElementById('clearBtn').addEventListener('click', clearAllData);
}

// Показать форму
function showAddForm(type, startTime = null) {
    addRecordSection.style.display = 'block';
    document.getElementById('recordType').value = type;
    
    const now = startTime || new Date();
    document.getElementById('startTime').value = now.toTimeString().slice(0, 5);
    
    if (type === 'sleep') {
        document.getElementById('endTimeGroup').style.display = 'block';
        document.getElementById('endTime').value = now.toTimeString().slice(0, 5);
    } else {
        document.getElementById('endTimeGroup').style.display = 'none';
    }
}

// Обработка формы
function handleFormSubmit(e) {
    e.preventDefault();
    
    const type = document.getElementById('recordType').value;
    const startTimeStr = document.getElementById('startTime').value;
    const endTimeStr = document.getElementById('endTime').value;
    const note = document.getElementById('note').value;
    
    const startDate = new Date(`${currentDate}T${startTimeStr}`);
    const endDate = endTimeStr ? new Date(`${currentDate}T${endTimeStr}`) : startDate;
    
    saveRecord({
        type,
        startTime: startDate,
        endTime: endDate,
        note
    });
    
    addRecordSection.style.display = 'none';
    recordForm.reset();
}

// Сохранение записи
function saveRecord(record) {
    const newRecord = {
        id: Date.now(),
        date: currentDate,
        type: record.type,
        startTime: record.startTime.toISOString(),
        endTime: record.endTime ? record.endTime.toISOString() : null,
        note: record.note || '',
        createdAt: new Date().toISOString()
    };
    
    records.push(newRecord);
    localStorage.setItem('babySleepRecords', JSON.stringify(records));
    
    renderRecords();
    updateStats();
}

// Отображение записей
function renderRecords() {
    const dayRecords = records.filter(r => r.date === currentDate);
    dayRecords.sort((a, b) => new Date(b.startTime) - new Date(a.startTime));
    
    recordsList.innerHTML = dayRecords.map(record => {
        const start = new Date(record.startTime).toLocaleTimeString('ru-RU', {hour: '2-digit', minute:'2-digit'});
        const end = record.endTime ? new Date(record.endTime).toLocaleTimeString('ru-RU', {hour: '2-digit', minute:'2-digit'}) : '';
        const duration = record.endTime ? calculateDuration(record.startTime, record.endTime) : '';
        
        const typeLabels = {
            sleep: '😴 Сон',
            feed: '🍼 Кормление',
            diaper: '💩 Подгузник'
        };
        
        return `
            <div class="record-item ${record.type}">
                <div class="record-header">
                    <span class="record-type">${typeLabels[record.type]}</span>
                    <span class="record-time">${start} ${end ? '-' + end : ''} ${duration}</span>
                </div>
                ${record.note ? `<div class="record-note">${record.note}</div>` : ''}
                <button class="record-delete" onclick="deleteRecord(${record.id})">Удалить</button>
            </div>
        `;
    }).join('');
    
    if (dayRecords.length === 0) {
        recordsList.innerHTML = '<p style="text-align:center;color:#999;">Нет записей за этот день</p>';
    }
}

// Обновление статистики
function updateStats() {
    const dayRecords = records.filter(r => r.date === currentDate);
    
    // Дневной сон
    const sleepRecords = dayRecords.filter(r => r.type === 'sleep' && r.endTime);
    const totalSleepMinutes = sleepRecords.reduce((sum, r) => {
        return sum + calculateDurationMinutes(r.startTime, r.endTime);
    }, 0);
    
    const hours = Math.floor(totalSleepMinutes / 60);
    const minutes = totalSleepMinutes % 60;
    
    document.getElementById('totalSleep').textContent = `${hours}ч ${minutes}м`;
    document.getElementById('sleepCount').textContent = sleepRecords.length;
    document.getElementById('feedCount').textContent = dayRecords.filter(r => r.type === 'feed').length;
    document.getElementById('diaperCount').textContent = dayRecords.filter(r => r.type === 'diaper').length;
    
    // Проверка нормы (15-17 часов)
    const normCheck = document.getElementById('normCheck');
    const statusEl = normCheck.querySelector('.norm-status');
    
    if (hours >= 15 && hours <= 17) {
        statusEl.textContent = '✅ Норма сна: 15-17 часов';
        statusEl.className = 'norm-status good';
    } else if (hours < 15) {
        statusEl.textContent = `⚠️ Мало сна: ${hours}ч (норма 15-17)`;
        statusEl.className = 'norm-status bad';
    } else {
        statusEl.textContent = `⚠️ Много сна: ${hours}ч (норма 15-17)`;
        statusEl.className = 'norm-status bad';
    }
}

// Удаление записи
function deleteRecord(id) {
    if (confirm('Удалить эту запись?')) {
        records = records.filter(r => r.id !== id);
        localStorage.setItem('babySleepRecords', JSON.stringify(records));
        renderRecords();
        updateStats();
    }
}

// Изменение даты
function changeDate(days) {
    const date = new Date(currentDate);
    date.setDate(date.getDate() + days);
    currentDate = date.toISOString().split('T')[0];
    selectedDate.value = currentDate;
    renderRecords();
    updateStats();
}

// Расчет длительности
function calculateDuration(start, end) {
    const minutes = calculateDurationMinutes(start, end);
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return hours > 0 ? `(${hours}ч ${mins}м)` : `(${mins}м)`;
}

function calculateDurationMinutes(start, end) {
    return Math.round((new Date(end) - new Date(start)) / 60000);
}

// Экспорт в CSV
function exportToCSV() {
    const headers = ['Дата', 'Тип', 'Начало', 'Конец', 'Длительность (мин)', 'Примечание'];
    const rows = records.map(r => {
        const duration = r.endTime ? calculateDurationMinutes(r.startTime, r.endTime) : '';
        return [
            r.date,
            r.type,
            new Date(r.startTime).toLocaleString('ru-RU'),
            r.endTime ? new Date(r.endTime).toLocaleString('ru-RU') : '',
            duration,
            r.note
        ];
    });
    
    const csv = [headers, ...rows].map(row => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `baby-sleep-${currentDate}.csv`;
    link.click();
}

// Очистка всех данных
function clearAllData() {
    if (confirm('⚠️ Вы уверены? Все данные будут удалены безвозвратно!')) {
        localStorage.removeItem('babySleepRecords');
        records = [];
        renderRecords();
        updateStats();
    }
}