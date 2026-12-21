/* ==========================================================================
   ФОРМА — подписка на журнал
   Валидация e-mail, защита от повторной отправки, сообщения об ошибке/успехе
   и отслеживание отправки в Яндекс.Метрике.
   --------------------------------------------------------------------------
   ВАЖНО: на GitHub Pages нет серверной части, поэтому форма по умолчанию не
   отправляет данные на реальную рассылку. Переменная SUBSCRIBE_ENDPOINT ниже
   задаёт будущий адрес приёмника. Пока она пустая, форма показывает
   предупреждение и НЕ отправляет событие успешной подписки в Метрику
   (см. требование: не отправлять успех, если фактическая отправка не состоялась).
   ========================================================================== */
(function () {
	'use strict';

	// --- Настройки --------
	// Заполните, когда появится сервер/сервис рассылки, принимающий POST.
	// Ожидается JSON: {"email": "..."} и ответ HTTPS 2xx при успехе.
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

	function fireMetrika(goalId, params) {
		var ymId = 114908102;
		try {
			if (typeof ym === 'function' && ym.a) {
				// ym() — это счётчик Яндекса из тега, добавленного на странице.
				if (params) {
					ym(ymId, 'reachGoal', goalId, params);
				} else {
					ym(ymId, 'reachGoal', goalId);
				}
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

			// Валидация.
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

			// --- Отправка на реальный бэкенд (когда он появится) ---
			if (SUBSCRIBE_ENDPOINT) {
				setBusy(true);
				fetch(SUBSCRIBE_ENDPOINT, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ email: email })
				})
					.then(function (response) {
						if (!response.ok) {
							throw new Error('Server responded with ' + response.status);
						}
						setBusy(false);
						setMessage('Спасибо за подписку! Будем держать вас в курсе новых публикаций.', 'success');
						form.reset();
						// Событие успеха только при реально состоявшейся отправке.
						fireMetrika('subscribe_success', { email: email });
					})
					.catch(function () {
						setBusy(false);
						setMessage('Не удалось отправить подписку. Попробуйте ещё раз чуть позже.', 'error');
					});
				return;
			}

			// --- Нет бэкенда: честно сообщаем, не имитируя добавление в базу ---
			setMessage(
				'Сбор подписок пока не подключён. Форма готова — расскажите редакции, куда присылать заявки, и мы включим приём. Ваш адрес не был сохранён: ' + email,
				'error'
			);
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