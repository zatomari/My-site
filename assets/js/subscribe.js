/* ==========================================================================
   ФОРМА — подписка на журнал (интеграция с Google Sheets)
   --------------------------------------------------------------------------
   Клиентская часть. Валидация e-mail, блокировка повторной отправки,
   обработка ответа сервера (успех / дубликат / ошибка) и отправка события
   успешной подписки в Яндекс.Метрику ТОЛЬКО после подтверждения записи.

   Как это работает:
   1. Пользователь вводит email и жмёт «Подписаться».
   2. Форма отправляет POST на адрес Google Apps Script Web App
      (переменная SUBSCRIBE_ENDPOINT ниже).
   3. Apps Script проверяет email (валидность + дубликаты) и добавляет строку
      в Google-таблицу, затем возвращает JSON:
        { "status": "ok" }              — добавлен
        { "status": "duplicate" }       — уже подписан
        { "status": "error" }           — не удалось
   4. Клиент показывает соответствующее сообщение.
   5. Событие Metriки subscribe_success отправляется ТОЛЬКО при status:"ok",
      т.е. после подтверждённого сохранения в таблицу.

   Никаких секретов и учётных данных Google в этом файле нет — всё доступно
   пользователю (это открытый клиентский код на GitHub Pages).
   ========================================================================== */
(function () {
	'use strict';

	// --- Настройки --------
	// 1. Создайте Web App в Google Apps Script (см. инструкцию).
	// 2. После публикации скопируйте URL вида:
	//    https://script.google.com/macros/s/AKfycb.../exec
	// 3. Вставьте его в кавычки ниже и задеплойте сайт.
	var SUBSCRIBE_ENDPOINT = '';

	// --- Хелперы ----------
	function isEmpty(value) {
		return value === null || value === undefined || value.trim() === '';
	}

	function isValidEmail(value) {
		// Достаточно строгая, но не переусердствованная проверка.
		var re = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
		return re.test(value);
	}

	function fireMetrika(goalId) {
		var ymId = 114908102;
		try {
			if (typeof ym === 'function' && ym.a) {
				ym(ymId, 'reachGoal', goalId);
			}
		} catch (e) {
			/* Метрика недоступна — не блокируем форму */
		}
	}

	// --- Инициализация для каждой формы на странице ----------
	function initSubscribeForm(form) {
		var input = form.querySelector('[data-subscribe-email]');
		var message = form.querySelector('[data-subscribe-message]');
		var button = form.querySelector('[data-subscribe-submit]');
		if (!input || !message || !button) {
			return;
		}

		var submitting = false;

		function setMessage(text, type) {
			message.textContent = text;
			if (type) {
				message.className = 'journal-subscribe__message is-' + type;
			} else {
				message.className = 'journal-subscribe__message';
			}
			message.removeAttribute('hidden');
		}

		function clearMessage() {
			message.setAttribute('hidden', '');
			input.classList.remove('invalid');
		}

		function setBusy(state) {
			submitting = state;
			button.disabled = state;
			input.disabled = state;
			button.textContent = state ? 'Отправка…' : 'Подписаться';
		}

		input.addEventListener('input', function () {
			clearMessage();
		});

		form.addEventListener('submit', function (event) {
			event.preventDefault();
			clearMessage();

			// Защита от повторной отправки во время обработки.
			if (submitting) {
				return;
			}

			// --- Валидация на клиенте ---
			var email = input.value.trim();
			if (isEmpty(email)) {
				setMessage('Пожалуйста, введите адрес электронной почты.', 'error');
				input.classList.add('invalid');
				input.focus();
				return;
			}
			if (!isValidEmail(email)) {
				setMessage('Похоже, в адресе есть ошибка. Проверьте и попробуйте ещё раз.', 'error');
				input.classList.add('invalid');
				input.focus();
				return;
			}

			// --- Если сервер не настроен — понятное сообщение ---
			if (!SUBSCRIBE_ENDPOINT) {
				setMessage(
					'Сбор подписок ещё подключается. Если вы редактор — вставьте адрес Google Apps Script в файл assets/js/subscribe.js (переменная SUBSCRIBE_ENDPOINT).',
					'error'
				);
				return;
			}

			// --- Отправка в Google Apps Script ---
			setBusy(true);

			// Используем режим "no-cors" нельзя — нужен ответ body.
			fetch(SUBSCRIBE_ENDPOINT, {
				method: 'POST',
				headers: { 'Content-Type': 'text/plain;charset=utf-8' },
				body: JSON.stringify({ email: email })
			})
				.then(function (response) {
					return response.json().catch(function () {
						return { status: 'error' };
					});
				})
				.then(function (data) {
					setBusy(false);
					var status = data && data.status;

					if (status === 'ok') {
						setMessage('Спасибо за подписку! Теперь вы будете получать наши обновления', 'success');
						form.reset();
						// Успех — только после подтверждённой записи в Google Sheets.
						fireMetrika('subscribe_success');
						return;
					}

					if (status === 'duplicate') {
						setMessage('Этот адрес уже подписан', 'error');
						input.classList.add('invalid');
						return;
					}

					// Любая другая ситуация (в т.ч. network fail / error) — ошибка.
					setMessage('Не удалось оформить подписку. Попробуйте ещё раз', 'error');
				})
				.catch(function () {
					setBusy(false);
					setMessage('Не удалось оформить подписку. Попробуйте ещё раз', 'error');
				});
		});
	}

	// --- Запуск -----------
	document.addEventListener('DOMContentLoaded', function () {
		var forms = document.querySelectorAll('form[data-subscribe-form]');
		for (var i = 0; i < forms.length; i++) {
			initSubscribeForm(forms[i]);
		}
	});
})();