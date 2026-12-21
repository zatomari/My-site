/**
 * ФОРМА — серверная часть для подписки (Google Apps Script).
 * ========================================================================
 * ВАЖНО: этот код вставляется НЕ в сайт, а в Google Apps Script —
 * в связанный скрипт вашей Google-таблицы. Секреты и таблица живут здесь,
 * на сервере Google, и НЕ попадают в открытый код сайта.
 *
 * Инструкция по подключению — в файле README-SUBSCRIBE-GOOGLE.md.
 *
 * Шаги кратко:
 * 1. Создайте Google-таблицу со столбцами:  A=Email,  B=Дата и время подписки,  C=Статус.
 * 2. Расширения -> Apps Script.
 * 3. Замените содержимое Code.gs на этот код.
 * 4. Впишите ID вашей таблицы в константу SPREADSHEET_ID ниже.
 * 5. Разверните скрипт как Web App:
 *    Выполнять от имени: вы. Доступ: "Все, у кого есть ссылка".
 * 6. Скопируйте содержимое переменной СЛЕГА URL Web App'а (/exec) в
 *    assets/js/subscribe.js -> SUBSCRIBE_ENDPOINT.
 * ========================================================================
 */

// ID вашей Google-таблицы — строка из её URL
// (между /d/ и /edit: https://docs.google.com/spreadsheets/d/<ID>/edit...)
var SPREADSHEET_ID = 'ВСТАВЬТЕ_СЮДА_ID_ВАШЕЙ_ТАБЛИЦЫ';

// Имя листа, куда пишутся подписки
var SHEET_NAME = 'Лист1';

// Простая серверная валидация e-mail
function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

/**
 * Точка входа Web App. Принимает POST с телом {"email":"..."}.
 * Возвращает JSON вида:
 *   {"status":"ok"}         — запись добавлена
 *   {"status":"duplicate"}  — адрес уже есть в таблице
 *   {"status":"error"}      — не удалось / некорректные данные
 */
function doPost(e) {
  // Защита веб-приложения от неподписанных запросов (Content-Type: text/plain)
  try {
    var body = e && e.postData ? e.postData.contents : '';
    var payload = JSON.parse(body || '{}');
    var email = (payload.email || '').toString().trim().toLowerCase();

    if (!isValidEmail(email)) {
      return jsonResponse({ status: 'error' });
    }

    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var sheet = ss.getSheetByName(SHEET_NAME) || ss.getSheets()[0];

    // --- Проверка на дубликаты (по столбцу A) ---
    var lastRow = sheet.getLastRow();
    if (lastRow >= 1) {
      var existing = sheet.getRange(1, 1, lastRow, 1).getValues();
      for (var i = 0; i < existing.length; i++) {
        var val = (existing[i][0] || '').toString().trim().toLowerCase();
        if (val === email) {
          return jsonResponse({ status: 'duplicate' });
        }
      }
    }

    // --- Добавление новой строки ---
    var now = new Date();
    var dateStr = Utilities.formatDate(now, 'Europe/Moscow', 'dd.MM.yyyy HH:mm:ss');
    // Реальная дата и время в ячейке (для фильтров и сортировки)
    sheet.appendRow([email, dateStr, 'Подписан']);

    return jsonResponse({ status: 'ok' });
  } catch (err) {
    return jsonResponse({ status: 'error' });
  }
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}